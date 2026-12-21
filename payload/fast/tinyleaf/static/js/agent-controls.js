import {claudeAuto} from './claude-auto.js?v=2';
import {glyph} from './agent-workbench.js?v=s2';
// Review provider tool calls before releasing their wire response to the sandbox.
function args(input){
 if(typeof input!=='string')return input;
 try{return JSON.parse(input)}catch{return {}}
}
// Match a small read-only shell grammar. Never infer safety from a command prefix.
function projectPath(word){
 if(/^('[^']+'|"[^"]+")$/.test(word))word=word.slice(1,-1);
 if(word==='.'||word==='/tmp/project')return true;
 return word.replace(/^(?:\.\/|\/tmp\/project\/)/,'').replace(/\/$/,'')
  .split('/').every(part=>/^[\w][\w.-]*$/.test(part));
}
function readStage(stage,piped){
 const [tool,...words]=stage.trim().split(/[ \t]+/);
 if(tool==='pwd')return !piped&&!words.length;
 if(tool==='sed'){
  if(words.shift()!=='-n')return false;
  const script=words.shift()||'';
  const ranges=script.match(/^(['"])(.+)\1$/);
  if(!ranges&&script.includes(';'))return false;
  if(!(ranges?ranges[2]:script).split(';').every(s=>/^\d+(?:,\d+)?p$/.test(s)))return false;
 }else if(tool==='nl'){
  if(words[0]==='-ba')words.shift();
  else if(words[0]==='-b'&&words[1]==='a')words.splice(0,2);
 }else if(tool==='head'||tool==='tail'){
  if(words[0]==='-n'){words.shift();if(!/^\d+$/.test(words.shift()))return false}
  else if(/^-\d+$/.test(words[0]))words.shift();
 }else if(tool==='ls'||tool==='wc'||tool==='cat'){
  const flag=tool==='ls'?/^-[alh1]+$/:tool==='wc'?/^-[clmw]+$/:/^-n$/;
  if(flag.test(words[0]))words.shift();
 }else return false;
 if(words[0]==='--')words.shift();
 return (piped||tool==='ls'||words.length>0)&&words.every(projectPath);
}
function safeRead(r){
 if(!['exec_command','shell_command','Bash'].includes(r.name))return false;
 const a=args(r.input),cmd=r.name==='exec_command'?a?.cmd:a?.command;
 if(typeof cmd!=='string'||a.workdir||a.shell||a.run_in_background||
    (a.sandbox_permissions&&a.sandbox_permissions!=='use_default'))return false;
 let line=cmd.trim();
 const cd=line.match(/^cd[ \t]+([^\s;&]+)[ \t]*(?:&&|;|\n)/);
 if(cd){
  if(!projectPath(cd[1]))return false;
  line=line.slice(cd[0].length);
 }
 return line.split('&&').every(group=>group.split('|').every((stage,i)=>readStage(stage,i>0)));
}
export function reviewRequests(mode,requests,provider){
 if(mode==='full')return [];
 return requests.filter(r=>{
  if(mode==='auto'){
   if(provider==='claude'&&claudeAuto(r.name,args(r.input)))return false;
   if(provider!=='claude'&&safeRead(r))return false;
  }
  if(['auto','acceptEdits'].includes(mode)&&['Edit','Write','MultiEdit','NotebookEdit'].includes(r.name)){
   const path=args(r.input)?.file_path??args(r.input)?.notebook_path;
   if(typeof path!=='string')return true;
   const relative=path.replace(/^\/tmp\/project\//,'');
   return relative.split('/').some(x=>!x||x.startsWith('.'));
  }
  if(mode==='auto'&&r.name==='apply_patch'&&typeof r.input==='string'){
   const files=r.input.split('\n').filter(l=>l.startsWith('*** ')&&!/^\*\*\* (Begin|End) Patch$/.test(l));
   return !files.length||!files.every(l=>/^\*\*\* (Add|Update) File: [\w/-]+\.\w+$/.test(l));
  }
  return true;
 });
}

export function levels(id,model){
 const base=['default','low','medium','high'];
 if(id==='claude'){
  if(/(opus|sonnet)-4-6/.test(model))return [...base,'max'];
  if(/(opus-4-[78]|(sonnet|opus|haiku|fable)-5)/.test(model))return [...base,'xhigh','max'];
  if(/opus-4-5/.test(model))return base;
 }else{
  if(/^gpt-6/.test(model))return [...base,'xhigh','max','ultra'];
  if(/^gpt-5\.([2-9]|1-codex-max)/.test(model))return [...base,'xhigh'];
  if(/^(gpt-5|o[134])/.test(model))return base;
 }
 return ['default'];
}

export function agentControls({id,make,tr,composer,model,defaultModel,native,state,persist}){
 const claude=id==='claude';
 const modes=claude?[
  ['manual',tr('Manual','手动'),tr('Ask before edits and commands','编辑和执行命令前询问')],
  ['acceptEdits',tr('Accept edits','接受编辑'),tr('Allow project edits, ask before commands','允许副本内编辑，命令仍需审批')],
  ['plan',tr('Plan','计划'),tr('Read and plan only','仅读取文件并制定计划')],
  ['auto',tr('Auto','自动'),tr('Run project reads, edits and subagents automatically. Ask for other commands.','自动读取、编辑项目副本并调度子智能体，其他命令需审批')]
 ]:[
  ['manual',tr('Request approval','请求批准'),tr('Ask before commands and changes','执行命令及修改前询问')],
  ['auto',tr('Help me approve','帮我批准'),tr('Allow simple reads and patches, ask for the rest','允许简单读取与补丁，其他操作需审批')],
  ['full',tr('Full access · copy','完全访问 · 仅副本'),tr('Run without prompts in the isolated copy only','仅在隔离副本内免审批运行')]
 ];
 let mode=modes.find(m=>m[0]===state?.approval&&m[0]!=='full')||modes[0];
 let running=false,modeChange=new AbortController();
 // Plan changes the CLI sandbox at launch. Other modes are checked at each tool call.
 const fixed=m=>running&&(mode[0]==='plan'||m[0]==='plan');
 let effort=state?.effort||'default';
 const labels={default:tr('Default','默认'),low:tr('Low','低'),medium:tr('Medium','中'),high:tr('High','高'),xhigh:tr('Extra high','超高'),max:tr('Max','最高'),ultra:tr('Ultra','极高')};
 const row=make(composer,'div','','agent-settings');
 const trigger=make(row,'button','','permission-picker'),strength=make(row,'button','','model-picker');
 const menu=make(row,'div','','agent-menu');
 const panel=composer.closest('.code-pane');
 const pretty=value=>value.replace(/^claude-(opus|sonnet|haiku|fable)-(\d+)-(\d+)(?:-\d{8})?$/i,
  (_,family,major,minor)=>family[0].toUpperCase()+family.slice(1)+' '+major+'.'+minor)
  .replace(/^gpt-/,'GPT-').replace(/-(astra|codex|sol|mini|nano)/gi,(_,v)=>' '+v[0].toUpperCase()+v.slice(1));
 function close(){menu.hidden=true;trigger.ariaExpanded=strength.ariaExpanded='false'}
 function caption(){
  strength.textContent=pretty(model.value)+' '+labels[effort];
  if(levels(id,model.value).length===1)strength.textContent=pretty(model.value);
  strength.title=strength.textContent+' · '+tr('Model and effort','模型和推理强度')+(claude?'':' (Ctrl+Shift+M)');
 }
 function refresh(){
  close();
  if(!native())mode=modes[0];
  if(!levels(id,model.value).includes(effort))effort='default';
  trigger.hidden=!native();
  trigger.textContent=mode[1];glyph(trigger,mode[0]);
  trigger.title=mode[2]+(claude?' · Shift+Tab':'');
  trigger.dataset.mode=mode[0];
  caption();
 }
 async function choose(next){
  if(fixed(next)||next===mode){close();return}
  if(next[0]==='full'&&!await everConfirm(tr('Allow all commands in this temporary copy? Network and other projects stay blocked. Applying changes still requires review.','允许在临时副本中执行所有命令？网络与其他项目仍不可访问，写回仍需审阅。'),tr('Allow','允许'),{danger:true}))return;
  mode=next;
  modeChange.abort();
  modeChange=new AbortController();
  refresh();persist();trigger.focus();
 }
 function description(value){
  if(/opus/.test(value))return tr('Complex work and everyday tasks','适合复杂工作和日常任务');
  if(/sonnet/.test(value))return tr('Efficient for everyday tasks','高效处理常规任务');
  if(/haiku/.test(value))return tr('Quick answers','快速回答');
  if(/fable/.test(value))return tr('Challenging tasks','适合高难度任务');
  return '';
 }
 function option(parent,label,desc,selected,fn){
  const b=make(parent,'button');b.ariaPressed=String(selected);
  make(b,'span',label);if(desc)make(b,'small',desc);
  b.onclick=fn;
  return b;
 }
 function slider(parent=menu){
  const values=levels(id,model.value).slice(1);
  if(!values.length)return;
  const scale=make(parent,'div','','effort-scale');
  if(claude)glyph(scale,'effort');
  const label=make(scale,'strong');
  if(!claude&&parent===menu){
   const link=make(scale,'button',pretty(model.value)+' ›','model-link');
   link.onclick=()=>show(strength,true);
  }
  const track=make(scale,'div','','effort-track');
  const range=make(track,'input');range.type='range';range.min=0;range.max=values.length-1;
  range.ariaLabel=tr('Reasoning effort','推理强度');
  for(const level of values)make(track,'i').title=labels[level];
  function draw(){
   const pos=values.indexOf(effort);
   range.value=Math.max(pos,0);
   range.setAttribute('aria-valuetext',labels[effort]);
   track.classList.toggle('unset',pos<0);
   track.style.setProperty('--progress',100*Math.max(pos,0)/(values.length-1)+'%');
   label.textContent=claude?tr('Effort','推理强度')+' ('+labels[effort]+')':labels[effort];
   caption();
  }
  range.oninput=()=>{effort=values[Number(range.value)];draw()};
  range.onchange=persist;
  range.onclick=()=>{if(effort==='default'){range.oninput();persist()}};
  const reset=make(scale,'button','↺','reset-effort');
  reset.title=reset.ariaLabel=tr('Use model default effort','恢复模型默认推理强度');
  reset.onclick=()=>{effort='default';draw();persist()};
  draw();
 }
 function show(button,list=false){
  if(running&&button!==trigger)return;
  const hide=button.ariaExpanded==='true'&&!list;
  close();if(hide)return;
  const permissions=button===trigger;
  const models=!permissions&&(claude||list||levels(id,model.value).length===1);
  menu.className='agent-menu '+(permissions?'permissions':models?'models':'effort');
  menu.replaceChildren();menu.hidden=false;button.ariaExpanded='true';
  if(permissions){
   const heading=make(menu,'small',claude?tr('Mode','模式'):tr('How should Codex actions be approved?','应如何批准 Codex 操作？'),'ide-mode-title');
   if(claude){make(heading,'kbd','⇧');make(heading,'kbd','Tab');make(heading,'span',tr('to switch','切换'))}
   for(const m of modes){
    const item=option(menu,m[1],m[2],m===mode,()=>choose(m));
    glyph(item,m[0]);item.dataset.mode=m[0];
    item.disabled=fixed(m);
    if(item.disabled)item.title=tr('Change Plan mode between turns','请在两轮对话之间切换计划模式');
   }
   make(menu,'small',tr('Temporary copy only. Applying changes requires review.','仅限临时副本，写回项目需审阅。'));
  }else if(models){
   make(menu,'small',tr('Select a model','选择模型'));
   const choices=make(menu,'div','','model-choices');
   const select=value=>{model.value=value;model.dispatchEvent(new Event('change'));strength.focus()};
   const ids=Array.from(model.options,o=>o.value);
   if(claude&&ids.includes(defaultModel))option(choices,tr('Default','默认模型'),pretty(defaultModel),false,()=>select(defaultModel));
   for(const value of ids){
    const b=option(choices,pretty(value),description(value),model.value===value,()=>select(value));
    b.title=value;
   }
   const current=choices.querySelector('[aria-pressed=true]');
   if(current&&current.offsetTop+current.offsetHeight>choices.clientHeight)choices.scrollTop=current.offsetTop-choices.clientHeight/2;
  }
  if(!running&&(claude||!models&&!permissions))slider();
  menu.querySelector(permissions||models?'[aria-pressed=true]':'input')?.focus({preventScroll:true});
 }
 trigger.onclick=()=>show(trigger);strength.onclick=()=>show(strength);
 const outside=e=>{if(!row.contains(e.target))close()};
 panel.addEventListener('pointerdown',outside,true);
 panel.addEventListener('focusin',outside,true);
 panel.addEventListener('keydown',e=>{
  if(running||e.isComposing)return;
  if(!claude&&e.ctrlKey&&e.shiftKey&&e.code==='KeyM')show(strength);
  else if(claude&&native()&&e.shiftKey&&e.key==='Tab'&&e.target.tagName==='TEXTAREA'){
   choose(modes[(modes.indexOf(mode)+1)%modes.length]);e.target.focus();
  }else return;
  e.preventDefault();e.stopPropagation();
 });
 refresh();
 return {refresh,slider,models:()=>show(strength,true),caption:()=>pretty(model.value),lock(value){close();running=value;strength.disabled=value},
  get modeSignal(){return modeChange.signal},get values(){return {approval:mode[0],effort}}};
}
