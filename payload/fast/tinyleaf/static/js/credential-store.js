export function credentialStore(service,database){
// One device-local record per signed-in account. Never use synced preferences.
const account=document.documentElement.dataset.workspace;
const encoder=new TextEncoder();
const aad=encoder.encode(service+':'+account);
const available=!!(account&&globalThis.isSecureContext&&crypto.subtle&&globalThis.indexedDB);
const changes=available&&globalThis.BroadcastChannel?new BroadcastChannel(database):null;
function onForget(fn){
 if(changes)changes.onmessage=e=>{if(e.data===account)fn()};
}
function access(method,value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(database,1);
  open.onupgradeneeded=()=>open.result.createObjectStore('credentials');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result;
   try{
    const tx=db.transaction('credentials',method==='get'?'readonly':'readwrite');
    const store=tx.objectStore('credentials');
    const req=method==='put'?store.put(value,account):store[method](account);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
   }catch(e){reject(e)}finally{db.close()}
  };
 });
}
async function readModel(){
 if(!available)return;
 const record=await access('get');
 if(!record)return;
 const {key,iv,data}=record;
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,data);
 return JSON.parse(new TextDecoder().decode(clear));
}
async function saveModel(token,model){
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,encoder.encode(JSON.stringify({token,model})));
 await access('put',{key,iv,data});
 changes?.postMessage(account);
}
async function forgetModel(){
 await access('delete');
 changes?.postMessage(account);
}

return {available,read:readModel,write:saveModel,clear:forgetModel,onForget};
}
