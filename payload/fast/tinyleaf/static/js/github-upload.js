import {workspaceFetch} from "./workspace-request.js?v=1";
import {credentialStore} from './credential-store.js?v=1';
import {snapshot,asBase64} from './github-snapshot.js?v=workspace2';

const store=credentialStore('GitHub','everleaf-github-settings');
let session='',active;
store.onForget(()=>{session='';active?.close()});
async function blobId(file){
 const bytes=await file.read();
 const input=await new Blob(['blob '+bytes.length+'\0',bytes]).arrayBuffer();
 const digest=await crypto.subtle.digest('SHA-1',input);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
const encodePath=path=>path.split('/').map(encodeURIComponent).join('/');
export async function githubUpload({team,S,tr,saveCurrentFile,githubAllowed}){
 if(active?.open||!githubAllowed())return;
 const {make,action}=team,project=S.projectName;
 const key='everleaf:github:'+document.documentElement.dataset.workspace+':'+project;
 const {body,d,error}=team.dialog(tr('Upload to GitHub','上传到 GitHub'));
 active=d;d.classList.add('github-dialog');
 const controller=new AbortController(),signal=controller.signal;
 d.addEventListener('close',()=>{controller.abort();active=null});
 function valid(){
  if(!d.open||!githubAllowed()||project!==S.projectName)throw Error(tr('Project or access changed.','项目或权限发生变化。'));
 }
 function link(parent,text,url){
  const a=make(parent,'a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 function field(name,type='text'){
  const row=make(body,'label',name,'gh-field'),input=make(row,'input');
  input.type=type;input.autocomplete='off';input.spellcheck=false;return input;
 }
 function status(text){info.textContent=text}
 const info=make(body,'p',tr('Loading…','正在加载…'));info.role='status';
 let remembered;
 try{remembered=await store.read()}catch{error.textContent=tr('Cannot read saved token.','无法读取已保存的令牌。')}
 if(!d.open)return;
 session=session||remembered?.token||'';
 status(tr('Choose a private repository you own. Manual uploads go directly from this browser to GitHub.','选择你拥有的私有仓库。手动上传时，文件由浏览器直接发送至 GitHub。'));
 const repo=field(tr('Repository','仓库'));
 repo.placeholder='owner/repository';
 try{repo.value=localStorage.getItem(key)||''}catch{}
 link(body,tr('Create a private repository ↗','新建私有仓库 ↗'),'https://github.com/new');
 const secret=field(tr('Fine-grained personal access token','细粒度个人访问令牌'),'password');
 secret.placeholder=session?tr('Use connected token','沿用当前令牌'):'github_pat_…';
 link(body,tr('Create token ↗','创建令牌 ↗'),'https://github.com/settings/personal-access-tokens/new');
 make(body,'p',tr('Select only this repository and allow Contents: Read and write.','仅授权目标仓库，Contents 权限选 Read and write。'));
 const remember=field(tr('Remember on this device after sign-out','退出后仍在此设备记住令牌'),'checkbox');
 remember.disabled=!store.available;remember.checked=!!remembered;
 const schedule=make(body,'details','','gh-schedule');
 const summary=make(schedule,'summary',tr('Automatic backup','自动备份'));
 const box=make(schedule,'div');
 let state,poll;
 signal.addEventListener('abort',()=>clearTimeout(poll));
 async function saveChanges(){
  for(const path of [...S.modified]){
   valid();
   await saveCurrentFile(true,path);
  }
  if(S.modified.size)throw Error(tr('Save changes first.','仍有未保存的更改。'));
 }
 async function sync(op,values={}){
  valid();
  const response=await workspaceFetch('/account/github-sync',{method:'POST',signal,headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,project,pid:state?.pid,revision:state?.settings?.revision||'',...values})});
  if(!response.ok)throw Error(response.status===409?tr('Settings changed. Reopen this dialog.','设置已更改，请重新打开窗口。'):
   tr('Check project ownership, the dedicated token and repository. Start with a private repository containing at least one commit.','请检查项目所有权、专用令牌和仓库。私有仓库需至少已有一次提交。'));
  return response.json();
 }
 async function refresh(){
  clearTimeout(poll);
  const previous=state;
  const next=await sync('status');
  if(previous!==state||!d.open)return;
  if(next.pending&&previous?.pending&&next.settings.revision===previous.settings.revision){
   watch();
   return;
  }
  state=next;
  function watch(){
   poll=setTimeout(()=>refresh().catch(e=>{if(d.open)error.textContent=e.message}),2500);
  }
  const saved=state.settings;
  let zone=saved?.zone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  try{new Intl.DateTimeFormat(undefined,{timeZone:zone})}catch{zone='UTC'}
  forget.textContent=saved?tr('Disconnect and stop backup','断开连接并停止备份'):tr('Disconnect','断开连接');
  box.replaceChildren();
  summary.textContent=tr('Automatic backup','自动备份')+' · '+(saved?(saved.cadence==='6h'?tr('Every 6 hours','每 6 小时'):saved.clock+' '+zone):tr('Off','关闭'));
  if(saved){
   if(!repo.value)repo.value=saved.repo;
   const date=n=>new Date(n*1000).toLocaleString(undefined,{timeZone:zone});
   make(box,'strong',saved.repo+' / '+saved.branch);
   if(state.pending){
    const progress=make(box,'p',tr('Creating first backup…','正在创建首次备份…'));
    progress.role='status';
    action(box,tr('Turn off','关闭自动备份'),async()=>{await sync('disable');await refresh()});
    watch();
    return;
   }
   const results={failed:tr('Failed. Check token and branch history.','失败，请检查令牌和分支历史。'),uploaded:tr('Uploaded','已上传'),unchanged:tr('No changes','无变化')};
   if(saved.checked)make(box,'p',date(saved.checked)+' · '+results[saved.result]);
   make(box,'p',tr('Next check: ','下次检查：')+date(saved.due)+' · '+zone);
   if(saved.head)link(box,tr('View backup ↗','查看备份 ↗'),'https://github.com/'+saved.repo+'/tree/'+saved.branch);
  }
  make(box,'p',tr('Enabling backup or switching repositories immediately queues all eligible saved files on a separate branch. Later checks upload only changed snapshots, including deletions. The server runs even with the browser closed and leaves the default branch untouched.','开启备份或更换仓库后，服务器会立即将符合条件的已保存文件加入首次备份队列。后续仅在内容变化时同步，包括删除操作。关闭网页后仍会运行，备份使用独立分支，不修改默认分支。'));
  if(saved&&!saved.head)make(box,'p',tr('No backup yet. Update the schedule to start one now.','尚无备份。更新计划可立即启动首次备份。'));
  const label=make(box,'label',tr('Schedule','备份频率'),'gh-field');
  const cadence=make(label,'select');
  cadence.add(new Option(tr('Every 6 hours','每 6 小时'),'6h'));
  cadence.add(new Option(tr('Daily','每天'),'daily'));
  cadence.value=saved?.cadence||'6h';
  const when=make(box,'label',tr('Time','时间')+' ('+zone+')','gh-field');
  const clock=make(when,'input');clock.type='time';clock.value=saved?.clock||'20:00';
  cadence.onchange=()=>when.hidden=cadence.value!=='daily';cadence.onchange();
  const keyLabel=make(box,'label',tr('Dedicated backup token','备份专用令牌'),'gh-field');
  const token=make(keyLabel,'input');token.type='password';token.autocomplete='new-password';token.placeholder='github_pat_…';
  make(box,'p',tr('Stored encrypted on the server. Grant access only to the private repository above. Initialize it before enabling. Turning off removes this token.','专用令牌加密保存在服务器。仅授权上方已初始化的私有仓库。关闭自动备份会删除此令牌。'));
  const buttons=make(box,'div','','team-line');
  if(saved)action(buttons,tr('Turn off','关闭自动备份'),async()=>{await sync('disable');await refresh()});
  action(buttons,saved?tr('Update schedule','更新计划'):tr('Enable backup','开启备份'),async()=>{
   const name=repository();
   if(!token.value.trim()||!clock.value||!name)throw Error(tr('Enter the repository, time and dedicated token.','请填写仓库、时间和专用令牌。'));
   if(saved&&name.toLowerCase()!==saved.repo.toLowerCase()&&!await everConfirm(
    tr('Switch the automatic backup destination and upload the project now?','更换自动备份仓库并立即上传项目？')+'\n'+saved.repo+' → '+name,
    tr('Switch repository','更换仓库')))return;
   await saveChanges();
   await sync('enable',{repo:name,token:token.value.trim(),clock:clock.value,zone,cadence:cadence.value});
   token.value='';await refresh();
  },'positive');
 }
 function repository(){return repo.value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'')}

 const actions=make(body,'div','','team-line');
 const forget=action(actions,tr('Disconnect','断开连接'),async()=>{
  if(!state)await refresh();
  if(state.settings)await sync('disable');
  if(store.available)await store.clear();
  session='';try{localStorage.removeItem(key)}catch{}d.close();
 });
 forget.hidden=!session&&!error.textContent;
 refresh().catch(e=>{if(d.open)box.textContent=e.message});
 const preview=action(actions,tr('Preview upload','预览上传'),async()=>{
  const name=repository();
  const token=secret.value.trim()||session;
  if(!/^[\w-]+\/[\w.-]+$/.test(name)||/^\.+$/.test(name.split('/')[1]))throw Error(tr('Enter owner/repository.','请输入 用户名/仓库名。'));
  if(!/^github_pat_[a-zA-Z0-9_]+$/.test(token))throw Error(tr('Enter a fine-grained GitHub token.','请输入 GitHub 细粒度令牌。'));
  const base='/repos/'+name;
  async function gh(path,method='GET',payload){
   valid();
   const res=await fetch('https://api.github.com'+path,{method,signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
    headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},
    body:payload?JSON.stringify(payload):undefined});
   if(!res.ok){
    const message=({401:tr('Invalid or expired token','令牌无效或已过期'),403:tr('Check repository permissions or rate limit','请检查仓库权限或请求限额'),404:tr('Repository or branch not found. Check token access','仓库或分支不可见，请检查令牌授权'),409:tr('Repository changed. Preview again','仓库已变化，请重新预览'),422:tr('Check branch rules and refresh preview','请检查分支规则并重新预览')})[res.status];
    throw Error((message||'GitHub')+' ('+res.status+')');
   }
   return res.json();
  }
  const lock=state=>{repo.disabled=secret.disabled=forget.disabled=state;remember.disabled=state||!store.available};
  lock(true);
  try{
   status(tr('Checking access…','正在检查权限…'));
   const user=await gh('/user'),target=await gh(base);
   function verify(r){
    if(!r.private||r.owner.id!==user.id||r.id!==target.id||r.archived||r.permissions?.push===false)
     throw Error(tr('Use a writable private repository owned by your GitHub account.','请选择当前 GitHub 账号拥有且可写的私有仓库。'));
   }
   verify(target);
   if(remember.checked)await store.write(token,'');
   else if(remembered)await store.clear();
   valid();session=token;secret.value='';
   try{localStorage.setItem(key,name)}catch{}
   status(tr('Saving and comparing files…','正在保存并比对文件…'));
   await saveChanges();
   const branch=target.default_branch, ref='/heads/'+encodePath(branch);
   async function head(){
    const branches=await gh(base+'/branches?per_page=1');
    if(!branches.length)return null;
    return (await gh(base+'/git/ref'+ref)).object.sha;
   }
   const before=await head();
   const remote=new Map();
   let tree;
   if(before){
    tree=(await gh(base+'/git/commits/'+before)).tree.sha;
    const data=await gh(base+'/git/trees/'+tree+'?recursive=1');
    if(data.truncated)throw Error(tr('Repository tree is too large.','仓库文件过多，无法完整比对。'));
    for(const f of data.tree)remote.set(f.path,f);
   }
   const {files,skipped}=await snapshot(project,S.mainFile,signal,tr);
   const changes=[];
   for(const file of files){
    valid();
    const match=remote.get(file.path);
    if(match?.sha===await blobId(file))continue;
    if(match&&!['100644','100755'].includes(match.mode))throw Error(tr('Path conflict: ','路径冲突：')+file.path);
    changes.push({...file,match});
   }
   valid();
   body.replaceChildren(info);
   status(target.full_name+' · '+branch+' · '+tr('Private','私有'));
   make(body,'p',tr('Source snapshot. Existing files start unchecked. Remote-only files are kept.','源码快照。同名文件默认不勾选，远端独有的文件会保留。'));
   make(body,'small',tr('Unchanged: ','无变化：')+(files.length-changes.length)+tr(' · Filtered: ',' · 已过滤：')+skipped);
   if(changes.length&&!before)make(body,'p',tr('Empty repository: the first file initializes the branch in its own commit.','空仓库会先单独提交一个文件以初始化分支。'));
   const list=make(body,'div','','gh-list');
   for(const file of changes){
    const row=make(list,'label'),check=make(row,'input');
    check.type='checkbox';check.checked=!file.match;file.check=check;
    make(row,'span',file.path);
    make(row,'small',file.match?tr('Overwrite','覆盖'):tr('New','新增'));
   }
   const back=action(body,tr('Back','返回'),()=>{d.close();d.addEventListener('close',()=>githubUpload({team,S,tr,saveCurrentFile,githubAllowed}),{once:true})});
   if(!changes.length){make(body,'p',files.length?tr('Already up to date.','已是最新版本。'):tr('No supported files.','没有可上传的文件。'));return}
   const selected=()=>changes.filter(f=>f.check.checked);
   const push=action(body,'',async()=>{
    const picked=selected().sort((a,b)=>a.size-b.size);
    if(!picked.length)return;
    back.disabled=true;list.inert=true;
    const message='Update project from Everleaf';
    try{
     const latest=await gh(base);
     verify(latest);
     if(latest.default_branch!==branch)throw Error(tr('Default branch changed. Preview again.','默认分支已变化，请重新预览。'));
     if(await head()!==before)throw Error(tr('Remote branch changed. Preview again.','远端分支已更新，请重新预览。'));
     let parent=before,baseTree=tree;
     if(!parent){
      // GitHub's Git database cannot create references in an empty repository.
      const first=picked.shift();
      const init=await gh(base+'/contents/'+encodePath(first.path),'PUT',{message,content:await asBase64(first),branch});
      parent=init.commit.sha;baseTree=init.commit.tree.sha;
     }
     const entries=[];
     for(const file of picked){
      status(tr('Uploading ','正在上传 ')+(entries.length+1)+' / '+picked.length+' · '+file.path);
      const blob=await gh(base+'/git/blobs','POST',{content:await asBase64(file),encoding:'base64'});
      entries.push({path:file.path,mode:file.match?.mode||'100644',type:'blob',sha:blob.sha});
     }
     if(entries.length){
      const next=await gh(base+'/git/trees','POST',{base_tree:baseTree,tree:entries});
      const commit=await gh(base+'/git/commits','POST',{message,parents:[parent],tree:next.sha});
      await gh(base+'/git/refs'+ref,'PATCH',{sha:commit.sha,force:false});
      parent=commit.sha;
     }
     body.replaceChildren(info);status(tr('Uploaded to ','已上传至 ')+target.full_name+' · '+branch);
     link(body,tr('View commit ↗','查看提交 ↗'),'https://github.com/'+name+'/commit/'+parent);
    }catch(e){back.disabled=false;status(tr('Upload interrupted. Check GitHub and preview again.','上传中断，请检查 GitHub 后重新预览。'));push.hidden=true;throw e}
   },'positive');
   function count(){
    const n=selected().length;push.disabled=!n;
    push.textContent=tr('Upload to GitHub','上传到 GitHub')+' ('+n+')';
   }
   if(changes.some(f=>f.match)){
    const all=make(body,'label','','gh-overwrite');
    const toggle=make(all,'input');toggle.type='checkbox';
    make(all,'span',tr('Include all overwrites','包括所有同名覆盖'));
    toggle.onchange=()=>{for(const file of changes)if(file.match)file.check.checked=toggle.checked;count()};
    list.onchange=()=>{
     const matched=changes.filter(f=>f.match);
     toggle.checked=matched.every(f=>f.check.checked);
     toggle.indeterminate=!toggle.checked&&matched.some(f=>f.check.checked);
     count();
    };
   }else list.onchange=count;
   count();
  }catch(e){status(tr('Preview failed','预览失败'));lock(false);throw e}
 },'positive');
}
