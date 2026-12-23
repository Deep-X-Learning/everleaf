import {sourceSearch} from './source-search.js?v=1'
import {messages} from './compile-output.js?v=outputs3'
import {editPath,reviewPath,eyePath} from './reader-icons.js?v=viewdetail1'
import {readerBuild} from './reader-build.js?v=preview13'
import {navigation,sourcePosition,sourceLine,clickedText} from './pdf-navigation.js?v=sync28'
import {divider} from './desk-split.js?v=track3'
import {renderOutline,splitPanels} from './reader-tree.js?v=tree1'
import {applyAppearance} from './reader-appearance.js?v=read3'
import {spellExtensions} from './reader-spell.js?v=read3'
import {readerSettings} from './reader-settings.js?v=bib20'
import {readerMenus} from './reader-menus.js?v=read3'
import {EditorView,Decoration,lineNumbers,highlightActiveLine,keymap,drawSelection} from '/vendor/cm-view.js'
import {EditorState,Compartment} from '/vendor/cm-state.js'
import {syntaxHighlighting,HighlightStyle,foldGutter} from '/vendor/cm-language.js'
import {tags} from '/vendor/lezer-highlight.js'
import {latexLanguage} from '/vendor/cm-lang-latex.js'
import {openSearchPanel,closeSearchPanel,searchKeymap} from '/vendor/cm-search.js'
import {pdfLinks} from './pdf-links.js?v=linknav2'
const $=s=>document.querySelector(s)
const zh=document.documentElement.lang==='zh'
const loading=$('#loading-overlay')
function progress(value){loading?.style.setProperty('--progress',value+'%')}
$('#reader-home').ariaLabel=zh?'返回项目列表':'Back to your projects'
const t=(en,cn)=>zh?cn:en
document.documentElement.lang=zh?'zh':'en'
const token=location.hash.slice(1),preview=$('#preview'),message=$('#message'),popup=$('#popup')
const lifecycle=new AbortController()
let build
let stopped=false,timer,pdf,current=1,selected='',generation=0,observer,noticeTimer
function stop(){
  if(stopped)return
  stopped=true;lifecycle.abort();clearAsset()
  clearInterval(timer)
  clearTimeout(noticeTimer)
  generation++;files=[];pages=[];blob=null;selected=""
  observer?.disconnect()
  if(nativeURL)URL.revokeObjectURL(nativeURL)
  pdf?.destroy()
  editor.destroy()
  document.title='Everleaf'
  document.body.replaceChildren(message)
  message.hidden=false
  message.textContent=t('Link unavailable. Ask the project owner for a new link.','链接已失效或无法访问，请向项目所有者索取新链接。')
}
async function read(kind,file,params={},signal=lifecycle.signal){
  if(stopped)throw Error()
  const r=await fetch('/view/read',{signal,method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,token,kind,file})})
  if(stopped||(!r.ok&&kind!=='reader-build'))throw Error()
  return r
}
let checking=false
async function check(){
  if(stopped||checking)return
  checking=true
  try{await read('status')}catch{stop()}finally{checking=false}
}
window.onhashchange=()=>location.reload()
window.onpageshow=e=>{if(e.persisted)location.reload()}
const paths={
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6',
 spell:'M3 15 8 3l5 12M5 11h6M12 18l3 3 7-8',
 pdf:'M6 2h15v15H6zM2 6v15h15M9 8v5m0-5h2v2H9m5-2v5m0-5h2v5h-2m5-5h-1v5m0-3h1',
 brush:'M10 14L19 3q3-2 2 2L12 16zM9 15c-6-1-3 5-7 6 8 1 10-3 7-6z',
 external:'M10 4H3v17h17v-8M14 3h7v7M21 3 10 14',
 pencil:editPath,
 review:reviewPath,

 settings:'M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 
 image:'M3 3h18v18H3z M6 17l4-5 3 3 2-3 4 5z',
 doc:'M5 2h9l5 5v15H5z M14 2v6h5M9 13h6m-6 4h6',
 find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 eye:eyePath,
 down:'M7 9l5 5 5-5',up:'M7 15l5-5 5 5',right:'M9 7l5 5-5 5',
 close:'M7 7l10 10M17 7L7 17',sort:'M3 6h17M3 11h12M3 16h7',
 layout:'M3 3h18v18H3z M11 3v18m0-12h10',minus:'M6 12h12',plus:'M6 12h12M12 6v12',
 download:'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
 share:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20q0-10 14-4l1 4zM19 8v6m-3-3h6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2m0 3v.2',
 book:'M4 5l13-3v15L4 19zM4 5v16h17V6M9 5v12'
}
function node(parent,tag,text=''){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function icon(b,key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d',paths[key]);svg.append(path);b.append(svg);return svg
}
function button(parent,label,run,key,show=!key){
 const b=node(parent,'button')
 b.title=b.ariaLabel=label
 if(key)icon(b,key)
 if(show)node(b,'span',label).className='name'
 b.onclick=()=>{popup.hidden=true;run(b)}
 return b
}
function notice(text){
 if(stopped)return
 clearTimeout(noticeTimer)
 $('#notice').hidden=false;$('#notice').textContent=text
 noticeTimer=setTimeout(()=>$('#notice').hidden=true,3000)
}
function menu(anchor,rows){
 popup.classList.remove('viewer-modes')
 popup.replaceChildren()
 for(const [label,action,selected] of rows)button(popup,label,action).classList.toggle('on',!!selected)
 const rect=anchor.getBoundingClientRect()
 popup.hidden=false
 popup.style.left=Math.max(2,Math.min(rect.left,innerWidth-popup.offsetWidth-4))+'px'
 popup.style.top=Math.max(2,Math.min(rect.bottom+2,innerHeight-popup.offsetHeight-4))+'px'
 popup.querySelector('button')?.focus()
}
document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target)&&!e.target.closest("#viewing"))popup.hidden=true})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.hidden){
 popup.hidden=true
 if(popup.classList.contains('viewer-modes'))viewing.focus()
}})
const proseSlot = new Compartment();
let proseOn = false;
function proseExtension() {
  if (!proseOn) return [];
  return [EditorView.editorAttributes.of({class:"prose"}),
    EditorView.decorations.compute(["doc","selection"],state=>{
      const ranges=[];
      const pattern=/\\(section|subsection|subsubsection|paragraph|subparagraph|textbf|textit|emph|underline|texttt|textsc|title|cite|citet|citep|autocite|parencite)\*?\{([^{}%\n]+)\}/g;
      for(const m of state.doc.toString().matchAll(pattern)){
        const from=m.index, end=from+m[0].length;
        const line=state.doc.lineAt(from);
        if (line.text.trimStart().startsWith("%") || state.selection.ranges.some(r=>r.from<=line.to && r.to>=line.from)) continue;
        const start=end-1-m[2].length;
        ranges.push(Decoration.replace({}).range(from,start),
          Decoration.mark({class:"tex-"+(m[1].includes("cite")?"citation":m[1])}).range(start,end-1),
          Decoration.replace({}).range(end-1,end));
      }
      return Decoration.set(ranges,true);
    })];
}
const prefSlot=new Compartment()
let prefs={},temporary='',nativeURL='',keyTicket=0
const native=node($('#pdf'),'iframe')
native.hidden=true;native.title='PDF'
function applyViewer(){
 const browser=prefs.viewer==='browser'&&blob
 if(nativeURL){URL.revokeObjectURL(nativeURL);nativeURL=''}
 native.hidden=!browser
 if(browser)native.src=nativeURL=URL.createObjectURL(blob)
 else native.removeAttribute('src')
 preview.hidden=$('#paging').hidden=$('#zoom').hidden=!!browser
}
async function applyPreferences(values,key){
 prefs=values
 if(key==='lang')return location.reload()
 if(!key||key==='viewer')applyViewer()
 if(!prefs.tabs){tabs.clear();if(selected)tabs.add(selected)}
 if(!prefs.preview||!prefs.tabs)temporary=''
 drawTree()
 const ticket=++keyTicket
 const extensions=[drawSelection({cursorBlinkRate:prefs.steady?0:1200})]
 extensions.push(...applyAppearance({prefs,editor,EditorView,HighlightStyle,syntaxHighlighting,tags}))
 extensions.push(...spellExtensions({prefs,EditorView,Decoration,zh}))
 if(prefs.check){
 
    extensions.push(EditorView.decorations.compute(['doc'],state=>{
      const braces=[],env=[],warnings=[];
      const warn=([from,to])=>warnings.push(Decoration.mark({class:'syntax-warn',attributes:{title:zh?'括号或环境未配对':'Unmatched brace or environment'}}).range(from,to));
      const tokens=/\\begin\{(verbatim\*?|lstlisting|minted)\}[\s\S]*?\\end\{\1\}|%[^\n]*|\\verb\*?([^\s])([^\n]*?)\2|\\(begin|end)\{([^{}\n]+)\}|\\.|[{}]/g;
      for(const m of state.doc.toString().matchAll(tokens)){
        const range=[m.index,m.index+m[0].length,m[5]];
        if(m[4]==='begin')env.push(range);
        else if(m[4]==='end'){if(env.at(-1)?.[2]===m[5])env.pop();else warn(range)}
        else if(m[0]==='{')braces.push(range);
        else if(m[0]==='}'&&!braces.pop())warn(range);
      }
      [...braces,...env].forEach(warn);
      return Decoration.set(warnings,true);
    }));
  }

 if(prefs.keymap!=='none'){
  try{extensions.push(prefs.keymap==='vim'?(await import('./keymaps/vim.js')).vim():(await import('./keymaps/emacs.js')).emacs())}
  catch{notice(t('Keybindings unavailable','无法加载按键绑定'))}
 }
 if(ticket===keyTicket&&!stopped)editor.dispatch({effects:prefSlot.reconfigure(extensions)})
}
const editor=new EditorView({parent:$('#code'),extensions:[
 prefSlot.of([]),EditorState.transactionFilter.of(tr=>tr.docChanged?[]:tr),EditorState.readOnly.of(true),EditorView.editable.of(false),EditorView.contentAttributes.of({tabindex:'0'}),
 lineNumbers(),foldGutter(),highlightActiveLine(),EditorView.lineWrapping,proseSlot.of([]),
 typeof latexLanguage==='function'?latexLanguage():latexLanguage,
 sourceSearch(t,query=>{
  if($('aside').hidden||$('aside').classList.contains('collapsed')||$('#searchPane').hidden)sidebar(true)
  input.value=query.search
  input.focus()
  searchFiles()
 }),
 keymap.of(searchKeymap)
]})
const tabs=new Set()
let files=[],descending=false,byType=false,assetURL='',assetBlob,sourceId=0,sourceReady=false
const isAsset=file=>/\.(png|jpe?g|pdf)$/i.test(file)
const fileIcon=file=>isAsset(file)?'image':/\.bib$/i.test(file)?'book':'doc'
function compareFiles(a,b){
 const left=a.split('/'),right=b.split('/')
 for(let i=0;i<Math.min(left.length,right.length);i++){
  const folder=i<left.length-1
  if(folder!==(i<right.length-1))return folder?-1:1
  if(left[i]===right[i])continue
  const type=byType&&!folder?left[i].split('.').pop().localeCompare(right[i].split('.').pop()):0
  return (descending?-1:1)*(type||left[i].localeCompare(right[i],undefined,{numeric:true}))
 }
 return 0
}
const asset=node($('#editor-container'),'div')
asset.id='reader-asset';asset.hidden=true
function clearAsset(){
 if(assetURL)URL.revokeObjectURL(assetURL)
 assetURL='';assetBlob=null;asset.replaceChildren()
}
async function openAsset(file,id){
 const data=await(await read('asset',file)).blob()
 if(stopped||id!==sourceId)return
 assetBlob=data
 button(asset,t('Download','下载'),()=>save(data,file.split('/').pop()),'download',true).className='asset-download' 
 if(data.type!=='application/pdf'){
  const img=node(asset,'img');img.alt=file;img.src=assetURL=URL.createObjectURL(data)
  return
 }
 const lib=await import('/vendor/pdfjs.js')
 lib.GlobalWorkerOptions.workerSrc='/vendor/pdfjs-worker.js'
 const doc=await lib.getDocument({data:await data.arrayBuffer(),isEvalSupported:false}).promise
 try{
  const page=await doc.getPage(1)
  if(stopped||id!==sourceId)return
  const bounds=page.getViewport({scale:1})
  const viewport=page.getViewport({scale:Math.min(3,2400/Math.max(bounds.width,bounds.height))})
  const canvas=node(asset,'canvas');canvas.width=viewport.width;canvas.height=viewport.height
  await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
 }finally{doc.destroy()}
}
function drawTree(){
 const tree=$('#tree'),opened=new Set([...tree.querySelectorAll('details[open]')].map(d=>d.title))
 tree.replaceChildren()
 const folders=new Map([['',tree]])
 for(const file of [...files].sort(compareFiles)){
  const parts=file.split('/'),name=parts.pop()
  let dir='',parent=tree
  for(const part of parts){
   dir+=part+'/'
   if(!folders.has(dir)){
    const d=node(parent,'details');d.title=dir;d.open=file===selected||opened.has(dir)
    const summary=node(d,'summary');icon(summary,'right');node(summary,'span',part).className='name';folders.set(dir,d)
   }
   parent=folders.get(dir)
   if(file===selected&&dir)parent.open=true
  }
  const b=button(parent,name,()=>source(file,true),fileIcon(file),true)
  b.title=file;b.classList.toggle('on',file===selected)
 }
 $('#tabs').replaceChildren()
 for(const file of tabs){
  const b=button($('#tabs'),file.split('/').pop(),()=>source(file),fileIcon(file),true)
  b.title=file;b.classList.toggle('on',file===selected)
  b.classList.toggle('temporary',temporary===file)
  if(tabs.size>1){
   const close=icon(b,'close')
   close.onclick=e=>{e.stopPropagation();tabs.delete(file);if(file===selected)source([...tabs].at(-1));else drawTree()}
  }
 }
}
function jump(pos,head=pos){
 editor.dispatch({selection:{anchor:pos,head},effects:EditorView.scrollIntoView(pos,{y:'center'})})
 editor.focus()
 if(innerWidth<=850){$('aside').hidden=true;fileTab.classList.remove('on');searchTab.classList.remove('on')}
}
editor.dom.addEventListener('pointerdown',()=>{if(temporary===selected){temporary='';drawTree()}})
async function source(file,fromTree=false){
 if(!file||stopped)return
 if(!prefs.tabs)tabs.clear()
 if(fromTree&&prefs.preview&&prefs.tabs&&!tabs.has(file)){
  tabs.delete(temporary);temporary=file
 }else if(temporary===file)temporary=''
 const id=++sourceId
 sourceReady=false
 findButton.disabled=true
 clearAsset()
 asset.scrollTop=0
 asset.hidden=!isAsset(file);$('#code').hidden=!asset.hidden
 const outlineToggle=$('#outlineHead button')
 if(outlineToggle){
  const folded=!asset.hidden||$('#outline').hidden
  outlineToggle.disabled=!asset.hidden
  outlineToggle.setAttribute('aria-expanded',String(!folded))
  outlineToggle.querySelector('path').setAttribute('d',paths[folded?'right':'down'])
 }
 selected=file;tabs.add(file);drawTree()
 if(innerWidth<=850){$('aside').hidden=true;fileTab.classList.remove('on');searchTab.classList.remove('on')}
 $('#outline').replaceChildren()
 closeSearchPanel(editor)
 editor.dispatch({filter:false,changes:{from:0,to:editor.state.doc.length,insert:''}})
 try{
  if(isAsset(file))return await openAsset(file,id)
  const text=await (await read('source',file)).text()
  if(stopped||id!==sourceId)return
  editor.dispatch({filter:false,changes:{from:0,to:editor.state.doc.length,insert:text},selection:{anchor:0}})
  sourceReady=true
  findButton.disabled=false
  editor.scrollDOM.scrollTop=0
  renderOutline($('#outline'),editor.state.doc.toString(),{button,jump,node,t})
  editor.requestMeasure()
  return true
 }catch{
  if(stopped||id!==sourceId)return
  $('#code').hidden=true;asset.hidden=false
  asset.querySelector('canvas')?.remove()
  node(asset,'p',t('File unavailable','文件暂不可用')).setAttribute('role','status')
  button(asset,t('Retry','重试'),()=>source(file))
  check()
 }
}
function sidebar(search){
 if($('aside').classList.contains('collapsed')){$('aside').classList.remove('collapsed');$('aside').hidden=true}
 const aside=$('aside')
 if($('main').dataset.layout==='pdf'){layout('split');aside.hidden=true}
 aside.hidden=!aside.hidden&&$('#filesPane').hidden===search
 $('#filesPane').hidden=search;$('#searchPane').hidden=!search
 fileTab.classList.toggle('on',!aside.hidden&&!search)
 searchTab.classList.toggle('on',!aside.hidden&&search)
 if(search&&!aside.hidden)$('#searchPane input').focus()
}
const fileTab=button($('#rail'),t('File tree','文件树'),()=>sidebar(false),'doc')
const searchTab=button($('#rail'),t('Search','搜索'),()=>sidebar(true),'find')
fileTab.className='on'
const input=$('#searchPane input')
input.placeholder=t('Search all project files','搜索项目文件')
let searching
const results=$('#results')
function resetSearch(){
 searching?.abort()
 searching=null
 results.replaceChildren()
 results.removeAttribute('aria-busy')
}
input.oninput=resetSearch
lifecycle.signal.addEventListener('abort',resetSearch,{once:true})
input.onkeydown=e=>{
 if(e.isComposing)return
 if(e.key==='Escape'){input.value='';resetSearch();return}
 if(e.key==='Enter')searchFiles()
}
async function searchFiles(){
 resetSearch()
 if(!input.value.trim())return
 const query=new RegExp(input.value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu')
 const job=searching=new AbortController()
 results.setAttribute('aria-busy','true')
 let count=0,incomplete=false
 try{
  for(const file of files){
   if(isAsset(file))continue
   let text
   try{
    text=await(await read('source',file,{},job.signal)).text()
   }catch{
    if(job.signal.aborted||stopped)return
    if(!incomplete){
     incomplete=true
     node(results,'small',t('Search incomplete. Press Enter to retry.','搜索未完成，请按回车重试。'))
     await check()
    }
    if(job.signal.aborted||stopped)return
    continue
   }
   if(job.signal.aborted||stopped)return
   for(const [line,value] of text.split(/\r?\n/).entries()){
    const hit=query.exec(value)
    if(!hit)continue
    const column=hit.index,matched=hit[0]
    if(++count>500){node(results,'small',t('Showing the first 500 matches','仅显示前 500 条结果'));return}
    button(results,file+': '+(line+1),async()=>{
     if(!await source(file)||selected!==file||job.signal.aborted)return
     const target=editor.state.doc.lines>line?editor.state.doc.line(line+1):null
     if(!target||!target.text.startsWith(matched,column))return notice(t('Search result changed. Search again.','搜索结果已变化，请重新搜索。'))
     jump(target.from+column,target.from+column+matched.length)
    })
   }
  }
  if(!count&&!incomplete)results.textContent=t('No matches','无匹配结果')
 }catch{
  if(!job.signal.aborted&&!stopped){
   node(results,'small',t('Search incomplete. Press Enter to retry.','搜索未完成，请按回车重试。'))
   check()
  }
 }finally{if(searching===job)results.removeAttribute('aria-busy')}
}
splitPanels($('#filesPane'),t('Resize file tree','调整文件树高度'))
for(const [id,label] of [['tree',t('File tree','文件树')],['outline',t('File outline','文件大纲')]]){
 const panel=$('#'+id)
 const toggle=button($('#'+id+'Head'),label,b=>{
  panel.hidden=!panel.hidden
  toggle.setAttribute('aria-expanded',String(!panel.hidden))
  b.querySelector('path').setAttribute('d',paths[panel.hidden?'right':'down'])
 } ,'down',true)
 toggle.setAttribute('aria-expanded','true')
}
function sortFiles(type){
 descending=type===byType?!descending:false
 byType=type;drawTree()
}
button($('#treeHead'),t('Sort by','排序方式'),b=>menu(b,[
 [t('Name','名称')+(!byType?(descending?' ↑':' ↓'):''),()=>sortFiles(false),!byType],
 [t('File type','文件类型')+(byType?(descending?' ↑':' ↓'):''),()=>sortFiles(true),byType]
]),'sort')
function mode(visual){
 proseOn=visual;editor.dispatch({effects:proseSlot.reconfigure(proseExtension())})
 code.classList.toggle('on',!visual);formatted.classList.toggle('on',visual)
}
const code=button($('#toggle'),t('Code','源码'),()=>mode(false))
const formatted=button($('#toggle'),t('Visual','可视化'),()=>mode(true))
code.className='on'
const viewing=button($('#format'),t('Viewing','只读'),b=>{
 menu(b,[
  [t('Editing','编辑'),()=>{}],
  [t('Reviewing','审阅'),()=>{}],
  [t('Viewing','只读'),()=>{},true]
 ])
 popup.classList.add('viewer-modes')
 const hints=[t('Edit content directly','直接编辑内容'),t('Edits become suggestions','修改将作为建议提交'),t('Can view content','可以查看内容')]
 for(const [i,row] of [...popup.children].entries()){
  row.disabled=i!==2
  row.setAttribute('aria-pressed',String(i===2))
  row.prepend(icon(row,['pencil','review','eye'][i]))
  node(row.querySelector('span'),'small',hints[i])
 }
 popup.lastChild.focus()
 popup.style.left=Math.max(4,b.getBoundingClientRect().right-popup.offsetWidth)+'px'
 popup.style.top=Math.max(2,Math.min(innerHeight-popup.offsetHeight-4,b.getBoundingClientRect().bottom))+'px'
},'eye',true)
new MutationObserver(()=>viewing.setAttribute('aria-expanded',String(!popup.hidden&&popup.classList.contains('viewer-modes')))).observe(popup,{attributes:true})
viewing.id='viewing';icon(viewing,'down')
viewing.addEventListener('click',e=>{
 if(!popup.hidden&&popup.classList.contains('viewer-modes')){
  popup.hidden=true
  e.stopImmediatePropagation()
 }
},true)
const find=()=>openSearchPanel(editor)
const findButton=button($('#format'),t('Find in source','搜索源码'),find,'find')
findButton.disabled=true
let pages=[],zoom=0,blob,TextLayer
const pageInput=$('#pdf-page-input')
const prev=button($('#paging'),t('Previous page','上一页'),()=>go(current-1),'up')
const next=button($('#paging'),t('Next page','下一页'),()=>go(current+1),'down')
$('#paging').prepend(prev,next)
function update(n){
 current=n
 if(document.activeElement!==pageInput)pageInput.value=n
 prev.disabled=n<=1;next.disabled=n>=pages.length
}
function go(n){
 const page=preview.children[n-1]
 if(page){update(n);preview.scrollTop=page.offsetTop-12}
 else pageInput.value=current
}
pageInput.onchange=()=>go(Number(pageInput.value))
pageInput.onkeydown=e=>{if(e.key==='Enter')pageInput.blur()}
preview.onscroll=()=>{
 const mid=preview.scrollTop+preview.clientHeight/2
 let n=1
 for(const el of preview.children){if(el.offsetTop>mid)break;n++}
 update(Math.max(1,n-1))
}
function drawPDF(){
 if(!pages.length||!preview.clientWidth||stopped)return
 const gen=++generation,anchor=current
 const scale=zoom||Math.max(.1,(preview.clientWidth-30)/pages[0].getViewport({scale:1}).width)
 percent.querySelector('span').textContent=Math.round(scale*100)+'%'
 observer?.disconnect()
 for(const canvas of preview.querySelectorAll('canvas'))canvas.task?.cancel()
 preview.replaceChildren()
 observer=new IntersectionObserver(batch=>{
  for(const entry of batch){
   const canvas=entry.target.firstChild
   if(entry.isIntersecting)canvas.paint()
   else if(canvas.task){canvas.task.cancel();canvas.task=null;canvas.width=canvas.height=0}
  }
 },{root:preview,rootMargin:'400px'})
 const links=pdfLinks(pdf,pages,preview,()=>gen===generation&&!stopped,()=>notice(t('Destination unavailable','跳转目标不可用')))
 for(const page of pages){
  const wrapper=node(preview,'div'),canvas=node(wrapper,'canvas')
  wrapper.className='page'
  const viewport=page.getViewport({scale})
  wrapper.style.width=viewport.width+'px';wrapper.style.height=viewport.height+'px'
  canvas.dataset.scale=scale
  canvas.paint=()=>{
   if(canvas.task||gen!==generation||stopped)return
   const vp=page.getViewport({scale:scale*Math.min(2,3000/Math.max(viewport.width,viewport.height))})
   canvas.width=vp.width;canvas.height=vp.height
   canvas.task=page.render({canvasContext:canvas.getContext('2d'),viewport:vp})
   canvas.task.promise.catch(e=>{if(e.name!=='RenderingCancelledException')notice(t('PDF render failed','PDF 渲染失败'))})
   links.add(page,viewport,wrapper)
   if(!wrapper.querySelector('.pdf-text-layer')){
    const text=node(wrapper,'div')
    text.className='pdf-text-layer'
    text.style.setProperty('--scale-factor',scale)
    const layer=new TextLayer({textContentSource:page.streamTextContent(),container:text,viewport})
    layer.render().catch(()=>text.remove())
   }
  }
  observer.observe(wrapper)
 }
 go(Math.min(anchor,pages.length))
}
new ResizeObserver(drawPDF).observe(preview)
function resize(delta){zoom=Math.min(4,Math.max(.2,parseInt(percent.textContent)/100+delta));drawPDF()}
button($('#zoom'),t('Zoom out','缩小'),()=>resize(-.1),'minus')
button($('#zoom'),t('Zoom in','放大'),()=>resize(.1),'plus')
const percent=button($('#zoom'),'100%',b=>menu(b,[0,.5,.75,1,1.25,1.5,2].map(z=>[z?z*100+'%':t('Fit width','适合宽度'),()=>{zoom=z;drawPDF()},z===zoom])))
icon(percent,'down')
function emptyPreview(text){
 preview.textContent=text
 $('#pages').textContent='/ 0'
 pageInput.value='0'
 pageInput.disabled=prev.disabled=next.disabled=true
}
async function loadPDF(result){
 if(!result&&refresh.disabled)return
 refresh.disabled=true
 refresh.setAttribute('aria-busy','true')
 preview.setAttribute('aria-busy','true')
 try{
  const r=result?new Response(result):await read('pdf')
  if(r.status===204){
   generation++;observer?.disconnect();pdf?.destroy();pdf=null
   pages=[];blob=null;applyViewer()
   return emptyPreview(t('No compiled PDF yet.','项目尚未生成 PDF。'))
  }
  const lib=await import('/vendor/pdfjs.js')
  lib.GlobalWorkerOptions.workerSrc='/vendor/pdfjs-worker.js'
  TextLayer=lib.TextLayer
  const data=await r.blob()
  const doc=await lib.getDocument({data:await data.arrayBuffer(),isEvalSupported:false}).promise
  const loaded=await Promise.all(Array.from({length:doc.numPages},(_,i)=>doc.getPage(i+1)))
  if(stopped)return doc.destroy()
  generation++;observer?.disconnect();pdf?.destroy();pdf=doc;pages=loaded;blob=data;applyViewer()
  pageInput.disabled=false
  $('#pages').textContent='/ '+pdf.numPages
  drawPDF()
 }catch(err){
  if(result)throw err
  if(stopped)return
  emptyPreview(t('PDF unavailable','PDF 暂不可用'))
  check()
 }
 finally{
  refresh.disabled=false;download.disabled=!blob
  refresh.removeAttribute('aria-busy')
  preview.removeAttribute('aria-busy')
 }
}
function save(data,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(data);link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
const refresh=button($('#actions'),t('Recompile','重新编译'),()=>loadPDF())
refresh.className='green'
const download=button($('#actions'),t('Download PDF','下载 PDF'),()=>save(blob,document.title+'.pdf'),'download')
download.disabled=true
function layout(key){
 $('#pdf').classList.remove('collapsed')
 $('main').dataset.layout=key
 if(key==='pdf'||innerWidth<=850){$('aside').hidden=true;fileTab.classList.remove('on');searchTab.classList.remove('on')}
 if(key==='split'&&innerWidth<=850)$('main').dataset.layout='code'
 editor.requestMeasure()
}
const layouts=()=>[
 ...(innerWidth>850?[[t('Split view','分栏视图'),()=>layout('split')]]:[]),
 [t('Editor only','仅编辑器'),()=>layout('code')],
 [t('PDF only','仅 PDF'),()=>layout('pdf')]
]
const fileMenu=()=>[
 ...(blob?[[t('Download as PDF','下载 PDF'),()=>download.click()]]:[]),
 ...(selected&&(sourceReady||assetBlob)?[[t('Download current file','下载当前文件'),()=>save(assetBlob||new Blob([editor.state.doc.toString()]),selected.split('/').pop())]]:[]),
 [t('Refresh project','刷新项目'),()=>location.reload()]
]
const help=()=>notice(t('View only. Contact the project owner to request edit access.','当前为只读模式，如需编辑请联系项目所有者。'))
button($('#menus'),t('View','视图'),b=>menu(b,layouts()))
button($('#menus'),t('Help','帮助'),help)
button($('#rail'),t('Help','帮助'),help,'help').style.marginTop='auto'
button($('#tools'),t('Layout','布局'),b=>menu(b,layouts()),'layout',true)
button($('#tools'),t('Share','分享'),b=>menu(b,[[t('Copy sharing link','复制分享链接'),async()=>{
 try{await navigator.clipboard.writeText(location.href);notice(t('Link copied','链接已复制'))}
 catch{notice(t('Copy the URL from the address bar','请从地址栏复制链接'))}
}]]),'share',true).className='green'
$('#title').onclick=()=>menu($('#title'),fileMenu())
icon($('#title'),'down')
divider($('#resize-sidebar'),$('aside'),w=>$('aside').style.setProperty('--side-width',w+'px'),closed=>{
 fileTab.classList.toggle('on',!closed&&!$('#filesPane').hidden)
 searchTab.classList.toggle('on',!closed&&!$('#searchPane').hidden)
})
divider($('#resize-pdf'),$('#pdf'),w=>$('#pdf').style.setProperty('--pdf-flex','0 1 '+w+'px'))
const arrows=node($('#resize-pdf'),'div')
  arrows.title=''
arrows.className='desk-arrows'
arrows.onmousedown=e=>e.preventDefault()
let requestId=0
navigation(arrows,()=>locate(true),()=>locate(false))
function fromPDF(e){
 if(e.target.closest('.page')&&!e.target.closest('a,.pdf-link')){
  e.preventDefault()
  locate(false,e)
 }
}
preview.addEventListener('dblclick',e=>{if(!e.ctrlKey&&!e.metaKey)fromPDF(e)})
preview.addEventListener('click',e=>{if((e.ctrlKey||e.metaKey)&&e.detail<=1)fromPDF(e)})
editor.dom.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  if(innerWidth<=850)layout('pdf')
  else if(!preview.clientWidth)layout('split')
  requestAnimationFrame(()=>locate(true))
 }
},true)

try{
 progress(40)
 const data=await(await read('list')).json()
 progress(65)
 files=data.files
 build=readerBuild({button:refresh,t,notice,signal:lifecycle.signal,active:()=>!stopped,
  onLog:lines=>messages(lines,data.main,files),
  jump:async(file,line)=>{
   if(innerWidth<=850||!$('#editor').clientWidth)layout(innerWidth<=850?'code':'split')
   if(await source(file)&&selected===file&&line>0&&line<=editor.state.doc.lines)jump(editor.state.doc.line(line).from)
  },
  scope:'guest',settings:()=>settings('compiler'),request:params=>read('reader-build',params.file,params),display:loadPDF})
 const settings=readerSettings({build,t,node,icon,button,files:data,read,openFile:async(file,line)=>{layout('code');if(await source(file)&&selected===file&&line>0&&line<=editor.state.doc.lines)jump(editor.state.doc.line(line).from)},apply:applyPreferences})
 button($('#rail'),t('Settings','设置'),settings,'settings').id='btn-settings'
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(!stopped)applyPreferences(prefs)})
 readerMenus({node,button,icon,t,editor,find,files:()=>files.filter(f=>!isAsset(f)),current:()=>sourceReady?selected:null,downloadRows:()=>fileMenu().slice(0,-1),settings})
 $('strong').textContent=data.title
 document.title=data.title+' - Everleaf'
 $('header').hidden=$('main').hidden=false;message.hidden=true
 $('aside').hidden=innerWidth<=850
 timer=setInterval(check,5000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!stopped)check()})
 build.restore()
 const initial=source(data.main||files[0])
 if(data.main)loadPDF().then(build.ready)
 else emptyPreview(t('No main TeX file.','没有主 TeX 文件。'))
 await initial
 if(!stopped&&loading){
  progress(100)
  loading.classList.add('hidden')
  setTimeout(()=>loading.remove(),200)
 }
}catch{stop()}

function pdfPoint(event){
 const rect=preview.getBoundingClientRect()
 let x=rect.left+rect.width/2,y=rect.top+rect.height/2
 const selection=getSelection()
 if(event){x=event.clientX;y=event.clientY}
 else if(selection.rangeCount&&!selection.isCollapsed&&preview.contains(selection.anchorNode)){
  const box=Array.from(selection.getRangeAt(0).getClientRects()).find(r=>r.width&&r.height&&r.bottom>rect.top&&r.top<rect.bottom)
  if(box){x=box.left+box.width/2;y=box.top+box.height/2}
 }
 const page=document.elementFromPoint(x,y)?.closest('.page')||preview.children[current-1]
 const canvas=page.querySelector('canvas'),box=canvas.getBoundingClientRect()
 const scale=Number(canvas.dataset.scale)
 return {page:Array.from(preview.children).indexOf(page)+1,
   x:Math.max(0,Math.min(box.width,x-box.left))/scale,
   y:Math.max(0,Math.min(box.height,y-box.top))/scale}
}
async function locate(forward,event){
 const ticket=++requestId,doc=pdf,fileId=sourceId
 if(nativeURL)return notice(t('Choose Everleaf in PDF Viewer to use navigation.','请切换为 Everleaf 内置 PDF 查看器。'))
 try{
  if(!doc||!preview.children.length)throw Error()
  if(forward){
   if(!sourceReady||!selected.endsWith('.tex'))return notice(t('Open a .tex source file first.','请先打开 .tex 源文件。'))
   const line=sourceLine(editor)
   const result=await build.locate('forward',{file:selected,line},async()=> (await read('forward',selected,{line})).json())
   if(stopped||doc!==pdf||ticket!==requestId||fileId!==sourceId)return
   const page=preview.children[result.page-1],scale=Number(page.querySelector('canvas').dataset.scale)
   const y=result.y*scale,x=result.x*scale
   preview.scrollTop=page.offsetTop+y-preview.clientHeight/2
   if(page.offsetLeft+x>preview.scrollLeft+preview.clientWidth||page.offsetLeft+x<preview.scrollLeft)
    preview.scrollLeft=page.offsetLeft+x-preview.clientWidth/2
   const marker=node(page,'div')
   marker.className='reader-sync-mark'
   marker.style.top=y+'px'
   setTimeout(()=>marker.remove(),1300)
  }else{
   const text=clickedText(event)||(preview.contains(getSelection()?.anchorNode)?getSelection().toString().trim():'')
   const point=pdfPoint(event)
   const {file,line}=await build.locate('inverse',point,async()=> (await read('inverse',undefined,point)).json())
   if(stopped||doc!==pdf||ticket!==requestId||fileId!==sourceId||!files.includes(file))return
   if(innerWidth<=850||$('main').dataset.layout==='pdf')layout(innerWidth<=850?'code':'split')
   if((selected!==file||!sourceReady)&&!await source(file))return
   if(stopped||ticket!==requestId||selected!==file)return
   const pos=sourcePosition(editor.state.doc,line,text)
   jump(pos)
  }
 }catch{
  if(ticket===requestId)notice(t('No matching location in the compiled document.','在已编译的文档中未找到对应位置。'))
 }
}
