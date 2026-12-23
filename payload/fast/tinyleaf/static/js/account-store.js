import {responseOrder} from './request-order.js?v=1';
const issueRead=responseOrder();
// Only account preferences cross devices. Tabs, open folders and compile caches stay local.
const {workspace:account,role}=document.documentElement.dataset;
const prefix=role==='approved'?'member-'+account+'-':'';
const library='desk-project-library';
const synced=k=>/^(?:desk-(?:keymap|writing|dictionary|blocked|english|quick|equation|preview-tabs|ai-space|title-.+|overall|editor-(?:light|dark)|complete|brackets|check|invert|spell|font|leading|steady|viewer|references|show-editor-(?:breadcrumb|tabs))|tinyleaf-(?:lang|fontsize|autosave|layout|pdf-hd|paper-mode|show-artifacts|project-sort|view-mode)|paper-.+-(?:notifications|bibliography|draft|validate|halt)|home-(?:theme|language-notice)|tree-order)$/.test(k);
const cache=new Map(),pending=new Map();
let running,version=0,ready=false;
const keyOf=row=>JSON.stringify(row.slice(0,3));
const readLocal=k=>window.localStorage.getItem(prefix+k);
function mirror(k,v){
  try{
    if(v===null)window.localStorage.removeItem(prefix+k);
    else window.localStorage.setItem(prefix+k,v);
  }catch{/* The server remains usable if the browser cache is full. */}
}
function flatten(raw){
  const out=new Map();
  const add=row=>out.set(keyOf(row),row);
  const {items={},tags=[]}=JSON.parse(raw||'{}');
  for(const tag of tags)if(tag&&/^tag-[\w-]+$/.test(tag.id)&&typeof tag.name==='string')
    add(['tag',tag.id,'',{id:tag.id,name:tag.name,color:/^#[\da-f]{6}$/i.test(tag.color)?tag.color:'#a6b0c0'}]);
  for(const [name,item] of Object.entries(items)){
    for(const [field,val] of Object.entries(item||{})){
      if(field==='state'&&['','trash','archive'].includes(val)||field==='alias'&&typeof val==='string'||/^tag-[\w-]+$/.test(field)&&typeof val==='boolean')
        add(['item',name,field,val]);
    }
  }
  return out;
}
function install(rows){
  const items=Object.create(null),tags=[];
  for(const [section,name,field,value] of rows){
    if(section==='pref'&&synced(name)){cache.set(name,value);mirror(name,value)}
    if(section==='tag'&&value)tags.push(value);
    if(section==='item')(items[name]??=Object.create(null))[field]=value;
  }
  const data=JSON.stringify({items,tags});
  cache.set(library,data);mirror(library,data);
}
async function request(options){
  const body=JSON.stringify({account,...options});
  const res=await fetch('/account/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body,
    keepalive:new Blob([body]).size<60000,cache:'no-store'});
  if(!res.ok)throw Error('Could not sync account settings. 请检查登录状态后重试。');
  return res.json();
}
function warn(e){
  let box=document.getElementById('preferences-warning');
  if(!box){
    box=document.createElement('div');box.id='preferences-warning';box.role='alert';
    box.style.cssText='position:fixed;bottom:12px;left:12px;padding:10px;background:#922c26;color:white;z-index:99999';
    document.body.append(box);
  }
  box.textContent=e.message;
  window.dispatchEvent(new CustomEvent('preference-error',{detail:e}));
}
export async function flushPreferences(){
  if(!account)return;
  if(!ready)throw Error('Settings unavailable. 请刷新页面重试。');
  if(!running&&pending.size){
    running=(async()=>{
      while(pending.size){
        const rows=[...pending.values()];
        await request({rows});
        for(const row of rows)if(pending.get(keyOf(row))===row)pending.delete(keyOf(row));
      }
      document.getElementById('preferences-warning')?.remove();
    })().finally(()=>{running=null});
  }
  await running;
}
function enqueue(rows){
  for(const row of rows)pending.set(keyOf(row),row);
  if(!pending.size)return;
  version++;
  queueMicrotask(()=>flushPreferences().catch(warn));
}
// A failed trash request must never revoke access later via the retry queue.
export async function setProjectState(names,state){
  await flushPreferences();
  if(account)await request({rows:names.map(name=>['item',name,'state',state])});
  const data=JSON.parse(preferences.getItem(library)||'{"items":{},"tags":[]}');
  for(const name of names){
    const item=Object.hasOwn(data.items,name)?data.items[name]:{};
    Object.defineProperty(data.items,name,{enumerable:true,configurable:true,value:{...item,state}});
  }
  const raw=JSON.stringify(data);
  version++;
  if(!account)return window.localStorage.setItem(prefix+library,raw);
  cache.set(library,raw);mirror(library,raw);
}
export async function refreshPreferences(){
  if(!account)return;
  await flushPreferences();
  const ticket=version,accept=issueRead();
  const rows=await request({read:true});
  if(ticket===version&&accept())install(rows);
}
function write(k,v){
  if(!account||!synced(k)&&k!==library){mirror(k,v);return}
  if(!ready){warn(Error('Settings unavailable. 请刷新页面重试。'));return}
  const before=cache.get(k)??null;
  if(before===v)return;
  if(k===library){
    const old=flatten(before),next=flatten(v),delta=[];
    for(const [id,row] of next)if(JSON.stringify(old.get(id))!==JSON.stringify(row))delta.push(row);
    for(const [id,row] of old)if(!next.has(id))delta.push([...row.slice(0,3),row[0]==='tag'?null:false]);
    enqueue(delta);
  }else enqueue([['pref',k,'',v]]);
  cache.set(k,v);mirror(k,v);
}
export const preferences={
  getItem:k=>cache.has(k)?cache.get(k):readLocal(k),
  setItem:(k,v)=>write(k,String(v)),
  removeItem:k=>write(k,null)
};
if(account){
  const initial=[];
  try{
    initial.push(...flatten(readLocal(library)).values());
    for(const raw of Object.keys(window.localStorage)){
      if(!raw.startsWith(prefix))continue;
      const k=raw.slice(prefix.length);
      if(synced(k))initial.push(['pref',k,'',readLocal(k)]);
    }
    // The old editor saved light even when the theme selector was never used.
    if(!readLocal('home-theme')&&readLocal('desk-overall')==='light'){
      const old=initial.find(row=>row[1]==='desk-overall'&&row[0]==='pref');
      if(old)old[3]='dark';
    }
  }catch{/* Invalid legacy data must not prevent loading an existing account. */}
  try{
    const rows=await request({read:true,importOnly:true,rows:initial});
    install(rows);ready=true;
  }catch(e){
    try{install(await request({read:true}));ready=true;warn(e)}catch(err){warn(err)}
  }
  window.addEventListener('online',()=>flushPreferences().catch(warn));
  window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=''}});
}
