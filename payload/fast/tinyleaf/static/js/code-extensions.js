import {memoryPlan} from './claude-memory.js?v=memory2';
import {timeline,icon} from './turn-view.js?v=memory1';
import {promptView,rewindMenu,rewindCode,imageAttachment} from './prompt-view.js?v=saveguard8';
import {workbench} from './agent-workbench.js?v=map3';
import {promptPicker} from './agent-prompt.js?v=modal2';
import {agentPanel,agentHeader} from './agent-panel.js?v=chats16';
import {agentControls,reviewRequests} from './agent-controls.js?v=modal1';
import {chatStore,reviewDiff,askPermission,context,moveDraft} from './chat-history.js?v=chats18';
import {runHarness} from './harness.js?v=scope13';
import {webProvider,sharedProviders} from './web-provider.js?v=terminal4';
import {projectTurn} from './project-agent.js?v=syncblank1';
import {contextMenu} from './ai-context.js?v=scope15';
import {renderEdits,listSources,appliedSnapshot,readSource} from './ai-apply.js?v=syncblank1';
import {workspaceFetch} from './workspace-request.js?v=1';

export const extensionKey=id=>'everleaf.extension.'+document.documentElement.dataset.workspace+'.'+id;
export const catalog=[
 {id:'codex',name:'Codex',icon:'>_',pkg:'@openai/codex',login:'codex login',docs:'https://developers.openai.com/codex/cli/'},
 {id:'claude',name:'Claude Code',icon:'✳',pkg:'@anthropic-ai/claude-code',login:'claude auth login',docs:'https://code.claude.com/docs/en/setup'}
];
const drafts=new Map(),pendingChats=new Map(),unsaved=new Map();
const endpoint='http://127.0.0.1:43187/v1';

export function codeExtensions({team,S,tr,body,openFile,saveCurrentFile,canEdit,back,allowed,activate,openFileAtLine,refreshFiles}){
 const {make,action}=team;
 const account=document.documentElement.dataset.workspace;
 if(!account||!allowed())return;
 const project=S.projectName;
 const availability=sharedProviders().catch(()=>null);
 for(const ext of catalog){
  const {id,name}=ext;
  const key=extensionKey(id);
  const provider=webProvider(id),modeKey=key+'.mode';
  const useWeb=()=>localStorage.getItem(modeKey)?localStorage.getItem(modeKey)==='web':!sessionStorage.getItem(key);
  function clearChats(){
   for(const cache of [drafts,unsaved])for(const k of cache.keys())if(JSON.parse(k)[0]===key)cache.delete(k);
  }
  const row=make(body,'section','','code-extension '+id);
  make(row,'span',ext.icon,'code-logo').ariaHidden='true';
  const info=make(row,'div');
  make(info,'strong',name);
  make(info,'small',useWeb()?provider.name+' API':tr('Local CLI','本机 CLI'));
  const installed=localStorage.getItem(key)!==null;
  action(row,installed?tr('Open','打开'):tr('Install','安装'),()=>{
   if(!installed)localStorage.setItem(key,'');
   const web=useWeb();
   if(!web)return open(!sessionStorage.getItem(key),false);
   const ticket=new AbortController();
   body.closest('.team-panel').addEventListener('close',()=>ticket.abort(),{once:true});
   return provider.restore().catch(()=>null).then(record=>{
    if(body.isConnected&&!ticket.signal.aborted&&project===S.projectName&&allowed())open(!record,true);
   });
  },installed?'code-open':'positive');
  availability.then(rows=>{
   const config=rows?.[id];
   const ready=()=>row.isConnected&&project===S.projectName&&allowed();
   if(!ready()||!config?.enabled)return;
   if(useWeb()&&localStorage.getItem(provider.groupKey)){
    info.querySelector('small').textContent=tr('Group API credit','课题组共享额度');
    return;
   }
   action(row,installed?tr('Use group credit','使用课题组额度'):tr('Install with group credit','安装并使用课题组额度'),async()=>{
    if(!await provider.useGroup(config,tr,ready))return;
    if(!installed)localStorage.setItem(key,'');
    localStorage.setItem(modeKey,'web');
    await open(false,true);
   },'group-connect');
  });

  async function open(settings,web=useWeb(),selectedChat){
   const scopeKey=JSON.stringify([key,project,'scope']);
   const mode=(web?'web':'local')+(localStorage.getItem(scopeKey)==='manual'?'-manual':'');
   const store=chatStore(project,id,mode,tr);
   activate(id);
   const {body:p,d,error}=team.panel(name,'assistant code-pane');
   const nav=make(p,'div','','code-nav');
   function valid(){return d.isConnected&&S.projectName===project&&allowed()&&localStorage.getItem(key)!==null}
   let pending,modelLookup,controls,panel,deleting=false,deleted=false;
   const renderer=import('./chat-format.js?v=turn1').catch(()=>null);
   const revisions=new WeakMap();
   function render(node,value){
    revisions.set(node,value);
    if(!node.childNodes.length)node.textContent=value;
    renderer.then(mod=>{
     if(!node.isConnected||revisions.get(node)!==value)return;
     if(!mod){node.textContent=value;return}
     const follow=log.scrollHeight-log.scrollTop-log.clientHeight<48;
     mod.format(node,value,tr);
     if(id==='codex')for(const link of node.querySelectorAll('a[href]')){
      if(link.dataset.projectPdf){
       let path;
       try{path=decodeURIComponent(link.dataset.projectPdf).replace(/^\.\//,'')}catch{}
       if(!path||path.split('/').some(part=>!part||part.startsWith('.')||part.includes('\\'))||!S.files.includes(path)){
        link.replaceWith(...link.childNodes);continue;
       }
       const jump=make(node,'button',link.textContent,'turn-pdf');
       link.replaceWith(jump);
       jump.onclick=async()=>{
        try{
         await checkProject();
         if(valid()&&S.files.includes(path))await openFileAtLine(path,1);
        }catch(e){error.textContent=e.message}
       };
      }else if(/^https?:/i.test(link.getAttribute('href'))){
       try{if(/\.pdf$/i.test(new URL(link.href).pathname))link.classList.add('turn-pdf')}catch{}
      }
     }
     // Resolve inline source references only against this project's visible files.
     if(!node.classList.contains('chat-stream')){
      const available=new Set(listSources());
      for(const code of node.querySelectorAll('code')){
       if(code.closest('pre,a'))continue;
       const ref=code.textContent.match(/^(?:\.\/)?(.+?)(?:(?::|#L)([1-9]\d*)(?:[-–]L?\d+)?)?$/);
       if(!ref||!available.has(ref[1]))continue;
       const jump=make(code,'button',code.textContent,'agent-source');
       code.replaceChildren(jump);
       jump.onclick=async()=>{
        try{
         await checkProject();
         if(listSources().includes(ref[1]))await openFileAtLine(ref[1],Number(ref[2]||1));
        }catch(e){error.textContent=e.message}
       };
      }
     }
     if(follow)log.scrollTop=log.scrollHeight;
    });
   }
   const cancel=()=>{modelLookup?.abort();pending?.abort()};
   d.addEventListener('close',cancel,{once:true});
   const reset=e=>{if(e.key===key||e.key===modeKey||e.key===provider.groupKey||e.key===null){cancel();back()}};
   window.addEventListener('storage',reset);
   d.addEventListener('close',()=>window.removeEventListener('storage',reset),{once:true});
   action(nav,'‹ '+tr('Integrations','集成'),back);

   const model=(web?provider.current?.model:localStorage.getItem(key))||'';
   const failures={
    pair:tr('Invalid pairing code. Check the connector terminal.','配对码无效，请查看连接程序的终端。'),
    missing:tr('CLI not found. Install it and restart the connector.','找不到 CLI，请安装后重启连接程序。'),
    cli:tr('CLI failed. Check login, CLI updates, model and quota in your terminal.','CLI 调用失败，请在终端检查登录、版本、模型和额度。'),
    busy:tr('Another request is running. Try again shortly.','已有请求正在运行，请稍后重试。'),
    limit:tr('Too much text. Choose fewer files.','内容过长，请减少附件。'),
    timeout:tr('Request timed out.','请求超时。'),
    invalid:tr('Check the model name and connector version.','请检查模型名称和连接程序版本。')
   };
   async function checkProject(){
    if(!valid())throw Error(tr('Reopen this project.','请重新打开项目。'));
    await store('authorize',{projectId});
    if(!valid())throw Error(tr('Editing access required.','需要编辑权限。'));
   }
   async function request(op,code,model,prompt,agent,onText,onCache,images){
    if(!valid())throw Error(tr('Reopen this project.','请重新打开项目。'));
    const controller=op==="models"&&!settings?modelLookup:pending;
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(op==='runtime'||(op==='chat'&&web&&id==='claude')?600000:op==='chat'?190000:30000)]);
    async function authorize(){
     if(!valid())throw Error(tr('Reopen this project.','请重新打开项目。'));
     if(!settings)return checkProject();
     const auth=await workspaceFetch('/account/teams',{cache:'no-store',redirect:'error',signal});
     if(!auth.ok||!valid())throw Error(tr('Sign in again and reload.','请重新登录并刷新。'));
     const memberships=await auth.json();
     const room=memberships.find(item=>item.name===project||item.source===project);
     if((team.room()&&!room)||['view','review'].includes(room?.access))throw Error(tr('Editing access required.','需要编辑权限。'));
    }
    await authorize();
    if(op==='runtime')return runHarness({id,project,projectId,model,S,tr,signal,authorize,provider,...prompt});
    if(agent)agent.authorize=authorize;
    if(web){
     const result=op==='models'?await provider.models(code,signal,tr):await provider.chat(model,prompt,signal,tr,agent,onText,controls?.values.effort,onCache,preferences.cacheEnabled,images,{project,projectId});
     if(!valid()||signal.aborted)throw Error(tr('Cancelled','已取消'));
     return result;
    }
    if(agent){
     // The local CLIs run with native filesystem and shell tools disabled. Delegate
     // only the same project-scoped operations exposed to the browser adapters.
     const split=prompt.indexOf('\n');
     const input=JSON.parse(prompt.slice(split+1));
     const guide=prompt.slice(0,split)+' If more context is needed, reply ONLY with JSON {"tool":"read_file","args":{"path":"main.tex"}}. Supported tools: '+JSON.stringify(agent.tools);
     input.results=[];
     for(let i=0;i<5;i++){
      agent.check();
      const turn=(i===4?'Answer now without further tools. ':'')+guide+'\n'+JSON.stringify(input);
      const answer=await request(op,code,model,turn);
      let next;
      try{next=JSON.parse(answer.reply.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/g,''))}catch{return answer}
      if(!next?.tool)return answer;
      if(i===4)throw Error(failures.limit);
      const result=await agent.execute(next.tool,next.args);
      input.results.push({tool:next.tool,args:next.args,result});
     }
    }
    let data;
    try{
     const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      headers:{Authorization:'Bearer '+code,'Content-Type':'application/json'},signal,
      body:JSON.stringify({op,id,model,prompt})});
     data=await res.json();
    }catch{
     if(signal.aborted)throw Error(failures.timeout);
     throw Error(tr('Start the connector and allow local network access in your browser.','请启动连接程序，并允许浏览器访问本地网络。'));
    }
    if(data.error)throw Error(failures[data.error]||failures.cli);
    if(!valid()||signal.aborted)throw Error(tr('Request cancelled.','请求已取消。'));
    return data;
   }
   if(settings){
    agentHeader(p,d,id,nav,tr);
    const setup=make(p,'div','','code-setup');
    const modes=make(setup,'div','','code-modes');
    const webButton=action(modes,tr('Web API','网页 API'),()=>open(true,true));
    const localButton=action(modes,tr('Local CLI','本机 CLI'),()=>open(true,false));
    webButton.ariaPressed=String(web);localButton.ariaPressed=String(!web);
    function actions(connected,disconnect){
     const primary=make(setup,'div','','setup-actions');
     primary.append(setup.querySelector('.positive'));
     if(connected)action(primary,tr('Back to chat','返回对话'),()=>open(false,web));
     const footer=make(setup,'div','','setup-manage');
     if(connected)action(footer,tr('Disconnect','断开连接'),disconnect);

     action(footer,tr('Uninstall','卸载'),async()=>{
      if(!await everConfirm(tr('Remove the extension, saved key and chats? Your local CLI will remain installed.','移除插件、保存的密钥和对话？本机 CLI 将保留。'),tr('Uninstall','卸载'),{danger:true,title:tr('Uninstall '+name+'?','卸载 '+name+'？')}))return;
      if(!valid())return;
      await store('uninstall');
      await provider.forget();
      clearChats();
      localStorage.removeItem(key);localStorage.removeItem(modeKey);sessionStorage.removeItem(key);back();
     },'code-remove');
    };
    if(web){
     const saved=provider.current;
     if(saved?.shared){
      make(setup,'h4',tr('Group API credit','课题组共享额度'));
      make(setup,'p',tr('Requests go through Everleaf and are billed to the group.','请求由 Everleaf 服务器转发，费用由课题组承担。'));
      make(setup,'p',saved.choices.join(', '));
      action(setup,tr('Back to chat','返回对话'),()=>open(false,true),'positive');
      action(setup,tr('Stop using group credit','停止使用课题组额度'),async()=>{
       provider.leaveGroup();await provider.restore();if(valid())open(true,true);
      });
      actions(false,()=>{});return;
     }
     const group=make(setup,'div');
     provider.groupStatus().then(config=>{
      if(!valid()||!config)return;
      make(group,'h4',tr('Group API credit','课题组共享额度'));
      make(group,'p',tr('Everleaf forwards requests using the group’s paid API key.','通过 Everleaf 服务器转发请求，由课题组付费。'));
      action(group,tr('Use group credit','使用课题组额度'),async()=>{
       if(!await provider.useGroup(config,tr,valid))return;
       localStorage.setItem(modeKey,'web');open(false,true);
      },'code-open');
     }).catch(()=>{if(valid())make(group,'p',tr('Unable to check group access. Reopen settings to retry.','无法检查共享额度，请重新打开设置重试。'))});
     if(localStorage.getItem(provider.groupKey))action(setup,tr('Return to personal API','切回个人 API'),async()=>{
      provider.leaveGroup();await provider.restore();if(valid())open(true,true);
     });
     const heading=make(setup,'h4',provider.name+' API');
     if(saved)make(heading,'span',tr('Connected','已连接'),'setup-status');
     make(setup,'p',tr('Use the provider’s API directly in this browser. Billed separately from chat subscriptions. No terminal needed.','浏览器直连官方 API，使用独立的 API 额度，不消耗聊天订阅额度。无需终端。'));
     const link=make(setup,'a',tr('Get an API key ↗','获取 API 密钥 ↗'));
     link.href=provider.keys;link.target='_blank';link.rel='noopener noreferrer';
     const label=make(setup,'label',tr('API key','API 密钥'));
     const secret=make(label,'input');secret.type='password';secret.autocomplete='off';secret.spellcheck=false;
     secret.placeholder=saved?tr('Enter a replacement key','输入新密钥以更换'):'sk-…';
     const remember=make(setup,'label','','code-remember');
     const check=make(remember,'input');check.type='checkbox';check.checked=!!saved?.remember;check.disabled=!provider.available;
     remember.append(tr('Remember on this device','在此设备记住密钥'));
     make(setup,'p',tr('Only enable this on a trusted device. Otherwise the key is cleared on reload.','仅在可信设备上勾选。未勾选时刷新页面即清除密钥。'));
     const note=make(setup,'p');note.setAttribute('role','status');
     const connect=action(setup,tr('Connect','连接'),async()=>{
      const token=secret.value.trim()||saved?.token||"";
      if((id==='codex'&&token.startsWith('sk-ant-'))||(id==='claude'&&token.startsWith('sk-proj-')))throw Error(tr('This key belongs to a different provider.','密钥与所选服务商不匹配。'));
      if(!token||!/^sk-[!-~]+$/.test(token))throw Error(tr('Enter a valid API key.','请输入有效的 API 密钥。'));
      pending=new AbortController();
      note.textContent=tr('Checking available models…','正在获取可用模型…');
      try{
       const choices=await request('models',token);
       const selected=choices.includes(saved?.model)?saved.model:
        choices.find(m=>id==='claude'?m.includes('sonnet'):/^gpt-[\d.]+-codex$/.test(m))||choices[0];
       await provider.save({token,model:selected,choices,remember:check.checked});
       if(!valid())return;
       if(saved?.token!==token)clearChats();
       localStorage.setItem(modeKey,'web');
       sessionStorage.removeItem(key);
       secret.value='';
       open(false,true);
      }finally{note.textContent=''}
     },'positive');
     secret.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)connect.click()};
     actions(saved,async()=>{await provider.forget();clearChats();open(true,true)});
     return;
    }
    make(setup,'p',tr('Use your signed-in official CLI. Requires a local terminal.','使用已登录的本机官方 CLI，需要本地终端。'));
    function command(text){
     const line=make(setup,'div','','code-command');
     make(line,'code',text);
     const b=action(line,tr('Copy','复制'),async()=>{
      await navigator.clipboard.writeText(text);
      b.textContent=tr('Copied','已复制');
      setTimeout(()=>b.textContent=tr('Copy','复制'),1500);
     });
    }
    const link=make(setup,'a',tr('Official setup guide ↗','官方安装指南 ↗'));
    link.href=ext.docs;link.target='_blank';link.rel='noopener noreferrer';
    make(setup,'h4',tr('1. Install and sign in','1. 安装并登录'));
    make(setup,'p',tr('In a terminal with Node.js 22+, run these commands if needed. Use your own account and plan.','在已安装 Node.js 22+ 的终端按需执行以下命令，使用个人账户和额度。'));
    command('npm install -g '+ext.pkg);
    command(ext.login);
    make(setup,'h4',tr('2. Start the local connector','2. 启动本地连接程序'));
    const a=make(setup,'a',tr('Download everleaf.mjs','下载 everleaf.mjs'));
    a.href='/static/everleaf.mjs?v=1';a.download='everleaf.mjs';
    make(setup,'p',tr('In the download folder, run the command below. Keep it open. One connector works for both extensions.','进入下载目录，运行以下命令并保持终端开启。两个插件共用一个连接程序。'));
    command('node everleaf.mjs');
    const label=make(setup,'label',tr('Pairing code from terminal','终端显示的配对码'));
    const pin=make(label,'input');pin.type='password';pin.autocomplete='off';pin.value=sessionStorage.getItem(key)||'';
    pin.placeholder=tr('Not an API key','请勿填写 API 密钥');
    const ml=make(setup,'label',tr('Model (optional)','模型（可选）'));
    const field=make(ml,'input');field.value=model;field.placeholder=tr('CLI default','CLI 默认模型');field.maxLength=100;
    const note=make(setup,'p',tr('The code stays in this tab. Login credentials stay with your CLI.','配对码仅保存在当前标签页，登录凭据由本机 CLI 管理。'));
    note.setAttribute('role','status');
    action(setup,tr('Connect','连接'),async()=>{
     const code=pin.value.trim(),value=field.value.trim();
     if(!/^[a-f0-9]{48}$/.test(code))throw Error(failures.pair);
     if(value&&!/^[a-z0-9][a-z0-9._:/-]*$/i.test(value))throw Error(failures.invalid);
     pending=new AbortController();
     note.textContent=tr('Checking local CLI…','正在检测本地 CLI…');
     let data;
     try{data=await request('status',code,value)}
     finally{note.textContent=data?name+' '+data.version:''}
     if(!data.signedIn)throw Error(tr('Sign in using step 1, then reconnect.','请先完成第 1 步登录，再连接。'));
     await provider.forget();
     localStorage.setItem(modeKey,'cli');
     localStorage.setItem(key,value);
     sessionStorage.setItem(key,code);
     open(false);
    },'positive');
    actions(sessionStorage.getItem(key),()=>{sessionStorage.removeItem(key);open(true,false)});
    return;
   }
   action(nav,tr('Settings','设置'),()=>open(true));
   let archive;
   const activeKey=JSON.stringify([key,project,mode,'last-chat']);
   // A sidebar switch does not cancel saves or deletions. Read the committed state.
   const writing=pendingChats.get(activeKey);
   if(writing){
    const note=make(p,'small',tr('Saving…','保存中…'));
    await writing;
    if(!valid())return;
    note.remove();
   }
   const requested=selectedChat??sessionStorage.getItem(activeKey);
   try{archive=await store('load',{chat:requested})}
   catch(e){error.textContent=e.message;action(p,tr('Retry','重试'),()=>open(false,web,selectedChat));return}
   if(!valid())return;
   const {rows,active,projectId}=archive;
   // Volatile recovery only after the server has authorized this exact project.
   const cacheKey=room=>JSON.stringify([key,projectId,mode,room||'new']);
   const serverVersion=rows.find(r=>r.chat===active)?.version||0;
   // An explicitly requested conversation can also have been deleted elsewhere.
   const origin=active||requested;
   const conflictKey=cacheKey(origin);
   const local=origin&&unsaved.get(conflictKey);
   if(local&&local.version!==serverVersion){
    if(active&&serverVersion===local.version+1&&JSON.stringify(local.snapshot)===JSON.stringify(archive.body)){
     unsaved.delete(conflictKey);
    }else{
     agentHeader(p,d,id,nav,tr);
     const box=make(p,'div','','code-setup chat-conflict');
     make(box,'h4',active?tr('Conversation changed elsewhere','会话已在别处更改'):tr('Conversation no longer available','原会话已不可用'));
     make(box,'p',tr('Unsaved changes exist only in this tab. Save a separate conversation to keep them before refreshing.','未保存的修改仅在此标签页中。请在刷新前另存为新会话以保留修改。'));
     const actions=make(box,'div','','setup-actions');
     const current=()=>valid()&&unsaved.get(conflictKey)===local;
     action(actions,tr('Save as new chat','另存为新会话'),async()=>{
      if(!current()||actions.inert)return;
      actions.inert=true;
      // Reuse the ID if both the save receipt and its verification were lost.
      const copy=local.copyId??=crypto.randomUUID();
      const body={...local.snapshot,archived:false};
      const saving=store('save',{projectId,chat:copy,version:0,body}).then(()=>{
       if(unsaved.get(conflictKey)!==local)return;
       moveDraft(drafts,conflictKey,cacheKey(copy));
       unsaved.delete(conflictKey);
       sessionStorage.setItem(activeKey,copy);
      });
      const settled=saving.catch(()=>{});
      pendingChats.set(activeKey,settled);
      try{await saving}
      finally{
       actions.inert=false;
       if(pendingChats.get(activeKey)===settled)pendingChats.delete(activeKey);
      }
      if(valid())await open(false,web,copy);
     },'positive');
     action(actions,tr('Discard local copy','放弃本地副本'),async()=>{
      if(actions.inert||!await everConfirm(tr('Discard unsaved changes and the draft in this tab?','放弃此标签页未保存的修改和草稿？'),tr('Discard','放弃'),{danger:true}))return;
      if(!current()||actions.inert)return;
      drafts.delete(conflictKey);
      unsaved.delete(conflictKey);
      await open(false,web,active||'');
     });
     return;
    }
   }
   const recovery=unsaved.get(cacheKey(active));
   const chat=active||recovery?.chat||crypto.randomUUID();
   if(requested&&!active)error.textContent=tr('Conversation unavailable. Started a new chat.','会话已不可用，已打开新对话。');
   if(active||requested!==null)sessionStorage.setItem(activeKey,active||'');
   const draftKey=()=>cacheKey(version?chat:null);
   let version=serverVersion;
   const draft=drafts.get(draftKey())||{model:archive.body?.model};
   // Until the first exchange there is no server row to restore context from.
   const state=recovery?structuredClone(recovery.snapshot):archive.body||draft.settings;
   if(recovery)draft.model=state.model;
   let discardDraft=false;
   const messages=state?.messages||[];
   const canCompact=web&&id==='claude';
   let checkpoint=canCompact?state?.checkpoint:null;
   const preferences={customTitle:state?.customTitle||'',archived:!!state?.archived,goal:id==='codex'?state?.goal||'':'',plan:id==='codex'&&!!state?.plan};
   // Only retain a decision marker until the account history acknowledges it.
   // No source or replacement text is stored in the browser.
   const receipts=new Set(),verifyOnRestore=new Set();
   const receipt=(i,j,edit)=>JSON.stringify([key,projectId,mode,chat,i,j,edit.proposalId||'legacy']);
   let recovered=false;
   for(const [i,msg] of messages.entries()){
    if(msg.sources)msg.sources=new Map(msg.sources);
    if(!msg.edits?.length||!msg.sources)continue;
    for(const [j,edit] of msg.edits.entries()){
     const marker=receipt(i,j,edit);
     const recorded=sessionStorage.getItem(marker);
     if(edit.decision){if(recorded)sessionStorage.removeItem(marker);continue}
     if(recorded==='checking')verifyOnRestore.add(edit);
     if(recorded!=='applied')continue;
     edit.decision='applied';receipts.add(marker);recovered=true;
    }
   }
   const selection=make(p,'div','','chat-selection');
   const picker=make(selection,'select');
   picker.ariaLabel=tr('Conversation history','历史会话');
   const remove=action(selection,tr('Delete','删除'),async()=>{
    if(!await everConfirm(tr('Delete this conversation?','删除当前会话？'),tr('Delete','删除'),{danger:true}))return;
    if(!valid())return;
    await queue;
    if(!valid()||pending||deleting)return;
    deleting=true;
    d.inert=true;
    const deletion=store('delete',{chat,projectId,version}).then(()=>{
     if(sessionStorage.getItem(activeKey)===chat)sessionStorage.removeItem(activeKey);
     deleted=true;drafts.delete(draftKey());unsaved.delete(draftKey());
    });
    // Keep the original rejection for the action's error message, but allow
    // a reopened sidebar to reload the intact conversation after a failed delete.
    const settled=deletion.catch(()=>{});
    pendingChats.set(activeKey,settled);
    try{await deletion}
    catch(err){deleting=false;d.inert=false;throw err}
    finally{if(pendingChats.get(activeKey)===settled)pendingChats.delete(activeKey)}
    if(valid())open(false,web);
   });
   async function readyToSwitch(){
    await queue;
    if(!valid()||pending||deleting)return false;
    if(saveFailed)await persist();
    return valid()&&!pending&&!saveFailed;
   }
   picker.onchange=async()=>{
    const target=picker.value;
    if(await readyToSwitch())open(false,web,target);
    else picker.value=chat;
   };
   async function sessionRows(local){
    const other=(local?'local':'web')+(mode.endsWith('-manual')?'-manual':'');
    if(other===mode)return null;
    const result=await chatStore(project,id,other,tr)('load',{chat:''});
    if(result.projectId!==projectId)throw Error(tr('Reopen this project.','请重新打开项目。'));
    return result.rows;
   }
   async function switchSession(local,target,selected){
    if(!await readyToSwitch()||!selected())return;
    if(local&&!sessionStorage.getItem(key))throw Error(tr('Connect Local CLI in Settings first.','请先在设置中连接本机 CLI。'));
    if(!local&&!(await provider.restore())?.token)throw Error(tr('Connect Web API in Settings first.','请先在设置中连接网页 API。'));
    if(valid()&&selected())open(false,!local,target);
   }
   function list(){
    picker.replaceChildren(new Option(preferences.customTitle||messages[0]?.content.slice(0,72)||tr('New chat','新对话'),chat));
    for(const row of rows)if(row.chat!==chat)picker.add(new Option(row.title,row.chat));
    const titles=new Set();
    for(const option of picker.options){
     if(titles.has(option.text))option.text+=' · '+option.value.slice(0,6);
     else titles.add(option.text);
    }
    for(const option of picker.options){
     const row=rows.find(r=>r.chat===option.value);
     option.dataset.changed=row?.changed||'';
     option.dataset.archived=String(option.value===chat?preferences.archived:!!row?.archived);
    }
    remove.disabled=!version;
    panel?.refreshSessions();
   }
   list();
   let queue=Promise.resolve(),saveFailed=!!recovery;
   async function checkDecision(){
    await queue;
    if(saveFailed&&valid())await persist();
    if(saveFailed)throw Error(tr('Save the conversation before applying changes.','请先保存会话再应用修改。'));
    if(!valid())throw Error(tr('Reopen this project.','请重新打开项目。'));
    // A rejection in another tab changes the chat but leaves the file untouched.
    // Check metadata before writing, without downloading another transcript.
    const latest=await store('load',{chat:''});
    if(!valid()||projectId!==latest.projectId||!version||
       latest.rows.find(row=>row.chat===chat)?.version!==version){
     const reason=tr('Chat changed or was not saved. Reopen it before applying changes.','会话已变化或未保存，请重新打开会话后再修改。');
     error.textContent=reason;
     throw Error(reason);
    }
   }
   const saved=make(p,'small',version?tr('Saved · private to you','已保存 · 仅自己可见'):tr('Chats saved to your account','对话将保存至你的账号'),'chat-saved');
   let retrySave;
   const saveWarning=tr('Not saved. This copy is only in this tab.','未保存，当前副本仅保留在此标签页。');
   let saveError='';
   function failed(message){
    saveFailed=true;saved.textContent=tr('Not saved','未保存');
    retrySave.hidden=false;
    error.textContent=saveError=message;
   }
   function persist(){
    if(deleting||!messages.length)return;
    saved.textContent=tr('Saving…','保存中…');
    if(retrySave)retrySave.hidden=true;
    const saving=[...receipts];
    const payload={...preferences,...controls?.values,model:modelInput.value,runtime:runtime.value,turns:turns.value,paths:restricted,checkpoint:turns.value==="auto"?checkpoint:undefined,
     messages:messages.map(({sources,...m})=>({...m,sources:m.edits?.length?[...sources].filter(([path])=>m.edits.some(edit=>edit.path===path)):undefined}))};
    // Pending writes must not acquire later edit decisions or bookmarks by reference.
    const snapshot=structuredClone(payload);
    queue=queue.then(async()=>{
     const res=await store('save',{projectId,chat,version,body:snapshot});
     unsaved.delete(draftKey());
     saveFailed=false;
     if(error.textContent===saveError)error.textContent='';
     // Closing during a first-save retry may have stashed a follow-up prompt.
     if(!version)moveDraft(drafts,draftKey(),cacheKey(chat));
     version=res.version;
     let row=rows.find(r=>r.chat===chat);
     if(!row){row={chat};rows.unshift(row)}
     row.changed=Date.now();
     for(const marker of saving){sessionStorage.removeItem(marker);receipts.delete(marker)}
     if(pendingChats.get(activeKey)===writing&&localStorage.getItem(key)!==null)sessionStorage.setItem(activeKey,chat);
     saved.textContent=tr('Saved · private to you','已保存 · 仅自己可见');
     if(!input.disabled)list();
    }).catch(e=>{
     if(localStorage.getItem(key)!==null)unsaved.set(draftKey(),{chat,version,snapshot});
     if(queue===writing)failed(e.message+' '+saveWarning);
     else saveFailed=true;
    });
    const writing=queue;
    pendingChats.set(activeKey,writing);
    writing.then(()=>{if(pendingChats.get(activeKey)===writing)pendingChats.delete(activeKey)});
    return queue;
   }
   const options=make(p,'details','','chat-options');
   const summary=make(options,'summary');
   const memory=make(options,'label',tr('Recent turns','最近对话轮数'));
   const turns=make(memory,'select');
   if(canCompact)turns.add(new Option(tr('Auto','自动'),'auto'));
   for(const n of [0,2,4,8,16,32])turns.add(new Option(String(n),String(n)));
   turns.value=state?.turns??(canCompact?'auto':'8');
   const memoryNote=make(options,'small','','memory-note');
   const planHistory=()=>turns.value==='auto'?memoryPlan(messages,checkpoint):{history:context(messages,Number(turns.value))};
   let restricted=state?.paths??null;
   const sourceOptions=make(options,'div');
   const restrict=make(sourceOptions,'label');
   const choose=make(restrict,'input');choose.type='checkbox';choose.checked=restricted!==null;
   restrict.append(tr('Choose project files','指定项目文件'));
   const filesList=make(sourceOptions,'div','','chat-paths');
   function paths(){return listSources().filter(path=>!restricted||restricted.includes(path))}
   function describe(){
    const {history}=planHistory();
    memoryNote.hidden=turns.value!=='auto';
    if(!memoryNote.hidden)memoryNote.textContent=(checkpoint?tr('Earlier messages summarized: ','已摘要的早期消息数：')+checkpoint.count+' · ':'')+
     tr('Auto summarizes older messages with the selected model. Extra usage may be billed. Original messages stay in chat.','自动使用所选模型总结较早的消息，可能产生额外费用。原始聊天记录保留。');
    summary.title=tr('Context','上下文')+' · '+history.reduce((sum,m)=>sum+m.content.length,0)+tr(' chars',' 字符')+
     (toggle.checked?' · '+paths().length+tr(' files',' 个文件'):'');
    panel?.describe();
    sourceOptions.hidden=!toggle.checked;
    filesList.hidden=!choose.checked;
   }
   function populate(){
    filesList.replaceChildren();
    if(choose.checked)for(const path of listSources()){
     const label=make(filesList,'label'),check=make(label,'input');
     check.type='checkbox';check.checked=restricted.includes(path);label.append(path);
     check.onchange=()=>{
      restricted=check.checked?[...restricted,path]:restricted.filter(p=>p!==path);
      describe();persist();
     };
    }
   }
   choose.onchange=()=>{restricted=choose.checked?[]:null;populate();describe();persist()};
   turns.onchange=()=>{describe();persist()};
   make(options,'small',tr('Up to 48,000 history characters. Previous replies and explicit attachments may include other files. Use a new chat to start fresh.','最多使用 48,000 个历史字符。历史回复和手动附件可能包含其他文件，如需隔离请新建会话。'));
   populate();
   const scope=make(p,'label','','project-scope');
   const toggle=make(scope,'input');toggle.type='checkbox';
   toggle.checked=!mode.endsWith('-manual');
   const scopeLabel=make(scope,'span');
   const runtimeRow=make(p,'label',tr('Runtime','运行时'),'runtime-choice');
   const runtime=make(runtimeRow,'select');
   runtime.add(new Option(tr('Standard API','轻量 API'),'standard'));
   runtime.add(new Option(name+tr(' · Official CLI',' · 官方 CLI'),'official'));
   runtime.value=state?.runtime||sessionStorage.getItem(scopeKey+'.runtime')||'standard';
   const native=()=>web&&toggle.checked&&runtime.value==='official';
   let cacheRow;
   if(web&&id==='claude'){
    cacheRow=make(options,'label','','project-scope cache-option');
    const enable=make(cacheRow,'input');enable.type='checkbox';
    enable.checked=preferences.cacheEnabled=state?.cacheEnabled===true;
    enable.onchange=()=>{preferences.cacheEnabled=enable.checked;describe();persist()};
    make(cacheRow,'span',tr('Prompt caching · 5 min. Writes cost extra.','提示缓存 · 5 分钟。写入会额外计费。'));
   }
   const notice=make(p,'small',tr('Runs commands in a temporary server copy. Project text may reach the provider. Each model call, including subagent calls, may incur charges. Review edits before applying.','在服务器临时副本中执行命令，项目源码可能发送给模型服务商。主智能体和子智能体的每次模型调用都可能计费，修改需审阅后应用。'));
   function updateScope(){
    runtimeRow.hidden=!web||!toggle.checked;
    if(cacheRow)cacheRow.hidden=native();
    notice.hidden=!native();controls?.refresh();
    scopeLabel.textContent=toggle.checked?tr('Project access · ','项目访问 · ')+(document.getElementById('project-name')?.textContent.trim()||S.projectName):tr('Attachments only','仅附件');
   }
   updateScope();describe();
   runtime.onchange=()=>{
    sessionStorage.setItem(scopeKey+'.runtime',runtime.value);
    updateScope();describe();paint();persist();
   };
   toggle.onchange=()=>{
    localStorage.setItem(scopeKey,toggle.checked?'project':'manual');
    open(false,web);
   };
   const log=make(p,'div','','code-log');log.setAttribute('role','log');
   if(id==='codex'){
    const bottom=make(p,'button','','prompt-bottom');
    icon(bottom,'down',tr('Scroll to bottom','滚动到底部'));
    bottom.hidden=true;
    bottom.onclick=()=>{log.scrollTop=log.scrollHeight};
    const update=()=>{
     bottom.hidden=log.scrollHeight-log.scrollTop-log.clientHeight<64;
     bottom.style.bottom=(p.clientHeight-log.offsetTop-log.clientHeight+10)+'px';
    };
    log.addEventListener('scroll',update);
    const observer=new ResizeObserver(update);
    observer.observe(log);d.addEventListener('close',()=>observer.disconnect(),{once:true});
   }
   let rewinding=false;
   async function branchFrom(msg){
       if(input.disabled)return;
       await queue;
       await checkProject();
       if(input.disabled)return;
       const branch=crypto.randomUUID();
       // Keep historical Claude usage separate from new requests. Never copy approvals or edits.
       const transcript=messages.slice(0,messages.indexOf(msg)+1).map(({role,content,requestedAt,cache})=>{
        if(id==='claude'&&role==='agent'&&(requestedAt||cache?.requestedAt))
         return {role,content,requestedAt,cache,inheritedCache:true};
        return {role,content};
       });
       await store('save',{projectId,chat:branch,version:0,body:{
        ...controls?.values,cacheEnabled:preferences.cacheEnabled,model:modelInput.value,runtime:runtime.value,turns:turns.value,
        paths:restricted,messages:transcript
       }});
       if(valid()&&!input.disabled)await open(false,web,branch);
   }
   function paint(){
    log.replaceChildren();
    if(!messages.length){
     const intro=make(log,'div','','agent-intro');
     make(intro,'div',id==='claude'?'✳':'>_','agent-mark');
     make(intro,'h3',tr('Ask ','询问 ')+name);
     make(intro,'p',toggle.checked?
      tr('The assistant can search this project and send relevant source excerpts to the provider. Each step may use API credit. Changes require your approval.','助手可搜索当前项目，并把相关源码片段发送给服务商。多步调用可能消耗额外额度，修改须经你确认。'):
      tr('Only your messages and chosen attachments will be sent.','仅发送对话和手动选择的附件。'));
     for(const [label,task,selector] of [
      [tr('Explain selection','解释选区'),tr('Explain the selected LaTeX.','请解释选中的 LaTeX。'),'.ai-selection'],
      [tr('Review current file','检查当前文件'),tr('Check this file for LaTeX errors and suggest minimal fixes.','检查此文件的 LaTeX 错误，并建议最小修改。'),'.ai-current']
     ])action(intro,label,()=>{
      attachments.open();
      const option=composer.querySelector(selector);
      if(!option||option.disabled)throw Error(tr('Select source text or choose a file with +.','请先选中源码或用 + 选择文件。'));
      option.click();
      if(!input.value.trim())input.value=task;
      panel?.resize();input.focus();
     },'ai-card').ariaLabel=label;
    }
    for(const msg of messages){
     const block=make(log,'section','','code-'+msg.role);
     make(block,'strong',msg.role==='user'?tr('You','你'):name);
     let stamp;
     if(msg.role==='user'){
      stamp=promptView({block,msg,claude:id==='claude',make,tr});
      if(id==='claude'){
       const turns=messages.slice(messages.indexOf(msg)+1);
       rewindMenu({block,make,tr,action,enabled:()=>turns.some(m=>m.edits?.some(e=>e.decision==='applied')),
        run:async(fork,restore)=>{
         if(rewinding||pending)return;
         rewinding=true;
         try{
          if(restore){
           await queue;
           try{
            if(!await rewindCode({turns,S,team,openFile,saveCurrentFile,canEdit,checkProject:checkDecision,tr,valid,persist}))return;
           }finally{if(valid())paint()}
           if(saveFailed||!valid())return;
          }
          if(fork)await branchFrom(msg);
         }finally{rewinding=false}
        }});
      }
     }
     else{
      timeline(block,id==='claude',make,tr).finish(msg);
      render(make(block,'div'),msg.content);
     }
     block.dataset.turn=messages.indexOf(msg);
     const actions=make(block,'div','','turn-actions');
     if(stamp){
      const time=stamp();if(time)actions.append(time);
     }
     const copy=action(actions,tr('Copy','复制'),async()=>{
      await navigator.clipboard.writeText(msg.content);
      icon(copy,'check',tr('Copied','已复制'));
      setTimeout(()=>icon(copy,'copy',tr('Copy','复制')),1400);
     });
     icon(copy,'copy',tr('Copy','复制'));
     if(id==='claude'){
      const bookmark=action(actions,'',()=>{
       msg.bookmarked=!msg.bookmarked;mark();return persist();
      },'ide-bookmark');
      function mark(){
       icon(bookmark,'bookmark',tr('Bookmark','添加书签'));
       bookmark.ariaPressed=String(!!msg.bookmarked);
       bookmark.title=bookmark.ariaLabel=msg.bookmarked?tr('Remove bookmark','移除书签'):tr('Bookmark','添加书签');
      }
      mark();
     }
     if(msg.role==='user'){
      const reuse=action(actions,tr('Reuse prompt','复用提示词'),async()=>{
       if(input.disabled)return;
       if(input.value.trim()&&!await everConfirm(tr('Replace your draft?','替换当前草稿？'),tr('Replace','替换'),{danger:true}))return;
       input.value=msg.content;panel.resize();input.focus();
      });
      icon(reuse,'pencil',tr('Reuse prompt','复用提示词'));
     }else if(id==='codex'){
      const fork=action(actions,tr('Branch from here','从这里分支'),()=>branchFrom(msg),'branch-chat');
      icon(fork,'fork',tr('Branch from here','从这里分支'));
      fork.title=tr('Continue in a new conversation with the text up to this reply. Files are not rolled back.','复制截至此回复的对话文字，在新会话中继续。不会回滚项目文件。');
     }
     if(msg.citations?.length){
      const details=make(block,'details','','project-reads');
      make(details,'summary',tr('Sources','查看来源')+' ('+msg.citations.length+')');
      for(const {path,line} of msg.citations)action(details,path+':'+line,()=>openFileAtLine(path,line));
     }
     for(const file of msg.created||[]){
      const {path,text}=file;
      const preview=make(block,'details');
      make(preview,'summary',path);
      make(preview,'pre',text,'runtime-activity');
      const create=action(preview,tr('Create file','创建文件'),async()=>{
       if(!valid()||file.applied||team.tracks.enabled()||S.files.includes(path)||path.split('/').some(p=>!p||p.startsWith('.')||p.includes('\\'))||
          !/\.(tex|bib|cls|sty|ltx|bst|md|txt)$/i.test(path))throw Error(tr('Cannot create this file.','无法创建此文件。'));
       if(!await everConfirm(tr('Create file ','创建文件 ')+path+'?',tr('Create','创建')))return;
       await checkDecision();
       if(team.tracks.enabled()||S.files.includes(path))throw Error(tr('Check editing mode and filename.','请检查编辑模式和文件名。'));
       const url='/api/projects/'+encodeURIComponent(project)+'/new-asset/'+path.split('/').map(encodeURIComponent).join('/');
       const response=await workspaceFetch(url,{method:'POST',body:new Blob([text]),redirect:'error',headers:{'Content-Type':'application/octet-stream','X-Extension-Project':projectId}});
       if(!response.ok||!(await response.json()).ok)throw Error(tr('Could not create file. Check permissions and name.','创建失败，请检查权限及文件名。'));
       file.applied=true;persist();
       if(valid())await refreshFiles();
       create.remove();make(preview,'small',tr('Created','已创建'));
      });
      create.disabled=!!file.applied||S.files.includes(path);
      if(file.applied)create.textContent=tr('Created','已创建');
      action(preview,tr('Download','下载'),()=>{
       const link=document.createElement('a');
       link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
       link.download=path.split('/').pop();link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      });
     }
     if(msg.edits)renderEdits(block,msg.edits,msg.sources,{diff:reviewDiff,authorize:checkDecision,
      beforeApply:edit=>{
       const marker=receipt(messages.indexOf(msg),msg.edits.indexOf(edit),edit);
       try{sessionStorage.setItem(marker,'checking')}catch{}
      },save:edit=>{
      if(edit){
       const marker=receipt(messages.indexOf(msg),msg.edits.indexOf(edit),edit);
       try{sessionStorage.setItem(marker,'applied');receipts.add(marker)}catch{}
      }
      return persist();
     }});
    }
    log.scrollTop=log.scrollHeight;
   }
   paint();
   function claudeActivity(live,signal,started){
    const words=['Smooshing','Pondering','Cogitating','Simmering','Tinkering','Conjuring','Musing','Percolating'];
    const activity=make(live,'div','','claude-activity');
    activity.setAttribute('aria-hidden','true');
    const dots=make(activity,'span','','claude-wave');
    for(let i=0;i<3;i++)make(dots,'i');
    const word=make(activity,'span');
    let index=Math.floor(Math.random()*words.length);
    const next=()=>{word.textContent=words[index++%words.length]+'…'};
    next();
    const timer=setInterval(next,3200);
    const elapsed=make(activity,'small');
    elapsed.style.marginInlineStart='6px';
    const clock=setInterval(()=>{
     const s=Math.floor((Date.now()-started)/1000);
     elapsed.textContent=tr(s+'s elapsed','已用时 '+s+' 秒');
    },1000);
    function dispose(){
     clearInterval(timer);clearInterval(clock);
     activity.remove();
     signal.removeEventListener('abort',dispose);
    }
    signal.addEventListener('abort',dispose,{once:true});
    return {activity,dispose};
   }
   const progress=make(p,'small','','code-progress');
   progress.setAttribute('role','status');progress.hidden=true;
   if(web&&provider.current?.shared)make(p,'small',tr('Group API credit · billed to group','共享 API · 由课题组付费'),'group-credit');
   const composer=make(p,'div','','ai-composer');
   const files=draft?.files||[];
   const modelInput=make(composer,web?'select':'input');
   modelInput.ariaLabel=tr('Model for this chat','本次对话模型');
   if(web){
    const record=provider.current;
    const fill=choices=>{
     const selected=draft?.model||modelInput.value||model;
     modelInput.replaceChildren();
     for(const m of choices)modelInput.add(new Option(m,m));
     if(choices.includes(selected))modelInput.value=selected;controls?.refresh();
    };
    fill(record.choices||[draft?.model||model]);
    if(!record.choices){
     const loading=modelLookup=new AbortController();
     request('models',record.token).then(choices=>{
      if(!loading.signal.aborted&&valid()){record.choices=choices;fill(choices)}
     }).catch(e=>{if(!loading.signal.aborted)error.textContent=e.message})
      .finally(()=>{if(modelLookup===loading)modelLookup=null});
    }
   }else{
    modelInput.value=draft?.model??model;modelInput.maxLength=100;
    modelInput.placeholder=tr('CLI default model','CLI 默认模型');
   }
   if(web)controls=agentControls({id,make,tr,composer,model:modelInput,defaultModel:model,native,state,persist});
   modelInput.onchange=()=>{controls?.refresh();persist()};
   const input=make(composer,'textarea');input.placeholder=tr('Ask ','询问 ')+name+'…';input.maxLength=12000;
   let inFlightText='';
   input.value=draft?.text||'';
   d.addEventListener('close',()=>{
    if(discardDraft||deleted||localStorage.getItem(key)===null)return;
    const text=input.value||inFlightText;
    const settings=version?undefined:{paths:restricted,turns:turns.value,runtime:runtime.value,
     goal:preferences.goal,plan:preferences.plan,cacheEnabled:preferences.cacheEnabled,...controls?.values};
    if(text||files.length||modelInput.value!==model||settings){
     drafts.set(draftKey(),{text,files:[...files],model:modelInput.value,settings});
     if(!version)sessionStorage.setItem(activeKey,'');
    }
    else drafts.delete(draftKey());
   },{once:true});
   const tools=make(composer,'div','','code-nav');
   const attach=action(tools,'＋',()=>attachments.open());attach.ariaLabel=tr('Attach context','添加上下文');
   const imagesEnabled=web&&id==='codex';
   const attachments=contextMenu({S,tr,make,action,composer,attach,files,error,destination:web?provider.name:name,imageAttachment:imagesEnabled?imageAttachment:null});
   if(imagesEnabled)input.addEventListener('paste',e=>{
    const images=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith('image/'));
    if(images.length){e.preventDefault();attachments.upload(images)}
   });
   d.addEventListener('close',attachments.dispose,{once:true});
   const clear=action(tools,tr('New chat','新对话'),async()=>{
    if(!await readyToSwitch())return;
    if(!version&&(input.value||files.length)){
     if(!await everConfirm(tr('Discard this draft and its attachments?','放弃草稿及其附件？'),tr('Discard','放弃'),{danger:true})||!valid())return;
    }
    // Existing conversations keep their own unsent text and attachments on close.
    if(!version){discardDraft=true;drafts.delete(draftKey());unsaved.delete(draftKey())}
    await open(false,web,'');
   });
   const stop=action(tools,tr('Stop','停止'),cancel);stop.hidden=true;
   const send=action(tools,tr('Send','发送'),async()=>{
    const submitted=input.value,text=submitted.trim();
    if(!text||rewinding||!attachments.canSend())return;
    if(web&&!modelInput.value.trim())throw Error(tr('Choose a model.','请选择模型。'));
    if(toggle.checked&&restricted&&!paths().length)throw Error(tr('Select a project file first.','请先选择项目文件。'));
    cancel();
    pending=new AbortController();
    const {signal}=pending;
    panel.lock(true);options.open=false;options.inert=true;picker.disabled=remove.disabled=true;
    send.hidden=true;stop.hidden=false;
    progress.hidden=false;
    progress.textContent=tr('Waiting for ','正在等待 ')+name+'…';
    runtime.disabled=toggle.disabled=attach.disabled=clear.disabled=input.disabled=modelInput.disabled=true;
    controls?.lock(true);composer.classList.add('ai-running');
    const started=Date.now();
    let cache;
    const onCache=info=>{if(!signal.aborted&&valid()){cache=info;panel.reportCache(info)}};
    const question=[preferences.plan?'Plan only. Use read-only tools. Do not propose edit blocks.':'',
      preferences.goal?'Conversation goal: '+preferences.goal:'',text].filter(Boolean).join('\n');
    bench.begin(text,modelInput.value||name);
    inFlightText=submitted;input.value='';panel.resize();
    const turn=make(log,'div','','chat-turn');
    const user=make(turn,'section','','code-user');
    const promptMessage={role:'user',content:text,sentAt:started,files:files.filter(f=>!f.image).map(f=>f.label).join(', '),thumbs:files.filter(f=>f.image).map(f=>f.thumb)};
    make(user,'strong',tr('You','你'));
    promptView({block:user,msg:promptMessage,claude:id==='claude',make,tr})?.();
    const live=make(turn,'section','','code-agent');
    make(live,'strong',name);
    const steps=[],rail=timeline(live,id==='claude',make,tr);
    const record=step=>{steps.push(step);rail.add(step)};
    const body=make(live,'div','','chat-stream');
    const indicator=id==='claude'?claudeActivity(live,signal,started):null;
    log.scrollTop=log.scrollHeight;
    let partial='',timer;
    function flush(){
     timer=null;
     if(!turn.isConnected)return;
     const follow=log.scrollHeight-log.scrollTop-log.clientHeight<48;
     render(body,partial.split(/\x60{3}edits\b/)[0]);
     if(follow)log.scrollTop=log.scrollHeight;
    }
    function onText(delta){
     if(signal.aborted||!valid()||!delta)return;
     partial+=delta;
     progress.textContent=tr('Writing…','正在生成…');
     if(!timer)timer=setTimeout(flush,Math.min(300,60+partial.length/150));
    }
    let stopThinking;
    if(id==='claude'){
     onText.checkpoint=()=>{
      const before=partial;
      return ()=>{
       if(signal.aborted||!valid())return;
       clearTimeout(timer);partial=before;flush();
      };
     };
     onText.onContinue=()=>{progress.textContent=tr('Output limit reached. Continuing…','达到单次输出上限，正在续写…')};
     onText.onThoughtStart=start=>{
      if(signal.aborted||!valid())return;
      stopThinking?.();
      const follow=log.scrollHeight-log.scrollTop-log.clientHeight<48;
      stopThinking=rail.thinking(start);
      if(follow)log.scrollTop=log.scrollHeight;
     };
     onText.onThought=ms=>{
      stopThinking?.();stopThinking=null;
      record({kind:'thought',ms:Math.round(ms)});
     };
    }
    try{
     await checkProject();
     signal.throwIfAborted();
     const images=files.filter(f=>f.image).map(f=>f.image);
     if(images.length&&!imagesEnabled)throw Error(tr('Images require Codex Web API.','图片需要 Codex 网页 API。'));
     const batches=files.length?await attachments.prepare(signal):[];
     if(files.length&&!batches.length){turn.remove();return}
     if(batches.length>1)throw Error(failures.limit);
     const batch=batches[0];
     const plan=planHistory();
     let history=plan.history;
     if(plan.input){
      progress.textContent=tr('Compacting conversation…','正在压缩对话上下文…');
      const connection=provider.current;
      const summarySignal=AbortSignal.any([signal,AbortSignal.timeout(90000)]);
      const digest=await provider.summarize(modelInput.value.trim(),plan.input,summarySignal,tr,{project,projectId}).catch(()=>null);
      signal.throwIfAborted();
      await checkProject();
      signal.throwIfAborted();
      if(provider.current!==connection)throw Error(tr('Connection changed','连接已改变'));
      const compacted=plan.finish(digest);
      if(compacted){
       checkpoint=compacted.checkpoint;
       history=compacted.history;
       describe();
       await persist();
       signal.throwIfAborted();
      }
      record({kind:'compact',fallback:!compacted});
     }
     const approved=new Set();
     const signature=r=>JSON.stringify([r.name,r.input]);
     const result=native()&&!preferences.plan?await request('runtime',null,modelInput.value.trim(),{
      ...controls.values,question,history,batch,images,onText,onCache,paths:paths(),approve:async(requests,runSignal)=>{
       while(true){
        runSignal.throwIfAborted();
        const {approval}=controls.values;
        if(approval==='plan')throw Error(tr('Plan mode blocked a tool. No changes applied.','计划模式已阻止工具操作，未应用任何修改。'));
        const required=reviewRequests(approval,requests,id).filter(r=>!approved.has(signature(r)));
        if(!required.length)return;
        const changed=controls.modeSignal;
        progress.textContent=tr('Waiting for approval…','等待审批…');
        if(indicator)indicator.activity.hidden=true;
        try{
         const choice=await askPermission(log,make,tr,AbortSignal.any([runSignal,changed]),required);
         if(changed.aborted)continue;
         if(choice==='repeat')for(const r of required)approved.add(signature(r));
         return;
        }catch(e){
         if(!changed.aborted||runSignal.aborted)throw e;
        }finally{
         if(indicator)indicator.activity.hidden=false;
         progress.textContent=tr('Running…','正在执行…');
        }
       }
      },tool:(message,step)=>{
       if(partial&&!partial.endsWith('\n\n'))partial+='\n\n';
       const follow=log.scrollHeight-log.scrollTop-log.clientHeight<48;
       bench.activity(message,step);
       record(step||message);
       if(follow)log.scrollTop=log.scrollHeight;
      },report:message=>{progress.textContent=message}
     }):await projectTurn({S,question,history,batch,paths,enabled:toggle.checked,valid,signal,
      report:(path,line)=>{record(id==='claude'?{name:'Read',input:path+':'+line}:'Read '+path+':'+line);progress.textContent=tr('Reading ','正在读取 ')+path+':'+line},
      send:(prompt,agent)=>request('chat',sessionStorage.getItem(key),modelInput.value.trim(),prompt,agent,onText,onCache,images)});
     await checkProject();
     signal.throwIfAborted();
     if(preferences.plan){result.edits=[];result.created=[];result.sources=new Map()}
     for(const edit of result.edits||[]){
      edit.proposalId=crypto.randomUUID();
      delete edit.decision;
     }
     const completedAt=Date.now();
     if(steps.length){result.steps=steps;delete result.activity}
     messages.push(promptMessage,{role:'agent',...result,completedAt,elapsedMs:Math.max(0,completedAt-started),requestedAt:cache?.requestedAt||started,cache});
     // A close during history persistence must not restore submitted attachments.
     inFlightText='';files.length=0;attachments.draw();drafts.delete(draftKey());describe();await persist();
     const scroll=log.scrollTop,follow=log.scrollHeight-scroll-log.clientHeight<48;
     paint();
     if(!follow)log.scrollTop=scroll;
    }catch(e){
     if(!signal.aborted)error.textContent=e.message;
     if(partial){
      flush();body.classList.remove('chat-stream');
      make(live,'small',tr('Interrupted · not added to history','已中止 · 未加入对话历史'));
     }else turn.remove();
    }
    finally{
     stopThinking?.();indicator?.dispose();
     bench.end();list();options.inert=false;picker.disabled=false;clearTimeout(timer);pending=null;progress.hidden=true;send.hidden=false;stop.hidden=true;
     runtime.disabled=toggle.disabled=attach.disabled=clear.disabled=input.disabled=modelInput.disabled=false;
     if(!messages.includes(promptMessage)&&!input.value)input.value=submitted;
     inFlightText='';
     panel.lock(false);panel.resize();controls?.lock(false);composer.classList.remove('ai-running');input.focus();
    }
   },'positive');
   panel=agentPanel({p,d,id,make,tr,nav,selection,remove,picker,saved,options,summary,scope,runtimeRow,notice,
    composer,input,modelInput,clear,stop,send,attach,tools,toggle,runtime,web,messages,
    sessions:{preferences,sessionRows,switchSession,error,checkProject,async update(fields){
     await queue;
     if(!valid()||pending||deleting)return false;
     const archived=preferences.archived,before=version;
     Object.assign(preferences,fields);
     await persist();
     if(version===before){
      // A retry must keep the requested title. Only undo failed navigation.
      if('archived' in fields){
       preferences.archived=archived;
       const failedWrite=unsaved.get(draftKey());
       if(failedWrite)failedWrite.snapshot.archived=archived;
      }
      list();return false;
     }
     return true;
    }}});
   retrySave=action(saved.parentElement,tr('Retry save','重试保存'),async()=>{
    await queue;
    if(valid()&&saveFailed&&!pending&&!deleting)await persist();
   },'agent-route retry-chat-save');
   retrySave.hidden=true;
   if(recovery)failed(saveWarning);
   // Show the range, never transmit it automatically. Capture only on click.
   function selectedRange(){
    const state=S.editorView?.state,range=state?.selection.main,path=S.activeTab;
    if(!range||range.empty||!path||path!==S.currentFile||!valid()||
       (toggle.checked&&restricted&&!restricted.includes(path)))return;
    const first=state.doc.lineAt(range.from).number,last=state.doc.lineAt(range.to-1).number;
    return {state,range,path,label:path+': '+first+(first===last?'':'–'+last)};
   }
   const selectionButton=action(composer,'',()=>{
    const selection=selectedRange();
    if(!selection||input.disabled||!listSources().includes(selection.path))return;
    const {state,range,path,label}=selection;
    attachments.add({path,label,text:state.sliceDoc(range.from,range.to),snapshot:state.doc.toString()});
    input.focus();
   },'agent-add-range');
   composer.insertBefore(selectionButton,input);
   function showRange(){
    const range=selectedRange();
    selectionButton.hidden=!range||!listSources().includes(range.path);
    if(!selectionButton.hidden){
     const label=tr('Attach selection','添加选区')+' · '+range.label;
     if(selectionButton.textContent!==label)selectionButton.textContent=label;
     selectionButton.title=label;
    }
   }
   const ranges=new AbortController();
   for(const event of ['review-file','review-selection'])document.addEventListener(event,showRange,{signal:ranges.signal});
   options.addEventListener('change',showRange);
   d.addEventListener('close',()=>ranges.abort(),{once:true});
   showRange();
   const command=(label,hint,target)=>target&&({label,hint,target,run:()=>target.click()});
   const commands=[
    command('/new',tr('New conversation','新建对话'),clear),
    command('/resume',tr('Search conversation history','搜索历史会话'),panel.history),
    command('/context',tr('Manage history and project access','管理历史和项目访问'),summary),
    command('/model',tr('Choose model and effort','选择模型和推理强度'),composer.querySelector('.model-picker')),
    command('/permissions',tr('Change approval mode','切换审批模式'),composer.querySelector('.permission-picker')),
    command('/settings',tr('Connection settings','连接设置'),panel.settings),
    {label:'/diff',hint:tr('Jump to the next proposed change','跳到下一处修改建议'),run:()=>{
     const cards=Array.from(log.querySelectorAll('.ai-edit')).filter(c=>!c.querySelector('.chat-reject')?.disabled);
     if(!cards.length){error.textContent=tr('No pending edits in this conversation.','本次对话没有待审阅的修改。');return}
     const next=cards.find(c=>c.getBoundingClientRect().top>log.getBoundingClientRect().top+4)||cards[0];
     log.scrollTop+=next.getBoundingClientRect().top-log.getBoundingClientRect().top;
     next.tabIndex=-1;next.focus({preventScroll:true});
    }},
    id==='codex'&&{label:'/review',hint:tr('Review current file','审阅当前文件'),run:()=>{
     if(!listSources().includes(S.activeTab)){error.textContent=tr('Open a source file first.','请先打开源文件。');return}
     attachments.add({label:S.activeTab,path:S.activeTab});
     if(!input.value.trim())input.value=tr('Review this file for LaTeX errors, inconsistent notation and broken references. Cite lines and suggest fixes.','请审阅此文件中的 LaTeX 错误、符号不一致和引用问题，标明行号并建议修改。');
     panel.resize();
    }}
   ].filter(Boolean);
   input.placeholder=tr('Ask ','询问 ')+name+tr('…  @ files  / commands','…  @ 文件  / 命令');
   const bench=workbench({id,p,d,make,tr,composer,attach,attachments,commands,controls,input,log,messages,clear,progress,stop,persist,preferences,checkProject,branch:branchFrom,error});
   promptPicker({composer,input,make,tr,commands,messages,paths:()=>toggle.checked?paths():listSources(),
    offerSource:attachments.offerSource,send,dialog:d});
   input.focus();
   if(recovered)persist();
   // Older clients could lose the history update after saving the document.
   // Recover only an exact whole-file match, never just a matching substring.
   async function recoverDecisions(){
    const checked=new Map();
    for(const msg of messages){
     if(!msg.edits?.length||!msg.sources)continue;
     const {expected}=appliedSnapshot(msg.edits,msg.sources);
     for(const edit of msg.edits){
      if((edit.proposalId&&!verifyOnRestore.has(edit))||edit.decision||!valid())continue;
      const {path,original,replacement}=edit,source=expected.get(path);
      if(typeof source!=='string'||typeof original!=='string'||(!original.trim()&&original!==source)||typeof replacement!=='string'||!listSources().includes(path))continue;
      const start=source.indexOf(original);
      if(start<0||start!==source.lastIndexOf(original))continue;
      const after=source.slice(0,start)+replacement.replace(/\r\n?/g,'\n')+source.slice(start+original.length);
      if(after===source)continue;
      if(!checked.has(path))checked.set(path,await readSource(path).catch(()=>null));
      if(!valid()||pending||edit.decision||checked.get(path)!==after)continue;
      edit.decision='applied';expected.set(path,after);
      receipts.add(receipt(messages.indexOf(msg),msg.edits.indexOf(edit),edit));
      paint();await persist();
     }
    }
   }
   recoverDecisions().catch(()=>{});
  }
 }
}
