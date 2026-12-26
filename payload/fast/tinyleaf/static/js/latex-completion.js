import {commonCommands,packageCommands,popularPackages} from './latex-packages.js?v=1'
import {commands,classes,packages,environments} from './latex-data.js?v=1'
import {pickedCompletion,startCompletion,snippet,acceptCompletion,autocompletion} from '/vendor/cm-autocomplete.js'
import {Prec} from '/vendor/cm-state.js'
import {EditorView,keymap} from '/vendor/cm-view.js'

const words=s=>s.trim().split(/\s+/)
const core=words(`
  ul ast tag{} usepackage{} mathbb{} begin{} end{} beta vspace{} vdots varsigma varlimsup varepsilon
  overset{}{} underset{}{} frac{}{} section{} ref{} cite{} label{} input{} includegraphics{} textbf{}
  emph{} sqrt{} sqrt[]{} sum prod alpha gamma delta partial infty int iint iiint oint idotsint lim
  limsup liminf max min sup inf sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log lg ln
  exp det dim gcd hom ker arg mod bmod pmod{} binom{}{} dfrac{}{} tfrac{}{} operatorname{} mathcal{}
  mathfrak{} boldsymbol{} text{} eqref{} autoref{} cref{} Cref{} citep{} citet{} url{} href{}{} left
  right middle big Big bigg Bigg quad qquad dots ldots cdots dotsb dotsc negthinspace thinspace hfill
  vfill vfil smallskip medskip bigskip noindent indent par relax protect allowbreak linebreak newline
  and limits nolimits notag numberwithin{}{} DeclareMathOperator{}{} resizebox{}{}{} scalebox{}{}
  rotatebox{}{} color{} textcolor{}{} colorbox{}{} definecolor{}{}{} centering raggedright raggedleft
  bfseries rmfamily sffamily normalfont selectfont fontsize{}{} abstractname thispagestyle{}
  setlength{}{} addtolength{}{} newlength{} newcounter{} setcounter{}{} addtocounter{}{} stepcounter{}
  value{} linewidth columnwidth textheight baselineskip parskip parindent topmargin marginparwidth
  makebox[]{} phantom{} hphantom{} vphantom{} ensuremath{} substack{} boxed{} TeX LaTeX BibTeX verb||
  verbatiminput{}
`)
const extras={
  hyperref:'begin{} begin{}[] begin{}{} href{}{} url{} hyperref[]{} hyperlink{}{} hypertarget{}{} hypersetup{} autoref{} autoref*{} nameref{} pdfbookmark{}{} texorpdfstring{}{}',
  amsmath:'alignat{} dfrac{}{} tfrac{}{} binom{}{} dbinom{}{} tbinom{}{} genfrac{}{}{}{}{}{} eqref{} tag{} tag*{} notag intertext{} overset{}{} underset{}{} operatorname{} DeclareMathOperator{}{} sideset{}{}{} substack{} text{}',
  newtxmath:'vdots varnothing varparallel varpropto varlimsup varliminf coloneqq eqqcolon',
  graphicx:'includegraphics{} includegraphics[]{} graphicspath{} resizebox{}{}{} rotatebox{}{} scalebox{}{}',
  natbib:'citep{} citet{} citealt{} citealp{} citeauthor{} citeyear{} citeyearpar{} citetext{} citep[][]{} citet[][]{}',
  biblatex:'addbibresource{} printbibliography autocite{} parencite{} textcite{} footcite{} fullcite{} citeauthor{} citeyear{}',
  booktabs:'toprule midrule bottomrule cmidrule{} addlinespace morecmidrules specialrule{}{}{}',
  multirow:'multirow{}{}{}',cleveref:'cref{} Cref{} crefrange{}{} Crefrange{}{} crefname{}{}{}',
  amsthm:'theoremstyle{} newtheorem{}{} newtheorem*{}{} qedhere',
  xcolor:'color{} textcolor{}{} definecolor{}{}{} colorbox{}{} fcolorbox{}{}{} colorlet{}{} pagecolor{}',
  tikz:'draw node path coordinate fill filldraw clip foreach tikzset{} usetikzlibrary{}',
  listings:'lstinputlisting{} lstset{} lstinline||',algorithmicx:'State Require Ensure If{} Else EndIf For{} EndFor While{} EndWhile Return',
  siunitx:'num{} unit{} qty{}{} SI{}{} si{} numrange{}{}',
  beamer:'frametitle{} framesubtitle{} pause only{} alert{} uncover{} usetheme{} usecolortheme{}',
  acmart:'affiliation{} institution{} city{} country{} email{} orcid{} keywords{} acmConference{}{}{} acmDOI{} acmISBN{} copyrightyear{} settopmatter{}'
}
const envs=[...new Set([...words('abstract algorithm algorithmic align align* array block center document enumerate equation equation* figure figure* frame itemize list lstlisting minipage multicols proof quote scope subfigure table table* tabular tabular* tabularx tikzpicture theorem verbatim wrapfigure'),...environments])].sort()
const args={array:'{}',tabular:'{}',tabularx:'{}{}',minipage:'{}',subfigure:'{}',multicols:'{}',alignat:'{}',thebibliography:'{}',block:'{}'}
const types=new Map(Object.entries({begin:'env',end:'env',usepackage:'pkg',documentclass:'class'}))
const follow=/^\\(?:begin|end|usepackage|documentclass|includegraphics|include|input|bibliography|bibliographystyle|addbibresource|[a-zA-Z]*cite[a-zA-Z]*|[a-zA-Z]*ref)\{\}$/
function template(text,final=true){
  let i=0
  return text.replace(/\{\}|\[\]|\|\|/g,pair=>pair[0]+'#{'+(++i)+'}'+pair[1])+(final?'#{0}':'')
}
function expansion(name){
  const prefix='\\begin{'+name+'}'+(Object.hasOwn(args,name)?args[name]:'')
  const body=['itemize','enumerate','description'].includes(name)?'\\item ':''
  return template(prefix,false)+'\n\t'+body+'#{0}\n\\end{'+name+'}'
}
function option(signature,detail,boost=0,insert=signature,builtin=true){
  const label='\\'+signature
  const item={label,detail,boost}
  if(builtin)item.catalogKey=detail+':'+signature
  if(insert!==signature||/[{\[|]/.test(signature)){
    item.follow=follow.test(label)
    const apply=snippet(template('\\'+insert))
    item.apply=(view,completion,from,to)=>{
      const head=label.search(/[{\[|]/)
      if(head>=0&&view.state.sliceDoc(to,to+1)===label[head]){
        view.dispatch({changes:{from,to,insert:label.slice(0,head)},selection:{anchor:from+head+1},userEvent:'input.complete',annotations:pickedCompletion.of(completion)})
      }else apply(view,completion,from,to)
    }
  }
  return item
}
// Preserve the editor's math tie-breakers for ambiguous fuzzy abbreviations.
const mathOrder=new Map(words('vspace{} vdots varsigma varlimsup varepsilon overset{}{}').map((sig,i)=>[sig,Math.max(6,10-i)]))
const common=new Map(commonCommands.map(([sig,insert,detail,score])=>[sig,option(sig,detail,score,insert)]))
common.set('usepackage{}',option('usepackage{}','pkg',10))
const fallback=[...new Set([...core,...commands])].filter(s=>!common.has(s)).map(s=>option(s,types.get(s.split('{')[0])||'cmd',-1))
const packageList=[...new Set([...popularPackages,...Object.keys(packageCommands),...Object.keys(extras),...packages])].map(label=>({label,detail:'pkg'}))
const catalog=new Map()
function packageOptions(name){
  if(!catalog.has(name)){
    const entries=Object.hasOwn(packageCommands,name)?packageCommands[name]:[]
    const options=new Map()
    for(const row of entries){
      const [sig,insert,detail]=typeof row==='string'?[row,row,name+'-cmd']:row
      options.set(sig,option(sig,detail,0,insert))
    }
    if(Object.hasOwn(extras,name))for(const sig of words(extras[name])){
      if(!options.has(sig))options.set(sig,option(sig,name+'-cmd'))
    }
    catalog.set(name,[...options.values()])
  }
  return catalog.get(name)
}

// Only built-in command choices are eligible for browser-local personalization.
function historyKey(){
  const account=document.documentElement.dataset.workspace
  return account?'everleaf:latex-picks:'+account:null
}
function recent(){
  try{
    const key=historyKey()
    const values=key&&JSON.parse(localStorage.getItem(key))
    if(Array.isArray(values))return values.filter(s=>typeof s==='string').slice(0,12)
  }catch{}
  return []
}
function remember(item){
  if(!item?.catalogKey)return
  const key=historyKey()
  if(!key)return
  const picks=[item.catalogKey,...recent().filter(k=>k!==item.catalogKey)].slice(0,12)
  try{localStorage.setItem(key,JSON.stringify(picks))}catch{}
}

// Skip comments and the incomplete command at the cursor. Count distinct
// signatures, including optional arguments, without interpreting TeX.
function documentHints(state,pos){
  const used=new Set(),counts=new Map()
  const current=state.doc.lineAt(pos)
  const lines=[]
  let number=0
  for(const raw of state.doc.iterLines()){
    number++
    const line=raw.replace(/(^|[^\\])(?:\\\\)*%.*/, '$1')
    lines.push(line.padEnd(raw.length))
    for(const m of line.matchAll(/\\\\|\\([a-zA-Z]+\*?)/g)){
      if(!m[1]||number===current.number&&m.index+m[0].length===pos-current.from)continue
      let i=m.index+m[0].length,sig=m[1]
      for(let n=0;n<9&&(line[i]==='{'||line[i]==='[');n++){
        const close=line[i]==='{'?'}':']'
        sig+=line[i]+close
        i=line.indexOf(close,i+1)
        if(i<0)break
        i++
      }
      counts.set(sig,(counts.get(sig)||0)+1)
    }
  }
  for(const match of lines.join('\n').matchAll(/\\(?:usepackage|RequirePackage|documentclass)\s*(?:\[[^\]]*\]\s*)?\{([^{}]+)\}/g)){
    if(match.index<=pos&&match.index+match[0].length>pos)continue
    for(const name of match[1].split(','))used.add(name.trim())
  }
  return {used,counts}
}

function availablePackages(used,files){
  const choices=new Map(packageList.map(item=>[item.label,item]))
  for(const file of files)if(file.endsWith('.sty')){
    const label=file.slice(0,-4)
    choices.set(label,{label,detail:'pkg'})
  }
  for(const label of used)choices.delete(label)
  return [...choices.values()]
}
const classList=classes.map(label=>({label,detail:'class'}))
const styles=words('plain unsrt alpha abbrv acm apalike ieeetr siam IEEEtran plainnat abbrvnat unsrtnat ACM-Reference-Format').map(label=>({label,detail:'bst'}))
function environment(name,partial){
  const text=expansion(name)
  const apply=snippet(partial?text.slice(7):text)
  return {label:partial?name:'\\begin{'+name+'} …',detail:'env',boost:0,apply(view,item,from,to){
    if(partial&&view.state.sliceDoc(to,to+1)==='}')to++
    const after=view.state.sliceDoc(to,to+512).trimStart()
    if(after.startsWith('\\end{'+name+'}')){
      view.dispatch({changes:{from,to,insert:(partial?'':'\\begin{')+name+'}'},userEvent:'input.complete',annotations:pickedCompletion.of(completion)})
    }else apply(view,item,from,to)
  }}
}
const blocks=envs.map(name=>environment(name,false))
const names=envs.map(name=>environment(name,true))
function suggestions(context,S,path){
  const {state,pos}=context
  if(state.readOnly)return null
  const line=state.sliceDoc(state.doc.lineAt(pos).from,pos)
  if(/(^|[^\\])(?:\\\\)*%/.test(line))return null
  const arg=line.match(/\\([a-zA-Z]+)\*?(?:\[[^\]]*\])*\{([^{}]*)$/)
  const cmd=line.match(/\\[a-zA-Z]*\*?$/)
  if(!arg&&!cmd&&!context.explicit)return null
  const symbols=S.projectSymbols
  const definitions=symbols.definitions||[]
  const customEnvs=definitions.filter(d=>d.environment&&!envs.includes(d.name))
  if(arg&&!cmd){
    const [,kind,value]=arg
    const part=value.split(',').pop().trimStart()
    const from=pos-part.length
    const result=options=>({from,options})
    if(kind==='begin')return result([...names,...customEnvs.map(e=>environment(e.name,true))])
    if(kind==='end'){
      const stack=[]
      for(const m of state.sliceDoc(0,pos).matchAll(/\\(begin|end)\{([\w*.-]+)\}/g)){
        if(m[1]==='begin')stack.push(m[2])
        else if(stack.at(-1)===m[2])stack.pop()
      }
      return result([...new Set([...stack.reverse(),...envs,...customEnvs.map(e=>e.name)])].map((label,i)=>({label,detail:'env',boost:i===0&&stack.length?90:0})))
    }
    if(['usepackage','RequirePackage'].includes(kind)){
      const {used}=documentHints(state,pos)
      for(const name of value.split(',').slice(0,-1))used.add(name.trim())
      return result(availablePackages(used,S.files))
    }
    if(kind==='documentclass')return result(classList)
    if(kind==='bibliographystyle')return result(styles)
    if(/^(?:eq|auto|page|name|v|V|c|C|cpage|sub)?ref$/i.test(kind))
      return result(symbols.labels.map(l=>({label:l.key,detail:l.file+':'+l.line})))
    if(/^[a-z]*cite[a-z]*$/i.test(kind))
      return result(symbols.citations.map(c=>({label:c.key,detail:((c.year?c.year+' ':'')+(c.title||'')).slice(0,60),info:c.author||undefined})))
    const fileType=({input:/\.(tex|tikz|pgf|sty|txt)$/i,include:/\.tex$/i,includegraphics:/\.(pdf|png|jpe?g|eps|svg)$/i,bibliography:/\.bib$/i,addbibresource:/\.bib$/i})[kind]
    if(fileType instanceof RegExp)return result(S.files.filter(f=>fileType.test(f)&&!f.startsWith('build/')).map(f=>({
      label:['include','bibliography'].includes(kind)?f.replace(/\.[^.]+$/,''):f,detail:'file'
    })))
    return null
  }
  if(cmd&&/(?:^|[^\\])(?:\\\\)*\\$/.test(line.slice(0,-cmd[0].length)))return null
  const {used,counts}=documentHints(state,pos)
  // The open buffer supersedes its last saved preamble, including removals.
  const active=new Set(used)
  if(symbols.packageFiles&&path){
    for(const [file,list] of Object.entries(symbols.packageFiles)){
      if(file!==path)for(const name of list)active.add(name)
    }
  }else for(const name of symbols.packages||[])active.add(name)
  const options=[...common.values()]
  const provided=new Set()
  for(const name of active){
    if(!Object.hasOwn(packageCommands,name)&&!Object.hasOwn(extras,name))continue
    for(const item of packageOptions(name)){
      if(!provided.has(item.label)){
        options.push(item)
      }
      provided.add(item.label)
    }
  }
  for(const item of fallback)if(!provided.has(item.label))options.push(item)
  const known=new Set(options.map(item=>item.label.match(/^\\[A-Za-z]+/)?.[0]))
  for(const d of definitions){
    if(!d.environment){
      const sig=d.name+(d.optional?'[]':'')+'{}'.repeat(d.args)
      options.push(option(sig,'doc-cmd',0,sig,false))
      known.add('\\'+d.name)
    }
  }
  const picks=recent()
  const prefix=cmd?.[0]||''
  const ranked=options.filter(item=>!item.label.includes('*')||prefix.length>=item.label.indexOf('*')).map(item=>{
    const count=counts.get(item.label.slice(1))||0
    const index=picks.indexOf(item.catalogKey)
    const math=cmd?.[0].length>1?mathOrder.get(item.label.slice(1)):0
    const boost=index>=0?24-index:Math.max(item.boost,math||-1,Math.min(90,count-10))
    return boost===item.boost?item:{...item,boost}
  })
  for(const [sig,count] of counts){
    if(!known.has('\\'+sig.match(/^[a-zA-Z]+/)[0]))
      ranked.push(option(sig,'cmd',Math.min(90,Math.max(0,count-10)),sig,false))
  }
  if(cmd&&/^\\use/i.test(cmd[0])){
    for(const {label} of availablePackages(used,S.files))ranked.push({label:'\\usepackage{'+label+'}',detail:'pkg'})
  }
  ranked.push(...blocks,...customEnvs.map(e=>environment(e.name,false)))
  const result={from:cmd?pos-cmd[0].length:pos,options:ranked}
  // Refresh as soon as a starred variant or package list becomes eligible.
  if(prefix.length>1&&!/^\\us?$/i.test(prefix)){
    const stars=options.filter(item=>item.label.includes('*')).map(item=>item.label.split('*')[0])
    result.validFor=text=>/^\\[A-Za-z]+$/.test(text)&&text.startsWith(prefix)&&
      !stars.some(name=>text.startsWith(name)&&!prefix.startsWith(name))
  }
  return result
}

export function latexCompletions(S,enabled,path){
  return [
    EditorView.updateListener.of(update=>{
      for(const tr of update.transactions)remember(tr.annotation(pickedCompletion))
    }),
    Prec.highest(keymap.of([{key:'Tab',run:acceptCompletion},{key:'Enter',run:acceptCompletion}])),
    Prec.high(keymap.of([{key:'Alt-Space',run:startCompletion}])),
    autocompletion({override:[context=>suggestions(context,S,path)],activateOnTyping:enabled,
      activateOnCompletion:item=>!!item.follow,icons:false,interactionDelay:0,
      tooltipClass:()=>'latex-suggestions',activateOnTypingDelay:55})
  ]
}
