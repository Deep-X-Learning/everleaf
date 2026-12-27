import {workspaceFetch} from './workspace-request.js?v=1';
import {uploadPane} from './upload-pane.js?v=auto4'

const icons = [
 'M6 2h8l5 5v15H4V2zm7 1v6h6M8 13h8M8 17h6',
 'M12 16V3m-6 6 6-6 6 6M4 16v5h16v-5',
 'M2 19V5h7l2 2h10v3M2 19l3-9h18l-3 9z',
 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2v5H8v5h7v5h5'
]
function external(url,signal,tr){
  return new Promise((resolve,reject)=>{
    const worker=new Worker('/static/js/url-import.js?v=copy25')
    const finish=value=>{
      clearTimeout(timer)
      worker.terminate()
      signal.removeEventListener('abort',abort)
      if(value instanceof Blob)resolve(value)
      else reject(Error(value==='size'?tr('File exceeds 25 MB.','文件超过 25 MB。'):
        tr('Use a direct HTTPS link that allows cross-origin downloads.','请使用允许跨域下载的 HTTPS 直链。')))
    }
    const abort=()=>finish(null)
    const timer=setTimeout(abort,30000)
    signal.addEventListener('abort',abort)
    worker.onerror=abort
    worker.onmessage=e=>finish(e.data)
    worker.postMessage(url)
  })
}

// Source files and generated outputs share this endpoint. Never commit a
// partial range or buffer an entire large output before enforcing the limit.
async function copyFile(url,signal,tr){
  const response=await workspaceFetch(url,{
    signal:AbortSignal.any([signal,AbortSignal.timeout(120000)]),cache:'no-store',redirect:'error'
  })
  const limit=25*1024*1024
  const tooLarge=()=>Error(tr('File exceeds 25 MiB','文件超过 25 MiB'))
  const reader=response.body?.getReader()
  try{
    if(response.status!==200||!reader||response.headers.has('content-range'))
      throw Error(tr('Unable to read the complete file. Please retry.','未能读取完整文件，请重试。'))
    if(Number(response.headers.get('content-length'))>limit&&!response.headers.has('content-encoding'))throw tooLarge()
    const parts=[]
    let size=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)return new Blob(parts)
      size+=value.byteLength
      if(size>limit)throw tooLarge()
      parts.push(value)
    }
  }finally{reader?.cancel().catch(()=>{})}
}

export function fileDialog({tr,upload,dir,showModal,closeModal,projects,api,isArtifact,send}){
  const controller=new AbortController()
  const {signal}=controller
  const by=id=>document.getElementById(id)
  showModal(tr('Add files','添加文件'),`
    <div class="af-layout"><nav></nav><div class="af-content">
      <section><label>${tr('File Name','文件名')}<input id="inp-newfile" value="name.tex"></label>
        <div>${tr('You can also create files such as <code>.bib</code> for references and <code>.md</code> for notes.','你还可以创建 <code>.bib</code> 参考文献文件和 <code>.md</code> 笔记文件。')}</div></section>
      <section hidden></section>
      <section hidden>
        <label>${tr('Select a Project','选择项目')}<select id="af-project"></select></label>
        <label>${tr('Select a File','选择文件')}<select disabled id="af-file"></select></label>
        <div id="af-switch">${tr('or','或')} <button></button></div>
        <label>${tr('File Name In This Project','当前项目中的文件名')}<input id="af-copy" placeholder="example.tex"></label>
      </section>
      <section hidden>
        <label>${tr('URL to fetch the file from','文件来源网址')}<input type="url" id="af-url" placeholder="https://example.com/my-file.png"></label>
        <label>${tr('File Name In This Project','当前项目中的文件名')}<input id="af-name" placeholder="my_file"></label>
      </section>
      <div role="alert" id="af-error"></div>
    </div></div>`,[
      {label:tr('Cancel','取消'),action:closeModal},
      {label:tr('Create','创建'),primary:true,action:create}
    ])
  const layout=document.querySelector('.af-layout'),nav=layout.querySelector('nav')
  const panels=layout.querySelectorAll('section'),submit=by('modal-actions').querySelector('.primary')
  const project=by('af-project'),file=by('af-file'),url=by('af-url'),name=by('af-name'),copy=by('af-copy')
  const input=by('inp-newfile'),toggle=by('af-switch').querySelector('button')
  const alert=by('af-error')
  const error=msg=>{if(!signal.aborted)alert.textContent=msg}
  const cleanup=uploadPane(panels[1],tr,save,error,closeModal)
  let mode,outputs=false,paths=[],loaded=false,busy=false
  const root=()=>'/api/projects/'+encodeURIComponent(project.value)
  function validURL(){
    try{
      const u=new URL(url.value)
      if(u.protocol==='https:'&&!u.username&&!u.password)return u
    }catch{}
  }
  function target(){return [input,null,copy,name][mode]?.value.trim()}
  function update(){
    submit.disabled=busy||!target()||/^[.]|[\\/]/.test(target())||
      (mode===2&&!file.value)||(mode===3&&!validURL())
  }
  function list(){
    toggle.textContent=outputs?tr('select from project files','从项目文件中选择'):tr('select from output files','从输出文件中选择')
    file.replaceChildren(new Option(tr('- Please Select a File','- 请选择文件'),''))
    for(const entry of paths)if(entry.output===outputs)file.add(new Option(entry.path,entry.path))
    file.disabled=file.options.length===1
    copy.value=''
    update()
  }
  toggle.onclick=()=>{outputs=!outputs;list()}
  let listing=0,sourceRead
  project.onchange=async()=>{
    const ticket=++listing,id=project.value
    sourceRead?.abort()
    paths=[];list();error('')
    if(!id)return
    try{
      sourceRead=new AbortController()
      const readSignal=AbortSignal.any([signal,sourceRead.signal,AbortSignal.timeout(30000)])
      const [tree,config]=await Promise.all([api('GET',root()+'/files',null,readSignal),api('GET',root()+'/config',null,readSignal)])
      if(signal.aborted||ticket!==listing)return
      const pdf=(config.main_file||'main.tex').replace(/\.tex$/i,'.pdf')
      function visit(nodes){
        for(const node of nodes){
          if(node.name.startsWith('.'))continue
          if(node.children)visit(node.children)
          else paths.push({path:node.path,output:isArtifact(node.path)||node.path===pdf||node.path.startsWith('build/')})
        }
      }
      visit(tree);list()
    }catch(e){if(!signal.aborted&&ticket===listing){project.value='';if(mode===2)error(e.message)}}
  }
  file.onchange=()=>{copy.value=file.value.split('/').pop();update()}
  let previous=''
  url.oninput=()=>{
    let suggested=validURL()?.pathname.split('/').pop()||''
    try{suggested=decodeURIComponent(suggested)}catch{}
    if(!name.value||name.value===previous)name.value=suggested
    previous=suggested
  }
  layout.oninput=()=>{error('');update()}
  layout.onkeydown=e=>{
    if(e.target.tagName==='INPUT'&&e.key==='Enter'&&!e.isComposing&&mode!==1){
      e.preventDefault();submit.click()
    }
  }
  async function change(i){
    mode=i
    panels.forEach((p,j)=>{p.hidden=i!==j;nav.children[j].setAttribute('aria-pressed',String(j===i))})
    submit.hidden=i===1
    error('');update()
    if(i===0){input.focus();input.setSelectionRange(0,input.value.lastIndexOf('.')>0?input.value.lastIndexOf('.'):input.value.length)}
    if(i===2&&!loaded){
      loaded=true
      project.replaceChildren(new Option(tr('- Please Select a Project','- 请选择项目'),''))
      list()
      try{for(const p of await projects(signal))project.add(new Option(p.title,p.name))}
      catch(e){loaded=false;if(!signal.aborted&&mode===2)error(e.message)}
    }
    if(i===3)url.focus()
  }
  async function save(entries){
    if(busy||signal.aborted)return
    busy=true;nav.inert=true;layout.inert=!entries;update();error('')
    try{
      const data=entries||[{path:target(),file:new Blob()}]
      if(!entries&&mode===3)data[0].file=await external(url.value,signal,tr)
      if(!entries&&mode===2){
        const path=file.value.split('/').map(encodeURIComponent).join('/')
        data[0].file=await copyFile(root()+'/output/'+path,signal,tr)
      }
      if(signal.aborted)return
      await send(data,signal,!entries)
      if(!signal.aborted)closeModal()
    }catch(e){if(!signal.aborted)error(e.message)}
    finally{if(!signal.aborted){busy=false;nav.inert=false;layout.inert=false;update()}}
  }
  function create(){return save()}
  ;[tr('New file','新建文件'),tr('Upload','上传'),tr('From another project','从其他项目导入'),tr('From external URL','从外部网址导入')].forEach((label,i)=>{
    const button=document.createElement('button')
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>`
    button.append(label)
    button.onclick=()=>change(i)
    nav.append(button)
  })
  if(dir)by('modal-title').append(' · '+dir+'/')
  change(upload?1:0)
  return ()=>{controller.abort();cleanup();layout.remove()}
}
