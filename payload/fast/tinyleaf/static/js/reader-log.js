import {renderMessages,outputZip,outputMenu} from './compile-output.js?v=outputs3'

export function readerLog({group,log,make,t,signal,jump,clear,notice,download}){
 const pane=group.closest('#pdf-pane,#pdf')
 const preview=pane.querySelector('#pdf-container,#preview')
 const back=make(group,'button','reader-back',t('Back to PDF','返回 PDF'))
 const panel=make(pane,'section','reader-output')
 const tabs=make(panel,'div','reader-filters')
 const list=make(panel,'div','reader-issues')
 const foot=make(panel,'div','reader-foot')
 const clean=make(foot,'button','reader-clean',t('Clear cached files','清理缓存文件'))
 const other=make(foot,'button','reader-other',t('Other logs and files','其他日志和文件'))
 const outputs=make(panel,'div','reader-files')
 const raw=make(document.createDocumentFragment(),'details','issue raw-output')
 make(raw,'summary','',t('Raw logs','原始日志'))
 const tools=make(raw,'section','reader-raw-tools')
 make(tools,'button','',t('Copy log','复制日志')).onclick=async()=>{
  try{await navigator.clipboard.writeText(lines.join('\n'));notice(t('Copied','已复制'))}
  catch{notice(t('Unable to copy the log.','无法复制日志。'))}
 }
 make(tools,'button','',t('Download log','下载日志')).onclick=()=>save(['output.log'])
 const text=make(raw,'pre','')
 const opts={signal}
 let selected='all',lines=[],entries=[],files=[],pending=false,buildId
 function closeFiles(){
  outputs.hidden=true
  other.setAttribute('aria-expanded','false')
 }
 function open(value){
  closeFiles()
  back.hidden=panel.hidden=!value
  pane.classList.toggle('reader-logs-open',value)
  log.setAttribute('aria-pressed',String(value))
  preview.inert=value
  if(value){render();back.focus({preventScroll:true})}
 }
 const filters=[['all',t('All logs','全部')],['error',t('Errors','错误')],['warning',t('Warnings','警告')],['info',t('Info','信息')]].map(([key,title])=>{
  const b=make(tabs,'button','',title)
  b.onclick=()=>{selected=key;list.scrollTop=0;render()}
  return [key,b,make(b,'span','')]
 })
 function render(){
  if(panel.hidden)return
  for(const [kind,button,total] of filters){
   const count=kind==='all'?entries.length:entries.filter(x=>x.kind===kind).length
   total.title=String(count)
   total.textContent=count>99?'99+':String(count)
   button.setAttribute('aria-pressed',String(selected===kind))
  }
  renderMessages(list,entries.filter(x=>selected==='all'||x.kind===selected),lines,{
   tr:t,jump,compiling:clean.disabled,
   buildLogLineHTML:line=>line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  })
  if(pending)list.replaceChildren(t('Loading compilation logs…','正在加载编译日志…'))
  else list.append(raw)
 }
 async function save(names){
  closeFiles()
  // All members of an archive belong to the build selected at click time.
  const id=buildId,report=lines
  try{
   const parts=[]
   let size=0
   for(const name of names){
    if(signal.aborted)return
    const bytes=name==='output.log'?new TextEncoder().encode(report.join('\n')):await download(name,id)
    if((size+=bytes.length)>64*1024*1024)throw Error()
    parts.push([name,bytes])
   }
   if(signal.aborted)return
   const a=document.createElement('a')
   a.download=names.length===1?names[0]:'output.zip'
   a.href=URL.createObjectURL(names.length===1?new Blob([parts[0][1]]):outputZip(parts))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }catch{if(!signal.aborted)notice(t('Download failed. Recompile and try again.','下载失败，请重新编译后再试。'))}
 }
 other.onclick=()=>{
  if(!outputs.hidden)return closeFiles()
  const names=[...files,...(lines.length?['output.log']:[])]
  outputMenu(outputs,names.map(name=>[name]),t,items=>save(items.map(([name])=>name)))
  outputs.hidden=false;other.setAttribute('aria-expanded','true')
 }
 clean.onclick=()=>{
  closeFiles()
  clear()
  files=[]
  outputs.replaceChildren()
  other.hidden=true
 }
 document.addEventListener('pointerdown',e=>{if(!outputs.hidden&&!outputs.contains(e.target)&&!other.contains(e.target))closeFiles()},opts)
 document.addEventListener('keydown',e=>{
  if(panel.hidden||e.key!=='Escape'||document.querySelector('dialog[open],.reader-options:not([hidden])'))return
  if(!outputs.hidden)closeFiles()
  else back.click()
 },opts)
 log.onclick=()=>open(true)
 back.onclick=()=>{open(false);log.focus({preventScroll:true})}
 open(false)
 signal.addEventListener('abort',()=>{open(false);panel.remove()},{once:true})
 function busy(value){
  clean.disabled=value
  // Only the empty state depends on compilation status. Keep expanded messages intact.
  if(!entries.some(item=>selected==='all'||item.kind===selected))render()
 }
 return {open,busy,update(data,items,artifacts=[],loading=false,id){
  closeFiles()
  buildId=id;lines=data;entries=items;files=artifacts;pending=loading
  tools.hidden=!lines.length
  other.hidden=!files.length&&!lines.length
  text.textContent=lines.join('\n')||t('No compilation logs yet.','暂无编译日志。')
  raw.open=false;list.scrollTop=0;render()
 }}
}
