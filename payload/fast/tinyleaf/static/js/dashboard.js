import {outputZip} from './compile-output.js?v=outputs3';
import {responseOrder} from './request-order.js?v=1';
import {workspaceFetch,bindWorkspace} from './workspace-request.js?v=1';
import {entries} from './references-panel.js?v=bib20';
import {preferences as localStorage,flushPreferences,refreshPreferences,setProjectState} from './account-store.js?v=revoke2';
const accountRoot=document.documentElement.dataset;
export async function projectFile(name,pdf,message){
  const path=pdf?'/output/'+pdf.split('/').map(encodeURIComponent).join('/'):'/export';
  const res=await workspaceFetch('/api/projects/'+encodeURIComponent(name)+path,{cache:'no-store',redirect:'error'});
  const mime=res.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(res.status!==200||mime!==(pdf?'application/pdf':'application/zip'))throw Error(message);
  return res.blob();
}

export function projectDashboard({team,api,language,save,current,resume,theme,setTheme,setLang}){
  const root=document.createElement('dialog');
  root.id='projects-home';
  document.body.append(root);
  const t=(en,zh)=>language()==='zh'?zh:en;
  const el=(parent,tag,cls='',text='')=>{
    const node=document.createElement(tag);
    node.className=cls;node.textContent=text;parent.append(node);return node;
  };
  function btn(parent,text,click,cls=''){
    const b=el(parent,'button',cls,text);b.type='button';b.onclick=click;return b;
  }
  const icons={
    person:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0M3 20q9-11 18 0',
    shared:'M13 10a5 5 0 1 1-10 0 5 5 0 1 1 10 0M1 19q7-8 14 0M15 5a5 5 0 1 1 0 10q5 0 8 4',
    library:'M5 3h14v18H5a2 2 0 0 1 0-4h14M3 19V5q0-2 2-2M10 3v9l3-3 3 3V3',
    docs:'M4 5h11l3 3v13H4ZM8 5V2h10l3 3v13h-3M8 12h6M8 16h5',
    close:'M6 6l12 12M18 6 6 18',
    account:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 19q7-10 14 0',

    plus:'M12 5v14M5 12h14',menu:'M3 6h18M3 12h18M3 18h18',
    light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    dark:'M21 15A10 10 0 0 1 9 3a9.5 9.5 0 1 0 12 12Z',system:'M2 4h20v13H2zM12 17v4M7 21h10',
    logout:'M11 3H4v18h7M9 12h13l-5-5m5 5-5 5',upload:'M12 16V3L6 9m6-6 6 6M4 16v5h16v-5',
    file:'M5 2h9l5 5v15H5ZM14 2v6h5',more:'M4 12h.1M12 12h.1M20 12h.1',
    inbox:'M4 3H20Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 4 3ZM5 5V13H9Q12 19 15 13H19V5Z',
    bin:'M9 3H15L16 5H20V7H19V19Q19 21 17 21H7Q5 21 5 19V7H4V5H8ZM9 9V17H11V9ZM13 9V17H15V9Z',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    copy:'M9 9h11v12H9zM5 15H3V3h11v2',
    archive:'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    restore:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    tag:'M3 5h14l5 7-5 7H3Z',
    search:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0zm-2 5 6 6',
    edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
    pdf:'M5 2h10l5 5v15H5zM14 2v6h6M9 13h7M9 17h5'
  };
  function icon(parent,id,title,fn){
    const b=btn(parent,'',fn,'home-action');
    if(parent.classList.contains('batch-actions'))id=({archive:'inbox',trash:'bin'})[id]||id;
    b.title=title;b.setAttribute('aria-label',title);
    b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
    if(['inbox','bin'].includes(id))b.classList.add('filled-icon');
    return b;
  }
  let rows=[],category='all',query='',sort='modified',direction=-1,selected=new Set(),meta,sidebar,list,notice,menu,seq=0;
  const storage='desk-project-library';
  const read=()=>JSON.parse(localStorage.getItem(storage)||'{"items":{},"tags":[]}');
  const info=name=>Object.hasOwn(meta.items,name)?meta.items[name]:{};
  function update(name,patch){
    Object.defineProperty(meta.items,name,{enumerable:true,configurable:true,value:{...info(name),...patch}});
  }
  async function commit(){
    localStorage.setItem(storage,JSON.stringify(meta));
    await flushPreferences();
    selected.clear();draw();
  }
  window.addEventListener('preference-error',e=>{if(root.open&&notice)showError(e.detail)});

  function choose(value){category=value;selected.clear();draw()}
  function showError(e){notice.textContent=e.message||String(e)}
  function titleFor(name){
    const saved=localStorage.getItem('desk-title-'+name);
    if(saved!==null)return saved||name;
    return (meta||read()).items[name]?.alias||team?.rooms.get(name)?.title||name;
  }
  const title=p=>titleFor(p.name);
  const issueUrls=responseOrder();
  let ids=new Map(),navigation=0;
  async function refreshUrls(){
    if(!accountRoot.workspace)return;
    const accept=issueUrls();
    const data=await api('GET','/account/project-urls',null,AbortSignal.timeout(15000));
    if(accept())ids=new Map(Object.entries(data));
  }
  function url(name){
    const id=ids.get(name);
    return id?'/project/'+id:'/?project='+encodeURIComponent(name);
  }
  function projectById(id){
    for(const [name,value] of ids)if(value===id)return name;
  }
  async function enter(name){
    const intent=++navigation;
    const shared=/^team-[a-f0-9]{32}$/.test(name);
    if(accountRoot.workspace&&(!ids.has(name)||shared)){
      try{await refreshUrls()}catch(e){if(intent===navigation)showError(e);return}
      if(intent!==navigation)return;
    }
    if(accountRoot.workspace&&shared&&!ids.has(name)){
      await refreshRows(++seq);
      if(intent===navigation)showError(Error(t('Project unavailable.','无法访问该项目。')));
      return;
    }
    if(name===current()){
      window.history.pushState(null,'',url(name));hide();
    }else location.assign(url(name));
  }
  function hide(){
    ++navigation;
    ++seq;
    if(!root.open)return;
    if(accountRoot.workspace&&/^team-[a-f0-9]{32}$/.test(current())&&!team?.room()){
      location.replace('/#projects');return;
    }
    root.querySelectorAll('dialog').forEach(d=>d.close());
    root.close();document.title=current();resume();
  }
  function modal(heading,ok,run){
    const d=el(root,'dialog','home-modal');
    const form=el(d,'form');
    d.setAttribute('aria-label',heading);
    const bar=el(form,'div','modal-heading');
    el(bar,'h2','',heading);
    const dismiss=icon(bar,'close',t('Close','关闭'),()=>d.close());
    const body=el(form,'div','home-fields');
    const error=el(form,'div','home-error');
    const foot=el(form,'footer');
    const cancel=btn(foot,t('Cancel','取消'),()=>d.close(),'secondary');
    const submit=el(foot,'button','primary',ok);
    let busy=false;
    const validate=()=>{
      submit.disabled=busy||Boolean(body.invalid?.())||!form.checkValidity()||[...body.querySelectorAll('input[required]:not([type=file])')].some(i=>!i.value.trim());
    };
    form.oninput=form.onchange=validate;
    queueMicrotask(validate);
    d.oncancel=e=>{if(busy)e.preventDefault()};
    form.onsubmit=async e=>{
      e.preventDefault();validate();if(submit.disabled)return;
      busy=body.inert=foot.inert=submit.disabled=cancel.disabled=dismiss.disabled=true;
      submit.textContent=t('Working…','处理中…');error.textContent='';
      try{await run();d.close()}catch(err){error.textContent=err.message;busy=body.inert=foot.inert=cancel.disabled=dismiss.disabled=false;submit.textContent=body.retryLabel||ok;validate()}
    };
    d.onclose=()=>d.remove();
    requestAnimationFrame(()=>{if(root.open&&d.isConnected){d.showModal();body.querySelector('input:not([hidden])')?.focus()}});
    return body;
  }
  function field(parent,text,value=''){
    const label=el(parent,'label','',text);
    const input=el(label,'input');input.value=value;input.required=true;input.maxLength=120;return input;
  }
  // After the server confirms creation, retries must never submit the project again.
  async function openCreated(name,dialog){
    await flushPreferences();
    if(!dialog.open)return;
    await refreshUrls();
    if(dialog.open)location.assign(url(name));
  }
  // Carry the import across the dashboard navigation in this tab only.
  const importKey='everleaf:import:'+JSON.stringify(accountRoot.workspace||null);
  function takeImport(name){
    try{
      if(sessionStorage.getItem(importKey)!==name)return false;
      sessionStorage.removeItem(importKey);
      return true;
    }catch{return false}
  }
  function uploadProject(){
    const d=el(root,'dialog','home-modal zip-modal');
    const bar=el(d,'div','modal-heading');
    const titleText=t('Upload Zipped Project','上传 ZIP 压缩项目');
    d.setAttribute('aria-label',titleText);
    el(bar,'h2','',titleText);
    icon(bar,'close',t('Close','关闭'),()=>d.close());
    const body=el(d,'div','home-fields');
    const zone=el(body,'div','zip-zone');
    const select=el(zone,'div','zip-select');
    const picker=el(zone,'input');picker.type='file';picker.accept='.zip';picker.hidden=true;
    const browse=btn(select,t('Select a .zip file','选择 .zip 文件'),()=>picker.click(),'primary');
    browse.autofocus=true;
    el(select,'span','',t('or','或'));
    el(select,'span','',t('drag a .zip file','将 .zip 文件拖到这里'));
    const status=el(zone,'div','zip-status');status.hidden=true;status.setAttribute('role','status');
    const progress=el(status,'progress');progress.max=100;
    const message=el(status,'div');
    const error=el(body,'div','home-error');error.setAttribute('role','alert');
    btn(el(d,'footer'),t('Cancel','取消'),()=>d.close(),'secondary');
    let request,imported;
    const retry=btn(body,t('Open project','打开项目'),finish,'primary');
    retry.hidden=true;
    async function finish(){
      if(retry.disabled)return;
      retry.disabled=true;error.textContent='';
      try{await openCreated(imported,d)}
      catch(e){
        status.hidden=true;
        error.textContent=t('Project imported. Could not open it. ','项目已导入，暂时无法打开。 ')+e.message;
        retry.hidden=retry.disabled=false;retry.focus();
      }
    }
    function fail(text){
      request=null;select.hidden=false;status.hidden=true;error.textContent=text;browse.focus();
    }
    function upload(files){
      if(!d.open||request||imported||!files.length)return;
      const file=files[0];
      if(files.length!==1||!/[.]zip$/i.test(file.name)||!file.size)return fail(t('Select one non-empty .zip file.','请选择一个非空的 .zip 文件。'));
      const base=file.name.slice(0,-4).trim();
      if(!base||base.startsWith('.')||/[<>/\\"?#\x00-\x1f]/.test(base))return fail(t('Rename the ZIP file and try again.','请重命名压缩包后重试。'));
      let name=base,i=1;
      while(rows.some(p=>p.name===name||title(p)===name))name=base+' ('+(i++)+')';
      if(new TextEncoder().encode(name).length>180)return fail(t('Please shorten the ZIP file name.','请缩短压缩包文件名。'));
      error.textContent='';select.hidden=true;status.hidden=false;
      progress.value=0;message.textContent=t('Uploading ','正在上传 ')+file.name;
      const xhr=request=new XMLHttpRequest();
      xhr.open('POST','/api/projects/'+encodeURIComponent(name)+'/import-zip');
      bindWorkspace(xhr);
      xhr.upload.onprogress=e=>{if(e.lengthComputable)progress.value=e.loaded/e.total*100};
      xhr.upload.onload=()=>{progress.removeAttribute('value');message.textContent=t('Importing ','正在导入 ')+name};
      xhr.onerror=()=>fail(t('Upload failed. Check your connection and retry.','上传失败，请检查网络后重试。'));
      xhr.responseType='json';
      xhr.onload=async()=>{
        if(!d.open)return;
        if(xhr.status!==200||xhr.response?.name!==name){
          return fail(xhr.status===413?t('Project too large.','项目过大。'):xhr.response?.error||t('Could not import the ZIP file.','无法导入该 ZIP 文件。'));
        }
        request=null;imported=name;
        try{sessionStorage.setItem(importKey,name)}catch{/* Storage may be disabled. */}
        if(meta.tags.some(tag=>tag.id===category)){
          update(name,{[category]:true});localStorage.setItem(storage,JSON.stringify(meta));
        }
        await finish();
      };
      xhr.send(file);
    }
    picker.onchange=()=>{upload(picker.files);picker.value=''};
    d.ondragover=e=>{e.preventDefault();zone.classList.toggle('dragging',zone.contains(e.target))};
    zone.ondragleave=e=>{if(!zone.contains(e.relatedTarget))zone.classList.remove('dragging')};
    d.ondrop=e=>{
      e.preventDefault();zone.classList.remove('dragging');
      if(zone.contains(e.target))upload(e.dataTransfer.files);
    };
    d.onclose=()=>{
      request?.abort();d.remove();
      if(root.open&&(imported||request))refreshRows(++seq,true);
      menu.hidden=true;create.setAttribute('aria-expanded','false');create.focus();
    };
    d.showModal();
  }
  async function importProject(name,file){
    const res=await workspaceFetch('/api/projects/'+encodeURIComponent(name)+'/import-zip',{method:'POST',body:file});
    const data=await res.json();
    if(!res.ok||data.name!==name)throw Error(data.error||t('Could not import project','无法导入项目'));
  }
  async function copySource(sourceName,name){
    await importProject(name,await projectFile(sourceName,null,t('Could not copy project','无法复制项目')));
  }
  function copyCurrent(){
    const source=current();
    const d=el(document.body,'dialog','team-dialog project-copy');
    const form=el(d,'form'),bar=el(form,'div','team-bar');
    const title=t('Copy project','复制项目');
    d.setAttribute('aria-label',title);
    el(bar,'h2','',title);
    const close=btn(bar,'×',()=>d.close());
    close.setAttribute('aria-label',t('Close','关闭'));
    const body=el(form,'div','team-body');
    const input=field(body,t('Project name','项目名称'),titleFor(source)+' (Copy)');
    const error=el(body,'div','team-error');error.role='alert';
    const foot=el(form,'footer');
    const cancel=btn(foot,t('Cancel','取消'),()=>d.close());
    const submit=el(foot,'button','positive',t('Copy','复制'));
    input.oninput=()=>{submit.disabled=!input.value.trim();error.textContent=''};
    d.oncancel=e=>{if(input.disabled)e.preventDefault()};
    d.onclose=()=>d.remove();
    d.onkeydown=e=>e.stopPropagation();
    let copiedName;
    form.onsubmit=async e=>{
      e.preventDefault();
      const name=copiedName||input.value.trim();
      if(!name||input.disabled)return;
      close.disabled=cancel.disabled=input.disabled=submit.disabled=true;
      error.textContent='';
      try{
        if(!copiedName){
          await save();
          await copySource(source,name);
          copiedName=name;
        }
        await openCreated(copiedName,d);
      }catch(err){
        error.textContent=(copiedName?t('Copy created. Could not open it. ','副本已创建，暂时无法打开。 '):'')+err.message;
        close.disabled=cancel.disabled=input.disabled=submit.disabled=false;
        if(copiedName){
          input.readOnly=true;
          submit.textContent=t('Open copy','打开副本');
        }
      }
    };
    d.showModal();input.select();
  }
  function createProject(kind,p){
    menu.hidden=true;create.setAttribute("aria-expanded","false");
    const rename=kind==='rename',copy=kind==='copy';
    let created;
    const body=modal(rename?t('Rename project','重命名项目'):copy?t('Copy project','复制项目'):t('New project','新建项目'),
      rename?t('Rename','重命名'):copy?t('Copy','复制'):t('Create','创建'),async()=>{
        if(created)return openCreated(created,body.closest('dialog'));
        const name=input.value.trim();
        if(!name||rows.some(r=>(title(r)===name||r.name===name)&&(!rename||r!==p)))throw Error(t('Choose a unique project name','请输入唯一的项目名称'));
        if(rename){
          localStorage.setItem('desk-title-'+p.name,name);
          update(p.name,{alias:name});await commit();
          document.dispatchEvent(new Event('display-name-change'));
          document.title=t('Projects','项目')+' - Everleaf';return
        }
        if(copy){
          await copySource(p.name,name);
        }else if(kind==='example'){
          const content=String.raw`\documentclass{article}
\usepackage{amsmath}
\title{An Example Project}
\author{Your Name}
\begin{document}
\maketitle
\section{Introduction}
This document contains a numbered equation. See Equation~\eqref{eq:sum}.
\begin{equation}\label{eq:sum}
  \sum_{k=1}^n k = \frac{n(n+1)}{2}.
\end{equation}
\end{document}
`;
          await importProject(name,outputZip([['main.tex',new TextEncoder().encode(content)]]));
        }else await api('POST','/api/projects',{name});
        created=name;
        input.readOnly=true;
        body.retryLabel=t('Open project','打开项目');
        for(const [,box] of projectTags)box.disabled=true;
        for(const [tag,box] of projectTags)if(box.isConnected)update(name,{[tag.id]:true});
        if(projectTags.length)localStorage.setItem(storage,JSON.stringify(meta));
        try{await openCreated(created,body.closest('dialog'))}
        catch(e){throw Error(t('Project created. Could not open it. ','项目已创建，暂时无法打开。 ')+e.message)}
      });
    body.closest('dialog').addEventListener('close',()=>{
      if(created&&root.open)refreshRows(++seq,true);
    });
    const input=field(body,rename?t('New name','新名称'):t('Project name','项目名称'),copy?title(p)+' (Copy)':rename?title(p):'');
    const projectTags=[];
    const initialTitle=rename&&title(p);
    if(rename)body.invalid=()=>input.value.trim()===initialTitle;
    if(rename)el(body,'small','',t('Changes the displayed name only.','仅修改主页显示名称，保留原目录。'));
    else{
      const initial=meta.tags.filter(tag=>tag.id===category||(copy&&info(p.name)[tag.id]));
      if(initial.length){
        const group=el(body,'div','project-chips');el(group,'strong','',t('Tags:','标签：'));
        for(const tag of initial){
          const chip=btn(group,tag.name,()=>{chip.remove();if(!group.querySelector('button'))group.remove()},'tag-badge');
          chip.style.borderColor=tag.color;
          chip.setAttribute('aria-label',t('Remove tag ','移除标签 ')+tag.name);chip.append(glyph('close'));
          projectTags.push([tag,chip]);
        }
      }
    }
  }
  function newTag(names=[],existing=null){
    let edited=existing;
    const original=existing&&{...existing};
    const body=modal(existing?t('Edit tag','编辑标签'):t('Create new tag','创建新标签'),existing?t('Save','保存'):t('Create','创建'),()=>{
      const name=input.value.trim();
      if(!name||meta.tags.some(tag=>tag!==edited&&tag.name===name))throw Error(t('Tag name already in use','此标签名称已被使用'));
      const id=edited?.id||'tag-'+Date.now();
      if(edited)Object.assign(edited,{name,color:color.value});
      else meta.tags.push(edited={id,name,color:color.value});
      for(const n of names)update(n,{[id]:true});
      return commit();
    });
    const input=field(body,existing?t('Tag name','标签名'):t('New tag name','新标签名称'),existing?.name);
    input.removeAttribute('maxlength');
    const message=el(body,'small','tag-error');
    message.setAttribute('role','alert');
    const colors=el(body,'fieldset','tag-colors');
    el(colors,'legend','',t('Tag color:','标签颜色：'));
    const presets=['#a7b1c2','#f04343','#dd8a3e','#e4ca3e','#33cf67','#43a7f0','#434af0','#b943f0','#ff4bcd'];
    const labels=t(['Grey','Red','Orange','Yellow','Green','Light blue','Dark blue','Purple','Pink'],['灰色','红色','橙色','黄色','绿色','浅蓝色','深蓝色','紫色','粉色']);
    const color=el(colors,'input');color.type='color';color.hidden=true;color.value=existing?.color||presets[5];
    const buttons=presets.map((shade,i)=>{
      const b=btn(colors,'',()=>{closePicker();color.value=shade;color.dispatchEvent(new Event('input',{bubbles:true}))},'swatch');
      b.style.backgroundColor=shade;b.title=labels[i];b.setAttribute('aria-label',b.title);return b;
    });
    const custom=btn(colors,'',()=>picker.hidden?openPicker():closePicker(),'swatch custom');
    const picker=el(colors,'div','color-popover');picker.hidden=true;
    const plane=el(picker,'div','sat-value');
    const marker=el(plane,'i');
    const hue=el(picker,'input');hue.type='range';hue.min=0;hue.max=359;hue.setAttribute('aria-label',t('Hue','色相'));
    const channels=el(picker,'div','channels');
    const [hex,...rgb]=['Hex','R','G','B'].map((label,i)=>{
      const group=el(channels,'label','',label);
      const part=el(group,'input');part.maxLength=i?3:7;part.type='text';
      if(i)part.inputMode='numeric';
      part.oninput=()=>{
        const val=i?rgb.map(c=>Number(c.value)):null;
        if(i&&rgb.every(c=>/^\d{1,3}$/.test(c.value)&&+c.value<=255))color.value=toHex(val);
        else if(!i&&/^#?[a-f0-9]{6}$/i.test(part.value))color.value='#'+part.value.replace('#','');
        else return;
        sync(part);color.oninput();
      };
      part.onblur=()=>sync();
      return part;
    });
    let saturation,value;
    function toHex(nums){return '#'+nums.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('')}
    function sync(skip){
      const nums=color.value.slice(1).match(/../g).map(x=>parseInt(x,16));
      const [r,g,b]=nums,max=Math.max(...nums),delta=max-Math.min(...nums);
      if(delta)hue.value=Math.round((360+60*(max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta))%360);
      saturation=max?delta/max:0;value=max/255;
      paint(nums,skip);
    }
    function paint(nums,skip){
      plane.style.backgroundColor='hsl('+hue.value+' 100% 50%)';
      marker.style.left=saturation*100+'%';marker.style.top=(1-value)*100+'%';
      if(skip!==hex)hex.value=color.value;
      rgb.forEach((c,i)=>{if(c!==skip)c.value=nums[i]});
    }
    hue.oninput=()=>{
      const nums=[5,3,1].map(n=>{
        const k=(n+hue.value/60)%6;
        return Math.round(255*value*(1-saturation*Math.max(0,Math.min(k,4-k,1))));
      });
      color.value=toHex(nums);paint(nums);color.oninput();body.closest('form').oninput();
    };
    function point(e){
      const rect=plane.getBoundingClientRect(),clamp=n=>Math.min(1,Math.max(0,n));
      saturation=clamp((e.clientX-rect.left)/rect.width);value=1-clamp((e.clientY-rect.top)/rect.height);hue.oninput();
    }
    plane.onpointerdown=e=>{plane.setPointerCapture(e.pointerId);point(e)};
    plane.onpointermove=e=>{if(plane.hasPointerCapture(e.pointerId))point(e)};
    function closePicker(){picker.hidden=true;custom.setAttribute('aria-expanded','false')}
    function openPicker(){sync();picker.hidden=false;custom.setAttribute('aria-expanded','true');picker.scrollIntoView({block:'nearest'})}
    body.closest('dialog').addEventListener('pointerdown',e=>{if(!picker.contains(e.target)&&!custom.contains(e.target))closePicker()});
    body.closest('dialog').addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!picker.hidden){e.preventDefault();closePicker();custom.focus()}
    });
    
    custom.title=t('Choose a custom color','选择自定义颜色');custom.setAttribute('aria-label',custom.title);
    custom.setAttribute('aria-expanded','false');
    color.oninput=()=>{
      const index=presets.indexOf(color.value);
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      custom.setAttribute('aria-pressed',String(index<0));
      custom.style.backgroundColor=index<0?color.value:'white';
      const [r,g,b]=color.value.slice(1).match(/../g).map(x=>parseInt(x,16));
      custom.style.color=r*.299+g*.587+b*.114>175?'#1b222c':'white';
    };
    color.oninput();
    body.invalid=()=>{
      const name=input.value.trim();
      message.textContent=name.length>50?t('Tag name cannot exceed 50 characters','标签名不能超过 50 个字符'):
        meta.tags.some(tag=>tag!==edited&&tag.name===name)?t('Tag name already in use','此标签名称已被使用'):'';
      input.setAttribute('aria-invalid',String(!!message.textContent));
      return message.textContent||!!(original&&original.name===name&&original.color.toLowerCase()===color.value);
    };
    if(existing){
      const foot=body.closest('form').querySelector('footer');
      foot.prepend(btn(foot,t('Delete tag','删除标签'),()=>{
        body.closest('dialog').close();
        const confirm=modal(t('Delete tag','删除标签'),t('Delete','删除'),()=>{
          meta.tags=meta.tags.filter(tag=>tag!==existing);
          for(const item of Object.values(meta.items))delete item[existing.id];
          if(category===existing.id||(!meta.tags.length&&category==='untagged'))category='all';
          return commit();
        });
        el(confirm,'p','',t('Remove this tag from all projects? Project files will be kept.','从所有项目移除此标签？项目文件会保留。'));
        el(confirm,'strong','',existing.name);
      },'delete-tag'));
    }
  }
  let tagPopup;
  function closeTags(focus=false){
    if(!tagPopup)return;
    const {panel,trigger}=tagPopup;
    trigger.setAttribute('aria-expanded','false');panel.remove();tagPopup=null;
    if(focus)trigger.focus();
  }
  function assign(names,trigger){
    const same=tagPopup?.trigger===trigger;
    closeTags();if(same)return;
    const panel=el(root,'div','tag-popup');
    tagPopup={panel,trigger};trigger.setAttribute('aria-expanded','true');
    el(panel,'small','',t('Add to tag','添加到标签'));
    for(const tag of [...meta.tags].sort((a,b)=>a.name.localeCompare(b.name,language(),{sensitivity:'base'}))){
      const all=names.every(n=>info(n)[tag.id]);
      const option=btn(panel,'',()=>{
        for(const name of names)update(name,{[tag.id]:!all});
        localStorage.setItem(storage,JSON.stringify(meta));
        if(category==='untagged'||category===tag.id)selected.clear();
        draw();
      },'tag-option');
      option.setAttribute('aria-pressed',String(all));
      el(option,'i','tag-dot').style.backgroundColor=tag.color;
      el(option,'span','',tag.name).translate=false;
    }
    btn(panel,t('Create new tag','创建新标签'),()=>newTag(names),'create-tag');
    const rect=trigger.getBoundingClientRect();
    panel.style.left=Math.max(8,Math.min(innerWidth-8,rect.right)-panel.offsetWidth)+'px';
    panel.style.top=Math.max(8,rect.bottom+2+panel.offsetHeight>innerHeight-8?rect.top-panel.offsetHeight-2:rect.bottom+2)+'px';
    const options=[...panel.querySelectorAll('button')];
    panel.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();options[(options.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
    };
    options[0].focus({preventScroll:true});
  }
  function downloadSource(name,valid){
    return downloadProject(name,null,valid);
  }
  async function downloadProject(name,pdf,valid=()=>true){
    const file=await projectFile(name,pdf,t('Could not download project. Check access and retry.','项目下载失败，请检查权限后重试。'));
    if(!valid())return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(file);
    a.download=titleFor(name)+(pdf?'.pdf':'.zip');a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }
  async function downloadSelected(names){
    for(const name of names){
      try{await downloadSource(name)}catch(e){showError(e)}
    }
  }
  function change(names,state){
    const apply=async()=>{
      try{await setProjectState(names,state)}
      catch(e){
        if(state!=='trash'||!accountRoot.workspace)throw e;
        throw Error(t('Could not confirm the move. Reload to check project and sharing status.',
          '无法确认是否已移入回收站。请刷新页面查看项目和共享状态。'));
      }
      meta=read();selected.clear();draw();
    };
    if(!state)return apply().catch(showError);
    const archive=state==='archive';
    const owned=new Set(rows.filter(p=>!p.access||p.access==='owner').map(p=>p.name));
    const revoke=!archive&&accountRoot.workspace&&names.some(n=>owned.has(n));
    const body=modal(archive?t('Archive projects','归档项目'):t('Move to trash','移入回收站'),
      archive?t('Archive','归档'):revoke?t('Trash and revoke access','移入回收站并撤销共享'):t('Move to trash','移入回收站'),apply);
    el(body,'p','',archive?t('Archive the following projects?','确认归档以下项目？'):t('Move the following projects to trash?','确认将以下项目移入回收站？'));
    const list=el(body,'ul','selected-names');
    for(const n of names)el(list,'li','',title({name:n})+(revoke&&owned.has(n)?t(' (owner)','（我拥有）'):''));
    if(revoke)el(body,'strong','',t('For projects you own, sharing links will stop working and all collaborators will lose access. Restoring a project won’t restore sharing.',
      '你拥有的项目将停用所有分享链接，并撤销所有协作者的访问权限。恢复项目不会恢复共享。'));
    if(!archive&&accountRoot.workspace&&names.some(n=>!owned.has(n)))el(body,'p','',t(
      'Moving projects shared with you to trash only affects your list.','他人共享给你的项目移入回收站后，仅影响你的项目列表。'));
    if(accountRoot.workspace)el(body,'small','',t('This updates your project list across devices. Project files are kept.','此操作会同步到你账号的所有设备。项目文件将保留。'));
    else el(body,'small','',t('This only changes your project list in this browser. Files are kept on the server.','仅更改当前浏览器中的项目列表。服务器上的文件会保留。'));
  }
  let heading,bulk,input,create,drawer,rail,tools;
  function glyph(id){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path d="'+icons[id]+'"/>';return svg;
  }
  function toggleRail(open){
    root.classList.toggle('nav-open',open);
    drawer.setAttribute('aria-expanded',String(open));
  }
  const dashboardTheme=()=>localStorage.getItem('home-theme')||localStorage.getItem('desk-overall')||'dark';
  function paintTheme(){
    const value=dashboardTheme();
    root.dataset.palette=value==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):value;
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',paintTheme);
  function external(parent,label,url,cls=''){
    const a=el(parent,'a',cls,label);a.href=url;a.target='_blank';a.rel='noopener';return a;
  }
  function languageSwitch(lang){
    localStorage.setItem('home-language-notice','off');
    setLang(lang);show();
  }
  function openLibrary(){
    toggleRail(false);
    const d=el(root,'dialog','home-modal bib-library');
    const bar=el(d,'div','modal-heading'),label=t('Library','文献库');
    d.setAttribute('aria-label',label);
    el(bar,'h2','',label);
    icon(bar,'close',t('Close','关闭'),()=>d.close());
    const body=el(d,'div','home-fields');
    const select=el(body,'select');
    select.setAttribute('aria-label',t('Project','项目'));
    select.add(new Option(t('Select a project','选择项目'),''));
    for(const p of rows.filter(p=>info(p.name).state!=='trash').sort((a,b)=>title(a).localeCompare(title(b)))){
      select.add(new Option(title(p),p.name));
    }
    const search=el(body,'input');
    search.type='search';search.disabled=true;
    search.placeholder=t('Search references','搜索参考文献');
    search.setAttribute('aria-label',search.placeholder);
    const status=el(body,'div');status.role='status';
    const results=el(body,'div','bib-results');
    let refs=[],version=0;
    function render(){
      results.replaceChildren();
      const q=search.value.trim().toLowerCase();
      const matches=refs.filter(r=>[r.key,r.title,r.authors,r.year,r.doi,r.file].join(' ').toLowerCase().includes(q));
      status.textContent=t(matches.length+(matches.length===1?' reference':' references'),'共 '+matches.length+' 条文献');
      for(const ref of matches){
        const card=el(results,'article');
        el(card,'strong','',ref.title||ref.key);
        el(card,'div','',[ref.author,ref.year,ref.file,ref.key].filter(Boolean).join(' · '));
        btn(card,t('Copy BibTeX','复制 BibTeX'),async e=>{
          const b=e.currentTarget;
          try{await navigator.clipboard.writeText(ref.raw);b.textContent=t('Copied','已复制')}
          catch{b.textContent=t('Copy failed','复制失败')}
        });
      }
    }
    search.oninput=render;
    select.onchange=async()=>{
      const ticket=++version;
      results.replaceChildren();refs=[];search.value='';search.disabled=true;status.textContent='';
      if(!select.value)return;
      const base='/api/projects/'+encodeURIComponent(select.value)+'/files';
      status.textContent=t('Loading references…','正在加载文献…');
      try{
        const paths=[];
        function collect(nodes){
          for(const node of nodes){
            if(node.name.startsWith('.')||node.name==='build')continue;
            if(node.children)collect(node.children);
            else if(/\.bib$/i.test(node.name))paths.push(node.path);
          }
        }
        collect(await api('GET',base));
        for(const path of paths){
          if(ticket!==version)return;
          const data=await api('GET',base+'/'+path.split('/').map(encodeURIComponent).join('/'));
          if(ticket!==version)return;
          refs.push(...entries(data.content,path).filter(r=>r.raw));
        }
        if(ticket!==version)return;
        search.disabled=!refs.length;
        render();
        if(!refs.length)status.textContent=t('No BibTeX entries in this project.','该项目中没有 BibTeX 文献。');
      }catch{
        if(ticket===version)status.textContent=t('Could not load references.','无法加载参考文献。');
      }
    };
    d.onclose=()=>{version++;d.remove()};
    d.showModal();
  }
  let pendingRegistrations=false,approvalRequest=0;
  function paintApprovals(){
    const description=t('Pending registration requests','有待审核的注册申请');
    for(const item of root.querySelectorAll('.profile>.nav-item,.profile-menu-account a[href="/account"]')){
      const dot=item.querySelector('.approval-dot');
      if(!pendingRegistrations){dot?.remove();continue}
      if(dot)continue;
      const badge=el(item,'span','approval-dot');
      badge.title=description;
      badge.setAttribute('role','img');
      badge.setAttribute('aria-label',description);
      item.querySelector('.account-name')?.after(badge);
    }
  }
  async function refreshApprovals(){
    if(!accountRoot.workspace||accountRoot.role!=='owner'||!root.open||document.hidden)return;
    const request=++approvalRequest;
    try{
      const data=await api('GET','/account/pending-registrations');
      if(request!==approvalRequest||!root.open)return;
      pendingRegistrations=data.pending===true;
      paintApprovals();
    }catch{/* Keep the last known status during temporary network failures. */}
  }
  function draw(){
    const scroll=sidebar.querySelector('nav')?.scrollTop||0;
    sidebar.replaceChildren();
    create.hidden=['archive','trash'].includes(category);
    if(create.hidden)menu.hidden=true;
    create.setAttribute('aria-expanded',String(!menu.hidden));
    const filters=el(sidebar,'nav');
    const group=(parent,key,label,symbol='',count=null)=>{
      const b=btn(parent,label,()=>{toggleRail(false);choose(key)},symbol?'nav-item':'nav-item nested');
      if(symbol)b.prepend(glyph(symbol));
      if(count!==null)el(b,'span','count',String(count));
      if(key===category){
        b.setAttribute('aria-current','page');
        heading.textContent=key==='all'?t('All projects','所有项目'):label;
      }
      return b;
    };
    group(filters,'all',t('All projects','所有项目'),'docs');
    group(filters,'owned',t('Your workspace','我的工作区'),'person');
    if(team&&accountRoot.workspace)group(filters,'shared',t('Shared with you','与我共享'),'shared');
    group(filters,'archive',t('Archive','归档'),'archive');
    const tags=el(filters,'div','tags-label',t('Project tags','项目标签'));
    tags.prepend(glyph('tag'));icon(tags,'plus',t('New Tag','新建标签'),()=>newTag());
    const active=rows.filter(p=>!info(p.name).state);
    for(const tag of [...meta.tags].sort((a,b)=>a.name.localeCompare(b.name,language(),{sensitivity:'base'}))){
      const line=el(filters,'div','tag-line');
      const b=group(line,tag.id,tag.name,'',active.filter(p=>info(p.name)[tag.id]).length);
      const dot=document.createElement('i');dot.className='tag-dot';dot.style.backgroundColor=tag.color;b.prepend(dot);
      icon(line,'edit',t('Edit tag','编辑标签')+' · '+tag.name,()=>newTag([],tag));
    }
    group(filters,'untagged',t('Uncategorized','未分类'),'',active.filter(p=>!meta.tags.some(tag=>info(p.name)[tag.id])).length);
    const resources=el(filters,'div','nav-resources');
    btn(resources,t('Library','文献库'),openLibrary,'nav-item').prepend(glyph('library'));
    group(resources,'trash',t('Trash','回收站'),'trash');
    const lower=el(sidebar,'div','nav-lower');
    const profile=el(lower,'div','profile');
    const label=accountRoot.accountName?.trim()||accountRoot.accountEmail?.split('@')[0]||t('Account','账户');
    const account=btn(profile,'',()=>{options.hidden=!options.hidden;if(!options.hidden)refreshApprovals()},'nav-item');
    account.title=label;
    account.append(glyph('account'));
    el(account,'bdi','account-name',label);
    account.append(glyph('more'));
    const options=el(profile,'div','profile-menu profile-menu-account');options.hidden=true;
    if(accountRoot.workspace){
      if(accountRoot.accountEmail)el(options,'div','account-email',accountRoot.accountEmail);
      const a=el(options,'a','nav-item',t('Account settings','账户设置'));
      a.href='/user/settings';
      if(accountRoot.role==='owner')el(options,'a','nav-item',t('User approvals','用户审批')).href='/account';
    }
    paintApprovals();
    btn(options,t('简体中文','English'),()=>languageSwitch(t('zh','en')),'nav-item');
    const actions=el(lower,'div','nav-controls');
    const palette=el(actions,'div','themes');
    for(const [id,en,cn] of [['light','Light','浅色'],['system','System','跟随系统'],['dark','Dark','深色']]){
      const b=icon(palette,id,t(en,cn),()=>{
        localStorage.setItem('home-theme',id);paintTheme();setTheme(id);
        for(const other of palette.children)other.setAttribute('aria-pressed',String(other===b));
      });
      b.setAttribute('aria-pressed',String(dashboardTheme()===id));
    }
    if(accountRoot.workspace)icon(options,'logout',t('Log out','退出登录'),async()=>{
      try{await save();await flushPreferences();await api('POST','/api/auth/logout');location.replace('/login')}catch(e){showError(e)}
    });
    filters.scrollTop=scroll;
    input.placeholder=t('Search in '+heading.textContent.toLowerCase()+'…','搜索'+heading.textContent+'…');
    drawRows();
  }
  function shell(){
    paintTheme();
    if(language()!=='zh'&&!localStorage.getItem('home-language-notice')){
      const strip=el(root,'div','language-strip');
      const switcher=btn(strip,'',()=>languageSwitch('zh'));
      switcher.append('Click here to use Everleaf in ');
      el(switcher,'strong','','Chinese');switcher.append(' 🇨🇳');
      icon(strip,'close','Dismiss',()=>{strip.remove();localStorage.setItem('home-language-notice','off')});
    }
    const top=el(root,'header');
    drawer=icon(top,'menu',t('Navigation','导航'),()=>toggleRail(!root.classList.contains('nav-open')));
    drawer.classList.add('drawer');toggleRail(false);
    const logo=btn(top,'',()=>choose('all'),'home-logo');
    const img=el(logo,'img');img.src='/static/assets/everleaf.svg';img.alt='Everleaf';
    el(logo,'span','logo-caption',t('LaTeX Research Workspace','课题组 LaTeX 工作区'));
    const links=el(top,'nav','public-links');
    external(links,t('Templates','模板'),'https://www.overleaf.com/latex/templates','templates');
    const shade=btn(root,'',()=>toggleRail(false),'nav-shade');shade.setAttribute('aria-label',t('Close','关闭'));
    sidebar=el(root,'aside');
    rail=el(root,'div','resize-bar');rail.role='separator';rail.tabIndex=0;
    rail.setAttribute('aria-orientation','vertical');rail.setAttribute('aria-label',t('Sidebar width','侧栏宽度'));
    const resize=w=>{
      const width=Math.max(200,Math.min(w,320));
      root.style.setProperty('--rail',width+'px');localStorage.setItem('dashboard-width',String(width));
    };
    if(Number(localStorage.getItem('dashboard-width')))resize(Number(localStorage.getItem('dashboard-width')));
    rail.onpointerdown=e=>rail.setPointerCapture(e.pointerId);
    rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))resize(e.clientX)};
    rail.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key))resize(sidebar.offsetWidth+(e.key==='ArrowRight'?10:-10))};
    rail.ondblclick=()=>{root.style.removeProperty('--rail');localStorage.removeItem('dashboard-width')};
    const main=el(root,'main'),titleRow=el(main,'div','title-row');
    heading=el(titleRow,'h1');heading.tabIndex=-1;heading.autofocus=true;
    bulk=el(titleRow,'div','home-bulk');
    tools=el(main,'div','tools');
    const search=el(tools,'div','home-search');
    icon(search,'search',t('Search','搜索'),()=>input.focus());
    input=el(search,'input');input.type='search';input.setAttribute('aria-label',t('Search projects','搜索项目'));
    input.oninput=()=>{query=input.value;selected.clear();drawRows()};
    create=btn(tools,t('New project','新建项目'),()=>{
      menu.hidden=!menu.hidden;create.setAttribute('aria-expanded',String(!menu.hidden));
    },'primary new-project');

    menu=el(tools,'div','home-menu');menu.hidden=true;
    btn(menu,t('Blank project','空白项目'),()=>createProject('blank'));
    el(menu,'small','',t('Import','导入'));
    btn(menu,t('Existing project (.zip)','已有项目 (.zip)'),uploadProject);
    el(menu,'small','',t('Templates','模板'));
    btn(menu,t('Example project','示例项目'),()=>createProject('example'));
    external(menu,t('More templates','更多模板'),'https://www.overleaf.com/latex/templates','more-templates');
    const sortControl=el(main,'select','mobile-sort');
    sortControl.setAttribute('aria-label',t('Sort by','排序方式'));
    for(const [key,en,cn] of [['modified','Last modified','最后修改'],['title','Title','标题']])sortControl.add(new Option(t(en,cn),key));
    sortControl.value=sort;
    sortControl.onchange=()=>{sort=sortControl.value;direction=sort==='title'?1:-1;drawRows()};
    notice=el(main,'div','home-error');list=el(main,'section');el(main,'div','project-summary');
    root.oncancel=e=>{
      if(tagPopup){e.preventDefault();closeTags(true);return}
      e.preventDefault();
      if(!menu.hidden){menu.hidden=true;create.setAttribute('aria-expanded','false');create.focus()}
      else if(root.querySelector('.profile-menu-account:not([hidden])'))root.querySelector('.profile-menu-account').hidden=true;
      else toggleRail(false);
    };
    root.onclick=e=>{
      if(tagPopup&&!tagPopup.trigger.contains(e.target)&&!e.target.closest('.tag-popup,.home-modal'))closeTags();
      if(!e.target.closest('.profile'))root.querySelector('.profile-menu-account')?.setAttribute('hidden','');

      if(!e.target.closest('.new-project,.home-menu')){menu.hidden=true;create.setAttribute('aria-expanded','false')}
      for(const row of list.querySelectorAll('.expanded'))if(!row.contains(e.target)){row.classList.remove('expanded');row.querySelector('.row-more').setAttribute('aria-expanded','false')}
    };
  }
  function drawRows(){
    closeTags();list.replaceChildren();bulk.replaceChildren();
    const filtered=rows.filter(p=>{
      const item=info(p.name);
      if(category==='trash'||category==='archive')return item.state===category;
      if(category==='owned')return !item.state&&(!p.access||p.access==='owner');
      if(category==='shared')return !item.state&&p.access&&p.access!=='owner';
      if(category==='untagged')return !item.state&&!meta.tags.some(tag=>item[tag.id]);
      return !item.state&&(category==='all'||item[category]===true);
    });
    const visible=filtered.filter(p=>title(p).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>direction*(sort==='title'?title(a).localeCompare(title(b)):a.modified-b.modified));
    root.querySelector('.project-summary').textContent=filtered.length?t(
      'Showing '+visible.length+' out of '+filtered.length+' projects.',
      '共 '+filtered.length+' 个项目，当前显示 '+visible.length+' 个。'):'';
    if(selected.size)selected=new Set(visible.filter(p=>selected.has(p.name)).map(p=>p.name));
    if(selected.size){
      const controls=el(bulk,'div','batch-actions');
      const names=[...selected];
      if(category!=='trash')icon(controls,'download',t('Download source','下载源码'),()=>downloadSelected(names));
      stateButtons(controls,names);
      if(category!=='trash'){
        const trigger=icon(bulk,'tag',t('Tags','标签'),()=>assign(names,trigger));
        trigger.classList.add('tag-toggle');trigger.setAttribute('aria-expanded','false');
      }
    }
    root.querySelector('.mobile-sort').value=sort;
    const table=el(list,'table',selected.size?'selecting':''),header=el(el(table,'thead'),'tr');
    const all=el(el(header,'th'),'input');all.type='checkbox';all.setAttribute('aria-label',t('Select all','全选'));
    all.disabled=!visible.length;all.checked=!!visible.length&&selected.size===visible.length;
    all.indeterminate=!!selected.size&&!all.checked;
    all.onchange=()=>{selected=new Set(all.checked?visible.map(p=>p.name):[]);drawRows()};
    for(const [key,en,zh] of [['title','Title','标题'],['owner','Owner','所有者'],['modified','Last modified','最后修改'],['actions','Actions','操作']]){
      const th=el(header,'th','',t(en,zh));
      if(key==='title'||key==='modified'){
        th.textContent='';btn(th,t(en,zh),()=>{direction=key===sort?-direction:1;sort=key;drawRows()});
        if(sort===key)th.setAttribute('aria-sort',direction===1?'ascending':'descending');
      }
    }
    const tbody=el(table,'tbody');
    for(const p of visible){
      const row=el(tbody,'tr'),box=el(el(row,'td'),'input');
      box.type='checkbox';box.checked=selected.has(p.name);
      row.classList.toggle('picked',box.checked);box.setAttribute('aria-label',title(p));
      box.onchange=()=>{if(box.checked)selected.add(p.name);else selected.delete(p.name);drawRows()};
      const cell=el(el(row,'td'),'div','project-title-line'),link=el(cell,'a','',title(p));link.title=title(p);link.href=url(p.name);
      link.onclick=e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();enter(p.name)}};
      for(const tag of meta.tags)if(info(p.name)[tag.id]){
        const badge=el(cell,'span','tag-badge');
        const label=btn(badge,'',()=>choose(tag.id),'tag-filter');
        label.title=tag.name;
        el(label,'i','tag-dot').style.backgroundColor=tag.color;
        el(label,'span','',tag.name).translate=false;
        const remove=icon(badge,'close',t('Remove tag '+tag.name+' from '+title(p),'从项目“'+title(p)+'”移除标签“'+tag.name+'”'),()=>{
          update(p.name,{[tag.id]:false});
          if(category===tag.id)selected.delete(p.name);
          localStorage.setItem(storage,JSON.stringify(meta));draw();
        });
        remove.classList.add('tag-remove');
      }
      if(p.access){
        link.classList.add('team-mark-link');
        link.title+=' · '+(p.access==='view'?t('View only','只读'):t('Collaborative','协作'));
      }
      const ownerCell=el(row,'td','',p.access&&p.access!=='owner'?(p.ownerName||p.owner.split('@')[0]):t('You','我'));
      if(p.access)ownerCell.title=p.owner;
      const date=new Date(p.modified*1000),age=Math.max(0,(Date.now()-date)/1000);
      const [unit,scale]=age<60?['second',1]:age<3600?['minute',60]:age<86400?['hour',3600]:['day',86400];
      const time=el(row,'td','',p.modified?new Intl.RelativeTimeFormat(language(),{numeric:'auto'}).format(-Math.floor(age/scale),unit):'—');
      if(p.modified){
        time.title=date.toLocaleString();
        if(age>=30*86400){
          const months=Math.floor(age/(30*86400));
          time.textContent=new Intl.RelativeTimeFormat(language()).format(months>=12?-Math.floor(months/12):-months,months>=12?'year':'month');
        }
        if(language()==='en')time.textContent=time.textContent.replace(/^1 (month|year|day|minute) ago$/,'a $1 ago').replace(/^1 hour ago$/,'an hour ago');
        const author=p.access?(p.modifiedByMe?t('You','我'):p.modifiedBy):t('You','我');
        if(author)time.append(t(' by '+author,'，由'+author+'修改'));
      }
      const actions=el(row,'td','home-actions');
      if(category!=='trash'){
        icon(actions,'edit',t('Edit display name','修改显示名称'),()=>createProject('rename',p));
        icon(actions,'copy',t('Make a copy','复制项目'),()=>createProject('copy',p));
        icon(actions,'download',t('Download source','下载源码'),()=>downloadSelected([p.name]));
        if(p.pdf)icon(actions,'pdf',t('Download PDF','下载 PDF'),()=>downloadProject(p.name,p.pdf).catch(showError));
        icon(actions,'tag',t('Manage tags','管理标签'),e=>assign([p.name],e.currentTarget));
      }
      stateButtons(actions,[p.name]);
      const more=icon(actions,'more',t('More actions','更多操作'),()=>{
        const open=row.classList.toggle('expanded');
        more.setAttribute('aria-expanded',String(open));
      });
      more.classList.add('row-more');
      for(const action of actions.children)if(action!==more)el(action,'span','action-label',action.title);
    }
    if(!visible.length)el(list,'p','empty',query?t('No matching projects','没有匹配的项目'):t('No projects here yet','暂无项目'));
  }
  function stateButtons(parent,names){
    if(category==='archive'||category==='trash')icon(parent,'restore',t('Restore','恢复'),()=>change(names,''));
    else icon(parent,'archive',t('Archive','归档'),()=>change(names,'archive'));
    if(category!=='trash')icon(parent,'trash',t('Trash','移入回收站'),()=>change(names,'trash'));
  }
  async function refreshAccount(ticket){
    if(!accountRoot.workspace)return;
    const profile=await api('GET','/account/profile');
    if(ticket!==seq)return;
    accountRoot.accountName=[profile.first,profile.last].filter(Boolean).join(' ');
    if(profile.email)accountRoot.accountEmail=profile.email;
  }
  let firstShow=true;
  async function show(){
    document.dispatchEvent(new Event('dashboard-open'));
    const ticket=++seq;
    document.title=t('Projects','项目')+' - Everleaf';
    if(!firstShow){
      try{await Promise.all([refreshPreferences(),refreshAccount(ticket)])}catch(e){if(notice)showError(e)}
      if(ticket!==seq)return;
    }
    firstShow=false;
    root.replaceChildren();meta=read();selected.clear();category='all';query='';
    shell();
    root.setAttribute('aria-label',t('Projects','项目'));
    if(!root.open)root.showModal();
    heading.focus({preventScroll:true});
    refreshApprovals();
    await refreshRows(ticket);
  }
  // Compare the server records before owner projects are merged into local rows.
  // The local file timestamp can differ from the team's last edit time.
  let displayedTeams;
  async function refreshRows(ticket,refocus=false){
    try{
      const data=await api('GET','/api/projects');
      if(ticket!==seq)return;
      await refreshUrls();
      if(ticket!==seq)return;
      let teamError,teams;
      if(team){
        try{
          teams=await team.list();
          for(const item of teams){
            const original=item.source&&data.find(p=>p.name===item.source);
            if(original)Object.assign(original,{access:item.access,owner:item.owner,ownerName:item.ownerName,modifiedBy:item.modifiedBy,modifiedByMe:item.modifiedByMe,modified:Math.max(original.modified||0,item.modified)});
            else if(!item.source)data.push(item);
          }
        }catch(e){teamError=e}
      }
      if(ticket!==seq)return;
      if(refocus){
        if(root.querySelector('dialog[open]'))return;
        meta=read();paintTheme();
      }
      displayedTeams=teams&&new Map(teams.map(item=>[item.name,item]));
      rows=data;draw();
      if(teamError)showError(teamError);
    }catch(e){if(ticket===seq)showError(e)}
  }
  // A collaborator may leave the projects list open while an owner revokes access.
  if(accountRoot.workspace&&accountRoot.role==='owner'){
    setInterval(refreshApprovals,30000);
    document.addEventListener('visibilitychange',refreshApprovals);
    window.addEventListener('focus',refreshApprovals);
  }
  let checkingMembership=false;
  if(accountRoot.workspace&&team)setInterval(async()=>{
    if(checkingMembership||document.hidden||!root.open||root.querySelector('dialog[open]'))return;
    const ticket=seq;
    checkingMembership=true;
    try{
      const memberships=await api('GET','/account/teams');
      if(ticket!==seq||!root.open||root.querySelector('dialog[open]'))return;
      if(displayedTeams?.size!==memberships.length||memberships.some(item=>{
        const previous=displayedTeams.get(item.name);
        return !previous||['source','access','title','owner','ownerName','modifiedBy','modifiedByMe','modified']
          .some(k=>item[k]!==previous[k]);
      }))await refreshRows(++seq,true);
    }catch{/* Keep the current list during temporary network failures. */}
    finally{checkingMembership=false}
  },10000);
  window.addEventListener('focus',async()=>{
    if(!root.open||root.querySelector('dialog[open]'))return;
    try{
      const ticket=++seq;
      try{await Promise.all([refreshPreferences(),refreshAccount(ticket)])}catch(e){if(ticket===seq)showError(e)}
      if(ticket===seq)await refreshRows(ticket,true);
    }catch(e){showError(e)}
  });
  root.addEventListener('keydown',e=>e.stopPropagation());
  async function home(){
    if(location.hash==='#projects' && (location.search||location.pathname!=='/'))
      window.history.replaceState(null,'','/#projects');
    if(root.open)return;
    try{await save()}catch(e){alert(e.message);return}
    if(location.hash!=='#projects')window.history.pushState(null,'','/#projects');
    await show();
  }
  window.addEventListener('popstate',()=>{
    if(location.hash==='#projects'){
      home().then(()=>{if(!root.open && location.hash==='#projects' && current())window.history.replaceState(null,'',url(current()))});
    }else if(root.open){
      if(current())hide();else location.reload();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted&&root.open)show()});
  return {home,show,takeImport,titleFor,downloadSource,copyCurrent,url,refreshUrls,projectById};
}
