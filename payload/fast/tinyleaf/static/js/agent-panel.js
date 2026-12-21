import {sessionMenu} from './agent-sessions.js?v=activity1';
const icons={
 slash:'M4 3h16v18H4zM9 17l6-10',context:'M4 4l5 1m-3 6L3 14m10-8l2-4M10 10l11 4-5 2-2 5z',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 back:'M5 12h14M11 5l-7 7 7 7',
 new:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M17 3l4 4M9 15l4-1 9-9-4-4-9 9z',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2',
 gear:'M9 4l1-2h4l1 2 2 1 2-.2 2 3.5-1.5 1.8v3.8l1.5 1.8-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.5-1.8v-3.8L3 8.3l2-3.5L7 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 settings:'M3 6h10m4 0h4M3 12h3m4 0h11M3 18h10m4 0h4M17 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 plus:'M4 12h16M12 4v16',send:'M12 20V4M5 11l7-7 7 7',stop:'M6 6h12v12H6z',
 close:'M6 6l12 12M18 6L6 18',folder:'M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 down:'M6 9l6 6 6-6',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
};
function icon(el,key,label=el.ariaLabel||el.textContent){
 el.title=el.ariaLabel=label;
 el.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(key==='stop'?'currentColor':'none')+'"><path d="'+icons[key]+'"/></svg>';
 el.classList.add('agent-icon');
}
export function agentHeader(p,d,id,nav,tr){
 p.dataset.agent=id;
 const header=d.querySelector('.side-title'),close=header.lastElementChild;
 p.prepend(header);
 const back=nav.firstElementChild;
 icon(back,'back',tr('Integrations','集成'));icon(close,'close');
 header.prepend(back);
 nav.remove();
 return {header,close};
}
export function agentPanel({p,d,id,make,tr,nav,selection,remove,picker,saved,options,summary,scope,runtimeRow,notice,
 composer,input,modelInput,clear,stop,send,attach,tools,toggle,runtime,web,messages,sessions}){
 const settings=nav.lastElementChild;
 const {header,close}=agentHeader(p,d,id,nav,tr);
 const history=make(header,'button');
 icon(settings,id==='codex'?'gear':'settings');icon(history,'history',picker.ariaLabel);
 icon(clear,'new');icon(remove,'trash',tr('Delete conversation','删除会话'));
 if(id==='claude')header.append(history,clear,settings,close);
 else header.append(history,settings,clear,close);
 let describeClock,waiting=false,liveCache;
 const claude=id==='claude';
 const {showHistory,refreshSessions,inside,closed,more}=sessionMenu({p,make,tr,header,history,picker,selection,remove,messages,web,claude,sessions,clear});
 const footer=make(p,'div','','agent-footer');
 p.insertBefore(footer,composer);
 const route=make(footer,'button','','agent-route');
 route.type='button';
 route.title=tr('Context and runtime','上下文与运行时');
 route.onclick=()=>{summary.click();if(options.open)(runtimeRow.hidden?toggle:runtime).focus()};
 const card=make(options,'div','','agent-context');
 card.append(scope,runtimeRow,notice,...Array.from(options.children).filter(c=>c!==card&&c!==summary));
 footer.append(saved);tools.insertBefore(options,stop);
 const mode=composer.querySelector('.agent-settings');
 if(mode)tools.insertBefore(mode,stop);
 if(claude){
  const commands=make(tools,'button','','slash-commands');
  icon(commands,'slash',tr('Commands','命令'));
  tools.insertBefore(commands,options);
  const clock=make(tools,'span','','cache-clock');
  icon(clock,'clock',tr('Prompt cache','提示缓存'));
  clock.removeAttribute('title');clock.tabIndex=0;
  const tooltip=make(clock,'span','','cache-tip');tooltip.role='tooltip';
  tools.insertBefore(clock,options);
  function updateClock(){
   const reply=messages.findLast(m=>m.role==='agent');
   const cache=liveCache??reply?.cache;
   const last=cache?.requestedAt??reply?.requestedAt;
   const inherited=!liveCache&&reply?.inheritedCache;
   const enabled=options.querySelector('.cache-option input')?.checked;
   const standard=web&&!(toggle.checked&&runtime.value==='official');
   const known=cache?.read!=null||cache?.written!=null;
   const used=cache?.read>0||cache?.written>0;
   const minutes=Math.max(0,Math.floor((Date.now()-last)/60000));
   const idle=minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes?minutes+'m':'<1m';
   const expired=used&&minutes>=(cache.ttl||5);
   clock.classList.toggle('expired',expired);
   const status=waiting&&!liveCache?tr('Waiting for Claude to report cache usage…','正在等待 Claude 返回缓存用量…'):
    !last&&reply?tr('No cache data saved for this reply. Send a new message to check usage.','这条历史回复未保存缓存数据。发送新消息后可查看用量。'):
    !last&&standard&&!enabled?tr('Prompt caching is off. Enable it in Context.','提示缓存已关闭，可在上下文设置中开启。'):
    !last?tr('No requests yet. Cache usage will appear after the first reply.','尚未发送请求。首次回复后可查看缓存用量。'):
    !known?tr('Cache usage unavailable (idle '+idle+').','未返回缓存用量（空闲 '+idle+'）。'):
    !used?tr('No cache use reported (idle '+idle+').','上次请求未报告缓存使用（空闲 '+idle+'）。'):
    expired?tr('Prompt cache likely expired (idle '+idle+').','提示缓存可能已过期（空闲 '+idle+'）。'):
    cache.mixed&&minutes>=5?tr('Some cache entries may have expired (idle '+idle+').','部分缓存可能已过期（空闲 '+idle+'）。'):
    tr('Prompt cache may still be active (idle '+idle+').','提示缓存可能仍有效（空闲 '+idle+'）。');
   tooltip.textContent=(inherited&&!waiting?tr('Original conversation · ','原会话 · '):'')+status;
   if(known&&(!waiting||liveCache)){
    const read=cache.read??'—',written=cache.written??'—';
    make(tooltip,'small',tr('Last request · '+read+' tokens read · '+written+' written','上次请求 · 读取 '+read+' · 写入 '+written+' token'));
   }
   clock.ariaLabel=tooltip.textContent;
  }
  clock.onmouseenter=clock.onfocus=updateClock;
  const timer=setInterval(updateClock,30000);
  d.addEventListener('close',()=>clearInterval(timer),{once:true});
  describeClock=updateClock;updateClock();
 }
 const info=make(card,'strong');
 card.prepend(info);
 function describe(){
  describeClock?.();
  info.textContent=summary.title;
  const label=toggle.checked?(web&&runtime.value==='official'?'CLI · ':'')+summary.title.split(' · ').at(-1):tr('Attachments only','仅附件');
  route.textContent=claude?(web?(toggle.checked&&runtime.value==='official'?tr('Official CLI','官方 CLI'):tr('Standard API','轻量 API')):tr('Local CLI','本地 CLI'))+' · '+label.replace(/^CLI · /,''):label;
  icon(summary,claude?'folder':'context',summary.title);
  if(!claude)make(summary,'span',tr('IDE context','IDE 上下文'));
 }
 // Keep the status accessible while showing only a compact save indicator.
 saved.setAttribute('role','status');
 const syncStatus=()=>{saved.title=saved.textContent;saved.dataset.state=saved.textContent===tr('Saving…','保存中…')?'busy':saved.textContent===tr('Not saved','未保存')?'error':'ok'};
 const observer=new MutationObserver(syncStatus);observer.observe(saved,{childList:true});syncStatus();
 send.classList.remove('positive');
 icon(attach,'plus');icon(send,'send');icon(stop,'stop');
 const model=make(tools,'div','','agent-model');
 model.append(modelInput);tools.insertBefore(model,stop);
 if(web){model.hidden=true;modelInput.hidden=true}
 const files=composer.querySelector('.ai-files');
 composer.prepend(files,input);
 input.rows=1;input.ariaLabel=input.placeholder;
 function resize(){
  input.style.height='auto';
  input.style.height=Math.min(input.scrollHeight,Math.min(150,innerHeight*.22))+'px';
  send.classList.toggle('is-empty',!input.value.trim());
 }
 input.addEventListener('input',resize);
 const outside=e=>{
  if(!inside(e.target))showHistory(false);
  if(!options.contains(e.target)&&!route.contains(e.target))options.open=false;
  if(!p.contains(e.target))dismissMenus();
 };
 function dismissMenus(){
  for(const menu of p.querySelectorAll('.agent-menu,.ai-attachments'))menu.hidden=true;
  for(const button of p.querySelectorAll('.agent-settings>button'))button.ariaExpanded='false';
 }
 const escape=e=>{
  if(e.key!=='Escape')return;
  if(closed()&&!options.open&&!p.querySelector('.agent-menu:not([hidden]),.ai-attachments:not([hidden])'))return;
  e.preventDefault();e.stopPropagation();showHistory(false);options.open=false;
  dismissMenus();input.focus();
 };
 document.addEventListener('pointerdown',outside,true);
 window.addEventListener('keydown',escape,true);
 d.addEventListener('close',()=>{
  document.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',escape,true);observer.disconnect();
 },{once:true});
 resize();describe();
 return {resize,describe,history,settings,refreshSessions,reportCache(info){
  liveCache=info;describeClock?.();
 },lock(v){
  waiting=v;liveCache=null;describeClock?.();
  if(!claude){
   history.classList.toggle('codex-running',v);
   history.title=history.ariaLabel=v?tr('Working…','正在处理…'):picker.ariaLabel;
  }
  more.disabled=claude&&v;history.disabled=v;showHistory(false);dismissMenus();
  for(const button of p.querySelectorAll('.slash-commands,.session-bookmarks'))button.disabled=v;
 }};
}
