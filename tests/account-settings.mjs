import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../payload/automation/sso/settings.html',import.meta.url),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const submit={preventDefault(){}};

async function settings(language){
  const nodes=new Map();
  function node(selector){
    if(!nodes.has(selector))nodes.set(selector,{
      elements:{},classList:{toggle(){},remove(){}},setAttribute(){},focus(){},reset(){},
      replaceChildren(){},closest:key=>node(key),querySelector:key=>node(selector+' '+key)
    });
    return nodes.get(selector);
  }
  node('#change').elements=[{},{},{},{}];
  node('#address').elements={email:{},code:{},approval:{}};
  node('#profile').elements={first:{},last:{}};
  node('#affiliation').elements={institution:node('institution'),position:{},department:{}};
  node('#affiliation').hidden=true;
  node('#primary-email').textContent='primary@example.org';
  const data={first:'First',last:'Last',affiliation:{institution:'Initial'},emails:[],others:1};
  const context={
    document:{documentElement:{dataset:{role:'approved',id:7}},body:node('body'),
      querySelector:node,querySelectorAll:()=>[],addEventListener(){}},
    window:{addEventListener(){}},localStorage:{getItem:k=>k==='member-7-tinyleaf-lang'?language:null},
    fetch:async()=>Response.json(data),FormData:class extends Map{constructor(){super()}}
  };
  runInNewContext(script,context);
  await tick();
  return {context,node,data};
}

test('email failures respect the member language including send and removal failures',async()=>{
  for(const lang of ['en','zh']){
    const {context}=await settings(lang);
    for(const [message,expected] of [
      ['发送失败，请稍后重试。',/Could not send/],['操作过于频繁，请稍后重试。',/Too many requests/]
    ]){
      context.fetch=async()=>Response.json({error:message},{status:400});
      await assert.rejects(context.request('/account/emails',{}),lang==='zh'?{message}:expected);
    }
  }
});

test('a delayed name update cannot replace newer email and session state',async()=>{
  const {context,node,data}=await settings('en');
  let release;
  context.fetch=()=>new Promise(resolve=>{release=resolve});
  const pending=node('#profile').onsubmit(submit);
  context.showAffiliation({...data,affiliation:{institution:'Updated'}});
  context.sessions({others:0});
  release(Response.json({...data,first:'Edited'}));
  await pending;
  assert.equal(node('#profile').elements.first.value,'Edited');
  assert.equal(node('#institution').textContent,'Updated');
  assert.equal(node('#others').disabled,true);
});

test('switching to the primary affiliation targets it and a failed save preserves the draft',async()=>{
  const {context,node}=await settings('zh');
  context.editing(true,'extra@example.org',{institution:'Extra'});
  node('#edit-affiliation').onclick();
  assert.equal(node('#editing-email').textContent,'primary@example.org');
  node('institution').value='Draft';
  context.fetch=async()=>Response.json({error:'Invalid affiliation'},{status:400});
  const pending=node('#affiliation').onsubmit(submit);
  assert.equal(node('section').inert,true);
  await pending;
  assert.equal(node('section').inert,false);
  assert.equal(node('#affiliation').hidden,false);
  assert.equal(node('institution').value,'Draft');
  assert.equal(node('#affiliation output').textContent,'机构信息无效。');
});

test('a delayed session count cannot re-enable logout after signing out other devices',async()=>{
  const {context,node,data}=await settings('en');
  let release;
  context.everConfirm=async()=>true;
  context.fetch=path=>path==='/account/profile'
    ?new Promise(resolve=>{release=resolve})
    :Response.json({others:0});
  node('details').open=true;
  node('details').ontoggle();
  await node('#others').onclick();
  release(Response.json(data));
  await tick();
  assert.equal(node('#others').disabled,true);
  assert.match(node('#count').textContent,/sessions: 0$/);
});

test('late clipboard results do not cover a key revocation or select a replacement key',async()=>{
  for(const success of [true,false]){
    const {context,node}=await settings('en');
    let finish,selected=0;
    context.navigator={clipboard:{writeText:()=>new Promise((resolve,reject)=>{finish=success?resolve:reject})}};
    context.everConfirm=async()=>true;
    context.fetch=async(path,options)=>{
      const op=JSON.parse(options?.body||'{}').op;
      return Response.json(op==='generate'?{key:{tag:'demo',expires:1900000000},token:'example'}:{key:null});
    };
    node('#paper-value').select=()=>selected++;
    context.setupPaperKey();
    await tick();
    node('#paper-form').onsubmit(submit);
    await tick();
    assert.equal(node('#paper-secret').hidden,false);
    const copying=node('#paper-copy').onclick();
    await node('#paper-revoke').onclick();
    assert.equal(node('#paper-result').textContent,'Key revoked.');
    finish();
    await copying;
    assert.equal(node('#paper-result').textContent,'Key revoked.');
    assert.equal(selected,1);
    assert.equal(node('#paper-value').value,'');
  }
});
