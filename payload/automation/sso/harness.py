"""Session-bound, disposable official CLI runs. No provider credentials here."""
import asyncio, json, re, secrets, time
from pathlib import Path
from tinyleaf._vendor.httpserver import JSONResponse

HERE=Path(__file__).resolve().parent
jobs={}

def command(name):
    if name not in ('claude','codex'):raise ValueError()
    args=['/usr/bin/bwrap','--unshare-all','--die-with-parent','--new-session',
          '--setenv','PATH','/opt/bin:/opt/texlive/2026/bin/x86_64-linux:/usr/bin:/bin','--setenv','HOME','/home/researcher',
          '--setenv','LANG','C.UTF-8','--proc','/proc','--dev','/dev','--tmpfs','/tmp','--dir','/var/tmp']
    for p in ('/usr/bin','/usr/share','/usr/lib','/usr/lib64','/etc/ld.so.cache','/etc/alternatives','/etc/fonts','/etc/texmf','/var/lib/texmf'):
        if Path(p).exists():args.extend(['--ro-bind',p,p])
    tex=HERE.parents[1]/'tex2026'/'2026'
    if (tex/'.verified').is_file():
        args.extend(['--ro-bind',str(tex),'/opt/texlive/2026'])
    for p in ('bin','lib','lib64'):args.extend(['--symlink','usr/'+p,'/'+p])
    for p in (name,'rg'):args.extend(['--ro-bind',str(HERE/'runtimes'/p),'/opt/bin/'+p])
    return args+['--ro-bind',str(HERE/'harness_worker.py'),'/runner.py','--chdir','/tmp','--','/usr/bin/python3','-IS','/runner.py']

def validate(d):
    modes=('manual','acceptEdits','auto','plan') if d['id']=='claude' else ('manual','auto','full')
    levels=('default','low','medium','high','xhigh','max') if d['id']=='claude' else ('default','low','medium','high','xhigh','max','ultra')
    if d.get('approval','manual') not in modes or d.get('effort','default') not in levels:raise ValueError()
    files=d['files']
    if not isinstance(files,dict) or not 0<len(files)<=200:raise ValueError()
    for p,t in files.items():
        if (not re.fullmatch(r'[^\\\x00-\x1f]{1,500}\.(tex|bib|cls|sty|ltx|bst|md|txt)',p,re.I)
            or any(not x or x.startswith('.') for x in p.split('/')) or not isinstance(t,str)):raise ValueError()
    if (d['id'] not in ('claude','codex') or not re.fullmatch('[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}',d['model'])
        or not isinstance(d['prompt'],str) or len(d['prompt'])>180000
        or sum(len(t.encode()) for t in files.values())>3000000):raise ValueError()

class Job:
    def __init__(self,uid,sid):
        self.uid,self.sid,self.key=uid,sid,secrets.token_hex(20)
        self.proc=self.timer=self.watch=None
        self.deadline=time.monotonic()+600
        self.reading=self.waiting=False
        self.inflight=set()

    def monitor(self,permitted):
        try:
            if not permitted(*self.project):
                self.stop()
                return
        except Exception:
            self.stop()
            return
        self.watch=asyncio.get_running_loop().call_later(5,self.monitor,permitted)

    def stop(self):
        if self.watch:self.watch.cancel()
        if jobs.get(self.uid) is self:jobs.pop(self.uid)
        if self.timer:self.timer.cancel()
        if self.proc:self.proc.stdin.close()
        if self.proc and self.proc.returncode is None:
            try:self.proc.kill()
            except ProcessLookupError:pass

    async def step(self,d):
        self.reading=True
        try:
            if not self.proc:
                self.proc=await asyncio.create_subprocess_exec(*command(d['id']),env={},limit=8000000,
                    stdin=-1,stdout=-1,stderr=asyncio.subprocess.DEVNULL)
                if jobs.get(self.uid) is not self:raise ValueError()
                packet={k:d[k] for k in ("files","id","model","prompt","op","effort","approval") if k in d}
                packet['parallel']=d.get('parallel') is True
            elif self.inflight and 'reply' in d:
                key=d.get('requestId')
                if type(key) is not int or key not in self.inflight:raise ValueError()
                reply=d['reply']
                if not isinstance(reply,str) or len(reply)>4000000:raise ValueError()
                self.inflight.remove(key)
                packet={'requestId':key,'reply':reply}
            elif self.waiting:
                if not isinstance(d.get('reply'),str) or len(d['reply'])>4000000:raise ValueError()
                packet={'reply':d['reply']}
            else:packet=None
            if self.timer:self.timer.cancel()
            self.timer=asyncio.get_running_loop().call_later(min(150,self.deadline-time.monotonic()),self.stop)
            if packet:
                self.proc.stdin.write(json.dumps(packet,ensure_ascii=False).encode()+b'\n')
                await self.proc.stdin.drain()
                if packet.get("op")=="start":return {"type":"progress","message":""}
            self.waiting=False
            try:line=await asyncio.wait_for(self.proc.stdout.readline(),0.4 if self.inflight else 8)
            except asyncio.TimeoutError:return {'type':'progress','message':''}
            event=json.loads(line)
            if event['type']=='model':
                if 'requestId' in event:
                    self.inflight.add(event['requestId'])
                else:self.waiting=True
            elif event['type']!='progress':self.stop()
            return event
        except BaseException:
            self.stop()
            raise
        finally:self.reading=False

async def handle(req,me,sid,permitted):
    def response(data,status=200):
        return JSONResponse(data,status_code=status,headers={'Cache-Control':'no-store'})
    uid=me['id']
    if req.headers.get('x-workspace-id')!=str(uid):return response({},403)
    job=jobs.get(uid)
    try:
        d=req.json()
        if not isinstance(d,dict):return response({},400)
        project=(d.get('project'),d.get('projectId'))
        if d['op']=='start':
            validate(d)
            if not permitted(*project):return response({},403)
            if job or len(jobs)>=3:return response({},409)
            job=jobs[uid]=Job(uid,sid)
            job.project=project
            job.monitor(permitted)
            if jobs.get(uid) is not job:return response({},403)
        elif not job or job.sid!=sid or d.get('job')!=job.key:return response({},404)
        elif d['op']=='stop':
            job.stop()
            return response({})
        elif d['op']!='next' or job.reading:return response({},409)
        elif project!=job.project:return response({},403)
        elif not permitted(*project):
            job.stop()
            return response({},403)
        event=await job.step(d)
        if not permitted(*project):
            job.stop()
            return response({},403)
        return response(dict(event,job=job.key))
    except (KeyError,TypeError,ValueError,OSError,IndexError):return response({},400)
