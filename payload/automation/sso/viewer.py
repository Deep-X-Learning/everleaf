"""Anonymous read-only projection. Never create a session or join a team."""
import asyncio
import json
import os
import re
import stat
from contextlib import closing
from pathlib import Path

import aiohttp
import workspaces
import accounts
import collaboration
from tinyleaf import compiler, handlers
from tinyleaf._vendor.httpserver import JSONResponse, Response

SOURCE = {'.tex', '.bib', '.cls', '.sty', '.bst', '.bbx', '.cbx', '.dbx', '.lbx'}
ASSETS = {'.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.pdf':'application/pdf'}
DIR = os.O_DIRECTORY | os.O_NOFOLLOW | os.O_RDONLY

def content(root, name, limit, header=False, *, prefix=None):
    # Walk with directory handles, keeping each lookup below this project.
    fd = os.dup(root)
    try:
        parts = name.split('/')
        for part in parts[:-1]:
            child = os.open(part, DIR, dir_fd=fd)
            os.close(fd)
            fd = child
        file = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
    finally:
        os.close(fd)
    with os.fdopen(file, 'rb') as stream:
        info = os.fstat(file)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > limit:
            raise ValueError()
        data = stream.read(5 if header else prefix or limit+1)
        if len(data)>limit:
            raise ValueError()
        return data

def sources(root):
    files=[]
    for parent, dirs, entries, directory in os.fwalk('.',dir_fd=root,follow_symlinks=False):
        dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ('build','node_modules','__pycache__')]
        for entry in entries:
            suffix=Path(entry).suffix.lower()
            if entry.startswith('.') or (suffix not in SOURCE and suffix not in ASSETS):
                continue
            info=os.stat(entry,dir_fd=directory,follow_symlinks=False)
            if stat.S_ISREG(info.st_mode) and info.st_nlink==1:
                files.append(str(Path(parent)/entry))
    return sorted(files)

def main_file(root, files):
    try:
        main=json.loads(content(root,'.tinyleaf.json',65536)).get('main_file')
        if main in files and main.lower().endswith('.tex'):
            return main
    except (OSError,ValueError,AttributeError,RecursionError):
        pass
    return handlers.select_main_file(files,lambda name: content(root,name,32*1024*1024,prefix=16384))

def render(row, root, data, path):
    if data.get('kind') in ('source','asset'):
        asset=data['kind']=='asset'
        name=data.get('file')
        if (not isinstance(name,str) or Path(name).suffix.lower() not in (ASSETS if asset else SOURCE) or
                any(not p or p.startswith('.') or p in ('build','node_modules','__pycache__') for p in name.split('/'))):
            raise ValueError()
        if asset:
            return Response(content(root,name,32*1024*1024),content_type=ASSETS[Path(name).suffix.lower()])
        return Response(content(root,name,4*1024*1024),content_type='text/plain; charset=utf-8')
    files=sources(root)
    main=main_file(root,files)
    if main and data.get('kind') in ('forward','inverse'):
        # Use the same output directory as the anonymous PDF endpoint.
        body=False
        return row, files, body, path
    if data.get('kind')=='list':
        if main:
            output=str(Path(main).with_suffix('.pdf'))
            files=[file for file in files if file!=output]
        # Share only the resolved, allowlisted compiler labels with readers.
        try:
            config=json.loads(content(root,'.tinyleaf.json',65536))
        except (OSError,ValueError,RecursionError):
            config={}
        if not isinstance(config,dict):
            config={}
        engine=config.get('engine')
        if engine not in ('latex','xelatex','lualatex','pdflatex'):
            engine='pdflatex'
        return JSONResponse(dict(title=row['title'],files=files,main=main,
                                 engine=engine,texlive=compiler.tex_version(config)))
    if data.get('kind')=='pdf' and main:
        pdf=str(Path(main).with_suffix('.pdf'))
        for name in ('build/tinyleaf/'+pdf,pdf):
            try:
                body=content(root,name,64*1024*1024)
            except FileNotFoundError:
                continue
            if body.startswith(b'%PDF-'):
                return Response(body,content_type='application/pdf')
        return Response(status_code=204)
    raise ValueError()

def load(data):
    with closing(accounts.connect()) as db:
        row=db.execute("""SELECT s.*,u.state,u.id,t.title,t.name AS room FROM viewer_links v
            JOIN team_links l ON l.team=v.team AND l.access='view'
            JOIN teams t ON t.id=v.team AND t.ready
            JOIN shared_sources s ON s.team=t.id AND s.owner=t.owner
            JOIN users u ON u.id=t.owner AND u.state IN ('approved','owner')
            WHERE v.token=?""",(data['token'],)).fetchone()
    if not row:
        raise ValueError()
    path=collaboration.source_path(row,row['project'])
    if not path:
        raise ValueError()
    root=os.open(path,DIR)
    try:
        info=os.fstat(root)
        if (info.st_dev,info.st_ino)!=(row['device'],row['inode']):
            raise ValueError()
        if data.get('kind') in ('list','status'):
            collaboration.viewer_seen(row['team'],data['token'])
        if data.get('kind')=='status':
            return Response(status_code=204)
        if data.get("kind")=="reader-build":return row,path
        return render(row,root,data,path)
    finally:
        os.close(root)

def location(data, pdf_position, files):
    if pdf_position:
        page=data.get('page')
        x,y=data.get('x'),data.get('y')
        if (type(page) is int and 1<=page<=100000 and
                all(type(v) in (int,float) and -100000<=v<=100000 for v in (x,y))):
            return dict(page=page,x=x,y=y)
    else:
        name,line=data.get('file'),data.get('line')
        if (isinstance(name,str) and name.endswith('.tex') and name in files and
                type(line) is int and 1<=line<=10000000):
            return dict(file=name,line=line)
    raise ValueError()

async def locate(data,row,files,body,path):
    # Use the same isolated project worker as editors. Neither the link
    # token nor arbitrary request paths/parameters reach that worker.
    forward=data['kind']=='forward'
    params=location(data,not forward,files)
    if body:
        params['body']='1'
    room=row['room']
    if not re.fullmatch(r'team-[a-f0-9]{32}',room):
        raise ValueError()
    sock=await workspaces.get_worker(accounts.BASE,-row['team'],(path,room))
    url='http://127.0.0.1/api/projects/'+room+'/synctex'+('/forward' if forward else '')
    async with aiohttp.ClientSession(connector=aiohttp.UnixConnector(path=str(sock)),
                                     timeout=aiohttp.ClientTimeout(total=8)) as client:
        async with client.get(url,params=params,allow_redirects=False) as response:
            if response.status!=200:
                raise ValueError()
            result=await response.json()
    if not isinstance(result,dict):
        raise ValueError()
    return JSONResponse(location(result,forward,files))

async def read(req):
    try:
        if len(req.body)>4096:
            raise ValueError()
        data=req.json()
        if not isinstance(data,dict) or not re.fullmatch('[a-f0-9]{64}',str(data.get('token'))):
            raise ValueError()
        result=await asyncio.to_thread(load,data)
        if isinstance(result,tuple):
            if data.get("kind")=="reader-build":
                import reader_build
                return await reader_build.request(*result,data)
            return await locate(data,*result)
        return result
    except (OSError,ValueError,RecursionError,TypeError,aiohttp.ClientError,RuntimeError,asyncio.TimeoutError):
        return accounts.failed('View unavailable',404)
