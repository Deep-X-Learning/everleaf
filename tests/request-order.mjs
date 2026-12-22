import assert from 'node:assert/strict';
import {test} from 'node:test';
import {writeSnapshot,responseOrder,saveBatch} from '../payload/fast/tinyleaf/static/js/request-order.js';

test('close and autosave write in order and identical pending snapshots share one write',async()=>{
  const editor={},latest={},writes=[];
  let finish;
  const slow=writeSnapshot(editor,{},()=>new Promise(resolve=>{
    finish=()=>{writes.push('old');resolve()};
  }));
  const queued=writeSnapshot(editor,latest,()=>writes.push('new'));
  assert.equal(writeSnapshot(editor,latest,()=>assert.fail()),queued);
  await writeSnapshot({},latest,()=>writes.push('other'));
  assert.deepEqual(writes,['other']);
  finish();
  await Promise.all([slow,queued]);
  assert.deepEqual(writes,['other','old','new']);
});

test('a failed write neither blocks the next save nor suppresses retry',async()=>{
  const entry={},doc={};
  const failed=writeSnapshot(entry,doc,()=>{throw Error('offline')});
  const next=writeSnapshot(entry,{},()=>42);
  await assert.rejects(failed,/offline/);
  assert.equal(await next,42);
  assert.equal(await writeSnapshot(entry,doc,()=>43),43);
});

test('out-of-order metadata cannot roll back the latest response',()=>{
  const order=responseOrder(),first=order(),second=order(),third=order();
  assert.equal(second(),true);
  assert.equal(first(),false);
  assert.equal(third(),true);
});

test('a dirty batch stops on rejected saves, editor replacement or a project switch',async()=>{
  for(const mode of ['rejected','reopened','switched','changed','ok']){
    const state={modified:new Set(['a','b']),editors:new Map([['a',{}],['b',{}]])};
    const calls=[];
    let current=true;
    const saving=saveBatch(state,async path=>{
      calls.push(path);
      state.modified.delete(path);
      if(mode==='rejected')return false;
      if(mode==='reopened')state.editors.set('b',{});
      if(mode==='switched')current=false;
      if(mode==='changed')state.modified.add('c');
    },()=>current,'retry');
    if(mode==='ok')await saving;
    else await assert.rejects(saving,/retry/);
    assert.deepEqual(calls,['ok','changed'].includes(mode)?['a','b']:['a']);
  }
});
