// Scan balanced BibTeX values so nested braces and long records stay intact.
export function entries(source,file,strict=false){
 const refs=[],start=/^[ \t]*@([a-z]+)\s*([({])/gim;
 const keyPattern=/\s*([^,\s{}()]+)\s*,/y;
 let m,line=1,offset=0;
 while((m=start.exec(source))){
  if(/^(string|comment|preamble)$/i.test(m[1])){
   // Ignore the entire directive, including record-shaped lines in comments.
   let braces=m[2]==='{'?1:0,closed=false;
   for(let i=start.lastIndex;i<source.length;i++){
    const ch=source[i];
    if(ch==='\\'){i++;continue}
    if(ch==='{')braces++;
    if(ch==='}'&&braces)braces--;
    if(!braces&&ch===(m[2]==='{'?'}':')')){
     start.lastIndex=i+1;closed=true;break;
    }
   }
   if(!closed){if(strict)return [];break}
   continue;
  }
  keyPattern.lastIndex=start.lastIndex;
  const key=keyPattern.exec(source);
  if(!key){if(strict)return [];continue}
  start.lastIndex=keyPattern.lastIndex;
  for(;offset<m.index;offset++)if(source[offset]==='\n')line++;
  const fields=Object.create(null),end=m[2]==='('?')':'}';
  let i=start.lastIndex,complete=false;
  record: while(i<source.length){
   while(/[\s,]/.test(source[i]))i++;
   if(source[i]==='%'){while(i<source.length&&source[i]!=='\n')i++;continue}
   if(source[i]===end){complete=true;start.lastIndex=i+1;break}
   const field=/([\w-]+)\s*=\s*/y;field.lastIndex=i;
   const match=field.exec(source);if(!match)break;
   const k=match[1].toLowerCase();i=field.lastIndex;
   let value='';
   do{
    if(source[i]==='#')i++;
    while(/\s/.test(source[i]))i++;
    const delimiter=source[i];
    if(delimiter==='{'||delimiter==='"'){
     const begin=++i;let depth=0;
     while(i<source.length){
      const ch=source[i++];
      if(ch==='\\'){i++;continue}
      if(!depth&&ch===(delimiter==='{'?'}':'"'))break;
      if(ch==='{')depth++;
      if(ch==='}')depth--;
     }
     value+=source.slice(begin,i-1);
    }else{
     const begin=i;
     while(i<source.length&&!/[\s,#})]/.test(source[i]))i++;
     if(i===begin)break record;
     value+=source.slice(begin,i);
    }
    while(/\s/.test(source[i]))i++;
   }while(source[i]==='#');
   if(![end,',','%'].includes(source[i]))break;
   fields[k]=value.trim();
  }
  const clean=s=>(s||'').replace(/[{}]/g,'').replace(/\\([&%#$ _])/g,'$1').replace(/[~\s]+/g,' ').trim();
  const people=(fields.author||fields.editor||'').split(/\s+and\s+/i).filter(Boolean);
  const surname=n=>clean(n.startsWith('{')?n:n.includes(',')?n.split(',')[0]:n.trim().split(/\s+/).at(-1));
  const authors=people.map(surname);
  refs.push({file,line,from:m.index,to:i+1,raw:complete?source.slice(m.index,i+1):null,key:key[1],title:clean(fields.title),authors:clean(fields.author||fields.editor),
   author:authors.length>2?authors[0]+' et al.':authors.join(' & '),year:(fields.year||fields.date||'').match(/\d{4}/)?.[0]||'',doi:fields.doi||''});
 }
 return refs;
}

export function importRecords(source,file){
 const records=entries(source,file,true);
 return source.includes('\0')||records.some(r=>!r.raw)?[]:records;
}

function bibRecord(work){
 const plain=v=>String(v||'').replace(/<[^>]*>/g,'').replace(/[\\{}]/g,'').replace(/([%&#_$])/g,'\\$1').replace(/\s+/g,' ').trim();
 const authors=(work.author||[]).map(a=>[a.family||a.name,a.given].filter(Boolean).join(', ')).join(' and ');
 const fields={title:work.title?.[0],author:authors,year:work.issued?.['date-parts']?.[0]?.[0],
  journal:work['container-title']?.[0],volume:work.volume,number:work.issue,pages:work.page,doi:work.DOI};
 const type=work.type==='journal-article'?'article':work.type==='proceedings-article'?'inproceedings':'misc';
 if(type==='inproceedings'){fields.booktitle=fields.journal;delete fields.journal}
 const key=String(work.DOI||'').replace(/[^a-zA-Z0-9./:_+-]/g,'');
 return '@'+type+'{'+key+',\n'+Object.entries(fields).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+plain(v)+'}').join(',\n')+'\n}';
}

export function referencesPanel({team,S,tr,api,enc,createBibliography,openFile,openFileAtLine,saveCurrentFile,refreshFiles,fetchProjectSymbols,main,canEdit,importFile,toast}){
 const {make,action}=team;
 const {body,d,error}=team.panel(tr('References','参考文献'),'references');
 const tabs=make(body,'div','','ref-tabs');tabs.role='tablist';
 const local=action(tabs,tr('In project','项目内'),()=>switchTo(false));
 const remote=action(tabs,tr('Search','搜索'),()=>switchTo(true));
 const tools=make(body,'div','','ref-tools');
 const input=make(tools,'input');input.type='search';
 const add=action(tools,'+',()=>editor(''),'ref-add');
 const summary=make(body,'div','','ref-summary');
 const all=make(summary,'input');all.type='checkbox';all.setAttribute('aria-label',tr('Select all','全选'));
 const count=make(summary,'strong');
 const actions=make(body,'div','','ref-actions');
 const list=make(body,'div','','reference-list');
 body.append(actions);
 const selected=new Set(),groups=new Map(),project=S.projectName;
 let external=false,term='',query='',request,generation=0,files=[],loaded=false,syncForm=null,failed=false;
 const current=()=>d.isConnected&&project===S.projectName;
 const changedFile=()=>Error(tr('Bibliography changed. Check the file and try again.','文献文件已变更，请核对后重试。'));
 const label=(el,text)=>{el.title=text;el.setAttribute('aria-label',text)};
 const icon=(b,path)=>{b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'};
 const searchPath='M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 4 7 7';
 const glass=make(tools,'span','','ref-glass');icon(glass,searchPath);
 const copy=async value=>{await navigator.clipboard.writeText(value);toast(tr('Copied','已复制'),'success')};
 const clear=action(summary,'',()=>{selected.clear();render()},'ref-clear');
 label(clear,tr('Clear selection','取消选择'));icon(clear,'M7 7l10 10M17 7 7 17');
 const remove=action(summary,'',async()=>{
  const chosen=[...selected];
  if(!chosen.length||!canEdit()||project!==S.projectName)return;
  if(!await everConfirm(tr('Delete these references from the bibliography?','从文献库删除所选条目？')+'\n'+keys(),tr('Delete references','删除文献'),{danger:true}))return;
  const edits=new Map();
  for(const file of new Set(chosen.map(r=>r.file))){
   if(!current()||!canEdit())return;
   await openFile(file);
   const view=S.editors.get(file)?.view;
   if(!view||!d.isConnected||!canEdit()||project!==S.projectName)return;
   edits.set(file,{view,changes:[]});
  }
  for(const [file,{view,changes}] of edits){
   if(S.editors.get(file)?.view!==view||view.state.readOnly)throw changedFile();
   const current=entries(view.state.doc.toString(),file);
   for(const ref of chosen.filter(r=>r.file===file)){
    const matches=current.filter(r=>r.raw===ref.raw);
    if(!ref.raw||matches.length!==1){
     await load();throw Error(tr('Entry changed, incomplete or duplicated. Check the bibliography.','条目已变更、不完整或重复，请检查文献文件。'));
    }
    const {from,to}=matches[0];changes.push({from,to});
   }
  }
  for(const {view,changes} of edits.values())view.dispatch({changes:changes.sort((a,b)=>a.from-b.from),userEvent:'delete'});
  try{for(const [file,{view}] of edits){
   if(project!==S.projectName||S.editors.get(file)?.view!==view||!canEdit()||await saveCurrentFile(true,file)===false)throw changedFile();
  }}
  finally{await load()}
  await fetchProjectSymbols();
 },'ref-delete');
 summary.insertBefore(remove,clear);
 label(remove,tr('Delete references','删除参考文献'));icon(remove,'M5 6h14M10 4h4M7 6v14h10V6M10 9v8m4-8v8');
 async function locate(ref){
  if(!current())return;
  await openFile(ref.file);
  if(!current()||S.activeTab!==ref.file)return;
  const view=S.editors.get(ref.file)?.view;
  if(!view)throw changedFile();
  const matches=entries(view.state.doc.toString(),ref.file).filter(r=>r.key===ref.key);
  const found=matches.length===1?matches[0]:matches.find(r=>r.line===ref.line&&r.raw===ref.raw);
  if(!found){await load();throw changedFile()}
  await openFileAtLine(ref.file,found.line);
 }
 async function load(){
  if(!current())return;
  const ticket=++generation;
  const valid=()=>current()&&ticket===generation;
  try{
   await refreshFiles();
   if(!valid())return;
   const paths=S.files.filter(f=>/\.bib$/i.test(f)&&!f.startsWith('build/')).sort();
   const results=new Map();
   for(const file of paths){
    if(!S.editors.get(file)?.view){
     const data=await api('GET','/api/projects/'+enc(project)+'/files/'+enc(file),null,AbortSignal.timeout(30000));
     if(!valid())return;
     results.set(file,data.content);
    }
   }
   // Read open documents together after network requests so local edits win.
   const snapshot=paths.map(file=>{
    const content=S.editors.get(file)?.view.state.doc.toString()??results.get(file);
    if(typeof content!=='string')throw changedFile();
    return [file,entries(content,file)];
   });
   files=paths;groups.clear();for(const [file,refs] of snapshot)groups.set(file,refs);
   loaded=true;failed=false;selected.clear();
   if(syncForm)syncForm();else if(!external)render();
   return true;
  }catch(e){
   if(!valid())return;
   failed=true;error.textContent=e.message;
   if(!syncForm&&!external)render();
  }
 }
 const filters=make(tools,'div','','ref-filters');
 const mode=make(filters,'select');label(mode,tr('Search field','搜索字段'));
 mode.add(new Option(tr('Title','标题'),'title'));
 mode.add(new Option(tr('All fields','所有字段'),'bibliographic'));
 function field(name){
  const row=make(filters,'label');make(row,'span',name);
  return make(row,'input');
 }
 const author=field(tr('Author','作者')),year=field(tr('Year','年份'));
 year.maxLength=4;year.inputMode='numeric';
 const buttons=make(filters,'div','','ref-buttons');
 const reset=make(buttons,'button',tr('Clear','清空'));
 const run=make(buttons,'button',tr('Search','搜索'),'positive');
 function cancelSearch(){
  request?.abort();request=null;run.disabled=false;error.textContent='';
 }
 function intro(){
  list.replaceChildren();
  const welcome=make(list,'div','','ref-welcome');
  const card=make(welcome,'div','','ref-intro');
  make(card,'div','','crossref-mark');
  make(card,'strong',tr('Find publications and cite them','查找出版物并引用'));
  make(card,'p',tr('Search Crossref by title, author or year. Add a publication straight to a .bib file or copy the BibTeX record.','按标题、作者或年份搜索 Crossref。将结果直接添加到 .bib 文件，或复制 BibTeX。'));
  const brand=make(welcome,'div','','ref-brand');
  make(brand,'div','','crossref-mark');make(brand,'span','Crossref');
  make(welcome,'p',tr('Only your search terms are sent to Crossref. The search does not upload your project files.','仅将你填写的检索条件发送至 Crossref。'));
  const link=make(welcome,'a',tr('Learn about Crossref','了解 Crossref'));
  link.href='https://www.crossref.org/';link.target='_blank';link.rel='noopener noreferrer';
 }
 function changed(){
  cancelSearch();query=input.value;
  reset.disabled=!(query||author.value||year.value||mode.selectedIndex);
  intro();
 }
 reset.onclick=()=>{input.value=author.value=year.value='';mode.selectedIndex=0;changed();input.focus()};
 run.onclick=searchOnline;
 author.oninput=year.oninput=mode.onchange=changed;
 function switchTo(search){
  syncForm=null;cancelSearch();external=search;tools.classList.toggle('online',search);filters.hidden=!search;
  for(const b of [local,remote]){b.role='tab';b.setAttribute('aria-selected',String(b===(search?remote:local)))}
  input.value=search?query:term;
  label(input,search?tr('Search Crossref','搜索 Crossref'):tr('Filter project references','筛选项目文献'));
  input.placeholder=search?tr('Search Crossref','搜索 Crossref'):'';
  tools.hidden=false;summary.hidden=search;actions.hidden=true;add.hidden=search||!canEdit();
  icon(add,'M5 12h14M12 5v14');label(add,tr('Add references','添加参考文献'));
  if(search)changed();else render();
 }
 input.oninput=()=>{if(external)changed();else{term=input.value;selected.clear();render()}};
 for(const el of [input,author,year])el.onkeydown=e=>{
  if(external&&e.key==='Enter'&&!e.isComposing){e.preventDefault();run.click()}
 };
 function render(){
  list.replaceChildren();
  const words=term.toLowerCase().trim().split(/\s+/);
  const visible=[];
  for(const [file,refs] of groups){
   const filtered=refs.filter(r=>words.every(w=>[r.key,r.title,r.authors,r.year,r.doi].join(' ').toLowerCase().includes(w)));
   if(!filtered.length)continue;
   action(list,file,()=>openFile(file),'ref-file');
   for(const ref of filtered){
    visible.push(ref);
    const card=make(list,'article','','ref-card');
    const check=make(card,'input');check.type='checkbox';check.checked=selected.has(ref);label(check,ref.key);
    check.onchange=()=>{if(check.checked)selected.add(ref);else selected.delete(ref);update()};
    const inner=make(card,'div','','ref-data'),row=make(inner,'div','','ref-key-row');
    const key=action(row,ref.key,()=>locate(ref),'ref-key');label(key,ref.key);
    const clip=action(row,'',()=>copy(ref.key),'ref-copy');label(clip,tr('Copy citation key','复制引用键'));
    icon(clip,'M9 3h12v15H9zM5 7H4v15h13');
    const title=action(inner,ref.title||ref.key,()=>locate(ref),'ref-title');title.title=ref.title;
    const byline=make(inner,'div','','ref-byline');
    make(byline,'span',ref.author).title=ref.authors;make(byline,'span',ref.year);
   }
  }
  function update(){
   const n=visible.length,total=selected.size||n;
   summary.classList.toggle('has-selection',!!selected.size);clear.hidden=!selected.size;remove.hidden=!selected.size||!canEdit();
   count.textContent=tr(total+(total===1?' reference':' references'),total+' 条参考文献');
   all.disabled=!n;all.checked=!!n&&selected.size===n;all.indeterminate=selected.size>0&&!all.checked;
   actions.hidden=!selected.size;
  }
  all.onchange=()=>{selected.clear();if(all.checked)visible.forEach(r=>selected.add(r));render()};
  update();
  if(failed)action(list,tr('Retry loading references','重新加载文献'),load);
  else if(!visible.length)make(list,'p',!loaded?tr('Loading…','正在加载…'):tr('No references found','未找到参考文献'),'ref-info');
 }
 function keys(){return [...new Set([...selected].map(r=>r.key))].join(',')}
 action(actions,tr('Copy keys','复制引用键'),()=>copy(keys()));
 if(canEdit())action(actions,tr('Cite','引用'),async()=>{
  if(!current()||!canEdit()||!S.editorView||S.editorView.state.readOnly||!S.activeTab?.toLowerCase().endsWith('.tex'))throw Error(tr('Open an editable .tex file first.','请先打开可编辑的 .tex 文件。'));
  // Bibliography tabs may have changed since the cards were loaded.
  // Check live keys synchronously so the insertion keeps its original selection.
  const liveKeys=new Map();
  for(const {file,key} of selected){
   const doc=S.editors.get(file)?.view.state.doc;
   if(doc&&!liveKeys.has(file))liveKeys.set(file,new Set(entries(doc.toString(),file).filter(r=>r.raw).map(r=>r.key)));
   if(!S.files.includes(file)||(doc&&!liveKeys.get(file).has(key))){
    await load();
    throw changedFile();
   }
  }
  const view=S.editorView,{from,to}=view.state.selection.main,insert='\\cite{'+keys()+'}';
  view.dispatch({changes:{from,to,insert},selection:{anchor:from+insert.length},userEvent:'input',scrollIntoView:true});
  view.focus();selected.clear();render();
 },'positive');

 function editor(text){
  if(!canEdit())return;
  cancelSearch();tools.hidden=summary.hidden=actions.hidden=true;list.replaceChildren();
  const form=make(list,'div','','ref-form');
  make(form,'strong',tr('Add references','添加参考文献'));
  const file=make(form,'select');label(file,tr('Bibliography file','文献文件'));
  syncForm=()=>{
   const previous=loaded?file.value:'';
   file.replaceChildren();
   for(const name of files)file.add(new Option(name,name));
   if(files.includes(previous))file.value=previous;
   else if(files.includes(main))file.value=main;
   if(!files.length)file.add(new Option('references.bib','references.bib'));
  };
  if(loaded)syncForm();
  const raw=make(form,'textarea');raw.rows=9;raw.placeholder=tr('Paste BibTeX here','在此粘贴 BibTeX');raw.value=text;
  let pending;
  const submit=action(form,tr('Add to project','添加到项目'),async()=>{
   const active=()=>current()&&form.isConnected&&canEdit();
   if(!active())return;
   const previous=file.value,existed=files.includes(previous),contents=raw.value.trim();
   const added=importRecords(contents,previous);
   if(!added.length)throw Error(tr('Enter a complete BibTeX record.','请输入完整的 BibTeX 条目。'));
   raw.readOnly=file.disabled=tabs.inert=cancel.disabled=importButton.disabled=true;
   try{
    if(pending){
     // The insert already ran. Only retry the save, never dispatch it twice.
     await saveAppend();
     if(active())await finish();
     return;
    }
    if(!await load()||!active())return;
    const path=file.value;
    if(previous&&(path!==previous||existed!==files.includes(path)))throw changedFile();
    const seen=new Set(Array.from(groups.values()).flat().map(r=>r.key));
    for(const r of added){
     if(seen.has(r.key))throw Error(tr('Duplicate key: ','重复引用键：')+r.key);
     seen.add(r.key);
    }
    if(files.includes(path)){
     await openFile(path);
     const view=S.editors.get(path)?.view;
     if(!active())return;
     if(!view||view.state.readOnly||!S.files.includes(path))throw changedFile();
     const existing=view.state.doc.toString();
     if(entries(existing,path).some(r=>added.some(a=>a.key===r.key)))throw Error(tr('Duplicate key','重复引用键'));
     view.dispatch({changes:{from:view.state.doc.length,insert:(existing.trim()?'\n\n':'')+contents+'\n'},userEvent:'input'});
     pending={path,view,doc:view.state.doc};
     await saveAppend();
    }else{
     await createBibliography(path,contents+'\n');
    }
    if(active())await finish();
   }finally{
    tabs.inert=cancel.disabled=false;
    raw.readOnly=file.disabled=importButton.disabled=!!pending;
    if(pending){
     submit.textContent=tr('Retry save','重试保存');
     cancel.textContent=tr('Close','关闭');
    }
   }
  },'positive');
  async function saveAppend(){
   const {path,view,doc}=pending;
   const unchanged=()=>project===S.projectName&&S.editors.get(path)?.view===view&&view.state.doc===doc&&canEdit()&&!view.state.readOnly;
   if(!unchanged()||await saveCurrentFile(true,path)===false||!unchanged())throw changedFile();
   pending=null;
  }
  async function finish(){
   term='';switchTo(false);await load();
   if(current())await fetchProjectSymbols();
  }
  const importButton=action(form,tr('Import .bib file','导入 .bib 文件'),importFile);
  const cancel=action(form,tr('Cancel','取消'),()=>{switchTo(false);if(pending)return load()});
  raw.focus();
 }
 async function searchOnline(){
  const text=input.value.trim(),name=author.value.trim(),date=year.value.trim();
  if(date&&!/^[1-9]\d{3}$/.test(date)){error.textContent=tr('Enter a four-digit year.','请输入四位年份。');year.focus();return}
  if(!text&&!name&&!date){input.focus();return}
  request?.abort();
  const controller=request=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),18000);
  list.replaceChildren();error.textContent='';run.disabled=true;
  make(list,'p',tr('Searching Crossref…','正在搜索 Crossref…'),'ref-info');
  try{
   const url=new URL('https://api.crossref.org/works');
   if(text)url.searchParams.set('query.'+mode.value,text);
   if(name)url.searchParams.set('query.author',name);
   if(date)url.searchParams.set('filter','from-pub-date:'+date+'-01-01,until-pub-date:'+date+'-12-31');
   url.searchParams.set('rows','15');
   const response=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!response.ok)throw Error();
   const works=(await response.json()).message.items;
   if(!external||request!==controller)return;
   list.replaceChildren();
   for(const work of works){
    if(!work.DOI||!work.title?.[0])continue;
    const card=make(list,'article','','ref-result');
    make(card,'strong',work.title[0]);
    const authors=(work.author||[]).map(a=>a.family||a.name).filter(Boolean);
    make(card,'p',[authors.slice(0,3).join(', ')+(authors.length>3?' et al.':''),work.issued?.['date-parts']?.[0]?.[0]].filter(Boolean).join(' · '));
    make(card,'p',work.DOI);
    if(canEdit())action(card,tr('Add','添加'),()=>editor(bibRecord(work)));
    action(card,tr('Copy BibTeX','复制 BibTeX'),()=>copy(bibRecord(work)));
   }
   if(!list.childElementCount)make(list,'p',tr('No results','无结果'),'ref-info');
  }catch{
   if(request===controller&&external&&!tools.hidden){
    list.replaceChildren();make(list,'p',tr('Crossref unavailable. Try again later.','Crossref 暂时不可用，请稍后再试。'),'ref-info');
   }
  }finally{clearTimeout(timeout);if(request===controller)run.disabled=false}
 }
 d.addEventListener('close',()=>request?.abort());
 switchTo(false);load();
}

