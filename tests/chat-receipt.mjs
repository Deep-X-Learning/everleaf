import assert from 'node:assert/strict';
import { chatStore, context, moveDraft } from '../payload/fast/tinyleaf/static/js/chat-history.js';

const save = chatStore('project','codex','web',en=>en);
const body={messages:[{role:'user',content:'Test'}],paths:[]};
const request={chat:'chat',projectId:'project-id',version:3,body};
const receipt={active:'chat',projectId:'project-id',rows:[{chat:'chat',version:4}],body};
let snapshot=receipt;
const calls=[];
globalThis.fetch=async (_url,opts)=>{
  const {op}=JSON.parse(opts.body);
  calls.push(op);
  if(op==='save')throw new Error('Lost response');
  return Response.json(snapshot);
};
assert.deepEqual(await save('save',request),{version:4});
assert.deepEqual(calls,['save','load']);
for(const change of [
  {projectId:'different'}, {active:'different'}, {rows:[{chat:'chat',version:5}]},
  {body:{...body,paths:null}}, {rows:[]}
]){
  snapshot={...receipt,...change};
  await assert.rejects(save('save',request),/Lost response/);
}
assert.equal(calls.filter(op=>op==='save').length,6);

const longTurn=[
  {role:'user',content:'Review this paper',files:'private'},
  {role:'agent',content:'Start'+'📝'.repeat(26000)+'Conclusion',steps:['private']}
];
const recent=context([...body.messages,...longTurn],2);
assert.deepEqual(recent.map(m=>m.role),['user','agent']);
assert.equal(recent[0].content,longTurn[0].content);
assert.ok(recent[1].content.endsWith('Conclusion'));
assert.ok(recent[0].content.length+recent[1].content.length<=48000);
assert.doesNotMatch(JSON.stringify(recent),/private/);
assert.doesNotThrow(()=>encodeURIComponent(recent[1].content));
assert.deepEqual(context(longTurn,0),[]);

const deletion={projectId:request.projectId,chat:request.chat,version:3};
globalThis.fetch=async (_url,opts)=>{
  const {op,chat}=JSON.parse(opts.body);
  calls.push(op);
  if(op==='delete')throw Error('Lost deletion receipt');
  assert.equal(chat,'');
  return Response.json(snapshot);
};
snapshot={projectId:request.projectId,rows:[{chat:'other'}]};
assert.deepEqual(await save('delete',deletion),{});
for(snapshot of [receipt,{projectId:'other',rows:[]},{projectId:request.projectId,rows:[{}]},{}]){
  await assert.rejects(save('delete',deletion),/Lost deletion receipt/);
}
assert.deepEqual(calls.slice(-10),Array(5).fill(['delete','load']).flat());
let checks=0;
globalThis.fetch=async (_url,opts)=>{
  if(JSON.parse(opts.body).op==='delete')return new Response(null,{status:409});
  checks++;
  return Response.json({projectId:request.projectId,rows:[]});
};
await assert.rejects(save('delete',deletion),/Chat changed/);
assert.equal(checks,0);

// A first save can finish after the panel's close handler stashes the next prompt.
const drafts=new Map();
let acknowledge;
globalThis.fetch=()=>new Promise(resolve=>{acknowledge=resolve});
const retry=save('save',{...request,version:0}).then(()=>moveDraft(drafts,'new',request.chat));
const followUp={text:'Review the next section',files:[{label:'results.tex'}]};
drafts.set('new',followUp);
acknowledge(Response.json({version:1}));
await retry;
assert.equal(drafts.has('new'),false);
assert.equal(drafts.get(request.chat),followUp);
moveDraft(drafts,'new',request.chat);
assert.equal(drafts.get(request.chat),followUp);
