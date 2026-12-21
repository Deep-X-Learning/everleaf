// Estimate prose in the open buffer. Included files and macros are not expanded.
function countWords(source,path){
 if(/\.(tex|ltx)$/i.test(path)){
  source=source.replace(/\\%|%[^\n]*/g,' ')
   .replace(/^[\s\S]*?\\begin\{document\}/,'').split('\\end{document}')[0]
   .replace(/\\begin\{(equation\*?|align\*?|displaymath|verbatim)\}[\s\S]*?\\end\{\1\}/g,' ')
   .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)/g,' ')
   .replace(/\\(?:begin|end|label|ref|cite\w*|includegraphics|input|include|url|bibliography)(?:\[[^\]]*\])?\{[^{}]*\}/g,' ')
   .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g,' ')
 }
 if(!Intl.Segmenter)return source.match(/[\p{L}\p{N}]+/gu)?.length||0
 let count=0
 for(const part of new Intl.Segmenter(undefined,{granularity:'word'}).segment(source)){
  if(part.isWordLike)count++
 }
 return count
}

export function readerMenus({node,button,icon,t,editor,find,files,current,downloadRows,settings}){
 const nav=document.querySelector('#menus')
 const mac=/Mac|iPhone|iPad/.test(navigator.platform)
 const shortcut=mac?'⌘':'Ctrl+'
 const menu=node(document.body,'div'),sub=node(document.body,'div')
 for(const panel of [menu,sub]){
  panel.hidden=true
  panel.className='reader-menu'
  panel.setAttribute('role','menu')
 }
 let active,download
 function hideSub(){
  sub.hidden=true
  download?.setAttribute('aria-expanded','false')
 }
 function close(restore=false){
  hideSub()
  menu.hidden=true
  active?.setAttribute('aria-expanded','false')
  if(restore)active?.focus()
  active=download=null
 }
 function wordCount(){
  const dialog=node(document.body,'dialog')
  dialog.className='reader-count'
  const title=t('Word count','字数统计')
  dialog.setAttribute('aria-label',title)
  node(dialog,'h2',title)
  node(dialog,'p',current())
  const count=countWords(editor.state.doc.toString(),current()).toLocaleString()
  node(dialog,'div',t('Estimated words','估算字数')+' · '+count)
  button(dialog,t('Close','关闭'),()=>dialog.close()).className='green'
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
 }
 function inEditor(action){
  const main=document.querySelector('main')
  if(main.dataset.layout==='pdf'){
   main.dataset.layout='code'
   editor.requestMeasure()
  }
  action()
 }
 function selectAll(){
  editor.dispatch({selection:{anchor:0,head:editor.state.doc.length}})
  editor.focus()
 }
 function row(panel,label,action,key){
  const item=button(panel,label,()=>{close(true);action()})
  item.disabled=!action
  item.setAttribute('role','menuitem')
  item.tabIndex=-1
  item.removeAttribute('title')
  if(key)node(item,'kbd',shortcut+key)
  if(panel===menu)item.onpointerenter=hideSub
  return item
 }
 function place(panel,anchor){
  panel.hidden=false
  panel.setAttribute('aria-label',anchor.ariaLabel)
  const r=anchor.getBoundingClientRect()
  const left=panel===menu?r.left:menu.getBoundingClientRect().right-1
  const top=panel===menu?r.bottom+2:r.top-5
  panel.style.left=Math.max(4,Math.min(left,innerWidth-panel.offsetWidth-4))+'px'
  panel.style.top=Math.max(4,Math.min(top,innerHeight-panel.offsetHeight-4))+'px'
 }
 function showDownloads(focus){
  if(download.disabled)return
  if(sub.hidden){
   sub.replaceChildren()
   for(const [label,action] of downloadRows())row(sub,label,action)
   download.setAttribute('aria-expanded','true')
   place(sub,download)
  }
  if(focus)sub.querySelector('button:enabled')?.focus()
 }
 function open(anchor){
  const same=active===anchor
  close()
  if(same)return
  active=anchor
  active.setAttribute('aria-expanded','true')
  menu.replaceChildren()
  const hasSource=files().includes(current())
  if(anchor===file){
   row(menu,t('Make a copy','创建副本'))
   node(menu,'hr')
   row(menu,t('Show version history','显示版本历史记录'))
   row(menu,t('Word count','字数统计'),hasSource&&wordCount)
   node(menu,'hr')
   download=row(menu,t('Download','下载'))
   download.disabled=!downloadRows().length
   download.onclick=()=>showDownloads(true)
   download.onpointerenter=e=>{if(e.pointerType==='mouse')showDownloads(false)}
   download.setAttribute('aria-haspopup','menu')
   download.setAttribute('aria-expanded','false')
   icon(download,'right')
   node(menu,'hr')
   row(menu,t('Settings','设置'),settings)
  }else{
   row(menu,t('Undo','撤销'),null,'Z')
   row(menu,t('Redo','重做'),null,'Y')
   node(menu,'hr')
   row(menu,t('Find','查找'),hasSource&&(()=>inEditor(find)),'F')
   row(menu,t('Select all','全选'),hasSource&&(()=>inEditor(selectAll)),'A')
  }
  place(menu,anchor)
 }
 const file=button(nav,t('File','文件'),open)
 const edit=button(nav,t('Edit','编辑'),open)
 nav.prepend(file,edit)
 for(const anchor of [file,edit]){
  anchor.setAttribute('aria-haspopup','menu')
  anchor.setAttribute('aria-expanded','false')
 }
 function inside(target){
  return [file,edit,menu,sub].some(el=>el.contains(target))
 }
 for(const event of ['pointerdown','focusin']){
  document.addEventListener(event,e=>{if(active&&!inside(e.target))close()})
 }
 window.addEventListener('resize',()=>close())
 document.addEventListener('keydown',e=>{
  if(!inside(e.target))return
  if((mac?e.metaKey:e.ctrlKey)&&!e.altKey&&!e.shiftKey&&files().includes(current())){
   const key=e.key.toLowerCase()
   if(key==='f'||key==='a'){
    e.preventDefault()
    close()
    inEditor(key==='f'?find:selectAll)
    return
   }
  }
  const anchor=nav.contains(e.target)
  if(anchor&&!active&&['ArrowDown','ArrowUp'].includes(e.key))e.target.click()
  if(!active)return
  const panel=sub.contains(e.target)?sub:menu
  const items=[...panel.querySelectorAll('button:enabled')]
  const i=items.indexOf(e.target)
  if(e.key==='Tab'){close(true);return}
  if(e.key==='Escape'||e.key==='ArrowLeft'&&!sub.hidden){
   if(sub.hidden)close(true)
   else{hideSub();download.focus()}
  }else if(e.key==='ArrowRight'&&e.target===download){
   showDownloads(true)
  }else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   if(panel===menu)hideSub()
   const index=e.key==='Home'?0:e.key==='End'?-1:e.key==='ArrowDown'?(i+1)%items.length:i<=0?-1:i-1
   items.at(index)?.focus()
  }else return
  e.preventDefault()
 })
}
