const paths={
 more:'M4 12h.1M12 12h.1M20 12h.1',rename:'M4 16 16 4q4-4 5 3L9 19l-6 2zM14 6l5 5',
 share:'M12 15V2m-5 5 5-5 5 5M3 13v6q0 2 2 2h14q2 0 2-2v-6',
 copy:'M3 8h13v13H3zM8 8V3h13v13h-5',archive:'M2 4h20v5H2zM4 9v11h16V9M10 13h4',
 local:'M3 4h18v13H3zM8 21h8M12 17v4',cloud:'M6 19a5 5 0 0 1-1-10 7 7 0 0 1 14 1 4.5 4.5 0 1 1 0 9z',
 search:'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-2 5 6 6',
 bookmark:'M5 3h14v18l-7-5-7 5z',next:'m9 6 6 6-6 6'
};
function symbol(parent,name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.classList.add('session-symbol');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',paths[name]);if(name==='more')path.style.strokeWidth=4;
 svg.append(path);parent.prepend(svg);return svg;
}
function age(time){
 if(!time)return '';
 const m=Math.max(0,Math.floor((Date.now()-time)/60000));
 return m<1?'<1m':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d';
}
export function sessionMenu({p,make,tr,header,history,picker,selection,remove,messages,web,claude,sessions,clear}){
 const {preferences,error,sessionRows,switchSession,update,checkProject}=sessions;
 const sheet=make(p,'div','','agent-history session-sheet');
 sheet.hidden=true;
 const title=header.querySelector('span');
 const more=make(header,'button','','agent-icon session-more');
 more.ariaLabel=more.title=tr('Conversation actions','会话操作');
 symbol(more,'more');history.before(more);
 const popup=make(p,'div','','session-actions');
 popup.hidden=true;
 const tabs=claude?make(sheet,'div','','session-tabs'):null;
 let local=!web,alternate=null,serial=0;
 function button(parent,label,fn,icon){
  const b=make(parent,'button',label);
  if(icon)symbol(b,icon);
  b.onclick=async()=>{
   b.disabled=true;error.textContent='';
   try{await fn()}catch(e){error.textContent=e.message}finally{b.disabled=false}
  };
  return b;
 }
 function hide(){
  popup.hidden=sheet.hidden=true;popup.replaceChildren();
  more.ariaExpanded=history.ariaExpanded='false';serial++;
 }
 if(tabs)for(const [label,key] of [[tr('Local','本机'),'local'],[tr('Cloud','云端'),'cloud']]){
  const tab=button(tabs,label,async()=>{
   const ticket=++serial;
   local=key==='local';alternate=null;filter.value='';draw();
   try{const rows=await sessionRows(local);if(ticket===serial){alternate=rows;draw();filter.focus()}}
   catch(e){if(ticket===serial){local=!web;draw();throw e}}
  },key);
  tab.title=key==='local'?tr('Local CLI conversations','本机 CLI 会话'):tr('Web API conversations','网页 API 会话');
 }
 const find=make(sheet,'label','','session-search');symbol(find,'search');
 const filter=make(find,'input','','history-filter');
 filter.type='search';filter.placeholder=filter.ariaLabel=tr('Search sessions…','搜索会话…');
 const results=make(sheet,'div','','session-results');
 const archived=make(sheet,'details','','session-archive');
 const summary=make(archived,'summary',tr('Archived sessions','已归档会话'));
 const count=make(summary,'span'),past=make(archived,'div');
 const empty=make(sheet,'small',tr('No matching conversations','没有符合条件的会话'));
 selection.hidden=true;sheet.append(selection);
 function draw(){
  if(tabs)Array.from(tabs.children).forEach((t,i)=>t.ariaPressed=String(local===(i===0)));
  const q=filter.value.trim().toLowerCase();
  results.replaceChildren();past.replaceChildren();
  const current=local===!web;
  foot.hidden=!current||remove.disabled||!!q;
  const items=current?Array.from(picker.options,o=>({chat:o.value,title:o.text,archived:o.dataset.archived==='true',changed:Number(o.dataset.changed)})):alternate||[];
  for(const row of items){
   if(current&&remove.disabled&&row.chat===picker.value)continue;
   if(!row.title.toLowerCase().includes(q))continue;
   const b=button(row.archived?past:results,'',async()=>{
    if(!current){
     // A save or credential lookup can outlive this choice.
     const ticket=++serial;
     const selected=()=>ticket===serial;
     try{await switchSession(local,row.chat,selected)}
     catch(e){if(selected())throw e}
     return;
    }
    hide();if(picker.value!==row.chat){picker.value=row.chat;await picker.onchange()}
   });
   make(b,'span',row.title);make(b,'small',age(row.changed));
   b.title=row.title;b.ariaCurrent=String(current&&picker.value===row.chat);
  }
  count.textContent=past.childElementCount;archived.hidden=!past.childElementCount;
  if(q)archived.open=true;
  empty.hidden=!!(results.childElementCount+past.childElementCount);
 }
 filter.oninput=draw;
 filter.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();(results.querySelector('button')||past.querySelector('button'))?.click()}
 };
 function showHistory(show){
  hide();if(!show)return;
  local=!web;alternate=null;filter.value='';archived.open=preferences.archived;
  sheet.hidden=false;history.ariaExpanded='true';draw();filter.focus();
 }
 history.onclick=()=>showHistory(sheet.hidden);
 function transcript(){
  return messages.map(m=>(m.role==='user'?tr('You','你'):'Codex')+'\n'+m.content).join('\n\n');
 }
 function actions(){
  popup.replaceChildren();
  const name=picker.options[0].text;
  button(popup,tr('Rename','重命名'),()=>{
   popup.replaceChildren();
   const form=make(popup,'form'),field=make(form,'input','','history-filter');
   field.value=name;field.maxLength=120;field.required=true;field.ariaLabel=tr('Conversation name','会话名称');
   const save=make(form,'button',tr('Save','保存'));save.type='submit';
   form.onsubmit=async e=>{
    e.preventDefault();if(!field.value.trim()||save.disabled)return;
    save.disabled=field.readOnly=true;
    try{if(await update({customTitle:field.value.trim()})&&form.isConnected)hide()}
    finally{save.disabled=field.readOnly=false}
   };
   field.focus();field.select();
  },'rename');
  if(!claude){
   make(popup,'hr');
   button(popup,tr('Share','分享'),async()=>{
    if(!navigator.share){
     popup.replaceChildren();
     button(popup,tr('‹ Back','‹ 返回'),actions);
     button(popup,tr('Save a text copy to share','保存文本副本用于分享'),async()=>{
      await checkProject();
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([name+'\n\n'+transcript()],{type:'text/plain;charset=utf-8'}));
      link.download='codex-session.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);hide();
     },'share');
     return;
    }
    await checkProject();
    try{await navigator.share({title:name,text:transcript()})}catch(e){if(e.name!=='AbortError')throw e}
    hide();
   },'share');
   const copy=button(popup,tr('Copy','复制'),()=>{
    popup.replaceChildren();
    button(popup,tr('‹ Back','‹ 返回'),actions);
    for(const [label,get] of [[tr('Conversation','会话内容'),transcript],[tr('Last reply','最后一条回复'),()=>messages.findLast(m=>m.role==='agent')?.content],[tr('Title','标题'),()=>name]]){
     button(popup,label,async()=>{await checkProject();await navigator.clipboard.writeText(get());hide()},'copy');
    }
   },'copy');
   copy.append(symbol(copy,'next'));
  }
  make(popup,'hr');
  button(popup,preferences.archived?tr('Unarchive','取消归档'):tr('Archive','归档'),async()=>{
   if(await update({archived:!preferences.archived})){hide();if(preferences.archived)clear.click()}
  },'archive').disabled=history.disabled;
 }
 more.onclick=()=>{
  const show=popup.hidden;hide();if(!show)return;
  actions();popup.hidden=false;more.ariaExpanded='true';
 };
 if(claude){
  const bookmarks=make(header,'button','','agent-icon session-bookmarks');
  symbol(bookmarks,'bookmark');history.before(bookmarks);
  bookmarks.title=bookmarks.ariaLabel=tr('Bookmarks','书签');
 }
 const foot=make(sheet,'div','','session-footer');foot.append(remove);
 function refreshSessions(){
  title.textContent=remove.disabled?(claude?'Claude Code':'Codex'):picker.options[0].text;title.title=title.textContent;
  more.hidden=foot.hidden=remove.disabled;
  if(!sheet.hidden)draw();
 }
 refreshSessions();
 return {sheet,showHistory,refreshSessions,more,inside:el=>[history,sheet,more,popup].some(n=>n.contains(el)),closed:()=>sheet.hidden&&popup.hidden};
}
