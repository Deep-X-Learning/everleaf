import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readerBuild} from '../payload/fast/tinyleaf/static/js/reader-build.js';

class Element {
  classList={toggle(){}};
  children=[];
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  focus(){}
  before(){}
  remove(){}
  setAttribute(){}
  removeAttribute(){}
  getAttribute(){return ''}
  closest(){return this}
  querySelector(){return this}
}
const element=()=>new Element();
globalThis.document={
  body:element(),createElement:element,createElementNS:element,
  createDocumentFragment:element,addEventListener(){}
};
globalThis.window={addEventListener(){}};

function setup(t,overrides={}){
  const button=element(),controller=new AbortController(),calls=[],shown=[];
  button.parentElement=element();
  t.after(()=>controller.abort());
  const build=readerBuild({
    button,signal:controller.signal,active:()=>true,t:en=>en,notice:assert.fail,
    request:async params=>{
      if(params.op==='forward')return Response.json({id:params.id});
      calls.push(params);
      return new Response(JSON.stringify({lines:[],id:calls.length})+'\n%PDF-'+(params.draft?'draft':'full'));
    },
    display:async blob=>{shown.push(await blob.text())},
    ...overrides
  });
  return {build,button,calls,shown,controller,group:button.parentElement.children[0]};
}

test('settings changed during a build apply once to the displayed PDF',async t=>{
  const {build,calls,shown}=setup(t);
  const compiling=build.run();
  for(const mode of [true,false,true])build.set('draft',mode);
  assert.equal(calls.length,1);
  await compiling;
  assert.deepEqual(shown,['%PDF-full','%PDF-draft']);
  assert.equal(await build.locate('forward',{},()=>null).then(data=>data.id),2);
});

test('reverting draft mode before completion avoids redundant compilation',async t=>{
  const {build,shown}=setup(t);
  const compiling=build.run();
  build.set('draft',true);
  build.set('draft',false);
  await compiling;
  assert.deepEqual(shown,['%PDF-full']);
});

test('initial PDF load defers draft and scratch requests until ready',async t=>{
  const {build,button,calls,shown}=setup(t);
  button.disabled=true;
  await build.run(true);
  build.set('draft',true);
  assert.equal(calls.length,0);
  button.disabled=false;
  await build.ready();
  assert.equal(calls[0].scratch,true);
  assert.deepEqual(shown,['%PDF-draft']);
});

test('leaving the viewer discards pending draft changes',async t=>{
  const {build,controller,calls,shown}=setup(t);
  const compiling=build.run();
  build.set('draft',true);
  controller.abort();
  await compiling;
  assert.equal(calls.length,1);
  assert.deepEqual(shown,[]);
});

test('turning auto compile off during initial loading cancels the deferred automatic build',async t=>{
  const {build,button,calls}=setup(t);
  button.disabled=true;
  build.set('auto',true);
  build.set('auto',false);
  button.disabled=false;
  await build.ready();
  assert.equal(calls.length,0);
});

test('turning auto compile off leaves an explicit scratch build queued',async t=>{
  const {build,button,calls}=setup(t);
  button.disabled=true;
  await build.run(true);
  build.set('auto',true);
  build.set('auto',false);
  button.disabled=false;
  await build.ready();
  assert.equal(calls.length,1);
  assert.equal(calls[0].scratch,true);
});

test('auto compile still enabled at first display runs once',async t=>{
  const {build,button,calls}=setup(t);
  button.disabled=true;
  build.set('auto',true);
  assert.equal(calls.length,0);
  button.disabled=false;
  await build.ready();
  await build.ready();
  assert.equal(calls.length,1);
});

test('open compilation log clears the busy message when a build finishes',async t=>{
  const {build,group}=setup(t);
  const compiling=build.run();
  group.children.find(el=>el.className==='reader-log').onclick();
  const panel=group.children.find(el=>el.className==='reader-output');
  const issues=panel.children.find(el=>el.className==='reader-issues');
  const message=()=>issues.children[0].children[0].textContent;
  assert.equal(message(),'Compiling…');
  await compiling;
  assert.equal(message(),'Recompile to see logs.');
});

test('a late compiler response cannot notify a viewer that has left', async t=>{
  for(const status of [429,500]){
    const alerts=[];
    const {build,controller}=setup(t,{
      request:async()=>new Response(null,{status}),notice:text=>alerts.push(text)
    });
    const pending=build.run();
    controller.abort();
    await pending;
    assert.deepEqual(alerts,[]);
  }
});

test('a missing or malformed PDF leaves the previous log and lookup intact',async t=>{
  const reports=[],alerts=[];
  const replies=[
    '{"status":"success","lines":["ok"],"id":"old"}\n%PDF-1.7',
    '{"status":"success","lines":["truncated"],"id":"next"}\n',
    '{"status":"success","lines":["bad header"],"id":"next"}\nBAD',
    '{"status":"error","lines":["compiler error"],"id":"err"}\n',
  ];
  const {build,shown}=setup(t,{
    request:async params=>params.op==='forward'?Response.json({id:params.id}):new Response(replies.shift()),
    notice:text=>alerts.push(text),onLog:lines=>{reports.push(lines);return []}
  });
  for(let i=0;i<4;i++)await build.run();
  assert.deepEqual(shown,['%PDF-1.7']);
  assert.equal(alerts.length,2);
  assert.deepEqual(reports,[['ok'],['compiler error']]);
  assert.equal((await build.locate('forward',{},()=>null)).id,'old');
});
