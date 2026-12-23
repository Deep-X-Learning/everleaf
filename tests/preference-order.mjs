import assert from 'node:assert/strict';

const localStorage=new Map();
globalThis.window={localStorage:{getItem:k=>localStorage.get(k)??null,setItem:(k,v)=>localStorage.set(k,v),removeItem:k=>localStorage.delete(k)},addEventListener(){}};
globalThis.document={documentElement:{dataset:{workspace:'5',role:'approved'}},getElementById:()=>null};
const reads=[];
globalThis.fetch=async (_url,{body})=>{
  const data=JSON.parse(body);
  if(data.importOnly||!data.read)return Response.json([]);
  return new Promise(resolve=>reads.push(value=>resolve(Response.json([['pref','tinyleaf-lang','',value]]))));
};
const {preferences,refreshPreferences,flushPreferences}=await import('../payload/fast/tinyleaf/static/js/account-store.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const old=refreshPreferences(),newer=refreshPreferences();
await tick();
reads[1]('zh');
await newer;
reads[0]('en');
await old;
assert.equal(preferences.getItem('tinyleaf-lang'),'zh');
assert.equal(localStorage.get('member-5-tinyleaf-lang'),'zh');
const duringEdit=refreshPreferences();
await tick();
preferences.setItem('tinyleaf-lang','en');
await flushPreferences();
reads[2]('zh');
await duringEdit;
assert.equal(preferences.getItem('tinyleaf-lang'),'en');
console.log('PASS overlapping preference reads preserve the latest response and local edits');
