import assert from 'node:assert/strict';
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
