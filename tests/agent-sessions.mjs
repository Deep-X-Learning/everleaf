import assert from 'node:assert/strict';
import {sessionMenu} from '../payload/fast/tinyleaf/static/js/agent-sessions.js';

function make(parent,tag,text,cls){
 const node={tag,text,cls,style:{},children:[],classList:{add(){}},setAttribute(){},focus(){},
  before(){},prepend(){},append(...nodes){this.children.push(...nodes)},
  replaceChildren(){this.children=[]},get childElementCount(){return this.children.length}};
 parent?.append(node);
 return node;
}
globalThis.document={createElementNS:(_,tag)=>make(null,tag)};
const p=make(),header=make(),history=make(),error={};
header.querySelector=()=>make();
function deferred(){
 let resolve,reject;
 const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail});
 return {promise,resolve,reject};
}
let load,waiting,opened=[];
const {sheet}=sessionMenu({p,header,history,error,make,tr:en=>en,web:false,claude:true,
 selection:make(),remove:make(),picker:{options:[{text:'Current',dataset:{}}]},
 sessions:{preferences:{},error,sessionRows:()=>load.promise,
  async switchSession(local,chat,current=()=>true){
   await waiting.promise;
   if(current())opened.push(chat);
  }}});
const cloud=sheet.children.find(n=>n.cls==='session-tabs').children[1];
history.onclick();
load=deferred();
const stale=cloud.onclick();
history.onclick();
error.textContent='Latest warning';
load.reject(Error('Old error'));
await stale;
assert.equal(error.textContent,'Latest warning');

history.onclick();
load=deferred();
load.resolve([{title:'Cloud chat',chat:'cloud'}]);
await cloud.onclick();
const result=sheet.children.find(n=>n.cls==='session-results').children[0];
waiting=deferred();
const switchChat=result.onclick();
history.onclick(); // Close history before the pending save finishes.
waiting.resolve();
await switchChat;
assert.deepEqual(opened,[]);

history.onclick();
await cloud.onclick();
waiting=deferred();
const failedSwitch=sheet.children.find(n=>n.cls==='session-results').children[0].onclick();
history.onclick();
error.textContent='Newer warning';
waiting.reject(Error('Old switch error'));
await failedSwitch;
assert.equal(error.textContent,'Newer warning');

history.onclick();
await cloud.onclick();
waiting=deferred();
waiting.resolve();
await sheet.children.find(n=>n.cls==='session-results').children[0].onclick();
assert.deepEqual(opened,['cloud']);
console.log('PASS dismissed Claude history ignores late errors and pending switches');
