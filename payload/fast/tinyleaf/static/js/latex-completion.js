import {commands,classes,packages,environments} from './latex-data.js?v=1'
import {snippet,acceptCompletion,autocompletion} from '/vendor/cm-autocomplete.js'
import {Prec} from '/vendor/cm-state.js'
import {keymap} from '/vendor/cm-view.js'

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
function option(signature,detail,boost=0){
  const label='\\'+signature
  const item={label,detail,boost}
  if(/[{\[|]/.test(signature)){
    item.follow=follow.test(label)
    const apply=snippet(template(label))
    item.apply=(view,completion,from,to)=>{
      const head=label.search(/[{\[|]/)
      if(view.state.sliceDoc(to,to+1)===label[head]){
        view.dispatch({changes:{from,to,insert:label.slice(0,head)},selection:{anchor:from+head+1},userEvent:'input.complete'})
      }else apply(view,completion,from,to)
    }
  }
  return item
}
const base=[...new Set([...core,...commands])].map((s,i)=>option(s,types.get(s.split('{')[0])||'cmd',i<core.length?(i<14?Math.max(6,18-i):1):0))
const packageList=[...new Set([...Object.keys(extras),...packages])].map(label=>({label,detail:'pkg'}))
const classList=classes.map(label=>({label,detail:'class'}))
const styles=words('plain unsrt alpha abbrv acm apalike ieeetr siam IEEEtran plainnat abbrvnat unsrtnat ACM-Reference-Format').map(label=>({label,detail:'bst'}))
function environment(name,partial){
  const text=expansion(name)
  const apply=snippet(partial?text.slice(7):text)
  return {label:partial?name:'\\begin{'+name+'} …',detail:'env',boost:1,apply(view,item,from,to){
    if(partial&&view.state.sliceDoc(to,to+1)==='}')to++
    const after=view.state.sliceDoc(to,to+512).trimStart()
    if(after.startsWith('\\end{'+name+'}')){
      view.dispatch({changes:{from,to,insert:(partial?'':'\\begin{')+name+'}'},userEvent:'input.complete'})
    }else apply(view,item,from,to)
  }}
}
const blocks=envs.map(name=>environment(name,false))
const names=envs.map(name=>environment(name,true))
function suggestions(context,S){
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
    if(['usepackage','RequirePackage'].includes(kind))return result(packageList)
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
  // Avoid duplicate symbols and defer starred variants until their base
  // command is typed. Keep commands with different argument signatures.
  const options=base.filter(item=>{
    if(item.label==='\\vdots'&&symbols.packages?.includes('newtxmath'))return false
    const star=item.label.indexOf('*')
    return star<0||cmd?.[0].length>=star
  })
  for(const name of symbols.packages||[]){
    if(Object.hasOwn(extras,name))for(const s of words(extras[name]))options.push(option(s,name+'-cmd',s==='vdots'?9:2))
  }
  for(const d of definitions){
    if(!d.environment)options.push(option(d.name+(d.optional?'[]':'')+'{}'.repeat(d.args),'doc-cmd',6))
  }
  options.push(...blocks,...customEnvs.map(e=>environment(e.name,false)))
  return {from:cmd?pos-cmd[0].length:pos,options}
}

export function latexCompletions(S,enabled){
  return [
    Prec.highest(keymap.of([{key:'Tab',run:acceptCompletion}])),
    autocompletion({override:[context=>suggestions(context,S)],activateOnTyping:enabled,
      activateOnCompletion:item=>!!item.follow,icons:false,interactionDelay:0,
      tooltipClass:()=>'latex-suggestions',activateOnTypingDelay:55})
  ]
}
