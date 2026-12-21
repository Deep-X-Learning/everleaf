"""Executed only inside a fresh network and filesystem namespace."""
import itertools, queue, http.server, json, os, resource, subprocess, sys, threading
from pathlib import Path

cpus=sorted(os.sched_getaffinity(0))
os.sched_setaffinity(0,cpus[:2])
resource.setrlimit(resource.RLIMIT_CORE,(0,0))
resource.setrlimit(resource.RLIMIT_FSIZE,(16777216,)*2)
resource.setrlimit(resource.RLIMIT_CPU,(120,)*2)
resource.setrlimit(resource.RLIMIT_NOFILE,(512,)*2)
resource.setrlimit(resource.RLIMIT_NPROC,(512,)*2)
data=json.loads(sys.stdin.readline())
claude=data['id']=='claude'
root=Path('/tmp/project')
root.mkdir()
os.chdir(root)
Path('/home/researcher').mkdir(parents=True)
for path,text in data['files'].items():
    Path(path).parent.mkdir(parents=True,exist_ok=True)
    Path(path).write_text(text)
lock=threading.RLock()

def emit(kind,**fields):
    with lock:
        print(json.dumps(dict(type=kind,**fields),ensure_ascii=False),flush=True)

# Only the dispatcher reads stdin. Each HTTP thread gets its own reply.
parallel=data.get('parallel',False)
slots=threading.BoundedSemaphore(3)
sequence=itertools.count(1)
inflight={}

def dispatch():
    for line in sys.stdin:
        packet=json.loads(line)
        with lock:
            inflight.pop(packet['requestId']).put(packet['reply'])

if parallel:
    threading.Thread(target=dispatch,daemon=True).start()

class Relay(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        if self.path.split('?')[0]!=('/v1/messages' if claude else '/v1/responses'):
            return self.send_error(404)
        n=int(self.headers.get('Content-Length','0'))
        if not 0<n<=4000000:return self.send_error(413)
        payload=json.loads(self.rfile.read(n))
        beta=self.headers.get('anthropic-beta','')
        if parallel:
            with slots:
                replies=queue.Queue()
                with lock:
                    key=next(sequence)
                    inflight[key]=replies
                    emit('model',requestId=key,payload=payload,beta=beta)
                raw=replies.get().encode()
        else:
            with lock:
                emit('model',payload=payload,beta=beta)
                raw=json.loads(sys.stdin.readline())['reply'].encode()
        self.send_response(200)
        self.send_header('Content-Type','text/event-stream' if payload.get('stream') else 'application/json')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

http=http.server.ThreadingHTTPServer(('127.0.0.1',0),Relay)
threading.Thread(target=http.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(http.server_port)
model=data['model']
effort=data.get('effort','default')
plan=data.get('approval')=='plan'
os.environ.update(USER='researcher',SHELL='/bin/bash',RAYON_NUM_THREADS='2',TOKIO_WORKER_THREADS='2')
if claude:
    os.environ.update(ANTHROPIC_BASE_URL=base,ANTHROPIC_API_KEY='local-relay',
                      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC='1',DISABLE_AUTOUPDATER='1')
    cmd=['claude','-p','--verbose','--output-format','stream-json','--model',model,
         '--permission-mode','plan' if plan else 'acceptEdits']
    # Browser reviews tool calls before releasing the response to the CLI.
    if plan:cmd+=['--tools','Read,Glob,Grep']
    else:cmd+=['--allowedTools','Bash,Read,Write,Edit,Glob,Grep,Agent']
    if effort!='default':cmd+=['--effort',effort]
else:
    os.environ['EVERLEAF_PROXY']='local-relay'
    provider='model_providers.everleaf={name="Everleaf",base_url="'+base+'/v1",wire_api="responses",env_key="EVERLEAF_PROXY",supports_websockets=false,request_max_retries=0,stream_max_retries=0}'
    cmd=['codex','exec','--json','--skip-git-repo-check','--ephemeral','--model',model,
         '--sandbox','danger-full-access','-c','approval_policy="never"','-c','web_search="disabled"','-c','model_provider="everleaf"','-c',provider,'-']
    if effort!='default':cmd[-1:-1]=['-c','model_reasoning_effort='+json.dumps(effort)]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
proc.stdin.write(data['prompt'])
proc.stdin.close()
answer=''
tools={}
background=set()
task_keys={}
context_tokens=0
for line in proc.stdout:
    try:event=json.loads(line)
    except ValueError:continue
    kind=event.get('type')
    if kind=='system':
        if event.get('subtype')=='compact_boundary' and not event.get('parent_tool_use_id'):
            emit('progress',step=dict(kind='compact'))
        task_id=event.get('task_id')
        key=event.get('tool_use_id') or task_keys.get(task_id)
        if task_id and key:task_keys[task_id]=key
        if event.get('subtype')=='task_started' and event.get('is_backgrounded') and key:
            background.add(key)
        if key in background and event.get('status') in ('completed','failed','stopped'):
            background.remove(key)
            name=tools.pop(key,None)
            if name in ('Agent','Task','Bash'):
                emit('progress',step=dict(kind='result',id=key,name=name,
                     failed=event['status']!='completed',output=str(event.get('summary') or event['status'])[:4000]))
    item=event.get('item') or {}
    if kind=='assistant':
        if not event.get('parent_tool_use_id'):
            usage=event['message'].get('usage') or {}
            context_tokens=sum(usage.get(k) or 0 for k in ('input_tokens','cache_read_input_tokens','cache_creation_input_tokens'))
        for part in event['message']['content']:
            if part['type']=='tool_use':
                args=part['input']
                value=str(args.get('command') or args.get('file_path') or args.get('pattern') or args.get('prompt') or '')[:2000]
                tools[part['id']]=part['name']
                detached=part['name'] in ('Agent','Task','Bash') and args.get('run_in_background') is True
                if detached:background.add(part['id'])
                emit('progress',message=(part['name']+' '+value)[:500],
                     step=dict(id=part['id'],contextTokens=context_tokens,background=detached,name=part['name'],input=value,description=str(args.get('description') or '')[:200]))
    if kind=='user':
        for part in (event.get('message') or {}).get('content') or []:
            if not isinstance(part,dict) or part.get('type')!='tool_result':continue
            key=part.get('tool_use_id')
            if key in background and not part.get('is_error'):continue
            background.discard(key)
            name=tools.pop(key,None)
            if name not in ('Bash','Agent','Task'):continue
            output=part.get('content') or ''
            if isinstance(output,list):
                output='\n'.join(x.get('text','') for x in output if isinstance(x,dict))
            emit('progress',step=dict(kind='result',id=key,name=name,failed=bool(part.get('is_error')),output=str(output)[:4000]))
    if kind=='result' and not event.get('is_error'):answer=event.get('result')
    if kind=='item.started':
        emit('progress',message=str(item.get('command') or item.get('type'))[:500])
    if kind=='item.completed' and item.get('type')=='collab_tool_call':
        emit('progress',message=(str(item.get('tool'))+' · '+str(item.get('status')))[:500])
    if kind=='item.completed' and item.get('type')=='agent_message':answer=item['text']
if proc.wait() or not answer:
    emit('error',message='runtime')
    sys.exit()
changes={}
size=0
for path in (() if plan else root.rglob('*')):
    rel=str(path.relative_to(root))
    if any(p.startswith('.') for p in path.relative_to(root).parts):continue
    if path.suffix.lower() not in ('.tex','.bib','.cls','.sty','.ltx','.bst','.md','.txt'):continue
    if path.is_symlink() or not path.is_file() or path.stat().st_size>3000000:continue
    try:text=path.read_text()
    except (UnicodeError,OSError):continue
    if data['files'].get(rel)!=text:
        size+=len(text.encode())
        if size>3000000:raise ValueError()
        changes[rel]=text
emit('done',content=answer,changes=changes,removed=[] if plan else [p for p in data['files'] if not Path(p).exists()])
