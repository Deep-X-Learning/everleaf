import assert from 'node:assert/strict';
import { contextMenu, invalidateAttachments } from '../payload/fast/tinyleaf/static/js/ai-context.js';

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
