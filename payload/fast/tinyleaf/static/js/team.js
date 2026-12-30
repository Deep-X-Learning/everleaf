import {responseOrder} from './request-order.js?v=1';
import {reviewPanel,mapCommentDraft} from './review-panel.js?v=review28';
// Each document has a confirmed version, one retryable batch and later local edits.
import {trackChanges} from "./track-changes.js?v=review28";
export function collaboration({api,S,Decoration,WidgetType,StateField,StateEffect,ChangeSet,Transaction,EditorState,EditorView,Compartment,language,toast,render,save,openFile,openFileAtLine,loadPDF,refreshFiles,scheduleBuild,paperChanged,paperPreview}){
 const client=crypto.randomUUID(),rooms=new Map(),publicSite=!!document.documentElement.dataset.workspace;
 const tr=(a,b)=>language()==='zh'?b:a;
 const room=()=>halted?{access:'view'}:rooms.get(S.projectName);
 const make=(parent,tag,text='',cls='')=>{
  const node=document.createElement(tag);node.textContent=text;node.className=cls;parent.append(node);return node;
 };
 let badge,chatButton,commentButton,halted=false,previewId,revision,refreshing=false;
 function reflectAccess(data){
  if(!room())return;
  if(data.access!==room().access){
   room().access=data.access;
   paint();
   document.dispatchEvent(new Event('track-access'));
   document.documentElement.classList.toggle('team-view',data.access==='view');
  }
  // A tab may have opened while its first sync and the role update crossed.
  const readonly=data.access==='view';
  for(const {view,live} of S.editors.values())if(live&&live.readonly!==readonly){
   live.readonly=readonly;
   view.dispatch({effects:live.slot.reconfigure(restriction(readonly))});
  }
 }
 let previewRetry;
 const order=responseOrder();
 function reflect(data){
  if(paperChanged?.(data.paperActivity)){
   for(const [file] of S.editors)if(file!==S.activeTab&&!S.modified.has(file))poll(file);
  }
  reflectAccess(data);
  // A failed tree fetch must leave the revision pending for the next poll.
  if(revision===undefined && !data.revision)revision=data.revision;
  if(data.revision!==revision&&!refreshing){
   const id=activation;
   refreshing=true;
   refreshFiles().then(()=>{
    if(id===activation)revision=data.revision;
   }).catch(()=>{}).finally(()=>{if(id===activation)refreshing=false});
  }
  const preview=data.preview;
  // A second tab in a private project may be waiting for the owner's build.
  // Only follow that build when it covers the outstanding source revision.
  if(!room()&&!paperPreview?.(preview))return;
  if(!preview||preview.id===previewId||S.compiling||S.loadingPreview||S.pdfPreview==='image')return;
  if(preview.id===S.localPreviewId){previewId=preview.id;return}
  if(previewRetry?.id===preview.id&&Date.now()<previewRetry.at)return;
  const parts=preview.path.split('/');
  if(!parts.every(s=>s&&s!=='.'&&s!=='..'))return;
  // Advance only after PDF.js has accepted the new document. A failed
  // download must not suppress future syncs of the same compilation.
  const id=activation;
  loadPDF('/api/projects/'+encodeURIComponent(S.projectName)+'/output/'+parts.map(encodeURIComponent).join('/'),{preserveZoom:true})
   .then(loaded=>{
    if(id!==activation||halted)return;
    if(loaded){previewId=preview.id;previewRetry=null;paperPreview?.(preview,true)}
    else {
     const delay=previewRetry?.id===preview.id?Math.min(60000,previewRetry.delay*2):5000;
     previewRetry={id:preview.id,delay,at:Date.now()+delay};
    }
   });
 }
 let listVersion=0,activation=0,checking=false,lastCheck=0;
 async function list(){
  if(!publicSite)return [];
  const version=++listVersion,id=activation,accept=order();
  const data=await api('GET','/account/teams',null,AbortSignal.timeout(15000));
  if(version!==listVersion||id!==activation)return data;
  const previous=room(),current=data.find(item=>item.name===S.projectName||item.source===S.projectName);
  // A later document sync may have already delivered a role change.
  if(previous&&current&&!halted){
   if(accept())reflectAccess(current);
   else current.access=previous.access;
  }
  rooms.clear();
  for(const item of data){
   rooms.set(item.name,item);
   if(item.source)rooms.set(item.source,item);
  }
  const shared=previous?previous.access!=='owner':/^team-[a-f0-9]{32}$/.test(S.projectName);
  if(shared&&!current&&active())lostAccess();
  return data;
 }
 function active(){
  return publicSite&&S.projectName&&!halted&&!document.querySelector('#projects-home[open]');
 }
 async function checkAccess(force=false){
  if(!active()||checking||(!room()&&!/^team-[a-f0-9]{32}$/.test(S.projectName)))return;
  if(!force&&Date.now()-lastCheck<5000)return;
  const id=activation;
  checking=true;lastCheck=Date.now();
  try{
   await list();
  }catch(e){
   if(id===activation&&active()&&[401,403].includes(e.status))lostAccess();
  }finally{if(id===activation)checking=false}
 }
 function lostAccess(){
  if(halted)return;
  halted=true;
  clearCarets();showPeople([],false);
  // Keep unsaved drafts downloadable but invalidate editing and AI immediately.
  document.documentElement.classList.add('team-view');
  document.dispatchEvent(new Event('track-access'));
  if(!S.modified.size)return location.replace('/#projects');
  const {body,d}=dialog(tr('Project access unavailable','无法继续访问项目'));
  d.querySelector('.team-bar button').remove();
  d.oncancel=e=>e.preventDefault();
  make(body,'p',tr('Your changes have not been synced. Download each draft before leaving.','更改尚未同步。离开前，请逐个下载以下草稿。'));
  for(const file of S.modified){
   const doc=S.editors.get(file)?.view.state.doc;
   if(doc)action(make(body,'div','','team-line'),tr('Download ','下载 ')+file,()=>draft(file,doc));
  }
  action(body,tr('Back to projects','返回项目列表'),()=>location.replace('/#projects'));
  for(const {view,live} of S.editors.values())if(live)view.dispatch({effects:live.slot.reconfigure(restriction(true))});
 }
 async function sync(file,data={}){
  // A stalled connection would otherwise hold the per-file queue forever.
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   return await api('POST','/api/projects/'+encodeURIComponent(S.projectName)+'/sync',{file,client,...data},controller.signal);
  }finally{clearTimeout(timer)}
 }
 function restriction(readOnly){
  return readOnly?[EditorState.readOnly.of(true),EditorView.editable.of(false),EditorState.transactionFilter.of(t=>t.docChanged?[]:t)]:[];
 }
 const setDraft=StateEffect.define();
 const draftMark=StateField.define({
  create:()=>Decoration.none,
  update(value,tr){
   for(const effect of tr.effects)if(effect.is(setDraft)){
    const range=effect.value;
    return range?Decoration.set([Decoration.mark({class:'review-anchor'}).range(range.from,range.to)]):Decoration.none;
   }
   return value.map(tr.changes);
  },
  provide:field=>EditorView.decorations.from(field)
 });
 function setup(file,data,extensions){
  extensions.push(draftMark);
  if(!publicSite)return;
  const state={version:data.version,slot:new Compartment(),readonly:data.access==='view'||room()?.access==='view',peers:[]};
  extensions.push(state.slot.of(restriction(state.readonly)));
  tracks.setup(file,state,data,extensions);
  return state;
 }
 function changed(file,update){
  mapCommentDraft(S.projectName,file,update);
  const state=S.editors.get(file)?.live;
  if(!state)return false;
  state.refreshMarks=true;
  if(state.applying)return true;
  state.confirmed??=update.startState.doc;
  if(!state.pending)state.tracking=tracks.enabled();
  else state.tracking ||= tracks.enabled();
  state.pending=state.pending?state.pending.compose(update.changes):update.changes;
  clearTimeout(state.timer);
  if(room()||state.tracking)state.timer=setTimeout(()=>poll(file),90);
  return false;
 }
 function encode(set){
  const entries=[];set.iterChanges((from,to,a,b,text)=>entries.push([from,to,text.toString()]));
  return entries;
 }
 function remote(state,view,set){
  // Concurrent inserts are ordered by server acceptance. Undo remains local.
  const local=state.pending;
  const mapped=local?set.map(local,true):set;
  if(local)state.pending=local.map(set);
  state.applying=true;
  try{view.dispatch({changes:mapped,filter:false,annotations:[Transaction.remote.of(true),Transaction.addToHistory.of(false)]})}
  finally{state.applying=false}
 }
 let people,peopleKey='',peopleTimeout;
 const displayName=peer=>peer.name||peer.author.split('@')[0];
 function peerColor(peer){
  // A golden-angle step spaces nearby account IDs apart across projects.
  let id=peer.uid;
  if(!Number.isInteger(id))id=Array.from(peer.author).reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,0);
  return 'hsl('+((id*137.508)%360).toFixed(2)+' 63% 36%)';
 }
 function showPeople(peers,anonymous){
  if(!people)return;
  clearTimeout(peopleTimeout);
  const members=peers.slice().sort((a,b)=>a.uid-b.uid).map(p=>[displayName(p),peerColor(p)]);
  if(anonymous)members.push([tr('Anonymous','匿名用户'),'']);
  if(members.length)peopleTimeout=setTimeout(()=>showPeople([],false),14000);
  const key=JSON.stringify(members)+':'+innerWidth;
  if(key===peopleKey)return;
  peopleKey=key;
  people.replaceChildren();people.hidden=!members.length;
  const limit=innerWidth<900?1:innerWidth<1200?2:4;
  const visible=members.length>limit?members.slice(0,limit-1):members;
  function avatar(label,name,color){
   const el=make(people,'span',label,'team-person');
   if(color){el.style.backgroundColor=color;el.style.color='white'}
   el.tabIndex=0;el.setAttribute('role','img');el.setAttribute('aria-label',name);
   const tip=make(el,'span',name,'team-person-tip');
   tip.setAttribute('aria-hidden','true');
   el.onmouseenter=el.onfocus=()=>{
    const rect=el.getBoundingClientRect(),center=rect.left+rect.width/2;
    const half=tip.offsetWidth/2;
    const left=Math.max(half+4,Math.min(innerWidth-half-4,center));
    tip.style.top=rect.bottom+7+'px';tip.style.left=left+'px';
    tip.style.setProperty('--tip-arrow',center-left+'px');
   };
  }
  for(const [name,color] of visible)avatar(color?Array.from(name)[0].toUpperCase():'A',name,color);
  if(visible.length<members.length){
   avatar('+'+(members.length-visible.length),members.slice(visible.length).map(m=>m[0]).join(', '));
  }
 }
 // Carets are fixed-position overlays, outside the editor pane. A PDF or
 // image tab has no sync poll that could remove the previous file's marks.
 let caretFrame,caretExpiry,caretState;
 const carets=[];
 function removeCarets(){
  for(const node of carets)node.remove();
  carets.length=0;
 }
 function clearCarets(){
  cancelAnimationFrame(caretFrame);caretFrame=null;
  clearTimeout(caretExpiry);caretState=null;removeCarets();
 }
 function drawCarets(){
  caretFrame=null;
  if(!caretState)return;
  const {file,entry,peers}=caretState;
  const {view}=entry;
  if(halted||S.activeTab!==file||S.editors.get(file)!==entry||!view.dom.isConnected)return clearCarets();
  removeCarets();
  const box=view.dom.getBoundingClientRect();
  if(!box.width||!box.height)return;
  for(const peer of peers){
   const rect=view.coordsAtPos(Math.max(0,Math.min(peer.cursor,view.state.doc.length)));
   if(!rect||rect.top<box.top||rect.bottom>box.bottom||rect.left<box.left||rect.left>box.right)continue;
   const caret=make(document.body,'div','','team-caret');
   carets.push(caret);
   const color=peerColor(peer);
   Object.assign(caret.style,{left:rect.left+'px',top:rect.top+'px',height:Math.max(1,rect.bottom-rect.top)+'px',backgroundColor:color});
   make(caret,'span',displayName(peer)).style.backgroundColor=color;
  }
 }
 function scheduleCarets(){
  if(caretState&&!caretFrame)caretFrame=requestAnimationFrame(drawCarets);
 }
 document.addEventListener('review-file',clearCarets);
 document.addEventListener('review-selection',scheduleCarets);
 document.addEventListener('scroll',e=>{
  if(caretState&&e.target===caretState.entry.view.scrollDOM)scheduleCarets();
 },true);
 window.addEventListener('resize',scheduleCarets);
 function mark(file,entry,peers=[],anonymous){
  if(file!==S.activeTab)return;
  showPeople(peers,anonymous);
  const visible=peers.filter(p=>p.file===file&&Number.isInteger(p.cursor));
  if(!visible.length)return clearCarets();
  clearTimeout(caretExpiry);
  caretExpiry=setTimeout(clearCarets,14000);
  caretState={file,entry,peers:visible};
  scheduleCarets();
 }
 async function exchange(file,entry){
  const {view,live:s}=entry;
  if(!s.flight&&s.pending){
   if(!s.pending.empty)s.flight={set:s.pending,tx:crypto.randomUUID(),tracking:s.tracking};
   s.pending=null;
  }
  const batch=s.flight;
  if(batch)s.saving=true;
  const accept=order();
  const data=await sync(file,{base:s.version,cursor:S.activeTab===file?view.state.selection.main.head:null,
   ...(batch?{tx:batch.tx,tracking:batch.tracking,changes:encode(batch.set)}:{})});
  if(halted||S.editors.get(file)!==entry)return;
  if(accept())reflect(data);
  if(data.events){
   let events=data.events;
   if(batch&&events[0]?.tx===batch.tx){
    s.confirmed=batch.set.apply(s.confirmed);
    events=events.slice(1);
    s.flight=null;
   }
   // Rebase the in-flight batch separately. Later edits can have a different
   // tracking mode, and their coordinates are relative to that first batch.
   for(const evt of events){
    const len=s.flight?.set.length??s.pending?.length??view.state.doc.length;
    const change=ChangeSet.of(evt.changes.map(([from,to,insert])=>({from,to,insert})),len);
    if(s.confirmed)s.confirmed=change.apply(s.confirmed);
    const first=s.flight?.set;
    if(first)s.flight.set=first.map(change);
    remote(s,view,first?change.map(first,true):change);
   }
   if(s.flight?.set.empty)s.flight=null;
  }else if(data.content!==undefined){
   // The worker can lose its event history on restart. Retry only when
   // the disk snapshot proves the edit still has the same base.
   if(data.content===view.state.doc.toString()){
    s.flight=s.pending=null;
   }else if(batch||s.pending){
    if(data.content!==s.confirmed.toString()){
     if(batch&&data.content===batch.set.apply(s.confirmed).toString()){
      s.confirmed=batch.set.apply(s.confirmed);
      s.flight=null;
     }else{
      s.conflict=true;
      const {body}=dialog(tr('Document changed','文档已更改'));
      make(body,'p',tr('The server and your draft both changed. Download your draft before reloading.','服务器和本地草稿均有修改。刷新前请先下载草稿。'));
      action(body,tr('Download ','下载 ')+file,()=>draft(file,view.state.doc));
      throw Error(tr('Sync interrupted. Save a local copy before reloading.','同步中断，请先保存本地副本再刷新。'));
     }
    }
   }else{
    remote(s,view,ChangeSet.of({from:0,to:view.state.doc.length,insert:data.content},view.state.doc.length));
   }
  }else if(data.accepted&&batch){
   if(s.pending)s.confirmed=batch.set.apply(s.confirmed);
   s.flight=null;
  }
  if(!s.flight&&!s.pending){s.confirmed=null;s.saving=false}
  s.version=data.version;
  if(s.offline){s.offline=false;paint()}
  if(!s.flight&&!s.pending&&S.modified.delete(file)){
   render();
   if(batch&&S.autoCompile){
    if(S.compiling)S.pendingBuild=true;
    else scheduleBuild();
   }
  }
  if(!s.pending&&!s.flight)tracks.update(file,entry,data);
  if(room())mark(file,entry,data.peers,data.anonymousPresent);
 }
 function poll(file){
  const entry=S.editors.get(file),s=entry?.live;
  if(!s||halted||s.conflict)return;
  if(!s.running)s.running=exchange(file,entry).catch(e=>{
   if(halted||S.editors.get(file)!==entry)return;
   if(!s.offline)toast(e.message,'error');
   s.offline=true;
   if(e.status===403||e.status===401)lostAccess();
   else if(e.status===404)checkAccess();
   paint();
  }).finally(()=>{s.running=null});
  return s.running;
 }
 async function flush(file){
  const s=S.editors.get(file)?.live;
  if(!s)return;
  for(let n=0;n<10;n++){
   await poll(file);
   if(S.editors.get(file)?.live!==s||s.offline||s.conflict||halted)break;
   if(!s.pending&&!s.flight)return;
  }
  throw Error(tr('Changes are not synced. Keep this tab open.','更改尚未同步，请保持页面打开。'));
 }
 function draft(file=S.activeTab,doc=S.editorView.state.doc){
  const a=document.createElement('a');a.download=file.split('/').pop();a.href=URL.createObjectURL(new Blob([doc.toString()]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function paint(){
  if(!badge||!room())return;
  const trouble=halted||Array.from(S.editors.values()).some(e=>e.live?.offline);
  const readOnly=room().access==='view';
  badge.hidden=!trouble&&!readOnly;
  badge.textContent=trouble?tr('Not synced','未同步'):readOnly?tr('View only','只读'):'';
  badge.classList.toggle('offline',trouble);
 }
 function toolbar(node,chat,comment,avatars=people){
  if(avatars!==people){people=avatars;peopleKey=''}
  badge=node;chatButton=chat;commentButton=comment;
  badge.hidden=!room();chat.hidden=comment.hidden=!publicSite;paint();
 }
 function activate(){
  showPeople([],false);
  clearCarets();
  activation++;refreshing=false;checking=false;lastCheck=0;halted=false;previewRetry=previewId=revision=undefined;
  tracks.activate();
  if(badge)toolbar(badge,chatButton,commentButton);
  document.documentElement.classList.toggle('team-editor',!!room());
  document.documentElement.classList.toggle('team-view',room()?.access==='view');
  if(!room())return;
  if(room().access==='view')document.documentElement.classList.add('team-view');
 }
 function pollEditors(){
  if(!active())return;
  const current=S.editors.get(S.activeTab)?.live;
  if(!current||current.conflict||current.offline||(document.hidden&&Date.now()-lastCheck>=15000))checkAccess();
  for(const [file,{live}] of S.editors){
   const dirty=S.modified.has(file);
   if(live&&(room()||!dirty||live.tracking||live.saving)&&
      (dirty||live.saving||(!document.hidden&&S.activeTab===file)))poll(file);
  }
 }
 setInterval(pollEditors,850);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkAccess(true);pollEditors()}});
 window.addEventListener('pageshow',e=>{if(e.persisted)checkAccess(true)});
 window.addEventListener('beforeunload',e=>{if(publicSite&&S.modified.size){e.preventDefault();e.returnValue=''}});
 function dialog(title){
  const d=make(document.body,'dialog','','team-dialog');d.setAttribute('aria-label',title);
  const bar=make(d,'div','','team-bar');make(bar,'h2',title);
  const close=make(bar,'button','×');close.setAttribute('aria-label',tr('Close','关闭'));close.onclick=()=>d.close();
  const body=make(d,'div','','team-body'),error=make(d,'div','','team-error');error.role='alert';
  d.addEventListener('close',()=>d.remove());
  d.onkeydown=e=>e.stopPropagation();
  d.showModal();return {body,d,error};
 }
 function action(parent,text,run,cls=''){
  const b=make(parent,'button',text,cls);b.type='button';
  b.onclick=async()=>{
   const err=b.closest('dialog,.team-panel').querySelector('.team-error');err.textContent='';b.disabled=true;
   try{await run()}catch(e){err.textContent=e.message}finally{b.disabled=false}
  };return b;
 }
 function projectManager(){
  const id=activation,project=S.projectName;
  function check(){
   if(halted||activation!==id||project!==S.projectName)throw Error(tr('Reopen this project.','请重新打开项目。'));
  }
  return async opts=>{
   check();
   const data=await api('POST','/account/teams/manage',{name:room()?.name||project,direct:!room(),...opts},AbortSignal.timeout(opts.action?30000:15000));
   check();
   return data;
  };
 }
 function options(parent,value){
  const select=make(parent,'select');select.setAttribute('aria-label',tr('Access','访问权限'));
  select.add(new Option(tr('Can edit','可编辑'),'edit'));
  select.add(new Option(tr('Can review','可审阅'),'review'));
  select.add(new Option(tr('Can view','只读'),'view'));select.value=value;return select;
 }
 async function share(accessChanged=false){
  const manage=projectManager();
  const name=document.getElementById('project-name').textContent.trim()||S.projectName;
  const {body,d,error}=dialog(tr('Share ','分享 ')+name);
  d.classList.add('team-share');
  const footer=make(d,'footer');
  const closeButton=action(footer,tr('Close','关闭'),()=>d.close(),'share-close');
  const controls=make(footer,'div','','share-controls');
  footer.prepend(controls);
  const dismiss=d.querySelector('.team-bar button');
  d.oncancel=e=>{if(d.hasAttribute('aria-busy'))e.preventDefault()};
  let clearFeedback;
  d.addEventListener('close',()=>clearTimeout(clearFeedback));
  async function updateAccess(run){
   if(!d.open||d.hasAttribute('aria-busy'))return;
   clearTimeout(clearFeedback);
   controls.querySelector('.share-copied')?.replaceChildren();
   error.textContent='';
   d.setAttribute('aria-busy','true');
   body.inert=controls.inert=dismiss.disabled=closeButton.disabled=true;
   closeButton.setAttribute('aria-label',tr('Saving access','正在保存权限'));
   try{await run()}
   finally{
    d.removeAttribute('aria-busy');
    body.inert=controls.inert=dismiss.disabled=closeButton.disabled=false;
    closeButton.removeAttribute('aria-label');
   }
  }
  function draw(data,updatedAccess=false,invited=false){
   const draftLine=!invited&&body.querySelector('.invite-line');
   clearTimeout(clearFeedback);
   body.replaceChildren();controls.replaceChildren();
   const owner=data.access==='owner',enabled=!!data.linkAccess;
   async function setLink(access){
    return updateAccess(async()=>{
     const first=!room(),project=S.projectName;
     if(first)await save();
     if(!d.open||project!==S.projectName)return;
     const updated=await manage({action:'link',access,title:name,previousLink:enabled?{token:data.linkToken,access:data.linkAccess}:null});
     if(!d.open||project!==S.projectName)return;
     if(first){
      if(S.modified.size)throw Error(tr('Sharing updated. Save before reloading.','分享已更新，请保存后刷新。'));
      location.replace(location.pathname+'?invite=access');
     }else draw(updated,true);
    })
   }
   if(owner){
    const label=make(body,'label',tr('Enter emails separated by commas','输入邮箱，多个邮箱用英文逗号分隔'));
    const line=make(body,'div','','team-line invite-line');
    const email=make(line,'input');email.type='email';email.multiple=true;email.required=true;email.id='team-email';label.htmlFor=email.id;
    if(draftLine)email.value=draftLine.querySelector('input').value;
    const level=options(line,draftLine?draftLine.querySelector('select').value:'edit');
    const invite=action(line,tr('Invite','邀请'),()=>{
     if(!email.reportValidity())return;
     const first=!room(),project=S.projectName;
     const request={action:'invite',email:email.value,access:level.value,title:name};
     return updateAccess(async()=>{
      if(first)await save();
      if(!d.open||project!==S.projectName)return;
      const updated=await manage(request);
      if(!d.open||project!==S.projectName)return;
      if(first){
       if(S.modified.size)throw Error(tr('Shared. Save your draft before reloading.','已分享，请先保留草稿再刷新。'));
       location.replace(location.pathname+'?invite=1');
       return;
      }
      draw(updated,true,true);
     });
    },'positive');
    email.oninput=()=>{invite.disabled=!email.validity.valid;level.hidden=!email.value};
    email.oninput();
    email.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)invite.click()};
   }
   if(!enabled&&owner){
    const status=make(body,'div','','link-status');
    make(status,'strong',tr('Link sharing is off','链接分享已关闭'));
    action(status,tr('Turn on link sharing','开启链接分享'),()=>setLink('view'));
   }
   make(body,'h3',tr('Invited people','已邀请成员'));
   function avatar(row,email){
    make(row,'i',Array.from(email)[0].toUpperCase(),'team-avatar');
   }
   const line=make(body,'div','','team-line');avatar(line,data.ownerName||data.owner);make(line,'span',data.owner);make(line,'strong',tr('Owner','所有者'));
   for(const member of data.members){
    const row=make(body,'div','','team-line');avatar(row,member.displayName||member.email);make(row,'span',member.email);
    if(owner){
     const sel=options(row,member.access);
     sel.onchange=()=>updateAccess(async()=>{
      try{draw(await manage({action:sel.value,user:member.id,previousAccess:member.access,previousEmail:member.email}),true)}
      catch(e){error.textContent=e.message;sel.value=member.access}
     });
     action(row,tr('Remove','移除'),async()=>{if(await everConfirm(tr('Remove access for ','确认移除 ')+member.email+'?',tr('Remove access','移除权限'),{danger:true}))await updateAccess(async()=>draw(await manage({action:'remove',user:member.id,previousAccess:member.access,previousEmail:member.email}),true))});
    }else make(row,'strong',member.access==='view'?tr('Can view','只读'):member.access==='review'?tr('Can review','可审阅'):tr('Can edit','可编辑'));
   }
   make(body,'h3',tr('Sharing link','分享链接'));
   const access=make(body,'div','','link-access');
   const paths={
    lock:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
    world:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h8v4h5v4 M19 7h-6v4h8',
    edit:'M3 17L17 3l4 4L7 21H3z M14 6l4 4',
    review:'M3 4h18v17l-4-3H3z',
    view:'M2 12Q12-2 22 12Q12 26 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    copied:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
    down:'M7 10l5 5 5-5',check:'M5 12l5 5 9-10',
    chain:'M10 7H7a5 5 0 0 0 0 10h3 M14 7h3a5 5 0 0 1 0 10h-3 M8 12h8',
    broken:'M3 3l18 18 M9 7H7a5 5 0 0 0 0 10h3 M14 7h3a5 5 0 0 1 4 8'
   };
   function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[key]);svg.append(path);return svg;
   }
   function menu(items,value,change,cls){
    const wrap=make(access,'div','','share-menu '+cls);
    const [text,glyph]=items[value];
    if(cls==='scope')wrap.append(icon(glyph));
    const trigger=make(wrap,'button',text);trigger.append(icon('down'));
    trigger.setAttribute('aria-expanded','false');
    const list=make(wrap,'div','','share-options');list.hidden=true;
    function toggle(open){
     list.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
     if(open){
      list.classList.toggle('above',trigger.getBoundingClientRect().bottom+list.offsetHeight>Math.min(innerHeight,d.getBoundingClientRect().bottom));
      list.querySelector('[aria-pressed=true]').focus({preventScroll:true});
     }
    }
    trigger.onclick=()=>toggle(list.hidden);
    // Safari does not focus buttons on mouse click. Keep focus inside until click.
    wrap.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
    wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))toggle(false)};
    wrap.onkeydown=e=>{
     if(e.key==='Escape'&&!list.hidden){e.preventDefault();toggle(false);trigger.focus()}
     if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();if(list.hidden)return toggle(true);
      const buttons=[...list.children];
      buttons[(buttons.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus();
     }
    };
    for(const [key,[label,symbol]] of Object.entries(items)){
     const option=action(list,label,async()=>{
      toggle(false);trigger.focus();
      if(key!==value)await change(key);
     });
     if(symbol)option.prepend(icon(symbol));
     option.setAttribute('aria-pressed',String(key===value));
     if(key===value)option.append(icon('check'));
    }
   }
   const scope={off:[tr('Only invited people','仅限受邀成员'),'lock'],on:[tr('Anyone with the link','获得链接的任何人'),'world']};
   const roles={edit:[tr('Editor','编辑者'),'edit'],review:[tr('Reviewer','审阅者'),'review'],view:[tr('Viewer','查看者'),'view']};
   if(owner){
    menu(scope,enabled?'on':'off',key=>setLink(key==='off'?'off':'view'),'scope');
    if(enabled)menu(roles,data.linkAccess,setLink,'role');
   }else make(access,'strong',scope[enabled?'on':'off'][0]);
   const publicView=enabled&&data.linkAccess==='view'&&!!data.viewerToken;
   const policy=publicView?tr('Anyone with this link can read the source and PDF without signing in.','持有此链接的任何人都可免登录查看源码和 PDF。'):
    enabled?tr('Editing and reviewing require a signed-in, approved account.','编辑和审阅需要登录已通过审批的账号。'):
    tr('Viewer links allow anyone to read the source and PDF without signing in.','开启查看者链接后，持有链接的人可免登录查看源码和 PDF。');
   make(body,'small',policy,'share-policy');
   if(owner){
    const copy=action(controls,tr('Copy sharing link','复制分享链接'),async()=>{
     await navigator.clipboard.writeText(location.origin+(publicView?'/view#'+data.viewerToken:'/#share='+data.linkToken));
     if(copied.isConnected&&!controls.inert)feedback(tr('Link copied','链接已复制'));
    },'copy-share');
    copy.prepend(icon(enabled?'chain':'broken'));
    copy.disabled=!data.linkToken;
    const copied=make(controls,'span','','share-copied');
    copied.setAttribute('role','status');
    function feedback(text){
     copied.textContent=text;
     copied.prepend(icon('copied'));
     clearTimeout(clearFeedback);
     clearFeedback=setTimeout(()=>copied.replaceChildren(),4000);
    }
    if(updatedAccess)feedback(tr('Access updated.','权限已更新。'));
   }

   if(halted||S.modified.size)action(body,tr('Download current draft','下载当前草稿'),draft);
  }
  try{draw(await manage({}),accessChanged===true)}catch(e){error.textContent=e.message;if(S.modified.size)action(body,tr('Download current draft','下载当前草稿'),draft)}
 }
 let activePanel;
 function closePanel(){
  if(!activePanel)return;
  activePanel.dispatchEvent(new Event('close'));
  activePanel.remove();activePanel=null;
 }
 function panel(title,tab){
  closePanel();
  const d=activePanel=make(document.getElementById('sidebar'),'section','','team-panel');
  d.id='sidebar-team';d.setAttribute('role','tabpanel');d.setAttribute('aria-label',title);
  const header=make(d,'div','','side-title');
  make(header,'span',title);
  const close=make(header,'button','×','desk-action');
  close.setAttribute('aria-label',tr('Close','关闭'));
  d.close=()=>{if(d===activePanel)document.getElementById('tab-files').click()};
  close.onclick=d.close;
  const body=make(d,'div','','team-body '+tab),error=make(d,'div','','team-error');
  error.role='alert';
  function escape(e){
   if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&!d.parentNode.classList.contains('collapsed')){
    e.preventDefault();e.stopPropagation();d.close();
   }
  }
  document.addEventListener('keydown',escape,true);
  d.addEventListener('close',()=>document.removeEventListener('keydown',escape,true));
  d.onkeydown=e=>e.stopPropagation();
  return {body,d,error};
 }
 function comments(selection){
  reviewPanel({setDraft,draftMark,tracks,panel,make,action,S,tr,manage:projectManager(),room,save,flush,openFile,openFileAtLine},selection);
 }
 const drafts=new Map(),deliveries=new Map(),heldDrafts=new Map(),unconfirmed=new Set();
 async function chat(){
  const manage=projectManager();
  const {body,d,error}=panel(tr('Collaborator chat','协作者聊天'),'chat');
  const project=S.projectName;
  // A sidebar switch replaces the composer, not a message already in transit.
  const previous=deliveries.get(project);
  if(previous){
   const note=make(body,'small',tr('Sending…','发送中…'));
   try{await previous}catch(e){error.textContent=e.message}
   if(!d.isConnected||project!==S.projectName)return;
   note.remove();
  }
  const log=make(body,'div','','team-chat');
  log.setAttribute('role','log');
  const form=make(body,'div','','chat-compose');
  const warning=tr('Delivery unconfirmed. Check the chat before resending.','未确认送达，请先检查聊天记录再决定是否重发。');
  if(unconfirmed.has(project))error.textContent=warning;
  const status=make(form,'small');
  status.setAttribute('role','status');
  const restore=action(form,tr('Restore previous draft','恢复上一条草稿'),()=>{
   const held=heldDrafts.get(project);
   if(!held?.length||busy)return;
   const previous=held.pop();
   if(msg.value)held.unshift(drafts.get(project));
   if(!held.length)heldDrafts.delete(project);
   drafts.set(project,previous);msg.value=previous.text;
   resize();msg.focus();
  },'chat-restore');
  const msg=make(form,'textarea');
  msg.placeholder=tr('Send a message to your collaborators...','给协作者发送消息…');
  msg.setAttribute('aria-label',msg.placeholder);
  msg.maxLength=2000;msg.rows=2;msg.value=drafts.get(project)?.text||'';
  let last=-1,authors='',busy=false;
  function show(data){
   const id=data.messages.at(-1)?.id||0;
   const signature=JSON.stringify(data.messages.map(m=>[m.displayName,m.email]));
   if(id<last||(id===last&&signature===authors))return;
   authors=signature;
   const previousTop=log.scrollTop;
   const atEnd=last<1||log.scrollHeight-log.scrollTop-log.clientHeight<36;
   last=id;log.replaceChildren();
   if(!id){
    const empty=make(log,'div','','chat-empty');
    const glyph=make(empty,'div','','chat-glyph');
    glyph.append(chatButton.querySelector('svg').cloneNode(true));
    make(empty,'strong',tr('No messages yet','暂无消息'));
    make(empty,'p',tr('Start the conversation by saying hello or sharing an update','打个招呼，或分享项目进展，开始对话吧'));
    return;
   }
   for(const m of data.messages){
    const item=make(log,'article','','chat-entry');
    const heading=make(item,'header');
    const who=make(heading,'strong',m.displayName||m.email.split('@')[0]);who.title=m.displayName?m.displayName+' · '+m.email:m.email;
    const when=new Date(m.stamp*1000);
    const time=make(heading,'time',when.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));
    time.title=when.toLocaleString();time.dateTime=when.toISOString();
    make(item,'p',m.body);
   }
   log.scrollTop=atEnd?log.scrollHeight:previousTop;
  }
  function resize(){
   const draft=drafts.get(project);
   if(!msg.value)drafts.delete(project);
   else if(draft?.text!==msg.value)drafts.set(project,{text:msg.value});
   msg.style.height='auto';msg.style.height=Math.min(180,Math.max(67,msg.scrollHeight+2))+'px';
   send.hidden=!msg.value.trim();
   restore.hidden=!heldDrafts.has(project)||busy;
  }
  const send=action(form,'↑',async()=>{
   if(!d.isConnected||project!==S.projectName||busy||!msg.value.trim())return;
   const draft=drafts.get(project);
   const text=msg.value;
   const deliveryId=draft?.text===text&&draft.deliveryId||crypto.randomUUID();
   const retry={text,deliveryId};
   busy=true;unconfirmed.delete(project);
   msg.value='';resize();msg.focus();
   status.textContent=tr('Sending…','发送中…');
   // A new draft can be entered while the previous message is in transit.
   // Settle its recovery state before another panel reads the composer.
   const delivery=manage({action:'chat',body:text,deliveryId}).catch(()=>{
    unconfirmed.add(project);
    if(drafts.has(project)){
     if(!heldDrafts.has(project))heldDrafts.set(project,[]);
     heldDrafts.get(project).push(retry);
    }else drafts.set(project,retry);
    throw Error(warning);
   });
   deliveries.set(project,delivery);
   try{
    const data=await delivery;
    if(!d.isConnected)return;
    show(data);
    log.scrollTop=log.scrollHeight;
   }finally{
    deliveries.delete(project);busy=false;
    if(d.isConnected){
     status.textContent='';
     msg.value=drafts.get(project)?.text||'';
     resize();
    }
   }
  },'positive');
  send.title=tr('Send (Enter). Shift+Enter for a new line','回车发送，Shift+回车换行');
  send.setAttribute('aria-label',tr('Send','发送'));
  msg.oninput=resize;resize();
  msg.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send.click()}};
  let refreshingChat=false,refreshError='';
  const refresh=async()=>{
   if(refreshingChat||busy||!d.isConnected||project!==S.projectName||document.hidden||d.parentElement?.classList.contains('collapsed'))return;
   refreshingChat=true;
   try{
    const data=await manage({});
    if(!d.isConnected)return;
    show(data);
    if(error.textContent===refreshError)error.textContent='';
    refreshError='';
   }catch(e){
    if(!error.textContent||error.textContent===refreshError)error.textContent=refreshError=e.message;
   }finally{refreshingChat=false}
  };
  const timer=setInterval(refresh,2000);d.addEventListener('close',()=>clearInterval(timer));await refresh();
 }
 const tracks=trackChanges({S,Transaction,WidgetType,StateField,StateEffect,room,sync,flush,poll,make,tr,toast,Decoration,EditorView,Compartment,scheduleBuild,openFile,comments});
 return {tracks,dialog,panel,action,make,closePanel,list,room,rooms,sync,setup,changed,flush,activate,share,chat,comments,toolbar};
}
