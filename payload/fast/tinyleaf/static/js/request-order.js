// Only compare completed requests. A slow or failed newer poll must not starve the UI.
export function responseOrder(){
 let issued=0,applied=0;
 return ()=>{
  const ticket=++issued;
  return ()=>{
   if(ticket<=applied)return false;
   applied=ticket;
   return true;
  };
 };
}

// Local projects save whole documents. Serialize writes per open editor, not globally.
const writes=new WeakMap();
export function writeSnapshot(entry,doc,write){
 const previous=writes.get(entry);
 if(previous?.doc===doc)return previous.done;
 const done=(previous?previous.done.catch(()=>{}):Promise.resolve()).then(write);
 writes.set(entry,{doc,done});
 const clear=()=>{if(writes.get(entry)?.done===done)writes.delete(entry)};
 done.then(clear,clear);
 return done;
}
