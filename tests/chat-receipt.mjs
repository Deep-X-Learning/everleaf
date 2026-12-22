import assert from 'node:assert/strict';
import { chatStore } from '../payload/fast/tinyleaf/static/js/chat-history.js';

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
