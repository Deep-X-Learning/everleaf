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

function setup(t){
  const button=element(),controller=new AbortController(),calls=[],shown=[];
  button.parentElement=element();
  t.after(()=>controller.abort());
  const build=readerBuild({
    button,signal:controller.signal,active:()=>true,t:en=>en,notice:assert.fail,
    request:async params=>{
      if(params.op==='forward')return Response.json({id:params.id});
      calls.push(params);
      return new Response(JSON.stringify({lines:[],id:calls.length})+'\n'+(params.draft?'draft':'full'));
    },
    display:async blob=>{shown.push(await blob.text())}
  });
  return {build,button,calls,shown,controller,group:button.parentElement.children[0]};
}

test('settings changed during a build apply once to the displayed PDF',async t=>{
  const {build,calls,shown}=setup(t);
  const compiling=build.run();
  for(const mode of [true,false,true])build.set('draft',mode);
  assert.equal(calls.length,1);
  await compiling;
  assert.deepEqual(shown,['full','draft']);
  assert.equal(await build.locate('forward',{},()=>null).then(data=>data.id),2);
});

test('reverting draft mode before completion avoids redundant compilation',async t=>{
  const {build,shown}=setup(t);
  const compiling=build.run();
  build.set('draft',true);
  build.set('draft',false);
  await compiling;
  assert.deepEqual(shown,['full']);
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
  assert.deepEqual(shown,['draft']);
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
