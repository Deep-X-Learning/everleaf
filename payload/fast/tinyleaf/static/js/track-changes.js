import {activeFor,paragraph,proofread} from './ai-proofread.js?v=aiwrite1';
import {preferences as store} from './account-store.js?v=revoke1';
import {checkWriting} from './writing.js?v=write2';
// Ranges originate in the server's confirmed document. Map decorations through
// pending CodeMirror transactions until a new confirmed snapshot arrives.
export function trackChanges({S,Transaction,room,sync,flush,poll,make,tr,toast,Decoration,EditorView,WidgetType,StateField,StateEffect,scheduleBuild,openFile,comments}){
 let mode=false,popup,pinned=false,cache=Object.create(null),project,deciding=false;
 const enabled=()=>room()?.access==='review'||(room()?.access!=='view'&&mode);
 const canDecide=()=>!['review','view'].includes(room()?.access)&&document.getElementById('editor-mode')?.dataset.mode!=='view';
 const key=()=>'track-mode:'+document.documentElement.dataset.workspace+':'+S.projectName;
 function setMode(value){
  // Forced roles affect enabled(), not the user's preferred editing mode.
  if(['review','view'].includes(room()?.access)){hide();return}
  if(value!==mode)for(const [file,e] of S.editors)if(e.live?.pending)poll(file);
  mode=value;
  sessionStorage.setItem(key(),value?'1':'0');
  hide();
 }
 function activate(){
  project=S.projectName;cache=Object.create(null);hide();mode=sessionStorage.getItem(key())==='1';
  document.dispatchEvent(new Event('track-access'));
 }
 const setMarks=StateEffect.define();
 class Deleted extends WidgetType{
  constructor(row){super();this.row=row}
  eq(other){return other.row.id===this.row.id}
  toDOM(){
   const el=document.createElement('span');el.className='tracked-delete';
   el.textContent=this.row.old.slice(0,45)+(this.row.old.length>45?'…':'');
   el.dataset.track=this.row.id;el.title=this.row.author;return el;
  }
 }
 function marks(rows){
  const ranges=[];
  for(const r of rows){
   if(r.from===r.to)ranges.push(Decoration.widget({widget:new Deleted(r),side:-1}).range(r.from));
   else ranges.push(Decoration.mark({class:'tracked-insert',attributes:{'data-track':r.id,title:r.author}}).range(r.from,r.to));
  }
  return Decoration.set(ranges,true);
 }
 function setup(file,state,data,extensions){
  state.rows=cache[file]=data.suggestions||[];state.stale=!!data.staleReview;
  extensions.push(StateField.define({
   create:()=>marks(state.rows),
   update(value,tx){
    for(const effect of tx.effects)if(effect.is(setMarks))return marks(effect.value);
    return value.map(tx.changes);
   },provide:f=>EditorView.decorations.from(f)
  }));
 }
 function update(file,{view,live},data){
  const rows=data.suggestions||[];
  if(live.stale===!!data.staleReview&&JSON.stringify(live.rows)===JSON.stringify(rows)&&!live.refreshMarks){
   // An overview can replace an inactive tab's cache before it polls again.
   if(cache[file]!==live.rows&&JSON.stringify(cache[file]||[])!==JSON.stringify(rows)){
    cache[file]=live.rows;
    document.dispatchEvent(new Event('track-list'));
   }
   return;
  }
  live.refreshMarks=false;live.stale=!!data.staleReview;
  cache[file]=live.rows=rows;
  view.dispatch({effects:setMarks.of(rows)});
  if(file===S.activeTab&&!popup?.classList.contains('writing-popup'))hide();
  document.dispatchEvent(new Event('track-list'));
 }
 let overviewRequest=0;
 async function overview(signal){
  const scope=project,request=++overviewRequest;
  // The overview uses document sync. Preview tabs have no text buffer.
  const file=S.editors.get(S.activeTab)?.live?S.activeTab:
   [...S.editors].find(([path,entry])=>entry.live&&S.files.includes(path))?.[0]||
   (S.files.includes(S.mainFile)?S.mainFile:null);
  if(!file||signal?.aborted)return;
  const data=await sync(file,{overview:true,base:S.editors.get(file)?.live?.version});
  if(signal?.aborted||project!==scope||request!==overviewRequest||!data.overview)return false;
  const next=Object.assign(Object.create(null),data.overview);
  // Inactive tabs do not poll. Their last known rows may be arbitrarily old.
  for(const [name,{live}] of S.editors){
   if(live&&(name===S.activeTab||live.pending||live.flight))next[name]=live.rows;
  }
  if(JSON.stringify(cache)===JSON.stringify(next))return false;
  cache=next;
  return true;
 }
 function hide(){popup?.remove();popup=null;pinned=false}
 function diff(parent,r){
  if(r.old)make(parent,'del',r.old);
  if(r.new)make(parent,'ins',r.new);
 }
 async function locate(file,r,signal){
  const scope=project;
  if(S.activeTab!==file)await openFile(file,false,null,signal);
  if(signal?.aborted||project!==scope||S.activeTab!==file)return;
  await flush(file);
  if(signal?.aborted||project!==scope||S.activeTab!==file)return;
  const view=S.editors.get(file)?.view;
  const current=S.editors.get(file)?.live?.rows.find(x=>x.id===r.id);
  if(!view||S.activeTab!==file||!current)throw Error(tr('Suggestion changed.','修订已变化。'));
  view.dispatch({selection:{anchor:current.from,head:current.to},scrollIntoView:true});view.focus();
  requestAnimationFrame(()=>{if(!signal?.aborted&&S.editorView===view)show(file,[current])});
 }
 async function decide(file,items,action){
  if(!canDecide()||deciding||!items.length)return;
  if(items.length>1&&!await everConfirm((action==='accept'?tr('Accept selected changes','接受选中的修订'):tr('Reject selected changes','拒绝选中的修订'))+' ('+items.length+')?',action==='accept'?tr('Accept','接受'):tr('Reject','拒绝'),{danger:action!=='accept'}))return;
  deciding=true;
  const scope=project;
  try{
   if(file!==S.activeTab)await openFile(file);
   await flush(file);
   const entry=S.editors.get(file);
   if(project!==scope||!entry?.live||!canDecide())return;
   const ids=items.map(x=>x.id);
   if(!ids.every(id=>entry.live.rows.some(x=>x.id===id)))throw Error(tr('Suggestion changed.','修订已变化。'));
   await sync(file,{base:entry.live.version,decision:{action,ids},tx:crypto.randomUUID()});
   hide();
   if(project!==scope)return;
   await flush(file);
   if(action==='reject'&&S.autoCompile)scheduleBuild();
  }catch(e){toast(e.message,'error')}finally{deciding=false}
 }
 function controls(parent,file,items){
  if(!canDecide())return;
  for(const action of ['accept','reject']){
   const b=make(parent,'button',action==='accept'?tr('Accept','接受'):tr('Reject','拒绝'),'track-'+action);
   if(items.length>1)make(b,'span',String(items.length));
   b.onclick=()=>decide(file,items,action);
  }
 }
 function render(log,all,file,signal){
  let count=0;
  if(S.editors.get(file)?.live?.stale)make(log,'p',tr('File changed outside the editor. Suggestions are paused.','文件已在外部修改，修订已暂停。'));
  for(const [name,rows] of Object.entries(cache)){
   if(!rows.length||(!all&&file!==name))continue;
   if(rows.length>1&&canDecide()){
    const batch=make(log,'div','','review-card track-batch');
    make(batch,'strong',name);
    controls(make(batch,'div','','track-actions'),name,rows);
   }
   for(const r of rows){
    count++;
    const card=make(log,'article','','review-card track-card');
    const link=make(card,'button',name+' · '+r.line);
    link.onclick=()=>locate(name,r,signal).catch(e=>{if(!signal?.aborted)toast(e.message,'error')});
    make(card,'strong',r.author);make(card,'small',new Date(r.stamp*1000).toLocaleString());
    diff(make(card,'div','','track-diff'),r);
    const actions=make(card,'div','','track-actions');
    controls(actions,name,[r]);
    if(room()?.access!=='view'){
     const comment=make(actions,'button',tr('Comment','评论'));
     comment.onclick=()=>comments({file:name,line:r.line,text:r.new||r.old});
    }
   }
  }
  return count;
 }
 const refreshWriting=StateEffect.define();
 const languageMarks=StateField.define({
  create:()=>Decoration.none,
  update(value,tx){
   for(const effect of tx.effects)if(effect.is(refreshWriting))return effect.value;
   return tx.docChanged?Decoration.none:value;
  },provide:f=>EditorView.decorations.from(f)
 });
 const checks=new WeakMap(),runners=new WeakMap();
 function checkParagraph(){
  const run=runners.get(S.editorView);
  if(!run)throw Error(tr('Open a .tex file and enable Writing suggestions.','请打开 .tex 文件并启用英语写作建议。'));
  run.check(true);
 }
 function writingStatus(){
  const btn=document.getElementById('writing-status');
  if(!btn)return;
  btn.hidden=!S.activeTab?.toLowerCase().endsWith('.tex');
  if(btn.hidden)return;
  const check=checks.get(S.editorView),off=btn.dataset.off==='true'&&!activeFor(S.projectName);
  const n=check?.rows.length;
  btn.textContent='Aa '+(off?tr('Off','关'):n??'…');
  btn.dataset.found=String(n>0&&!off);
  btn.title=off?tr('Enable local English suggestions','启用本地英语写作建议'):
   !check?tr('Checking English locally…','正在本地检查英语…'):
   n?tr('Local English suggestions · Next suggestion','本地英语写作建议 · 下一条'):
   tr('No local suggestions for this file','当前文件未匹配本地英语规则');
  if(activeFor(S.projectName)&&!off){
   const status=runners.get(S.editorView)?.status;
   btn.textContent='AI '+(status==='busy'?'…':status==='error'?'!':n??'…');
   btn.title=status==='error'?tr('ModelScope unavailable. Local checks remain on.','魔搭校对失败，本地检查仍可用。'):tr('ModelScope and local suggestions','魔搭和本地英语建议');
  }
  btn.setAttribute('aria-label',btn.title);
 }
 function nextWriting(){
  const view=S.editorView,check=checks.get(view);
  if(!check?.rows.length){toast(document.getElementById('writing-status').title,'info');return}
  const row=check.rows.find(r=>r.from>view.state.selection.main.head)||check.rows[0];
  view.dispatch({selection:{anchor:row.from},effects:EditorView.scrollIntoView(row.from,{y:'center'})});
  view.focus();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(view===S.editorView&&checks.get(view)===check)openWriting(check,row);
  }));
 }
 document.addEventListener('review-file',()=>requestAnimationFrame(writingStatus));
 function writing(ViewPlugin){
  return [languageMarks,ViewPlugin.define(watchWriting)];
 }
 function watchWriting(view){
  const ignored=new Set();
  let timer,delay,controller,remote=[],local=[],disposed=false;
  function cancel(){
   clearTimeout(delay);controller?.abort();controller=null;runner.status='';
  }
  const paint=()=>{
   if(disposed)return;
   const doc=view.state.doc,source=doc.toString();
   const terms=key=>(store.getItem('desk-'+key)||'').toLowerCase().split('\n').filter(Boolean);
   const blocked=new Set(terms('blocked')),dictionary=new Set(terms('dictionary'));
   const rows=[...remote,...local.filter(r=>!remote.some(x=>x.from<r.to&&r.from<x.to))].filter(r=>{
    r.key=r.from+'|'+source.slice(Math.max(0,r.from-15),r.to+15);
    const original=source.slice(r.from,r.to).toLowerCase();
    return !ignored.has(r.key)&&!blocked.has(original)&&!dictionary.has(original);
   }).sort((a,b)=>a.from-b.from);
   const ranges=rows.map(r=>Decoration.mark({class:'writing-suggestion',attributes:{'data-writing':String(r.from),title:r.kind==='model'?tr('ModelScope suggestion','魔搭建议'):tr('Local writing suggestion','本地写作建议')}}).range(r.from,r.to));
   checks.set(view,{doc,rows,reject(items){items.forEach(r=>ignored.add(r.key));paint()}});
   if(view===S.editorView&&popup?.classList.contains('writing-popup'))hide();
   view.dispatch({effects:refreshWriting.of(Decoration.set(ranges,true))});writingStatus();
  };
  const scan=()=>{local=store.getItem('desk-writing')==='0'?[]:checkWriting(view.state.doc.toString());paint()};
  async function check(manual=false){
   cancel();
   if(!manual&&Date.now()<runner.pauseUntil)return;
   const name=S.projectName,doc=view.state.doc;
   if(disposed||!activeFor(name)||view!==S.editorView||document.hidden||document.querySelector('#projects-home[open]'))return;
   const block=paragraph(doc.toString(),view.state.selection.main.head);
   if(!block){
    if(manual)toast(tr('Place the cursor in an English paragraph.','请将光标移到英文段落中。'),'info');
    writingStatus();return;
   }
   const current=controller=new AbortController();
   const timeout=setTimeout(()=>current.abort(),45000);
   runner.status='busy';writingStatus();
   try{
    const rows=await proofread(name,block,current.signal);
    if(current!==controller||disposed||view!==S.editorView||view.state.doc!==doc||!activeFor(name))return;
    if(current.signal.aborted)throw Error('timeout');
    remote=rows;runner.status='';runner.pauseUntil=0;runner.warned=false;paint();
    if(manual)toast(tr('ModelScope suggestions: ','魔搭建议数：')+rows.length,'info');
   }catch(err){
    if(controller!==current)return;
    runner.status='error';
    const code=/^HTTP [0-9]+$/.test(err.message)?' ('+err.message+')':'';
    if(err.message==='balance'||err.message==='limit')runner.pauseUntil=Date.now()+(err.message==='balance'?300000:60000);
    const reason=err.message==='truncated'?tr('Proofreading reached the output limit. Try a shorter paragraph.','校对结果达到输出上限，请尝试较短的段落。'):
      err.message==='balance'?tr('Insufficient ModelScope balance. Automatic proofreading paused for 5 minutes.','魔搭余额不足，自动校对暂停 5 分钟。'):
      err.message==='limit'?tr('ModelScope quota or rate limit reached. Automatic proofreading paused for 1 minute.','魔搭额度或请求频率受限，自动校对暂停 1 分钟。'):
      tr('ModelScope proofreading failed. Check your model and quota.','魔搭校对失败，请检查模型与额度。')+code;
    if(manual||!runner.warned)toast(reason,'error');
    runner.warned=true;
   }finally{
    clearTimeout(timeout);
    if(current===controller){controller=null;writingStatus()}
   }
  }
  const runner={check,status:''};runners.set(view,runner);
  const reset=()=>{cancel();remote=[];runner.warned=false;runner.pauseUntil=0;scan()};
  const leave=()=>{cancel();writingStatus()};
  document.addEventListener('proofread-settings',reset);
  document.addEventListener('review-file',leave);
  const schedule=()=>{clearTimeout(timer);timer=setTimeout(scan,350)};
  schedule();
  return {update(u){
    if(!u.docChanged)return;
    cancel();remote=[];local=[];checks.delete(view);writingStatus();
    if(view===S.editorView&&popup?.classList.contains('writing-popup'))hide();
    schedule();
    if(activeFor(S.projectName)&&view===S.editorView&&u.transactions.some(tx=>!tx.annotation(Transaction.remote)&&!tx.isUserEvent('input.complete')&&(tx.isUserEvent('input')||tx.isUserEvent('delete')))){
     const at=u.state.selection.main.head;
     delay=setTimeout(()=>{if(view.state.selection.main.head===at)check()},1600);
    }
   },
   destroy(){disposed=true;cancel();clearTimeout(timer);checks.delete(view);runners.delete(view);
    document.removeEventListener('proofread-settings',reset);document.removeEventListener('review-file',leave);if(view===S.editorView)hide()}};
 }
 function languageActions(parent,file,rows,view){
  const check=checks.get(view);
  if(!check)return;
  for(const accept of [true,false]){
   if(accept&&(room()?.access==='view'||view.state.readOnly))continue;
   const b=make(parent,'button',accept?tr('Accept','接受'):tr('Reject','拒绝'),accept?'track-accept':'track-reject');
   if(rows.length>1)make(b,'span',String(rows.length));
   b.onclick=()=>{
    hide();
    if(view!==S.editorView||S.activeTab!==file||view.state.doc!==check.doc||checks.get(view)!==check)return;
    if(!accept){check.reject(rows);return}
    if(view.state.readOnly||room()?.access==='view')return;
    view.dispatch({changes:rows.map(r=>({from:r.from,to:r.to,insert:r.new})),userEvent:'input.complete'});
    view.focus();
   };
  }
 }
 function show(file,rows,language=false){
  const view=S.editorView,live=S.editors.get(file)?.live;
  if(!view||S.activeTab!==file||!rows.length||(!language&&(live?.pending||live?.flight))||rows.some(r=>r.to>view.state.doc.length))return;
  const doc=view.state.doc,first=rows[0],last=rows.at(-1);
  const rect=view.coordsAtPos(first.from)||view.coordsAtPos(view.state.selection.main.head)||view.dom.getBoundingClientRect();
  if(!rect)return;
  hide();
  popup=make(document.body,'section','','track-popup');
  popup.classList.toggle('writing-popup',language);
  popup.setAttribute('role','dialog');popup.setAttribute('aria-label',language?tr('Writing suggestions','英语写作建议'):tr('Tracked changes','修订建议'));
  const text=make(popup,'div','','track-diff');
  let pos=language?first.start:Math.max(doc.lineAt(first.from).from,first.from-80);
  for(const r of rows){
   const gap=doc.sliceString(pos,r.from);
   text.append(gap.length>160?gap.slice(0,72)+' … '+gap.slice(-72):gap);
   diff(text,r);pos=r.to;
  }
  text.append(doc.sliceString(pos,language?last.end:Math.min(doc.lineAt(last.to).to,pos+80)));
  text.title=language?tr('Writing suggestions','英语写作建议'):[...new Set(rows.map(r=>r.author))].join(', ');
  if(language)make(popup,'div',rows.some(r=>r.kind==='model')?
   (rows.every(r=>r.kind==='model')?tr('ModelScope proofreading','魔搭英语校对'):tr('ModelScope and local suggestions','魔搭及本地建议')):rows.some(r=>r.kind==='style')?tr('Local English check · Includes optional wording suggestions','本地英语检查 · 含可选措辞建议'):tr('Local English check','本地英语检查'),'writing-origin');
  const actions=make(popup,'footer','','track-actions');
  const preview=make(actions,'button','','track-preview');
  preview.title=tr('Preview accepted text','预览接受后的正文');
  preview.setAttribute('aria-label',preview.title);
  preview.setAttribute('aria-pressed','false');
  preview.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 7C9 3 16 4 16 7M3 12H21M8 17C9 21 16 20 16 17"/></svg>';
  preview.onclick=()=>preview.setAttribute('aria-pressed',String(text.classList.toggle('accepted-preview')));
  const pin=make(actions,'button','','track-pin');pin.title=tr('Pin','固定');pin.setAttribute('aria-label',pin.title);
  pin.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h12v2l-2 1v8l4 3v2h-7l-1 5-1-5H4v-2l4-3V5L6 4z"/></svg>';
  pin.onclick=()=>{pinned=!pinned;pin.setAttribute('aria-pressed',String(pinned))};
  if(language)languageActions(actions,file,rows,view);else controls(actions,file,rows);
  const close=make(actions,'button','×','track-close');close.title=tr('Dismiss','收起');close.setAttribute('aria-label',close.title);close.onclick=hide;
  close.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M5 5l14 14"/></svg>';
  const box=view.scrollDOM.getBoundingClientRect();
  const left=Math.max(box.left+4,rect.left-popup.offsetWidth/2);
  popup.style.left=Math.max(6,Math.min(innerWidth-popup.offsetWidth-6,left))+'px';
  popup.style.top=Math.max(6,rect.bottom+popup.offsetHeight+6<innerHeight?rect.bottom+5:rect.top-popup.offsetHeight-5)+'px';
 }
 function openWriting(check,item){
   const before=check.doc.sliceString(Math.max(0,item.from-400),item.from);
   const after=check.doc.sliceString(item.to,item.to+400);
   const start=item.from-before.split(/(?:[.!?]\s+|\n\s*\n)/).at(-1).length;
   const stop=after.search(/[.!?](?=\s|$)|\n\s*\n/);
   const end=item.to+(stop<0?after.length:stop+1);
   const rows=check.rows.filter(r=>r.from>=start&&r.to<=end).map(r=>({...r,start,end}));
   show(S.activeTab,rows,true);
 }
 document.addEventListener('click',e=>{
  const word=e.target.closest('[data-writing]');
  if(word){
   const check=checks.get(S.editorView);
   const item=check?.rows.find(r=>r.from===Number(word.dataset.writing));
   if(!item||check.doc!==S.editorView.state.doc)return;
   openWriting(check,item);return;
  }
  const mark=e.target.closest('[data-track]');
  if(mark){
   const rows=cache[S.activeTab]||[],r=rows.find(x=>x.id===mark.dataset.track);
   if(r&&S.editorView.state.selection.main.empty)show(S.activeTab,rows.filter(x=>x.line===r.line));
  }else if(!pinned&&!popup?.contains(e.target)&&!e.target.closest('.cm-content'))hide();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
 document.addEventListener('review-file',hide);
 document.addEventListener('scroll',e=>{if(!pinned&&e.target===S.editorView?.scrollDOM)hide()},true);
 document.addEventListener('mouseup',e=>{
  if(!e.target.closest('.cm-content'))return;
  requestAnimationFrame(()=>{
   const range=S.editorView?.state.selection.main;
   if(!range||range.empty){if(!pinned&&!e.target.closest('[data-track],[data-writing]'))hide();return}
   selected(range);
  });
 });
 function selected(range){
  const rows=(cache[S.activeTab]||[]).filter(r=>r.from===r.to?r.from>=range.from&&r.to<=range.to:r.to>range.from&&r.from<range.to);
  if(rows.length)show(S.activeTab,rows);
 }
 document.addEventListener('keyup',e=>{
  if(!S.editorView?.hasFocus||e.key==='Escape')return;
  const range=S.editorView.state.selection.main;
  if(!range.empty&&(e.key.toLowerCase()==='a'||e.key.startsWith('Arrow')||e.key==='Shift'))selected(range);
 });
 return {checkParagraph,nextWriting,writingStatus,writing,enabled,setMode,activate,update,setup,render,overview};
}
