import {excerpt} from './claude-memory.js?v=memory2';
import {workspaceFetch} from './workspace-request.js?v=1';
import {diffLines} from '../assets/chat/diff.js';

export function moveDraft(drafts,from,to){
 const draft=drafts.get(from);
 if(!draft||from===to)return;
 drafts.set(to,draft);
 drafts.delete(from);
}

export function chatStore(project,plugin,mode,tr){
 async function call(op,fields={}){
  const res=await workspaceFetch('/account/extension-chats',{method:'POST',redirect:'error',
   signal:AbortSignal.timeout(30000),
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op,project,plugin,mode,...fields})});
  const failure=message=>Object.assign(Error(message),{status:res.status});
  if(res.status===409)throw failure(tr('Chat changed in another tab. Reopen the panel to resolve changes.','其他页面已更改会话，请重新打开侧栏处理冲突。'));
  if(res.status===413)throw failure(tr('Chat storage full. Delete old chats or start a shorter chat.','会话存储已满，请删除旧会话或开始较短的新会话。'));
  if(!res.ok)throw failure(tr('Chat storage unavailable. Check access.','会话存储不可用，请检查项目权限。'));
  return res.json();
 }
 return async (op,fields)=>{
  if(op==='delete'){
   try{return await call(op,fields)}
   catch(error){
    // A definitive rejection must retain the local draft, even if another
    // tab deleted the server copy in the meantime.
    if(error.status>=400&&error.status<500)throw error;
    // A lost acknowledgement must not cause a second delete. Verify only
    // against the authorized project's session list, without loading a chat.
    const latest=await call('load',{chat:''}).catch(()=>null);
    if(fields.projectId && latest?.projectId===fields.projectId &&
       Array.isArray(latest.rows) && latest.rows.every(row=>typeof row?.chat==='string'&&row.chat!==fields.chat))return {};
    throw error;
   }
  }
  if(op!=='save')return call(op,fields);
  const {chat,version,projectId,body}=fields;
  try{
   const receipt=await call(op,fields);
   if(receipt?.version!==version+1)throw Error(tr('Invalid save receipt.','保存回执无效。'));
   return receipt;
  }catch(error){
   // A dropped response need not mean a dropped write. Never replay an edit
   // or accept another tab's newer transcript as a receipt for this one.
   const latest=await call('load',{chat}).catch(()=>null);
   if(latest?.projectId===projectId&&latest?.active===chat&&
      latest.rows?.find(row=>row.chat===chat)?.version===version+1&&
      JSON.stringify(latest.body)===JSON.stringify(body))return {version:version+1};
   throw error;
  }
 };
}
export function context(messages,turns){
 // Preserve complete turns. A long answer must not evict its own prompt
 // or lose the conclusion when the user selects a fixed history length.
 let left=48000;
 const result=[];
 for(let end=messages.length;end>0 && turns>0;turns--){
  let start=end-1;
  if(start>0 && messages[start].role==='agent' && messages[start-1].role==='user')start--;
  const turn=messages.slice(start,end);
  const size=turn.reduce((n,m)=>n+m.content.length,0);
  if(size>left && result.length)break;
  const limit=turn.length===1?left:left-Math.min(left/2,...turn.map(m=>m.content.length));
  result.unshift(...turn.map(({role,content,citations})=>({role,content:excerpt(content,limit),citations})));
  left-=size;
  if(left<=0)break;
  end=start;
 }
 return result;
}

export function reviewDiff(card,source,edit,make,tr){
 const {original,replacement}=edit;
 const start=source.indexOf(original);
 const line=source.slice(0,start).split('\n').length;
 let old=line,next=line;
 const parts=diffLines(original,replacement,{maxEditLength:1500,timeout:80})||
  [{removed:true,value:original},{added:true,value:replacement}];
 const box=make(card,'div','','chat-diff');
 for(const part of parts){
  const lines=part.value.replace(/\n$/,'').split('\n');
  const type=part.added?'plus':part.removed?'minus':'same';
  for(let i=0;i<lines.length;i++){
   if(type==='same'&&i===2&&lines.length>6){
    const n=lines.length-4;
    make(box,'div','⋯ '+n+tr(' unchanged lines',' 行未改动'),'skip');
    old+=n;next+=n;i+=n;
   }
   const a=part.added?'':old++,b=part.removed?'':next++;
   const row=make(box,'div','',type);
   make(row,'span',String(a).padStart(3)+' '+String(b).padStart(3)+' '+(part.added?'+':part.removed?'−':' '),'diff-number');
   make(row,'span',lines[i]);
  }
 }
 if(original.endsWith('\n')!==replacement.endsWith('\n'))make(box,'div',tr('Trailing newline changed','末尾换行已变更'),'skip');
}

export function askPermission(parent,make,tr,signal,requests){
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted();
  const box=make(parent,'section','','chat-approval');
  make(box,'strong',tr('Allow in the temporary copy?','允许在临时副本中执行吗？'));
  for(const r of requests){
   make(box,'div',r.name);
   make(box,'pre',typeof r.input==='string'?r.input:JSON.stringify(r.input,null,2));
  }
  function finish(ok){
   signal.removeEventListener('abort',abort);box.remove();
   if(ok)resolve(ok);else reject(Error(tr('Declined. Run stopped.','已拒绝，本轮已停止。')));
  }
  const abort=()=>finish(false);
  signal.addEventListener('abort',abort,{once:true});
  const buttons=make(box,'div','','approval-actions');
  const deny=make(buttons,'button',tr('Decline','拒绝'));
  const allow=make(buttons,'button',tr('Allow once','允许一次'),'positive');
  const repeat=make(buttons,'button',tr('Allow identical actions this turn','本轮允许相同操作'));
  repeat.onclick=()=>finish('repeat');
  deny.onclick=abort;allow.onclick=()=>finish(true);
  parent.scrollTop=parent.scrollHeight;
  deny.focus({preventScroll:true});
 });
}
