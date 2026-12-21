// Apply through the editor so undo, dirty state and live sync see one change.
let editor;
export function configureEdits(context){editor=context}

export function listSources(){
 return (editor?.S.files||[]).filter(path=>/\.(tex|bib|sty|cls|ltx|bst|md|txt)$/i.test(path)
  && !path.split('/').some(part=>!part||part.startsWith('.')||part==='build')
  && !/[\\\x00-\x1f]/.test(path));
}
const normalize=text=>text.replace(/\r\n?/g,'\n');
async function load(path){
 const {S,team,api,enc}=editor;
 return document.documentElement.dataset.workspace?team.sync(path):
  api('GET','/api/projects/'+enc(S.projectName)+'/files/'+enc(path));
}
export async function readSource(path){
 const {S}=editor, project=S.projectName;
 if(!project||!listSources().includes(path))throw Error('Invalid source');
 const data=S.editors.has(path)?null:await load(path);
 if(project!==S.projectName||!listSources().includes(path))throw Error('Project changed');
 return S.editors.get(path)?.view.state.doc.toString()??normalize(data.content);
}

const pending=new Set(), completed=new WeakSet();
function editable(){
 const {team,canEdit}=editor;
 return canEdit()&&!team.tracks.enabled()&&!['view','review'].includes(team.room()?.access);
}

// Every proposal uses coordinates in the original snapshot, even after reload.
export function appliedSnapshot(edits,sources){
 const expected=new Map(sources),applied=new Map();
 for(const edit of edits){
  if(edit.decision!=='applied')continue;
  const {path,original,replacement}=edit,source=sources.get(path);
  if(typeof source!=='string'||typeof original!=='string'||(!original.trim()&&original!==source)||typeof replacement!=='string')continue;
  const start=source.indexOf(original),end=start+original.length;
  if(start<0||source.lastIndexOf(original)!==start)continue;
  if(!applied.has(path))applied.set(path,[]);
  const insert=normalize(replacement);
  applied.get(path).push({start,end,insert,delta:insert.length-original.length});
 }
 for(const [path,ranges] of applied){
  let text=sources.get(path),limit=text.length;
  for(const {start,end,insert} of ranges.sort((a,b)=>b.start-a.start)){
   if(end>limit){text=null;break}
   text=text.slice(0,start)+insert+text.slice(end);
   limit=start;
  }
  expected.set(path,text);
 }
 return {expected,applied};
}

export function renderEdits(parent,edits,sources,review){
 const {S,tr,team,openFile,saveCurrentFile}=editor, project=S.projectName;

 const stale=tr('Source changed. Request a new suggestion.','源文件已更改，请重新请求建议。');
 const locked=tr('Editing permission and Editing mode required.','需要编辑权限并切换到编辑模式。');
 if(!Array.isArray(edits))return;
 const {expected,applied}=appliedSnapshot(review?edits:[],sources);
 for(const edit of edits){
  const {path,original,replacement}=edit||{};
  const source=sources.get(path);
  if(typeof source!=='string'||!listSources().includes(path)||typeof original!=='string'||
     (!original.trim()&&original!==source)||typeof replacement!=='string'||replacement.includes('\0'))continue;
  const insert=normalize(replacement), start=source.indexOf(original), end=start+original.length;
  if(insert===original)continue;
  const card=team.make(parent,'section','','ai-edit');
  team.make(card,'strong',path);
  if(review){
   review.diff(card,source,edit,team.make,tr);
   const reject=team.make(card,'button',tr('Reject','拒绝'),'chat-reject');
   reject.disabled=!!edit.decision;
   reject.onclick=()=>{
    if(pending.has(path)||edit.decision)return;
    edit.decision='rejected';button.disabled=reject.disabled=true;
    status.textContent=tr('Rejected','已拒绝');review.save();
   };
  }else{
  team.make(card,'pre','− '+original,'ai-before');
  team.make(card,'pre','+ '+(insert||tr('(delete)','（删除）')),'ai-after');
  }
  const button=team.make(card,'button',tr('Apply edit','应用修改'),'ai-apply');
  button.type='button';
  const status=team.make(card,'div','','ai-status');
  status.setAttribute('role','status');
  if(review&&edit.decision==='rewound'){button.disabled=true;status.textContent=tr('Rewound','已回退');continue}
  if(review&&edit.decision==='rejected'){button.disabled=true;status.textContent=tr('Rejected','已拒绝');continue}
  if(completed.has(edit)||review&&edit.decision==='applied'){button.disabled=true;status.textContent=tr('Applied','已应用');continue}
  if(start<0||source.lastIndexOf(original)!==start||!editable()){
   status.textContent=!editable()?locked:tr('No unique match in source.','原文没有唯一匹配。');
   button.disabled=true;
   continue;
  }
  button.onclick=async()=>{
   if(pending.has(path)||completed.has(edit)||(review&&edit.decision))return;
   if(!await everConfirm(tr('Apply this edit to ','确认修改 ')+path+'?',tr('Apply edit','应用修改')))return;
   if(pending.has(path)||completed.has(edit)||edit.decision||!card.isConnected)return;
   pending.add(path);
   button.disabled=true;
   let changed=false;
   try{
    const valid=()=>project===S.projectName&&listSources().includes(path)&&card.isConnected;
    if(!valid()){status.textContent=stale;return}
    if(!editable()){status.textContent=locked;return}
    status.textContent=tr('Checking source…','检查原文中…');
    if(review)await review.authorize();
    if(!valid()||!editable()){status.textContent=locked;return}
    await openFile(path);
    const entry=S.editors.get(path);
    if(!entry||!valid()){status.textContent=stale;return}
    const {view,live}=entry, before=expected.get(path);
    if(live){
     await team.flush(path);
     if(!valid()){status.textContent=stale;return}
     const current=await team.sync(path,{base:live.version});
     if(!['edit','owner'].includes(current.access)){status.textContent=locked;return}
     if(current.version!==live.version||live.pending||live.flight){status.textContent=stale;return}
    }
    else {
     const disk=await load(path);
     if(normalize(disk.content)!==before&&
        !(S.modified.has(path)&&entry.mtime&&disk.mtime===entry.mtime)){
      status.textContent=stale;return;
     }
    }
    if(review)await review.authorize();
    if(!valid()||entry!==S.editors.get(path)||view.state.doc.toString()!==before){
     status.textContent=stale;return;
    }
    if(!editable()||view.state.readOnly||live?.readonly){status.textContent=locked;return}
    // Coordinates are relative to the snapshot sent with this request.
    const prior=applied.get(path)||[];
    let from=start;
    for(const range of prior){
     if(range.end<=start)from+=range.delta;
     else if(range.start<end){status.textContent=stale;return}
    }
    const to=from+original.length;
    if(before.slice(from,to)!==original){status.textContent=stale;return}
    const after=before.slice(0,from)+insert+before.slice(to);
    review?.beforeApply?.(edit);
    view.dispatch({changes:{from,to,insert},selection:{anchor:from,head:from+insert.length},scrollIntoView:true});
    changed=view.state.doc.toString()!==before;
    if(!changed){status.textContent=locked;return}
    if(view.state.doc.toString()!==after){status.textContent=stale;return}
    if(await saveCurrentFile(false,path)===false)throw Error('Save failed');
    completed.add(edit);
    if(review){
     edit.decision='applied';
     card.querySelector('.chat-reject').disabled=true;
     status.textContent=tr('Saving decision…','正在保存审阅结果…');
     await review.save(edit);
    }
    expected.set(path,after);
    applied.set(path,[...prior,{start,end,delta:insert.length-original.length}]);
    status.textContent=tr('Applied','已应用');
   }catch{
    status.textContent=changed?tr('Edited locally. Check save status before closing.','已在本地修改，关闭前请检查保存状态。'):
     tr('Could not verify the source. Try again.','无法验证原文，请重试。');
   }finally{
    pending.delete(path);
    if(!changed&&!edit.decision&&!completed.has(edit))button.disabled=false;
   }
  };
 }
}
