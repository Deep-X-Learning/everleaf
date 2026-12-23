import assert from 'node:assert/strict';

const nodes=[];
function make(parent,tag,text){
 const node={tag,text,isConnected:true,classList:{add(){},remove(){}},
  append(){},insertBefore(){},replaceChildren(){},setAttribute(){},addEventListener(){}};
 nodes.push(node);
 return node;
}
globalThis.document={documentElement:{dataset:{}},createElement:tag=>make(null,tag),
 addEventListener(){},removeEventListener(){}};
globalThis.ResizeObserver=class{observe(){} disconnect(){}};
const {modelAssistant}=await import('../payload/fast/tinyleaf/static/js/model-assistant.js');
const d=make(null,'div'),header=make(d,'div');
d.querySelector=()=>header;
const team={
 make,panel:()=>({body:make(d,'div'),d,error:{}}),
 action:(parent,text,run)=>Object.assign(make(parent,'button',text),{run})
};
modelAssistant(team,{projectName:'paper'},en=>en);
await new Promise(resolve=>setImmediate(resolve));
const reset=nodes.find(node=>node.title==='New chat');
const prompt=()=>nodes.findLast(node=>node.tag==='textarea');
let confirms=0,accept=false,close=false;
globalThis.everConfirm=async()=>{confirms++;if(close)d.isConnected=false;return accept};
await reset.run();
assert.equal(confirms,0);
prompt().value='Unsent instructions';
prompt().oninput();
await reset.run();
assert.equal(confirms,1);
assert.equal(prompt().value,'Unsent instructions');
accept=true;close=true;
await reset.run();
assert.equal(prompt().value,'Unsent instructions');
d.isConnected=true;
close=false;
await reset.run();
assert.equal(confirms,3);
assert.equal(prompt().value,'');
console.log('PASS ModelScope new chat protects unsent drafts');
