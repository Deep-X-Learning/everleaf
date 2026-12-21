"""Compile a bounded snapshot of publicly readable files in a disposable workspace."""
import asyncio, hashlib, json, os, re, secrets, tempfile, time
from pathlib import Path
from urllib.parse import quote
import aiohttp
import viewer, workspaces
from tinyleaf import compiler
from tinyleaf._vendor.httpserver import JSONResponse, Response

cache = {}
running = set()
BASE = 'http://127.0.0.1/api/projects/Welcome/'

def snapshot(row, path, target=None):
    root = os.open(path, viewer.DIR)
    try:
        info = os.fstat(root)
        if (info.st_dev,info.st_ino) != (row['device'],row['inode']):
            raise ValueError()
        files = viewer.sources(root)
        main = viewer.main_file(root,files)
        if not main or not all(re.fullmatch(r'[\w][\w .-]*', part) for part in main.split('/')):
            raise ValueError()
        output = str(Path(main).with_suffix(".pdf"))
        if output in files: files.remove(output)
        try:
            config = json.loads(viewer.content(root,'.tinyleaf.json',65536))
        except (ValueError,OSError):
            config = {}
        if not isinstance(config,dict): config = {}
        engine = config.get('engine')
        if engine not in ('pdflatex','latex','xelatex','lualatex'): engine='pdflatex'
        settings = dict(main_file=main,engine=engine,texlive=compiler.tex_version(config))
        key = hashlib.sha256(json.dumps(settings).encode())
        remaining = 128*1024**2
        if len(files)>5000: raise ValueError()
        for name in files:
            stat = os.stat(name,dir_fd=root,follow_symlinks=False)
            key.update(repr((name,stat.st_mtime_ns,stat.st_size)).encode())
            if target:
                data = viewer.content(root,name,min(remaining,32*1024**2))
                remaining -= len(data)
                dest = target/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(data)
        if target: (target/'.tinyleaf.json').write_text(json.dumps(settings))
        return key.hexdigest(),settings,files
    finally:
        os.close(root)

async def discard(key):
    entry=cache.pop(key,None)
    if entry:
        await workspaces.stop(entry['uid'])
        await asyncio.to_thread(entry['tmp'].cleanup)

# Only diagnostic lines of the shared main document belong in a reader
# session. Never serve the raw owner transcript or accept a client log path.
DIAGNOSTIC = re.compile(
    r"^(?:!|(?:LaTeX|Package|Class|pdfTeX|Font|Module).*?(?:Warning|Error|Info):"
    r"|Warning(?:--|:| )|BibTeX:|Overfull|Underfull|I couldn't open database file"
    r"|(?:\./)?[^:\n]+\.(?:tex|sty|cls|bib|bbl):\d+:)", re.I)
PRIVATE_PATH = re.compile(r'(?<![\w.])/(?:[^/\s()]+/)*([^/\s()]+)')

def diagnostics(row, path):
    root = os.open(path, viewer.DIR)
    try:
        info = os.fstat(root)
        if (info.st_dev, info.st_ino) != (row['device'], row['inode']):
            raise ValueError()
        main = viewer.main_file(root, viewer.sources(root))
        if not main:
            return []
        base = str(Path(main).with_suffix(''))
        try:
            if viewer.content(root,'build/tinyleaf/'+base+'.pdf',64*1024**2,header=True)==b'%PDF-':
                base = 'build/tinyleaf/work/'+base
        except FileNotFoundError:
            pass
        lines = []
        for ext in ('.log','.blg'):
            try:
                raw = viewer.content(root,base+ext,8*1024**2)
            except (OSError,ValueError):
                continue
            continuation = False
            for line in raw.decode(errors='replace').splitlines():
                line = line.strip()[:500]
                if DIAGNOSTIC.match(line):
                    continuation = 'Warning:' in line and not line.endswith('.')
                elif not (continuation and re.match(r'^\([\w.-]+\)\s+',line)):
                    continuation = False
                    continue
                if line:
                    lines.append(PRIVATE_PATH.sub(r'\1', line))
                    if len(lines)>=3000:
                        return lines
        return lines
    finally:
        os.close(root)

async def request(row,path,data):
    if not isinstance(data,dict):return Response(status_code=400)
    team=row['team']
    try:
        if data.get('op')=='diagnostics':
            return JSONResponse(dict(lines=await asyncio.to_thread(diagnostics,row,path)))
        if team in running or len(running)>=2: return Response(status_code=429)
        running.add(team)
        try:
            return await asyncio.wait_for(process(team,row,path,data),100)
        finally:
            running.discard(team)
    except (OSError,ValueError,TypeError,KeyError,RuntimeError,asyncio.TimeoutError,aiohttp.ClientError):
        return Response(status_code=422)

def output_files(project, settings, draft):
    stem = str(Path(settings['main_file']).with_suffix(''))
    prefix = ('build/draft/' if draft else '') + stem
    files = {}
    for ext in ('bbl','aux','blg','bcf','chktex','out','pdfxref','stderr','stdout','toc','synctex.gz','lof','lot','run.xml','fls','fdb_latexmk','nav','snm','vrb'):
        name = prefix+'.'+ext
        if (project/name).is_file():
            files['output.'+ext] = name
    cut = Path(prefix).parent/'comment.cut'
    if (project/cut).is_file():
        files['comment.cut'] = str(cut)
    return files

def read_output(item, name):
    root = os.open(item['project'],viewer.DIR)
    try:
        return viewer.content(root,item['outputs'][name],32*1024**2)
    finally:
        os.close(root)

async def process(team,row,path,data):
    kind=data.get('op')
    if kind=='version':
        version,_,_=await asyncio.to_thread(snapshot,row,path)
        return JSONResponse(dict(version=version))
    if kind!='compile':
        item=cache.get(data.get('id'))
        if not item or item['team']!=team:return Response(status_code=410)
        if kind=='output':
            body = await asyncio.to_thread(read_output,item,data.get('name'))
            return Response(body,content_type='application/octet-stream')
        if kind not in ('forward','inverse'):raise ValueError()
        params=viewer.location(data,kind=='inverse',item['files'])
        if item['draft']: params['variant']='draft'
        async with aiohttp.ClientSession(connector=aiohttp.UnixConnector(path=item['socket']),timeout=aiohttp.ClientTimeout(total=8)) as client:
            async with client.get(BASE+'synctex'+('/forward' if kind=='forward' else ''),params=params,allow_redirects=False) as r:
                if r.status!=200:raise ValueError()
                return JSONResponse(viewer.location(await r.json(),kind=='forward',item['files']))
    draft=data.get('draft') is True
    halt=data.get('halt') is True
    version,settings,files=await asyncio.to_thread(snapshot,row,path)
    match=(team,version,draft,halt)
    for item in reversed(cache.values()):
        if item['match']==match and not data.get('scratch'):
            return Response(item['payload'],content_type='application/octet-stream')
    # Limit repeated public cache bypasses independently of editor builds.
    if sum(item['team']==team and time.monotonic()-item['at']<30 for item in cache.values())>=4:
        return Response(status_code=429)
    if len(cache)>=6: await discard(next(iter(cache)))
    tmp=tempfile.TemporaryDirectory()
    uid=-secrets.randbits(100)-2**64
    key=secrets.token_hex(16)
    try:
        root=Path(tmp.name)
        project=root/'members'/str(uid)/'data'/'Welcome'
        project.mkdir(parents=True)
        actual,settings,files=await asyncio.to_thread(snapshot,row,path,project)
        if actual!=version:raise ValueError()
        sock=str(await workspaces.get_worker(root,uid))
        async with aiohttp.ClientSession(connector=aiohttp.UnixConnector(path=sock)) as client:
            async with client.post(BASE+'compile',json=dict(draft=draft,halt=halt,use_docker=False),allow_redirects=False) as r:
                job=(await r.json())['compile_id']
                if not re.fullmatch('[0-9a-f]{12}',job):raise ValueError()
            lines=[]
            event={}
            async with client.get(BASE+'compile/'+job+'/stream',allow_redirects=False) as r:
                async for line in r.content:
                    if line.startswith(b'data: '):
                        event=json.loads(line[6:])
                        if 'line' in event and len(lines)<3000:
                            lines.append(str(event['line'])[:500])
                        if 'status' in event:break
            if 'status' not in event: raise ValueError()
            pdf=b''
            if event.get('pdf_url'):
                output=('build/draft/' if draft else '')+str(Path(settings['main_file']).with_suffix('.pdf'))
                async with client.get(BASE+'output/'+quote(output),allow_redirects=False) as r:
                    if r.status!=200 or not 0<(r.content_length or 0)<=64*1024**2:raise ValueError()
                    pdf=await r.read()
                    if not pdf.startswith(b'%PDF-'):raise ValueError()
        # Send the log and binary PDF in one response without base64 expansion.
        outputs=await asyncio.to_thread(output_files,project,settings,draft)
        meta=json.dumps(dict(id=key,version=version,lines=lines,outputs=list(outputs),status=event['status'])).encode()
        payload=meta+b'\n'+pdf
        cache[key]=dict(project=project,outputs=outputs,team=team,uid=uid,tmp=tmp,socket=sock,files=files,draft=draft,match=match,payload=payload,at=time.monotonic())
        asyncio.get_running_loop().call_later(900,lambda:asyncio.create_task(discard(key)))
        return Response(payload,content_type='application/octet-stream')
    finally:
        if key not in cache:
            await workspaces.stop(uid)
            await asyncio.to_thread(tmp.cleanup)
