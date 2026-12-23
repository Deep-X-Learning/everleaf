import {reviewPath} from './reader-icons.js?v=viewdetail1'
const paths={
 review:reviewPath,
 add:'M3 2h18a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6l-4 4V3a1 1 0 0 1 1-1ZM6 6v2h12V6Zm0 4v2h12v-2Zm0 4v2h8v-2Z',
 resolved:'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 2v9h4l2 3h4l2-3h4V4Z',
 file:'M5 2h9l6 6v12a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm8 1v6h6ZM8 12v2h8v-2Zm0 4v2h6v-2Z',
 overview:'M7 5h14v2H7zm0 6h14v2H7zm0 6h14v2H7zM2 5h2v2H2zm0 6h2v2H2zm0 6h2v2H2z',
 ai:'M9 7 Q10 14 17 15 Q10 16 9 23 Q8 16 1 15 Q8 14 9 7Z M18 1 Q18.6 5.4 23 6 Q18.6 6.6 18 11 Q17.4 6.6 18 1Z'
};
function glyph(node,id){
 node.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="'+paths[id]+'"/></svg>');
}
function label(node,text){
 node.setAttribute('aria-label',text);node.dataset.tip=text;
}
export function selectionTools({team,S,tr,opts,startComment,startAI}){
 const bar=team.make(document.body,'div','','selection-tools');
 bar.hidden=true;bar.setAttribute('role','toolbar');
 const add=team.make(bar,'button'),ai=team.make(bar,'button');
 glyph(add,'add');glyph(ai,'ai');
 let frame,target;
 const dismiss=()=>{bar.hidden=true;target=null};
 const update=()=>{
  frame=null;
  const view=S.editorView,range=view?.state.selection.main;
  if(!view?.hasFocus||!range||range.empty||!S.activeTab||document.querySelector('dialog[open]'))return dismiss();
  const box=view.scrollDOM.getBoundingClientRect(),rect=view.coordsAtPos(range.from);
  if(!rect||rect.bottom<=box.top||rect.top>=box.bottom||box.width<70)return dismiss();
  add.hidden=team.room()?.access==='view';
  label(add,tr('Add comment','添加评论'));label(ai,tr('AI Assistant','AI 助手'));
  target={view,file:S.activeTab,range};
  bar.hidden=false;
  bar.style.left=Math.round(box.left+6)+'px';
  bar.style.top=Math.round(Math.min(box.bottom-bar.offsetHeight,Math.max(box.top,rect.top-1)))+'px';
 };
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 bar.onmousedown=e=>e.preventDefault();
 function run(callback){
  if(!target)return;
  const {file,view,range}=target;
  dismiss();
  if(S.activeTab!==file||S.editorView!==view||!range.eq(view.state.selection.main))return;
  callback({file,column:range.from-view.state.doc.lineAt(range.from).from,from:range.from,to:range.to,line:view.state.doc.lineAt(range.from).number,text:view.state.sliceDoc(range.from,range.to)});
 }
 add.onclick=()=>run(startComment);ai.onclick=()=>run(startAI);
 document.addEventListener('selectionchange',schedule,opts);
 document.addEventListener('review-selection',schedule,opts);
 document.addEventListener('focusin',schedule,opts);
 document.addEventListener('focusout',schedule,opts);
 document.addEventListener('scroll',schedule,{...opts,capture:true});
 window.addEventListener('resize',schedule,opts);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()},opts);
 opts.signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);bar.remove()});
}
const drafts=new Map(),writes=new Map();
export function moveCommentDraft(project,root,destination){
 const draft=drafts.get(project);
 if(!draft||draft.removed||!(draft.file===root||draft.file.startsWith(root+'/')))return;
 if(destination)draft.file=destination+draft.file.slice(root.length);
 else draft.removed=true;
}
// The selection decoration is removed when leaving Review. Keep the draft
// coordinates mapped through local edits and remote transactions regardless.
// The server accepts 300 Unicode code points. Bound work even for Select All.
const excerpt=text=>Array.from(text.slice(0,600)).slice(0,300).join('');
export function mapCommentDraft(project,file,update){
 const anchor=drafts.get(project);
 if(!anchor||anchor.removed||anchor.file!==file||anchor.from==null||anchor.to>update.startState.doc.length)return;
 const old=update.startState.doc;
 // A reopened file may no longer contain the original selection.
 if(!old.sliceString(anchor.from,Math.min(anchor.to,anchor.from+600)).startsWith(anchor.quote))return;
 const from=update.changes.mapPos(anchor.from,1);
 anchor.to=Math.max(from,update.changes.mapPos(anchor.to,-1));
 anchor.from=from;
 anchor.quote=excerpt(update.state.doc.sliceString(from,Math.min(anchor.to,from+600)));
 const line=update.state.doc.lineAt(from);
 anchor.line=line.number;
 anchor.column=from-line.from;
}

export function commentOffset(doc,line,quote,column){
 // CodeMirror offsets and JS strings both count UTF-16 code units. Use a
 // saved column only as a hint, since later edits may have moved the quote.
 if(!quote)return -1;
 const text=doc.toString(),{from,to}=doc.line(line);
 if(Number.isInteger(column)&&column>=0){
  const expected=Math.min(from+column,to);
  const right=text.indexOf(quote,expected);
  if(right===expected)return right;
  const left=text.lastIndexOf(quote,expected);
  if(left>=from&&(right<0||right>to||expected-left<=right-expected))return left;
  if(right>=0&&right<=to)return right;
 }
 const after=text.indexOf(quote,from);
 if(after>=0&&after<=to)return after;
 const before=from?text.lastIndexOf(quote,from-1):-1;
 if(before<0)return after;
 if(after<0)return before;
 const above=line-doc.lineAt(before).number,below=doc.lineAt(after).number-line;
 if(above===below)return from-before<=after-from?before:after;
 return above<below?before:after;
}

// Each mutation returns the whole notes list. Do not let an earlier response
// undo the visible result of a later action, even after a sidebar switch.
function writeNote(project,run){
 const previous=writes.get(project);
 const next=(previous||Promise.resolve()).then(run);
 const settled=next.catch(()=>{});
 writes.set(project,settled);
 settled.then(()=>{if(writes.get(project)===settled)writes.delete(project)});
 return next;
}
export async function reviewPanel({setDraft,draftMark,tracks,panel,make,action,S,tr,manage,room,save,flush,openFile,openFileAtLine},selection){
 const {body,d,error}=panel(tr('Review','审阅'),'review');
 const navigation=new AbortController();
 d.addEventListener('close',()=>navigation.abort(),{once:true});
 const heading=d.querySelector('.side-title');
 const archive=action(heading,'',()=>{resolved=!resolved;render()},'review-resolved');
 heading.lastElementChild.previousElementSibling.before(archive);
 glyph(archive,'resolved');
 const project=S.projectName;
 const area=make(body,'div','','review-area');
 const log=make(area,'div','','review-list');
 const footer=make(body,'div','','review-switch');footer.role='tablist';
 let overview=false,resolved=false,notes=[],file=S.activeTab,request=0;
 const current=action(footer,tr('Current file','当前文件'),()=>{overview=false;render()});
 const all=action(footer,tr('Overview','概览'),()=>{overview=true;render();return refreshOverview()});
 current.role=all.role='tab';glyph(current,'file');glyph(all,'overview');
 const writable=()=>room()?.access!=='view';
 const composer=make(area,'section','','review-compose');area.prepend(composer);composer.hidden=true;
 function compose(anchor){
  if(!writable())return;
  composer.hidden=false;
  const scope=new AbortController(),opts={signal:scope.signal};
  let frame,marked;
  function detach(){
   if(marked?.dom.isConnected)marked.dispatch({effects:setDraft.of(null)});
   marked=null;
  }
  function align(){
   const view=!anchor.removed&&S.activeTab===anchor.file?S.editorView:null;
   if(marked!==view)detach();
   const bounds=area.getBoundingClientRect();
   let y=4;
   if(view&&view.state.field(draftMark,false)){
    const doc=view.state.doc;
    if(!marked){
     const line=doc.line(Math.min(anchor.line,doc.lines));
     const from=anchor.from??line.from,to=anchor.to??line.to;
     if(to>from&&to<=doc.length&&doc.sliceString(from,to).startsWith(anchor.quote)){
      view.dispatch({effects:setDraft.of({from,to})});
     }
     marked=view;
    }
    const range=view.state.field(draftMark).iter();
    const at=range.value?range.from:doc.line(Math.min(anchor.line,doc.lines)).from;
    anchor.line=doc.lineAt(at).number;
    if(range.value)anchor.column=at-doc.lineAt(at).from;
    const rect=view.coordsAtPos(at);
    y=rect?rect.top-bounds.top:at<view.viewport.from?4:bounds.height;
   }
   const height=composer.offsetHeight;
   const top=Math.max(4,Math.min(Math.round(y),bounds.height-height-4));
   composer.style.marginTop=top+'px';
   composer.setAttribute('aria-label',anchor.file+' · '+anchor.line);
  }
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(align)}
  const resize=new ResizeObserver(schedule);
  resize.observe(area);resize.observe(composer);
  document.addEventListener('review-file',schedule,opts);
  document.addEventListener('review-selection',schedule,opts);
  document.addEventListener('scroll',e=>{if(e.target===S.editorView?.scrollDOM)schedule()},{...opts,capture:true});
  function cleanup(){
   scope.abort();resize.disconnect();cancelAnimationFrame(frame);detach();
  }
  d.addEventListener('close',cleanup,opts);
  schedule();
  if(anchor.removed)make(composer,'small',tr('File deleted. Copy your draft before starting a new comment.','文件已删除，请先复制草稿再新建评论。'));
  const input=make(composer,'textarea');
  input.rows=2;input.maxLength=1500;input.placeholder=tr('Comment or @ mention someone','评论或 @ 提及他人');input.value=anchor.body;
  input.setAttribute('aria-label',input.placeholder);
  const controls=make(composer,'div','','review-actions');
  function clear(){cleanup();if(drafts.get(project)===anchor)drafts.delete(project);composer.replaceChildren();composer.hidden=true;render()}
  const cancel=action(controls,tr('Cancel','取消'),clear);
  const submit=action(controls,tr('Comment','评论'),async()=>{
   if(anchor.removed||!writable()||!input.value.trim()||S.projectName!==project)return;
   input.disabled=cancel.disabled=true;
   try{
    const file=anchor.file;
    if(room())await flush(file);else await save();
    if(!d.isConnected||S.projectName!==project)return;
    const sent=input.value;
    anchor.delivery=writeNote(project,()=>{
     // An earlier review action can keep this comment queued across a file change.
     if(anchor.removed||anchor.file!==file||!writable()||S.projectName!==project)
      throw Error(tr('File or access changed. Check your draft before sending.','文件或权限已变化，请检查草稿后再发送。'));
     const payload={action:'comment',file,line:anchor.line,column:anchor.column,quote:anchor.quote,body:sent.trim()};
     const signature=JSON.stringify(payload);
     if(anchor.attempt?.signature!==signature)anchor.attempt={signature,id:crypto.randomUUID()};
     return manage({...payload,deliveryId:anchor.attempt.id});
    });
    const data=await anchor.delivery;
    if(anchor.body!==sent)return;
    if(!d.isConnected){
     if(drafts.get(project)===anchor)drafts.delete(project);
     return;
    }
    ++request;notes=data.notes;resolved=false;clear();
   }finally{delete anchor.delivery;input.disabled=cancel.disabled=false}
  },'positive');
  input.oninput=()=>{
   input.style.height='46px';
   if(input.value)input.style.height=Math.max(46,Math.min(160,input.scrollHeight+2))+'px';
   anchor.body=input.value;submit.disabled=!!anchor.removed||!input.value.trim()};
  input.oninput();
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit.click()}};
  input.focus();
 }
 async function locate(n){
  if(!S.files.includes(n.file))throw Error(tr('File not found','文件不存在'));
  await openFile(n.file,false,null,navigation.signal);
  if(navigation.signal.aborted||project!==S.projectName||S.activeTab!==n.file)return;
  const view=S.editorView;
  if(!view)throw Error(tr('Open a text file to locate this comment.','请打开文本文件以定位此评论。'));
  const doc=view.state.doc;
  let line=Math.min(n.line,doc.lines),offset=-1;
  if(n.quote){
   offset=commentOffset(doc,line,n.quote,n.column);
   if(offset>=0)line=doc.lineAt(offset).number;
  }
  await openFileAtLine(n.file,line);
  if(offset>=0&&S.editorView===view)view.dispatch({selection:{anchor:offset,head:offset+n.quote.length},scrollIntoView:true});
 }
 function render(){
  file=S.activeTab;log.replaceChildren();
  archive.setAttribute('aria-pressed',String(resolved));
  label(archive,resolved?tr('Show open comments','显示未解决评论'):tr('Show resolved comments','显示已解决评论'));
  current.setAttribute('aria-selected',String(!overview));all.setAttribute('aria-selected',String(overview));
  const shown=notes.filter(n=>!!n.resolved===resolved&&(overview||(!n.removed&&n.file===file)));
  if(!overview)shown.sort((a,b)=>a.line-b.line||a.id-b.id);
  const suggestions=resolved?0:tracks.render(log,overview,file,navigation.signal);
  if(!suggestions&&!shown.length){
   const empty=make(log,'div','','review-empty');
   glyph(make(empty,'div','','review-glyph'),resolved?'resolved':'review');
   make(empty,'strong',resolved?tr('No resolved comments','暂无已解决评论'):tr('No comments or suggestions','暂无评论或建议'));
   if(!resolved)make(empty,'p',tr('No one has commented or left any suggestions yet.','还没有人发表评论或提出建议。'));
  }
  for(const n of shown){
   const item=make(log,'article','','review-card');
   const top=make(item,'div','','review-actions');
   if(n.removed)make(top,'span',n.file+tr(' · File deleted',' · 文件已删除'));
   else action(top,n.file+' · '+n.line,()=>locate(n));
   if(writable())action(top,resolved?tr('Reopen','重新打开'):tr('Resolve','解决'),async()=>{
    const data=await writeNote(project,()=>manage({action:n.resolved?'reopen':'resolve',id:n.id}));
    if(!d.isConnected)return;
    ++request;notes=data.notes;render();
   });
   if(n.quote)make(item,'blockquote',n.quote);
   make(item,'strong',n.displayName||n.email).title=n.displayName?n.displayName+' · '+n.email:n.email;make(item,'p',n.body);
  }
 }
 const delivery=drafts.get(project)?.delivery||writes.get(project);
 if(delivery){
  const note=make(area,'small',tr('Sending…','发送中…'));
  try{await delivery}catch(e){error.textContent=e.message}
  if(!d.isConnected||S.projectName!==project)return;
  note.remove();
 }
 if(selection){
  const previous=drafts.get(project);
  if(!previous?.body||await everConfirm(tr('Discard your unsent comment?','放弃尚未发送的评论？'),tr('Discard','放弃'),{danger:true})){
   if(!d.isConnected||project!==S.projectName)return;
   drafts.set(project,{file:selection.file,line:selection.line,column:selection.column,from:selection.from,to:selection.to,quote:excerpt(selection.text),body:''});
  }
 }
 if(!d.isConnected||project!==S.projectName)return;
 if(drafts.has(project))compose(drafts.get(project));
 let checkingOverview=false;
 async function refreshOverview(){
  if(checkingOverview||!overview||resolved)return;
  checkingOverview=true;
  try{
   if(await tracks.overview(navigation.signal)&&overview&&d.isConnected)render();
  }finally{checkingOverview=false}
 }
 let refreshing=false,refreshError='';
 async function refresh(){
  // Starting a second poll would invalidate the first response on slow links.
  if(refreshing||writes.has(project))return;
  refreshing=true;
  const seq=++request;
  try{
   const data=await manage({});
   if(seq!==request||!d.isConnected)return;
   if(error.textContent===refreshError)error.textContent='';
   refreshError='';
   if(!log.childElementCount||JSON.stringify(data.notes)!==JSON.stringify(notes)){
    notes=data.notes;render();
   }
  }catch(e){
   if(seq===request&&d.isConnected&&(!error.textContent||error.textContent===refreshError))
    error.textContent=refreshError=e.message;
  }finally{refreshing=false}
 }
 const onFile=()=>{if(file!==S.activeTab)render()};
 const onAccess=()=>{
  if(writable()&&drafts.has(project)&&!composer.childElementCount)compose(drafts.get(project));
  composer.hidden=!writable()||!composer.childElementCount;
  render();
 };
 document.addEventListener('track-access',onAccess);
 d.addEventListener('close',()=>document.removeEventListener('track-access',onAccess));
 document.addEventListener('review-file',onFile);
 document.addEventListener('track-list',render);d.addEventListener('close',()=>document.removeEventListener('track-list',render));
 const timer=setInterval(()=>{
  if(document.hidden||!d.isConnected||d.parentNode.classList.contains('collapsed'))return;
  refresh();
  refreshOverview().catch(e=>{if(d.isConnected)error.textContent=e.message});
 },3000);
 d.addEventListener('close',()=>{clearInterval(timer);document.removeEventListener('review-file',onFile)});
 render();refresh();
}

