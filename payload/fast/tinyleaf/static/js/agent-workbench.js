const glyphs={
 upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h5',
 folder:'M2 5h7l3 3h10v12H2z',
 goal:'M20 12a8 8 0 1 1-8-8m4 8a4 4 0 1 1-4-4m0 4L22 2m-5 1v4h4',
 plan:'M9 21h6M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9z',
 manual:'M6 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-3a1.5 1.5 0 0 1 3 0v5a8 8 0 0 1-14 5l-5-7q0-3 4 0',
 acceptEdits:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
 auto:'M13 2 3 14h8l-1 8 11-13h-9z',
 full:'M12 2 3 6v6q0 7 9 10 9-3 9-10V6zM12 7v6m0 3v1',
 effort:'M1 12h22M3 7h3v10H3zM6 4h3v16H6zm9 0h3v16h-3zm3 3h3v10h-3z'
};
export function glyph(el,key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const line=document.createElementNS(svg.namespaceURI,'path');
 line.setAttribute('d',glyphs[key]);svg.append(line);svg.classList.add('ide-symbol');el.prepend(svg);
}

export function workbench({id,p,d,make,tr,composer,attach,attachments,commands,controls,input,log,messages,clear,progress,stop,persist,preferences,checkProject,branch,error}){
 const claude=id==='claude';
 const palette=make(composer,'div','','agent-menu ide-palette');
 palette.hidden=true;
 const shortcut=composer.querySelector('.slash-commands');
 const actions=new Map(commands.map(cmd=>[cmd.label,cmd]));
 const ui=new AbortController();
 const flag=claude?null:make(composer,'button','','ide-goal');
 if(flag)composer.prepend(flag);
 function showGoal(){
  flag.hidden=!preferences.goal&&!preferences.plan;
  flag.textContent=[preferences.plan?tr('Plan','计划'):null,preferences.goal].filter(Boolean).join(' · ');
  flag.title=flag.textContent;
 }
 if(flag)showGoal();
 function hide(){palette.hidden=true;palette.replaceChildren();attach.ariaExpanded='false';if(shortcut)shortcut.ariaExpanded='false'}
 function start(type){
  hide();palette.replaceChildren();palette.hidden=false;palette.dataset.kind=type;
  composer.querySelector('.chat-options').open=false;
  composer.querySelector('.ai-attachments').hidden=true;
  if(type==='add')attach.ariaExpanded='true';
  if(type==='commands'&&shortcut)shortcut.ariaExpanded='true';
 }
 function group(label){
  const section=make(palette,'section');
  if(label)make(section,'small',label);
  return section;
 }
 function option(parent,label,run,icon,detail){
  const b=make(parent,'button','','ide-item');
  if(icon)glyph(b,icon);
  make(b,'span',label);
  if(detail)make(b,'small',detail);
  b.onclick=async()=>{
   hide();input.focus();error.textContent='';
   try{await run()}catch(e){if(d.isConnected)error.textContent=e.message}
  };
  return b;
 }
 function editGoal(){
  start('goal');
  const area=group(tr('Goal for this conversation','本次对话目标'));
  const field=make(area,'textarea');field.value=preferences.goal;field.maxLength=1200;
  field.placeholder=tr('Include this goal in each request…','每次提问时附上这个目标…');
  option(area,tr('Save goal','保存目标'),()=>{preferences.goal=field.value.trim();showGoal();persist()});
  if(preferences.goal)option(area,tr('Remove goal','移除目标'),()=>{preferences.goal='';showGoal();persist()});
  if(preferences.plan)option(area,tr('Exit plan mode','退出计划模式'),()=>setPlan(false));
  field.focus();
 }
 function setPlan(value){preferences.plan=value;showGoal();persist()}
 if(flag)flag.onclick=editGoal;
 function files(selector){
  attachments.open();
  const item=composer.querySelector(selector);
  if(item&&!item.disabled)item.click();
 }
 function addRows(parent,icons){
  option(parent,tr('Attach file','附加文件'),()=>files('.ai-upload'),icons&&'upload');
  option(parent,tr(icons?'Mention file':'Mention file from this project','引用项目文件'),()=>files('.ai-project-file'),icons&&'file');
 }
 attach.onclick=()=>{
  if(!palette.hidden&&palette.dataset.kind==='add'){hide();return}
  start('add');
  const section=group(claude?'':tr('Add','添加'));
  addRows(section,true);
  if(!claude){
   option(section,tr('Goal','目标'),editGoal,'goal',tr('Set a conversation goal','设置对话目标'));
   option(section,tr('Plan mode','计划模式'),()=>setPlan(!preferences.plan),'plan',
    preferences.plan?tr('Turn off','关闭'):tr('Plan with read-only project tools','使用只读项目工具制定计划'));
  }
  option(section,tr('More attachments…','更多附件…'),()=>attachments.open(),'folder');
 };
 function bookmarks(rewind){
  start('list');
  const section=group(rewind?tr('Resume after a reply in a new chat. Files stay unchanged.','从某条回复另开对话，保留现有文件。'):tr('Bookmarks','书签'));
  for(const [i,msg] of messages.entries()){
   if(rewind?msg.role!=='agent':!msg.bookmarked)continue;
   option(section,(i+1)+' · '+msg.content.slice(0,100),()=>{
    if(rewind)return branch(msg);
    const target=log.querySelector('[data-turn="'+i+'"]');
    if(target){target.scrollIntoView({block:'center'});target.tabIndex=-1;target.focus({preventScroll:true})}
   });
  }
  if(!section.querySelector('button'))make(section,'small',rewind?tr('No replies yet','暂无回复'):tr('Bookmark a message to find it here.','为消息添加书签后可在此查看。'));
 }
 async function download(){
  await checkProject();
  const link=document.createElement('a');
  const text=messages.map(m=>'## '+(m.role==='user'?tr('You','你'):claude?'Claude Code':'Codex')+'\n\n'+m.content).join('\n\n');
  link.href=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
  link.download=id+'-session.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 if(claude)p.querySelector('.session-bookmarks').onclick=()=>bookmarks(false);
 const extra=claude?[
  ['/clear',tr('Clear session','清空会话'),()=>clear.click()],
  ['/rewind',tr('Rewind','回到之前的对话'),()=>bookmarks(true)],
  ['/bookmarks',tr('Bookmarks','书签'),()=>bookmarks(false)],
  ['/export',tr('Export session','导出会话'),download]
 ]:[
  ['/plan',tr('Toggle plan mode','切换计划模式'),()=>setPlan(!preferences.plan)],
  ['/goal',tr('Goal','目标'),editGoal]
 ];
 for(const [label,hint,run] of extra)commands.push({label,hint,run:()=>Promise.resolve(run()).catch(e=>error.textContent=e.message)});
 function paletteView(){
  start('commands');
  const filter=make(palette,'input','','ide-filter');
  filter.placeholder=filter.ariaLabel=tr('Filter commands…','筛选命令…');
  const context=group(tr('Context','上下文'));
  addRows(context,false);
  for(const [key,label,run] of extra)if(key!=='/export'||messages.length)option(context,label,run);
  if(controls){
   const section=group(tr('Model','模型'));
   option(section,tr('Switch model','切换模型'),()=>controls.models(),null,controls.caption());
   controls.slider(section);
  }
  const tools=group(tr('Workspace','工作区'));
  for(const key of ['/resume','/context','/permissions','/diff','/settings']){
   const cmd=actions.get(key);
   if(cmd&&!cmd.target?.hidden)option(tools,cmd.hint,cmd.run);
  }
  const empty=make(palette,'small',tr('No commands found','未找到命令'));empty.hidden=true;
  filter.oninput=()=>{
   const q=filter.value.trim().toLowerCase();
   for(const row of palette.querySelectorAll('.ide-item,.effort-scale'))row.hidden=!row.textContent.toLowerCase().includes(q);
   for(const section of palette.querySelectorAll('section'))section.hidden=!section.querySelector('.ide-item:not([hidden]),.effort-scale:not([hidden])');
   empty.hidden=!!palette.querySelector('section:not([hidden])');
  };
  filter.focus();
 }
 if(shortcut)shortcut.onclick=()=>!palette.hidden&&palette.dataset.kind==='commands'?hide():paletteView();
 if(claude)commands.push({label:'/commands',hint:tr('Filter commands','筛选命令'),run:paletteView});
 palette.addEventListener('keydown',e=>{
  if(e.isComposing||e.target.matches('textarea,input[type=range]'))return;
  const rows=Array.from(palette.querySelectorAll('.ide-item:not([hidden])'));
  if(!rows.length)return;
  if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();rows[0].click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();
   const pos=rows.indexOf(e.target);
   rows[e.key==='ArrowDown'?(pos+1)%rows.length:pos<=0?rows.length-1:pos-1].focus();
  }
 });
 document.addEventListener('pointerdown',e=>{
  if(!palette.contains(e.target)&&!attach.contains(e.target)&&!shortcut?.contains(e.target))hide();
 },{capture:true,signal:ui.signal});
 if(!claude){
  d.addEventListener('close',()=>ui.abort(),{once:true});
  return {begin(){hide();flag.disabled=true},end(){flag.disabled=false},activity(){}};
 }
 const task=make(composer.querySelector('.code-nav'),'button','','ide-task');
 composer.querySelector('.chat-options').before(task);
 task.hidden=true;
 const map=make(p,'dialog','','ide-map');
 map.ariaLabel=task.title=tr('Agent map','任务视图');
 const header=make(map,'header',map.ariaLabel);
 const close=make(header,'button','×');close.ariaLabel=tr('Close','关闭');close.onclick=()=>map.close();
 const root=make(map,'div','','map-card');
 const title=make(root,'strong'),meta=make(root,'small'),status=make(map,'div','','map-label'),steps=make(map,'div');
 const agents=new Map();
 let timer,modelLabel;
 function count(){
  const n=agents.size;
  task.hidden=!n;
  task.textContent=tr(n+(n===1?' task':' tasks'),n+' 个任务');
  status.textContent=n?tr(n+' background task'+(n===1?'':'s')+' · click a task for details',n+' 个后台任务 · 点击查看详情'):tr('No active tasks','暂无运行中的任务');
 }
 function tick(){
  if(log.querySelector('.chat-approval'))map.close();
  for(const a of agents.values()){
   const s=Math.floor((Date.now()-a.started)/1000);
   a.meta.textContent=a.type+' · '+(s<60?s+'s':s<3600?Math.floor(s/60)+'m '+s%60+'s':Math.floor(s/3600)+'h '+Math.floor(s/60)%60+'m');
  }
 }
 task.onclick=()=>{if(!task.hidden){tick();map.showModal()}};
 function end(){clearInterval(timer);agents.clear();task.hidden=true;map.close()}
 function begin(question,model){
  end();hide();steps.replaceChildren();count();
  title.textContent=preferences.customTitle||messages[0]?.content||question;
  title.title=title.textContent;
  modelLabel=model.replace(/^claude-(opus|sonnet|haiku|fable)-(\d+)-(\d+).*$/i,(_,family,x,y)=>family[0].toUpperCase()+family.slice(1)+' '+x+'.'+y);
  meta.textContent=modelLabel;
  timer=setInterval(tick,500);
 }
 d.addEventListener('close',()=>{end();ui.abort()},{once:true});
 return {begin,end,activity(text,event){
  if(!event?.id)return;
  if(event.kind==='result'){
   if(agents.has(event.id)){
    agents.get(event.id).row.remove();
    agents.delete(event.id);count();
   }
   return;
  }
  if(!['Agent','Task'].includes(event.name)&&!event.background)return;
  if(agents.has(event.id))return;
  if(event.contextTokens>0){
   const tokens=event.contextTokens;
   const value=tokens>=1000?+(tokens/1000).toFixed(1)+'k':String(tokens);
   meta.textContent=modelLabel+' · '+tr(value+' tokens in context','上下文 '+value+' tokens');
  }
  const row=make(steps,'details','','map-card');
  const summary=make(row,'summary');
  const label=make(summary,'span',event.description||event.input||event.name);
  label.title=label.textContent;
  const time=make(summary,'small');
  make(row,'pre',event.input||event.description||event.name);
  agents.set(event.id,{row,meta:time,type:event.name==='Bash'?'shell':'agent',started:Date.now()});
  count();tick();
 }};
}
