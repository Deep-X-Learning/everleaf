import {preferences as store} from './account-store.js?v=revoke2';

export function equationPreview(S,opts,enabled){
 const box=document.createElement('div');box.className='live-math';box.hidden=true;
 document.body.append(box);
 let timer,version=0;
 function hide(){version++;clearTimeout(timer);box.hidden=true}
 function schedule(){
  hide();
  const id=version;
  timer=setTimeout(async()=>{
   const view=S.editorView;
   if(!enabled()||!view?.hasFocus||!view.state.selection.main.empty||!S.activeTab?.endsWith('.tex'))return;
   const pos=view.state.selection.main.head;
   const start=Math.max(0,pos-2000),text=view.state.doc.sliceString(start,pos+2000);
   const math=/\\\[(.*?)\\\]|\\\((.*?)\\\)|(?<!\\)\$\$(.*?)\$\$|(?<!\\)\$([^\n$]+?)\$|\\begin\{(equation\*?|align\*?)\}(.*?)\\end\{\5\}/gs;
   for(const m of text.matchAll(math)){
    if(pos<=start+m.index||pos>=start+m.index+m[0].length)continue;
    let value=m[1]||m[2]||m[3]||m[4]||m[6];
    if(!value?.trim())return;
    if(m[5]?.startsWith('align'))value='\\begin{aligned}'+value+'\\end{aligned}';
    try{
     const katex=await import('../assets/katex/katex.js');
     if(version!==id||!view.hasFocus)return;
     const rect=view.coordsAtPos(pos);if(!rect)return;
     katex.render(value,box,{trust:false,throwOnError:true,displayMode:true,maxSize:10,maxExpand:300});
     box.hidden=false;
     box.style.left=Math.max(6,Math.min(innerWidth-box.offsetWidth-6,rect.left-40))+'px';
     box.style.top=Math.max(5,rect.bottom+box.offsetHeight+8<innerHeight?rect.bottom+5:rect.top-5-box.offsetHeight)+'px';
    }catch{box.hidden=true}
    return;
   }
  },220);
 }
 document.addEventListener('review-selection',schedule,opts);
 document.addEventListener('review-file',hide,opts);
 document.addEventListener('scroll',hide,{...opts,capture:true});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()},opts);
 opts.signal.addEventListener('abort',()=>{hide();box.remove()});
}

export function editTerms(key,title,tr){
 const d=document.createElement('dialog');d.className='terms-editor';
 const h=document.createElement('h2');h.textContent=title;
 const field=document.createElement('textarea');
 field.value=store.getItem(key)||'';field.maxLength=4000;
 field.placeholder=tr('One word or phrase per line','每行输入一个单词或短语');
 field.setAttribute('aria-label',title);
 const cancel=document.createElement('button'),save=document.createElement('button');
 cancel.textContent=tr('Cancel','取消');save.textContent=tr('Save','保存');
 cancel.onclick=()=>d.close();
 save.onclick=()=>{
  store.setItem(key,[...new Set(field.value.split('\n').map(x=>x.trim()).filter(Boolean))].join('\n'));
  document.dispatchEvent(new Event('proofread-settings'));d.close();
 };
 d.append(h,field,cancel,save);document.body.append(d);
 d.onclose=()=>d.remove();d.showModal();
}

export function watchActivity({S,team,api,tr,toast,opts}){
 let last,project,busy=false;
 async function read(){
  const name=S.projectName,room=team.room(),file=S.activeTab;
  const mode=store.getItem('paper-'+name+'-notifications')||'all';
  if(project!==name||mode==='off'){last=null;project=name}
  if(!room||!file||busy||mode==='off'||document.hidden||document.querySelector('#projects-home[open]'))return;
  busy=true;
  try{
   const [details,result]=await Promise.all([
    api('POST','/account/teams/manage',{name:room.name}),
    team.sync(file,{overview:true,base:S.editors.get(file)?.live?.version})
   ]);
   if(opts.signal.aborted||name!==S.projectName||!result.overview)return;
   const self=details.access==='owner'?details.owner:details.members.find(x=>x.id===details.self)?.email;
   const changes=new Map(Object.values(result.overview).flat().map(r=>[r.id,r.author]));
   const notes=new Map(details.notes.map(n=>[n.id,n]));
   if(last){
    const fresh=details.notes.some(n=>!last.notes.has(n.id)&&n.email!==self&&
     (mode==='all'||(self&&n.body.toLowerCase().includes('@'+self.split('@')[0].toLowerCase()))));
    const changed=mode==='all'&&[...changes].some(([id,user])=>user!==self&&!last.changes.has(id));
    const resolved=self&&[...last.changes].some(([id,user])=>user===self&&!changes.has(id));
    const replies=self&&details.notes.some(n=>n.email===self&&last.notes.has(n.id)&&last.notes.get(n.id).resolved!==n.resolved);
    if(fresh||changed||resolved||replies)toast(tr('Review activity in ','审阅动态 · ')+(room.title||name),'info');
   }
   last={notes,changes};
  }catch{/* Retry on the next active editor poll. */}finally{busy=false}
 }
 const interval=setInterval(read,15000);
 opts.signal.addEventListener('abort',()=>clearInterval(interval));
 document.addEventListener('visibilitychange',read,opts);
 document.addEventListener('review-file',()=>{if(!last||S.projectName!==project)read()},opts);
 read();
}
