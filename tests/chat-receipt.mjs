import assert from 'node:assert/strict';
import { chatStore, context } from '../payload/fast/tinyleaf/static/js/chat-history.js';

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
