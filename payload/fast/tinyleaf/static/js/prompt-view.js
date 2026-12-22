import {icon} from './turn-view.js?v=2';
import {appliedSnapshot,listSources} from './ai-apply.js?v=syncblank1';

export function promptView({block,msg,claude,make,tr}){
 const date=new Date(msg.sentAt);
 const stamp=()=>{
  if(!Number.isFinite(date.getTime()))return;
  const el=make(block,'time',date.toLocaleTimeString(claude?'en-US':'en-GB',{hour:claude?'numeric':'2-digit',minute:'2-digit'}));
  el.title=date.toLocaleString();el.dateTime=date.toISOString();
  return el;
 };
 if(claude)stamp();
 if(!claude&&msg.thumbs?.length){
  const strip=make(block,'div','','prompt-images');
  for(const src of msg.thumbs){
   if(!/^data:image\/jpeg;base64,/.test(src))continue;
   const thumb=make(strip,'img');
   thumb.src=src;thumb.alt=tr('Attached image','附件图片');
  }
 }
 if(msg.files)make(block,'small',msg.files);
 make(block,'p',msg.content);
 return claude?null:stamp;
}

export function rewindMenu({block,make,tr,action,run,enabled}){
 const trigger=make(block,'button','','rewind-trigger');
 icon(trigger,'rewind',tr('Rewind','回退'));
 const menu=make(block,'div','','rewind-options');
 menu.hidden=true;
 function toggle(open){
  menu.hidden=!open;trigger.ariaExpanded=String(open);
  if(open){
   for(const button of menu.querySelectorAll('[data-restore]')){
    button.disabled=!enabled();
    button.title=button.disabled?tr('No applied edits to existing files','没有已应用的现有文件修改'):'';
   }
   const log=block.closest('.code-log');
   const bounds=log.getBoundingClientRect();
   menu.classList.toggle('above',trigger.getBoundingClientRect().bottom+menu.offsetHeight>bounds.bottom&&trigger.getBoundingClientRect().top-bounds.top>menu.offsetHeight);
   menu.scrollIntoView({block:'nearest'});
   menu.querySelector('button').focus({preventScroll:true});
  }
 }
 trigger.ariaExpanded='false';
 trigger.onclick=()=>toggle(menu.hidden);
 block.addEventListener('focusout',e=>{if(!block.contains(e.relatedTarget))toggle(false)});
 block.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggle(false);trigger.focus()}});
 for(const [label,fork,restore] of [
  [tr('Fork session from here','从这里创建会话分支'),true,false],
  [tr('Rewind code to here','将代码回退到这里'),false,true],
  [tr('Fork session and rewind code','创建会话分支并回退代码'),true,true]
 ]){
  const button=action(menu,label,()=>{toggle(false);return run(fork,restore)});
  if(restore)button.dataset.restore='';
 }
}

// Only undo a continuous chain of approved changes in this conversation.
export async function rewindCode({turns,S,team,openFile,saveCurrentFile,canEdit,checkProject,tr,valid,persist}){
 const files=new Map();
 const conflict=path=>Error(tr('Cannot rewind. Check permissions and later changes in ','无法回退，请检查权限和后续修改 ')+path);
 for(const msg of turns){
  if(!msg.edits?.length)continue;
  const {expected,applied}=appliedSnapshot(msg.edits,msg.sources);
  // A snapshot already combines all replacements for this turn and file.
  const counts=new Map();
  for(const {decision,path} of msg.edits){
   if(decision==='applied')counts.set(path,(counts.get(path)||0)+1);
  }
  for(const [path,count] of counts){
   const previous=files.get(path);
   if(applied.get(path)?.length!==count||typeof expected.get(path)!=='string'||(previous&&previous.after!==msg.sources.get(path)))throw conflict(path);
   files.set(path,{before:previous?.before??msg.sources.get(path),after:expected.get(path)});
  }
 }
 if(!files.size)return false;
 const note=tr('Revert the applied edits below? New files are kept.','回退以下已应用的修改？新建文件将保留。');
 if(!await everConfirm(note+'\n'+[...files.keys()].join('\n'),tr('Rewind code','回退代码'),{danger:true}))return false;
 const allowed=()=>valid()&&canEdit()&&!team.tracks.enabled()&&!['review','view'].includes(team.room()?.access);
 for(const [path,file] of files){
  await checkProject();
  if(!allowed()||!listSources().includes(path))throw conflict(path);
  await openFile(path);
  const entry=S.editors.get(path);
  if(!entry||!allowed()||entry.view.state.doc.toString()!==file.after)throw conflict(path);
  const {live}=entry;
  if(live){
   await team.flush(path);
   const remote=await team.sync(path,{base:live.version});
   if(!['edit','owner'].includes(remote.access)||remote.version!==live.version)throw conflict(path);
  }else if(document.documentElement.dataset.workspace)throw conflict(path);
  file.entry=entry;
 }
 await checkProject();
 for(const [path,{entry,after}] of files){
  const {view,live}=entry;
  if(!allowed()||S.editors.get(path)!==entry||live?.readonly||live?.pending||live?.flight||view.state.readOnly||view.state.doc.toString()!==after)throw conflict(path);
 }
 for(const {entry,before,after} of files.values()){
  if(before!==after)entry.view.dispatch({changes:{from:0,to:after.length,insert:before}});
 }
 // A replaced editor returns false. Wait for every file and only record
 // confirmed rewinds, so a partial failure cannot mark the whole turn done.
 const results=await Promise.allSettled([...files].map(async ([path,{entry,before}])=>{
  if(!allowed()||S.editors.get(path)!==entry||entry.view.state.doc.toString()!==before||
     await saveCurrentFile(false,path)===false)throw conflict(path);
  return path;
 }));
 const saved=new Set(results.filter(r=>r.status==='fulfilled').map(r=>r.value));
 if(saved.size){
  for(const msg of turns)for(const edit of msg.edits||[]){
   if(edit.decision==='applied'&&saved.has(edit.path))edit.decision='rewound';
  }
  await persist();
 }
 const failure=results.find(r=>r.status==='rejected');
 if(failure)throw Error(tr('Rewind incomplete. Check local changes and save status. ','回退未完成，请检查本地修改和保存状态。 ')+(failure.reason?.message||''));
 return true;
}

export async function imageAttachment(file){
 const bitmap=await createImageBitmap(file);
 try{
  function jpeg(limit){
   const canvas=document.createElement('canvas'),ratio=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/jpeg',.9);
  }
  return {label:file.name,image:jpeg(2048),thumb:jpeg(240)};
 }finally{bitmap.close()}
}
