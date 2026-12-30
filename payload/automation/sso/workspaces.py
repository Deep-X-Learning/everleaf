"""Isolated approved workspaces. Never forward credentials into a worker."""
import asyncio
import os, stat
import sys
import time
from pathlib import Path
from urllib.parse import quote

import aiohttp
from yarl import URL
from tinyleaf import server
from tinyleaf._vendor.httpserver import JSONResponse,StreamingResponse

HERE=Path(__file__).resolve().parent
workers={}
lock=asyncio.Lock()

async def stop(uid):
    entry=workers.pop(uid,None)
    if entry:
        proc=entry[0]
        if proc.returncode is None:
            try:proc.terminate()
            except ProcessLookupError:pass
        try:await asyncio.wait_for(proc.wait(),4)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()


async def reap(uid,proc):
    while uid in workers and workers[uid][0] is proc:
        await asyncio.sleep(60)
        async with lock:
            entry=workers.get(uid)
            if entry and entry[0] is proc and time.monotonic()-entry[1]>1800:
                await stop(uid)


def hidden_paths(root):
    # Bind only this project. Hide local editor settings, VCS metadata and secrets.
    hidden=[]
    def check_error(exc):raise exc
    for parent,dirs,files in os.walk(root,onerror=check_error):
        for name in dirs+files:
            p=Path(parent)/name
            st=p.lstat()
            directory=stat.S_ISDIR(st.st_mode)
            if not directory and (not stat.S_ISREG(st.st_mode) or st.st_nlink!=1):
                raise ValueError('Unsafe project entry')
            if name.startswith('.') and p!=root/'.tinyleaf.json':
                if directory:dirs.remove(name)
                hidden.append((str(p.relative_to(root)),directory))
    return hidden

async def get_worker(base,uid,mount=None):
    async with lock:
        uid=int(uid)
        directory=base/'members'/str(uid)
        path=directory/'ipc/editor.sock'
        if uid in workers and workers[uid][0].returncode is None:
            workers[uid][1]=time.monotonic()
            return path
        for sub in ('data/config/vendor','ipc'):
            (directory/sub).mkdir(parents=True,exist_ok=True,mode=0o700)
        path.unlink(missing_ok=True)
        args=['/usr/bin/bwrap','--unshare-all','--die-with-parent','--new-session',
              '--setenv','PATH','/usr/bin:/bin','--setenv','HOME','/work',
              '--setenv','LANG','C.UTF-8','--setenv','PYTHONPATH','/app',
              '--proc','/proc','--dev','/dev','--tmpfs','/tmp','--dir','/var/tmp']
        for p in ('/usr/bin','/usr/share','/usr/lib','/usr/lib64','/usr/sbin','/etc/texmf',
                  '/etc/fonts','/etc/alternatives','/etc/ld.so.cache','/var/lib/texmf','/var/cache/fontconfig'):
            if Path(p).exists():args.extend(['--ro-bind',p,p])
        tex=HERE.parents[1]/'tex2026'/'2026'
        if (tex/'.verified').is_file():
            args.extend(['--ro-bind',str(tex),'/opt/texlive/2026'])
        for p in ('bin','lib','lib64','sbin'):args.extend(['--symlink','usr/'+p,'/'+p])
        args.extend(['--ro-bind',sys.base_prefix,'/python',
            '--ro-bind',str(Path(server.__file__).parent),'/app/tinyleaf',
            '--ro-bind',str(HERE/'worker.py'),'/app/worker.py',
            '--bind',str(directory/'data'),'/work','--bind',str(directory/'ipc'),'/ipc',
            ])
        if mount:
            source,alias=mount
            dest='/work/config/projects/'+alias
            args.extend(['--bind',str(source),dest])
            for rel,is_dir in hidden_paths(source):
                target=dest+'/'+rel
                if is_dir:args.extend(['--tmpfs',target,'--remount-ro',target])
                else:args.extend(['--ro-bind','/dev/null',target])
        args.extend(['--chdir','/work','--','/python/bin/python3.10','-B','/app/worker.py'])
        proc=await asyncio.create_subprocess_exec(*args,env={},stdin=asyncio.subprocess.DEVNULL,
                                                  stdout=asyncio.subprocess.DEVNULL)
        workers[uid]=[proc,time.monotonic()]
        for _ in range(120):
            if proc.returncode is not None:break
            if not path.is_symlink() and path.is_socket():
                asyncio.create_task(reap(uid,proc))
                return path
            await asyncio.sleep(.05)
        await stop(uid)
        raise RuntimeError('workspace startup failed')


async def forward(base,uid,request,mount=None):
    # Block the registration handler, not project routes such as register/sync.
    if (request.path.rstrip('/') == '/api/projects/register'
            or request.path.startswith(('/api/docker/','/api/vendor/update','/api/fs/'))):
        if request.path=='/api/docker/images' and request.method=='GET':
            return JSONResponse([])
        return JSONResponse({'error':'Not available in a personal workspace'},status_code=403)
    if request.path=='/api/vendor/status':
        return JSONResponse({'ready':True})
    # Re-encode the already decoded request path. Do not pass through absolute URLs.
    path=quote(request.path,safe='/')
    if request.query_string:path+='?'+request.query_string
    headers={'Host':'127.0.0.1'}
    if request.headers.get('content-type'):headers['Content-Type']=request.headers['content-type']
    session=None
    try:
        sock=await get_worker(base,uid,mount)
        session=aiohttp.ClientSession(connector=aiohttp.UnixConnector(path=str(sock)),
            auto_decompress=False,timeout=aiohttp.ClientTimeout(total=1200,connect=6))
        upstream=await session.request(request.method,URL('http://localhost'+path,encoded=True),
            data=request.body,headers=headers,allow_redirects=False)
    except Exception:
        if session:await session.close()
        return JSONResponse({'error':'Isolated workspace unavailable'},status_code=503)
    async def body():
        async for chunk in upstream.content.iter_chunked(65536):yield chunk
    async def cleanup():
        upstream.close()
        await session.close()
    # Never relay worker-controlled cookies, redirects or executable HTML.
    mime=upstream.content_type
    if mime not in ('application/json','text/event-stream','application/pdf','application/zip',
                    'image/jpeg','image/png','image/gif','image/webp','text/plain'):
        mime='application/octet-stream'
    out={'Cache-Control':'private, no-store'}
    if uid<0 and upstream.headers.get('X-Edit-Applied')=='1':
        out['X-Edit-Applied']='1'
    if mime=='application/zip':out['Content-Disposition']='attachment; filename="project.zip"'
    return StreamingResponse(body(),status_code=upstream.status,headers=out,
                             content_type=mime,background=cleanup)
