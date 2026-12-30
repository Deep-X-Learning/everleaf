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
reading = []  # One entry per in-flight read, including repeated build IDs.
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
            key.update(repr((name,stat.st_dev,stat.st_ino,stat.st_size,stat.st_mtime_ns,stat.st_ctime_ns)).encode())
            # In-place edits can share inode, size and even ctime on a
            # coarse clock. Hash source text, leaving large images out of polls.
            source = Path(name).suffix.lower() in viewer.SOURCE
            if target or source:
                data = viewer.content(root,name,min(remaining,32*1024**2))
                remaining -= len(data)
                if source:
                    key.update(hashlib.sha256(data).digest())
            if target:
                dest = target/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(data)
        if target:
            # An edit or rename during the copy must not cache a mixed revision.
            if key.hexdigest()!=snapshot(row,path)[0]:
                raise ValueError('Project changed during preview copy')
            (target/'.tinyleaf.json').write_text(json.dumps(settings))
        return key.hexdigest(),settings,files
    finally:
        os.close(root)

class SnapshotUnavailable(ValueError):
    pass

async def capture(row, path, target=None):
    try:
        return await asyncio.to_thread(snapshot,row,path,target)
    except (FileNotFoundError,NotADirectoryError,ValueError) as exc:
        # Atomic replacement can unlink a source after it was opened.
        raise SnapshotUnavailable() from exc

async def prepare(team,row,path,data):
    try:
        return await process(team,row,path,data)
    except SnapshotUnavailable:
        # Retry only the pre-compile snapshot, never a started compiler.
        await asyncio.sleep(0.1)
        return await process(team,row,path,data)

async def discard(key):
    if key in reading:
        asyncio.get_running_loop().call_later(10, lambda: asyncio.create_task(discard(key)))
        return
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
        # A new build should not block SyncTeX or downloads for the PDF
        # already on screen. Bound cached reads independently of compiles.
        if data.get('op') in ('output','forward','inverse'):
            key=data.get('id')
            if cache.get(key,{}).get('team')!=team:return Response(status_code=410)
            if len(reading)>=2:return Response(status_code=429)
            reading.append(key)
            slots=reading
        else:
            key=team
            slots=running
            if key in running or len(running)>=2:return Response(status_code=429)
            running.add(key)
        try:
            return await asyncio.wait_for(prepare(team,row,path,data),100)
        finally:
            slots.remove(key)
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

async def compile_result(stream):
    # JSON escaping can expand one compiler chunk beyond aiohttp's default
    # 128 KiB line limit. Keep both the wire frame and saved diagnostics bounded.
    lines=[]
    try:
        while line := await stream.readline(max_line_length=2*1024**2):
            if not line.startswith(b'data: '):
                continue
            event=json.loads(line[6:])
            if 'line' in event and len(lines)<3000:
                lines.append(str(event['line'])[:500])
            if 'status' in event:
                return lines,event
    except aiohttp.http_exceptions.LineTooLong as exc:
        raise ValueError("Oversized compiler frame") from exc
    raise ValueError("Incomplete compiler stream")

async def process(team,row,path,data):
    kind=data.get('op')
    if kind=='version':
        version,_,_=await capture(row,path)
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
    version,settings,files=await capture(row,path)
    match=(team,version,draft,halt)
    for item in reversed(cache.values()):
        if item['match']==match and not data.get('scratch'):
            return Response(item['payload'],content_type='application/octet-stream')
    # Limit repeated public cache bypasses independently of editor builds.
    if sum(item['team']==team and time.monotonic()-item['at']<30 for item in cache.values())>=4:
        return Response(status_code=429)
    tmp=tempfile.TemporaryDirectory()
    uid=-secrets.randbits(100)-2**64
    key=secrets.token_hex(16)
    try:
        root=Path(tmp.name)
        project=root/'members'/str(uid)/'data'/'Welcome'
        project.mkdir(parents=True)
        actual,settings,files=await capture(row,path,project)
        if actual!=version:raise SnapshotUnavailable()
        if len(cache)>=6: await discard(next(k for k in cache if k not in reading))
        sock=str(await workspaces.get_worker(root,uid))
        async with aiohttp.ClientSession(connector=aiohttp.UnixConnector(path=sock)) as client:
            async with client.post(BASE+'compile',json=dict(draft=draft,halt=halt,use_docker=False),allow_redirects=False) as r:
                job=(await r.json())['compile_id']
                if not re.fullmatch('[0-9a-f]{12}',job):raise ValueError()
            async with client.get(BASE+'compile/'+job+'/stream',allow_redirects=False) as r:
                lines,event=await compile_result(r.content)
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
