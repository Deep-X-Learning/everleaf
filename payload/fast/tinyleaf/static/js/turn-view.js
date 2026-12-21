const paths={
 rewind:'M9 5l-6 6 6 6M3 11h11a5 5 0 0 1 0 10h-2',
 pencil:'M4 16L17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
 down:'M12 3v18M4 13l8 8 8-8',
 copy:'M8 8h12v13H8z M4 16H3V3h12v2',
 bookmark:'M5 3h14v18l-7-5-7 5z',
 fork:'M2 12h8L21 3m-7 0h7v7m-11 2 11 9m-7 0h7v-7',
 check:'M4 12l5 5L20 6'
};
export function icon(button,key,label){
 button.title=button.ariaLabel=label;
 button.classList.add('turn-icon');
 button.innerHTML='<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
export function timeline(parent,claude,make,tr){
 const rail=make(parent,'div','','turn-rail');
 const pending=new Map();
 let group;
 function add(item){
  if(!item)return;
  if(!claude){
   if(!group){
    group=make(rail,'details','','turn-duration');
    make(group,'summary',tr('Tool calls','工具调用'));
   }
   make(group,'pre',String(item),'runtime-activity');
   return;
  }
  if(typeof item==='string')item={name:item.split(' ')[0],input:item.slice(item.indexOf(' ')+1)};
  if(item.kind==='compact'){
   make(rail,'div',item.fallback?tr('Summary unavailable. Using excerpts.','摘要不可用，已使用历史摘录。'):tr('Context compacted','上下文已压缩'),'thought-step');
   return;
  }
  if(item.kind==='thought'){
   const seconds=Math.round(item.ms/1000);
   make(rail,'div',tr('Thought for '+seconds+'s','思考了 '+seconds+' 秒'),'thought-step');
   return;
  }
  if(item.kind==='result'){
   const step=pending.get(item.id);
   if(!step)return;
   pending.delete(item.id);
   step.dataset.status=item.failed?'error':'done';
   const row=make(step,'div','','tool-row tool-out');
   make(row,'span','OUT');
   make(row,'pre',item.output||(item.failed?tr('Tool failed','工具执行失败'):tr('('+item.name+' completed with no output)','（'+item.name+' 执行完毕，无输出）')));
   return;
  }
  const step=make(rail,'details','','tool-step');
  step.open=item.name==='Bash';
  if(item.id){pending.set(item.id,step);step.dataset.status='pending'}
  const header=make(step,'summary');
  make(header,'strong',item.name);
  make(header,'span',item.description||(!step.open?item.input:''));
  const row=make(step,'div','','tool-row');
  make(row,'span','IN');
  make(row,'pre',item.input);
 }
 function finish(msg){
  for(const event of msg.steps||msg.activity||[])add(event);
  for(const step of pending.values())delete step.dataset.status;
  if(claude){
   if(msg.completedAt){
    const date=new Date(msg.completedAt);
    if(Number.isFinite(date.getTime())){
     const stamp=make(rail,'time',date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}));
     stamp.dateTime=date.toISOString();stamp.title=date.toLocaleString();
    }
   }
  }else if(Number.isFinite(msg.elapsedMs)){
   const s=Math.round(msg.elapsedMs/1000);
   const minutes=Math.floor(s/60),seconds=s%60;
   const title=tr('Worked for '+(minutes?minutes+'m ':'')+seconds+'s','用时 '+(minutes?minutes+'分钟 ':'')+seconds+'秒');
   if(group)group.querySelector('summary').textContent=title;
   else{
    group=make(rail,'details','','turn-duration');
    make(group,'summary',title);
    const clock=ms=>new Date(ms).toLocaleTimeString();
    make(group,'small',clock(msg.completedAt-msg.elapsedMs)+' – '+clock(msg.completedAt));
   }
  }
 }
 function thinking(start){
  const node=make(rail,'div','','thought-step');
  const tick=()=>{
   const seconds=Math.floor((performance.now()-start)/1000);
   node.textContent=tr('Thinking for '+seconds+'s','思考中 '+seconds+' 秒');
  };
  tick();
  const timer=setInterval(tick,1000);
  return ()=>{clearInterval(timer);node.remove()};
 }
 return {add,finish,thinking};
}
