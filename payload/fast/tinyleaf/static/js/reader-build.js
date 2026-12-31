import {readerLog} from './reader-log.js?v=outputs5'
import {messages} from './compile-output.js?v=outputs5'
export function readerBuild({button,request,display,settings,t,notice,active,signal,scope,onLog,jump}){
 const make=(parent,tag,cls,text='')=>{
  const el=document.createElement(tag)
  el.className=cls;el.textContent=text;parent.append(el);return el
 }
 const svg=(el,path)=>{
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true')
  const p=document.createElementNS(s.namespaceURI,'path')
  p.setAttribute('d',path);s.append(p);el.append(s)
 }
 const group=make(button.parentElement,'div','reader-build')
 button.before(group);group.append(button)
 const arrow=make(group,'button','reader-down')
 arrow.ariaLabel=t('Compilation settings','编译选项')
 arrow.setAttribute('aria-haspopup','menu')
 svg(arrow,'M6 9l6 6 6-6')
 const log=make(group,'button','reader-log')
 log.ariaLabel=t('Compilation log','编译日志')
 svg(log,'M5 2h10l4 4v16H5zM14 2v6h5M9 12h6M9 16h6')
 const symbol=log.querySelector('path'),plain=symbol.getAttribute('d')
 const count=make(log,'span','reader-issue-count')
 count.hidden=true
 const menu=make(document.body,'div','reader-options')
 menu.setAttribute('role','menu')
 let fresh=false
 const output=readerLog({group,log,make,t,signal,jump,notice,
  clear(){
   // Retain the current report and SyncTeX mapping until the PDF changes.
   fresh=true
  },
  async download(name,outputId){
   if(!outputId||!active())throw Error()
   const r=await request({op:'output',id:outputId,name})
   if(!r.ok)throw Error()
   return new Uint8Array(await r.arrayBuffer())
  }
 })
 let busy=false,version='',previewId='',polling=false,buildSequence=0
 const key='viewer-compile-'+scope
 const prefs={draft:false,halt:false,auto:false}
 try{
  const stored=JSON.parse(localStorage.getItem(key))
  for(const k in prefs)prefs[k]=stored?.[k]===true
 }catch{}
 function close(){menu.hidden=true;arrow.setAttribute('aria-expanded','false')}
 close()
 const opts={signal}
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!arrow.contains(e.target))close()},opts)
 window.addEventListener('resize',close,opts)
 document.addEventListener('keydown',e=>{
  if(menu.hidden)return
  if(e.key==='Escape'){close();arrow.focus();return}
  if(e.key==='Tab'){close();return}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return
  const rows=[...menu.querySelectorAll('button:enabled')]
  const i=rows.indexOf(document.activeElement)
  rows[(i<0?(e.key==='ArrowUp'?rows.length-1:0):i+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length]?.focus()
  e.preventDefault()
 },opts)
 function set(k,value){
  prefs[k]=value
  try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
  if(k==='draft')run()
  if(k==='auto'&&value)run(false,true)
 }
 function refresh(){
  menu.replaceChildren()
  function row(label,fn,checked){
   const b=make(menu,'button','',label)
   if(checked!=null){
    b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',String(checked))
    svg(b,'M4 12l5 5L20 6')
   }else b.setAttribute('role','menuitem')
   b.onclick=()=>{close();fn()}
   return b
  }
  make(menu,'div','',t('On error','出现错误时'))
  row(t('Stop on first error','遇到首个错误时停止'),()=>set('halt',true),prefs.halt)
  row(t('Try to compile despite errors','遇到错误时继续编译'),()=>set('halt',false),!prefs.halt)
  make(menu,'hr','')
  row(t('Auto compile','自动编译'),()=>set('auto',!prefs.auto),prefs.auto)
  row(t('Skip images (draft mode)','跳过图片（草稿模式）'),()=>set('draft',!prefs.draft),prefs.draft).disabled=busy
  make(menu,'hr','')
  row(t('Clear cache and recompile','清除缓存并重新编译'),()=>run(true)).disabled=busy
  svg(row(t('Settings','设置'),settings),'M12 4H3v17h17v-9M14 3h7v7M21 3L10 14')
 }
 arrow.onclick=()=>{
  if(!menu.hidden)return close()
  refresh()
  const r=arrow.getBoundingClientRect()
  menu.hidden=false
  menu.style.left=Math.max(4,Math.min(r.left,innerWidth-menu.offsetWidth-4))+'px'
  menu.style.top=Math.max(4,Math.min(r.bottom+2,innerHeight-menu.offsetHeight-4))+'px'
  arrow.setAttribute('aria-expanded','true')
 }
 let logRequest=0
 function setLog(lines,files=[],outputId){
   const entries=onLog?.(lines)??messages(lines,null,[])
   output.update(lines,entries,files,false,outputId)
   const errors=entries.filter(item=>item.kind==='error').length
   const issues=errors||entries.filter(item=>item.kind==='warning').length
   count.classList.toggle('red',!!errors)
   count.hidden=!issues;count.textContent=String(issues)
   symbol.setAttribute('d',issues?'M5 2h10l4 4v13q0 2-2 2H7q-2 0-2-2z M9 15h6v1.5H9z':plain)
   log.ariaLabel=t('Compilation log','编译日志')+(issues?' — '+(errors?t('Errors','错误'):t('Warnings','警告'))+' '+issues:'')
 }
 async function restore(){
  const seq=++logRequest
  previewId=''
  setLog([])
  if(!active()){output.open(false);return}
  if(signal.aborted||busy)return
  output.update([],[],[],true)
  try{
   const r=await request({op:'diagnostics'})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(seq===logRequest&&active()&&!signal.aborted)setLog(data.lines)
  }catch{
   if(seq===logRequest)output.update([t('Compilation log unavailable.','暂时无法读取编译日志。')],[])
  }
 }
 // The guest viewer disables Recompile during its initial PDF load. Settings
 // and menu actions can still request a build before that load finishes.
 let pending=null
 function ready(){
  const queued=pending
  pending=null
  if(queued==='manual'||(queued==='auto'&&prefs.auto))return run()
 }
 async function run(scratch=false,automatic=false){
  if(signal.aborted||busy||!active())return
  if(button.disabled){
   if(!automatic)pending='manual'
   else pending??='auto'
   if(scratch)fresh=true
   return
  }
  pending=null
  const draft=prefs.draft
  buildSequence++
  output.busy(true)
  busy=true;button.disabled=true;button.setAttribute('aria-busy','true')
  try{
   const r=await request({op:'compile',...prefs,scratch:scratch||fresh})
   if(signal.aborted||!active())return
   if(r.status===429){notice(t('Compiler busy. Please try again shortly.','编译器繁忙，请稍后重试。'));return}
   if(!r.ok)throw Error()
   const bytes=new Uint8Array(await r.arrayBuffer()),split=bytes.indexOf(10)
   if(!active()||signal.aborted)return
   if(split<1)throw Error()
   const decoder=new TextDecoder()
   const meta=JSON.parse(decoder.decode(bytes.subarray(0,split)))
   // Errors may legitimately carry only a log. An incomplete success
   // must not replace the report or mark the source version as displayed.
   const pdf=bytes.subarray(split+1)
   if(!Array.isArray(meta.lines)||!meta.lines.every(line=>typeof line==='string')||
      (pdf.length?decoder.decode(pdf.subarray(0,5))!=='%PDF-':meta.status==='success'))throw Error()
   const seq=++logRequest
   fresh=false
   setLog(meta.lines,meta.outputs,meta.id)
   if(!pdf.length){version=meta.version;output.open(true);return}
   const shown=await display(new Blob([pdf],{type:'application/pdf'}))
   if(shown!==false&&seq===logRequest&&active()&&!signal.aborted){
    previewId=meta.id;version=meta.version
   }
  }catch{if(!signal.aborted&&active())notice(t('Could not compile this preview. Please retry.','预览编译失败，请重试。'))}
  finally{
   output.busy(false);busy=false;button.disabled=false;button.removeAttribute('aria-busy')
   // Settings can change during compilation. Only rebuild for a net change.
   if(prefs.draft!==draft)await run()
  }
 }
 button.onclick=()=>run()
 const timer=setInterval(async()=>{
  if(!active()){close();output.open(false);return}
  if(!prefs.auto||busy||polling||document.hidden)return
  polling=true
  const sequence=buildSequence
  try{
   const r=await request({op:'version'})
   if(!r.ok)return
   const latest=await r.json()
   if(sequence===buildSequence&&prefs.auto&&!document.hidden&&latest.version!==version)await run(false,true)
  }catch{}finally{polling=false}
 },8000)
 signal.addEventListener('abort',()=>{clearInterval(timer);group.remove();menu.remove()},{once:true})
 return {prefs,set,run,ready,restore,async locate(op,params,fallback){
  const id=previewId
  if(!id)return fallback()
  const r=await request({op,id,...params})
  if(r.status===410){if(previewId===id)previewId='';return fallback()}
  if(!r.ok)throw Error()
  return r.json()
 }}
}
