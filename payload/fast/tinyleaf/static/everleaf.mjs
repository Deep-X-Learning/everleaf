// Everleaf local connector. Run with Node.js 22+ in a terminal with your CLI on PATH.
// Only this site and this random session key can initiate a request.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {existsSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,delimiter,isAbsolute} from 'node:path'

const origin='https://papers.example.org'
const port=43187, host='127.0.0.1'
const token=randomBytes(24).toString('hex')
const windows=process.platform==='win32'
const providers={
 codex:{
  auth:['login','status'],
  args:['exec','--ignore-user-config','--no-subagents','--skip-git-repo-check','--ephemeral','--sandbox','read-only',
   '--disable','shell_tool','--disable','unified_exec','--disable','apps','--disable','plugins','--disable','hooks',
   '-c','web_search="disabled"']
 },
 claude:{
  auth:['auth','status','--json'],
  args:['-p','--restricted','--tools','','--disable-slash-commands','--no-session-persistence','--strict-mcp-config','--output-format','text']
 }
}
function executable(id){
 for(const dir of (process.env.PATH||'').split(delimiter)){
  if(!isAbsolute(dir))continue
  const bin=join(dir,id+(windows?'.exe':''))
  if(existsSync(bin))return [bin]
  if(windows){
   // Do not pass prompts or options through cmd.exe / npm shims.
   const pkg=join(dir,'node_modules',id==='codex'?'@openai/codex/bin/codex.js':'@anthropic-ai/claude-code/bin/claude.exe')
   if(existsSync(pkg))return id==='codex'?[process.execPath,pkg]:[pkg]
  }
 }
 throw Error('missing')
}
let active
function run(id,args,input,signal){
 const [bin,...prefix]=executable(id)
 const cwd=mkdtempSync(join(tmpdir(),'everleaf-'))
 return new Promise((resolve,reject)=>{
  const child=spawn(bin,[...prefix,...args],{cwd,shell:false,windowsHide:true,detached:!windows})
  let out='',failed
  function stop(){
   if(child.pid){
    try{
     if(windows)spawn(join(process.env.SystemRoot,'System32','taskkill.exe'),['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>child.kill())
     else process.kill(-child.pid,'SIGKILL')
    }catch{child.kill()}
   }
  }
  active=stop
  const timer=setTimeout(()=>{failed='timeout';stop()},input?180000:12000)
  signal.addEventListener('abort',stop,{once:true})
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',chunk=>{out+=chunk;if(out.length>500000){failed='limit';stop()}})
  child.stderr.resume()
  child.stdin.on('error',()=>{})
  child.stdin.end(input)
  child.on('error',()=>{failed='missing'})
  child.on('close',code=>{
   clearTimeout(timer)
   signal.removeEventListener('abort',stop)
   active=null
   if(failed||code!==0||!out.trim()&&input)reject(Error(failed||'cli'))
   else resolve(out.trim())
  })
 }).finally(()=>rmSync(cwd,{recursive:true,force:true,maxRetries:2}))
}

let busy=false
const server=createServer(async(req,res)=>{
 if(req.headers.origin!==origin||req.headers.host!==host+':'+port||req.url!=='/v1'){
  res.writeHead(403).end();return
 }
 function send(status,body){
  res.writeHead(status,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type, Authorization',
   'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Private-Network':'true',
   'Cache-Control':'no-store','Content-Type':'application/json'}).end(JSON.stringify(body))
 }
 if(req.method==='OPTIONS')return send(204,{})
 if(req.method!=='POST'||req.headers.authorization!=='Bearer '+token)return send(403,{error:'pair'})
 if(busy)return send(409,{error:'busy'})
 const controller=new AbortController()
 res.on('close',()=>controller.abort())
 busy=true
 try{
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){
   raw+=chunk
   if(raw.length>400000)return send(413,{error:'limit'})
  }
  const {id,op,model='',prompt}=JSON.parse(raw)
  if(!['codex','claude'].includes(id)||typeof model!=='string'||!/^([a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99})?$/.test(model))return send(400,{error:'invalid'})
  const cli=providers[id]
  if(op==='status'){
   const version=await run(id,['--version'],'',controller.signal)
   if(controller.signal.aborted)return
   const auth=await run(id,cli.auth,'',controller.signal).catch(()=>null)
   return send(200,{version:version.match(/\d+\.\d+\.\d+/)?.[0]||'',signedIn:auth!==null&&(id==='codex'||JSON.parse(auth).loggedIn===true)})
  }
  if(op!=='chat'||typeof prompt!=='string'||!prompt.trim()||prompt.length>100000)return send(400,{error:'invalid'})
  const args=[...cli.args]
  if(model)args.push('--model',model)
  if(id==='codex')args.push('-')
  const reply=await run(id,args,prompt,controller.signal)
  send(200,{reply})
 }catch(e){
  send(400,{error:['missing','timeout','limit','cli'].includes(e.message)?e.message:'invalid'})
 }finally{busy=false}
})
server.on('error',()=>{console.error('Cannot start connector. Check if port '+port+' is in use.');process.exitCode=1})
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{active?.();server.close();server.closeAllConnections()})
server.listen(port,host,()=>{
 console.log('Everleaf • '+origin+' • Integrations\nPairing code: '+token+'\nKeep this terminal open. Do not share this code. Press Ctrl+C to stop.')
})
