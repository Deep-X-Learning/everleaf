// Keep completion local. Selecting a file uses the same confirmation as the + menu.
export function promptPicker({composer,input,make,tr,commands,messages,paths,offerSource,send,dialog}){
 const menu=make(composer,'div','','agent-menu prompt-picker');
 menu.id='prompt-'+crypto.randomUUID();
 menu.role='listbox';
 input.setAttribute('aria-controls',menu.id);
 input.setAttribute('aria-autocomplete','list');
 let index=0,rows=[],from=0,to=0;
 function hide(){
  menu.hidden=true;
  input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded','false');
 }
 hide();
 function highlight(i){
  index=(i+rows.length)%rows.length;
  Array.from(menu.children).forEach((el,n)=>el.setAttribute('aria-selected',String(n===index)));
  const el=menu.children[index];
  input.setAttribute('aria-activedescendant',el.id);
  el.scrollIntoView({block:'nearest'});
 }
 async function choose(i){
  if(input.disabled||menu.hidden)return;
  const row=rows[i];
  hide();
  if(row.attach&&!row.attach())return;
  if(row.label==='/new'&&input.value.slice(0,from).trim()&&!await everConfirm(tr('Discard this draft?','放弃当前草稿？'),tr('Discard','放弃'),{danger:true}))return;
  input.setRangeText('',from,to,'end');
  input.dispatchEvent(new Event('input'));
  input.focus();
  row.run?.();
 }
 function show(e,manual=false){
  hide();
  if(input.disabled||e?.isComposing||input.selectionStart!==input.selectionEnd)return;
  to=input.selectionStart;
  const before=input.value.slice(0,to);
  const slash=manual||/^\/[a-z]*$/i.test(before)&&to===input.value.length;
  const token=manual?'/':slash?before:before.match(/(?:^|\s)(@[^\s@]*)$/u)?.[1];
  if(!token)return;
  from=manual?to:to-token.length;
  const q=token.slice(1).toLowerCase();
  rows=slash?commands.filter(c=>!c.target?.hidden&&c.label.slice(1).startsWith(q)):
   paths().filter(path=>path.toLowerCase().includes(q)).slice(0,40).map(path=>({
    label:path.split('/').pop(),hint:path.includes('/')?path:tr('Project root','项目根目录'),attach:offerSource(path)
   }));
  if(!rows.length)return;
  menu.replaceChildren();
  rows.forEach(({label,hint},i)=>{
   const row=make(menu,'button',label);
   row.tabIndex=-1;row.role='option';row.id=menu.id+'-'+i;
   make(row,'small',hint);
   row.onmousedown=e=>e.preventDefault();
   row.onclick=()=>choose(i);
  });
  menu.hidden=false;input.setAttribute('aria-expanded','true');
  highlight(0);
 }
 let recalled=0;
 input.addEventListener('input',e=>{recalled=0;show(e)});
 input.addEventListener('click',show);
 input.addEventListener('blur',hide);
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(!input.value)recalled=0;
  if(menu.hidden&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&
     (e.key==='ArrowUp'||e.key==='ArrowDown')&&(recalled||!input.value)){
   const prompts=messages.filter(m=>m.role==='user');
   const n=recalled+(e.key==='ArrowUp'?1:-1);
   if(n>=0&&n<=prompts.length){
    e.preventDefault();
    input.value=n?prompts.at(-n).content:'';
    input.dispatchEvent(new Event('input'));hide();recalled=n;
   }
   return;
  }
  if(!menu.hidden){
   if(['ArrowDown','ArrowUp','Tab','Enter'].includes(e.key)&&!e.shiftKey){
    e.preventDefault();
    if(e.key.startsWith('Arrow'))highlight(index+(e.key==='ArrowDown'?1:-1));
    else choose(index);
    return;
   }
   if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))hide();
  }
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send.click()}
 };
 const escape=e=>{
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopImmediatePropagation();hide()}
 };
 window.addEventListener('keydown',escape,true);
 dialog.addEventListener('close',()=>window.removeEventListener('keydown',escape,true),{once:true});
 return {hide};
}
