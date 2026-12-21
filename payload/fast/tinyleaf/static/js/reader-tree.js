const levels=['part','chapter','section','subsection','subsubsection','paragraph','subparagraph']
export function outline(text){
 const entries=[]
 // Preserve offsets for CodeMirror, including commented lines and nested TeX groups.
 const clean=text.replace(/(\\\\|\\%)|%[^\n]*/g,(m,escaped)=>escaped||' '.repeat(m.length))
 const headings=/^[ \t]*\\(part|chapter|(?:sub){0,2}section|(?:sub)?paragraph)\*?\s*(?:\[[^\]]*\]\s*)?\{/gm
 for(const m of clean.matchAll(headings)){
  const start=m.index+m[0].length
  let end=start,depth=1
  for(;end<clean.length&&end-start<4096;end++){
   if(clean[end]==='\\'){end++;continue}
   if(clean[end]==='{')depth++
   if(clean[end]==='}'&&!--depth)break
  }
  if(!depth)entries.push({level:levels.indexOf(m[1]),pos:m.index,title:clean.slice(start,end).replace(/\s+/g,' ').trim()})
 }
 return entries
}
export function renderOutline(root,text,{button,jump,node,t}){
 const stack=[{level:-1,group:root}]
 const items=outline(text)
 for(const [i,item] of items.entries()){
  while(stack.at(-1).level>=item.level)stack.pop()
  const parent=stack.at(-1).group,row=node(parent,'div')
  row.className='outline-row'
  if(items[i+1]?.level>item.level){
   const group=node(parent,'div')
   group.className='outline-group'
   const toggle=button(row,t('Toggle subsections','展开或折叠子章节')+' · '+item.title,b=>{
    group.hidden=!group.hidden
    b.setAttribute('aria-expanded',String(!group.hidden))
   },'down')
   toggle.setAttribute('aria-expanded','true')
   stack.push({...item,group})
  }
  button(row,item.title,()=>jump(item.pos)).className='outline-title'
 }
}
export function splitPanels(pane,label){
 const grip=document.createElement('div')
 grip.id='reader-divider';grip.tabIndex=0
 grip.setAttribute('role','separator');grip.setAttribute('aria-label',label)
 pane.querySelector('#outlineHead').before(grip)
 function move(percent){
  const value=Math.max(10,Math.min(90,Math.round(percent)))
  grip.setAttribute('aria-valuenow',value)
  pane.style.setProperty('--tree-size',value)
 }
 move(50)
 grip.onpointerdown=e=>{if(e.button===0)grip.setPointerCapture(e.pointerId)}
 grip.onpointermove=e=>{
  if(grip.hasPointerCapture(e.pointerId)){
   const rect=pane.getBoundingClientRect()
   move(100*(e.clientY-rect.top-39)/Math.max(1,rect.height-78))
  }
 }
 grip.onkeydown=e=>{
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();move(Number(grip.getAttribute('aria-valuenow'))+(e.key==='ArrowDown'?5:-5))
  }
 }
 grip.ondblclick=()=>move(50)
}
