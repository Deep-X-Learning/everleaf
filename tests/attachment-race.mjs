import assert from 'node:assert/strict';
import { promptPicker } from '../payload/fast/tinyleaf/static/js/agent-prompt.js';
import { contextMenu, invalidateAttachments } from '../payload/fast/tinyleaf/static/js/ai-context.js';

import { configureEdits } from '../payload/fast/tinyleaf/static/js/ai-apply.js?v=syncblank1';

globalThis.document = {createElement:()=>({}), addEventListener(){}, removeEventListener(){}};
const files = [], error = {};
let running = false, remove;
const composer = {isConnected:true, classList:{contains:()=>running}, addEventListener(){}};
const menu = contextMenu({
  composer, files, error, tr: en=>en,
  make:()=>({replaceChildren(){}}),
  action:(_,label,fn)=>{remove=fn;return {}},
  imageAttachment:async file=>({image:file.name,label:file.name}),
});
let release;
const read = menu.upload([{name:'notes.tex',text:()=>new Promise(resolve=>{release=resolve})}]);
assert.equal(menu.canSend(),false);
assert.match(error.textContent,/reading attachments/);
release('paper');
await read;
assert.equal(menu.canSend(),true);
running=true;
remove();
menu.add({label:'late',text:'too late'});
assert.deepEqual(files,[{label:'notes.tex',text:'paper'}]);
running=false;
remove();
const image = n=>({name:String(n),type:'image/png'});
await Promise.all([1,2,3,4,5].map(n=>menu.upload([image(n)])));
assert.equal(files.length,4);
assert.match(error.textContent,/4 images/);
menu.dispose();
assert.equal(menu.canSend(),false);

// A draft reopened after a folder move must not read a replacement file.
const state={projectName:'alpha'};
const sources=[{paths:['tex/chapter.tex','main.tex'],label:'Sources'}];
const reopen=()=>contextMenu({S:state,composer,files:sources,error,tr:en=>en,
  make:()=>({replaceChildren(){}}),action:()=>({})});
const first=reopen();
first.dispose();
invalidateAttachments('beta','tex');
invalidateAttachments('alpha','te');
const next=reopen();
assert.equal(next.canSend(),true);
invalidateAttachments('alpha','tex');
assert.equal(next.canSend(),false);
assert.match(error.textContent,/renamed or deleted/);
assert.deepEqual(await next.prepare(new AbortController().signal),[]);
next.dispose();
sources.splice(0,1,{path:'tex/chapter.tex',label:'Replacement'});
const replacement=reopen();
assert.equal(replacement.canSend(),true);
replacement.dispose();

// File menus must not resolve stale selections against a different editor.
state.files=['main.tex'];
state.activeTab=state.currentFile='main.tex';
const selection={empty:false,eq:other=>other===selection};
state.editorView={state:{selection:{main:selection},doc:{}}};
configureEdits({S:state});
const buttons=new Map();
const picked=[];
const chooser=contextMenu({S:state,composer,files:picked,error,tr:en=>en,
  make:()=>({replaceChildren(){}}),action:(_,label,run)=>{
    const button={run};buttons.set(label,button);return button;
  }});
chooser.open();
state.activeTab='figure.pdf';
buttons.get('Selected text').run();
assert.equal(picked.length,0);
assert.match(error.textContent,/Selection changed/);
chooser.open();
assert.equal(buttons.get('Selected text').disabled,true);
chooser.open();
state.activeTab='main.tex';
chooser.open();
invalidateAttachments('alpha','main.tex');
buttons.get('Current file').run();
assert.equal(picked.length,0);
chooser.dispose();

// A single proposed edit must always have one unambiguous source snapshot.
sources.splice(0,1,
  {path:'main.tex',text:'first',snapshot:'first version'},
  {path:'main.tex',text:'second',snapshot:'second version'});
const mixed=reopen();
assert.deepEqual(await mixed.prepare(new AbortController().signal),[]);
assert.match(error.textContent,/different versions/);
mixed.dispose();

// An @ completion may outlive the file it displayed, even when its path is reused.
sources.length=0;
const mentions=reopen();
globalThis.window=new EventTarget();
const input=Object.assign(new EventTarget(),{
  value:'check @ma',selectionStart:9,selectionEnd:9,
  setAttribute(){},removeAttribute(){},focus(){},
  setRangeText(text,start,end){this.value=this.value.slice(0,start)+text+this.value.slice(end)},
});
function make(parent){
  const el={children:[],replaceChildren(){this.children=[]},setAttribute(){},scrollIntoView(){}};
  parent.children?.push(el);
  return el;
}
promptPicker({composer,input,make,tr:en=>en,paths:()=>state.files,
  offerSource:mentions.offerSource,dialog:new EventTarget()});
const choose=()=>input.onkeydown({key:'Enter',preventDefault(){}});
input.dispatchEvent(new Event('input'));
invalidateAttachments('alpha','main.tex');
choose();
assert.equal(input.value,'check @ma');
assert.equal(sources.length,0);
assert.match(error.textContent,/renamed or deleted/);
input.dispatchEvent(new Event('input'));
choose();
assert.equal(input.value,'check ');
assert.deepEqual(sources,[{path:'main.tex',label:'main.tex'}]);
// A fresh suggestion for a reused path replaces the invalid chip in place.
invalidateAttachments('alpha','main.tex');
assert.equal(mentions.canSend(),false);
input.value='check @ma';
input.dispatchEvent(new Event('input'));
choose();
assert.equal(input.value,'check ');
assert.equal(mentions.canSend(),true);
assert.equal(error.textContent,'');
assert.deepEqual(sources,[{path:'main.tex',label:'main.tex'}]);

// Re-selecting the same passage after editing surrounding text refreshes
// the snapshot used to validate edits, without duplicating the passage.
const passage={path:'main.tex',label:'main.tex: 1',text:'Heading'};
mentions.add({...passage,snapshot:'Heading\nold'});
mentions.add({...passage,snapshot:'Heading\nnew'});
assert.equal(sources.length,2);
assert.equal(sources[1].snapshot,'Heading\nnew');
mentions.dispose();
console.log('PASS stale @ suggestions preserve the draft and require a fresh choice');
