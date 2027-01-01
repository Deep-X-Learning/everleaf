"""Ordered text changes within a single isolated team worker."""
from collections import deque
from pathlib import Path
import hashlib, os, secrets, threading, time
from tinyleaf import server, handlers, compiler, tracking
from tinyleaf._vendor.httpserver import abort, JSONResponse

lock=threading.RLock()
files={}
presence={}
created=0
PAPER_TEXT_LIMIT=1_000_000

def apply(content,edits):
    # CodeMirror positions count UTF-16 units, including two units for emoji.
    raw=content.encode('utf-16-le')
    parts=[];pos=0
    if not isinstance(edits,list) or not 1<=len(edits)<=20000:raise ValueError()
    for start,end,text in edits:
        if type(start)!=int or type(end)!=int or not isinstance(text,str) or '\r' in text or not pos<=start*2<=end*2<=len(raw):
            raise ValueError()
        parts.extend([raw[pos:start*2],text.encode('utf-16-le')])
        pos=end*2
    parts.append(raw[pos:])
    result=b''.join(parts).decode('utf-16-le')
    if len(result)>4000000:raise ValueError()
    return result

def stamp(path):
    st=path.stat()
    # An in-place sync can preserve size, inode and mtime. ctime changes
    # on that write without requiring a full read on every cursor poll.
    return st.st_mtime_ns,st.st_ino,st.st_size,st.st_ctime_ns

def publish_new(parent, name, data):
    # Publish only after close (including delayed write errors). A hard link
    # in the same directory preserves create-only semantics even in a race.
    tmp='.save-'+secrets.token_hex(12)
    fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600,dir_fd=parent)
    try:
        with os.fdopen(fd,'wb') as out:
            out.write(data)
        os.link(tmp,name,src_dir_fd=parent,dst_dir_fd=parent,follow_symlinks=False)
    finally:
        os.unlink(tmp,dir_fd=parent)

@server.app.put('/api/projects/<name>/create-text/<path:file_path>')
def create_file(request,name,file_path):
    global created
    root=handlers._get_project_dir(server._config,name)
    path=Path(handlers._ensure_within_project(root,file_path))
    text=request.json().get('content')
    if not isinstance(text,str):abort(400,'Invalid text')
    with lock:
        path.parent.mkdir(parents=True,exist_ok=True)
        parent=os.open(path.parent,os.O_RDONLY|os.O_DIRECTORY)
        try:
            publish_new(parent,path.name,text.encode('utf-8'))
        except FileExistsError:abort(409,'File already exists')
        finally:os.close(parent)
        created+=1
    return dict(saved=True,path=file_path)

@server.app.post('/api/projects/<name>/sync')
def sync(request,name):
    data=request.json()
    if not isinstance(data,dict) or 'uid' not in data or 'author' not in data or 'access' not in data:abort(400,'Invalid session')
    key=data.get('file')
    client=data.get('client')
    if not isinstance(key,str) or not isinstance(client,str) or len(client)>80 or not key or any(p in ('','.','..') for p in key.split('/')):
        abort(400,'Invalid document')
    config=server._config
    root=handlers._get_project_dir(config,name)
    path=Path(handlers._ensure_within_project(root,key))
    with lock:
        if not path.is_file():abort(404,'File unavailable')
        if path.is_symlink():abort(400,'Cannot sync linked files')
        # Bound paper requests before loading a potentially large ZIP entry into memory.
        if client=='paper-api' and path.stat().st_size>PAPER_TEXT_LIMIT:
            abort(413,'Paper file too large')
        store=tracking.location(config,root)
        records=tracking.read(store)
        entry=records.get(key,{})
        rows=entry.get('rows',[])
        doc=files.get(path)
        current=stamp(path)
        # Multiple in-place edits can share a filesystem clock tick. Verify
        # full reads and edits by content, and recheck a newly published file
        # until its timestamp settles. Idle cursor polls then need only stat.
        snapshot=None
        changed=not doc or doc['stamp']!=current
        if (changed or client=='paper-api' or not data.get('base') or
                data.get('changes') is not None or data.get('decision') is not None or
                doc.get('verify')):
            snapshot=handlers.handle_read_file(config,name,key)
            fingerprint=tracking.digest(snapshot['content'])
            if current!=stamp(path):abort(409,'Document changed')
            if changed or doc['digest']!=fingerprint:
                doc=files[path]=dict(stamp=current,digest=fingerprint,version=secrets.token_hex(12),events=deque(),size=0)
            doc['verify']=time.time_ns()-current[-1]<1_000_000_000
        # A refresh or another tab must not create a second cursor for this account.
        who=(root,data['uid'])
        now=time.monotonic()
        for k in list(presence):
            if presence[k]['expires']<now:del presence[k]
        cursor=data.get('cursor')
        if type(cursor)==int:
            presence[who]=dict(file=key,author=data['author'],name=data.get('displayName',''),cursor=cursor,expires=now+12)
        peers=[dict(uid=k[1],name=p['name'],author=p['author'],cursor=p['cursor'],file=p['file']) for k,p in presence.items() if k[0]==root and k!=who]
        recent=next((job for job in reversed(list(compiler._jobs.values()))
                     if job.project_dir==root and job.status=='success' and job.pdf_path),None)
        meta={'access':data['access'],'revision':created,'anonymousPresent':bool(data.get('anonymousPresent')),
              'preview':dict(id=recent.compile_id,path=recent.pdf_path,started=recent.started_us) if recent else None}
        if rows and entry['hash']!=doc['digest']:
            meta['staleReview']=True
            rows=[]
        meta['suggestions']=rows
        if data.get('overview') and not data.get('decision'):
            meta['overview']={k:v['rows'] for k,v in records.items() if not any(p.startswith('.') for p in k.split('/'))}
        base=data.get('base')
        if data.get('decision') is not None:
            if data['access'] not in ('owner','edit'):abort(403,'Read only')
            if base!=doc['version'] or meta.get('staleReview'):abort(409,'Document changed. Refresh suggestions.')
            rows,edits=tracking.decide(rows,data['decision'])
            if not edits:
                if rows:records[key]['rows']=rows
                else:records.pop(key,None)
                tracking.write(store,records)
                return JSONResponse(dict(version=doc['version'],suggestions=rows),
                                    headers={'X-Edit-Applied':'1'})
            data['changes']=edits
            data['tracking']=False
        events=doc['events']
        if base!=doc['version']:
            for i,event in enumerate(events):
                if event['base']==base:
                    return dict(version=doc['version'],events=list(events)[i:],peers=peers,**meta)
            result=snapshot if snapshot is not None else handlers.handle_read_file(config,name,key)
            return dict(result,version=doc['version'],peers=peers,**meta)
        changes=data.get('changes')
        if changes is not None:
            if data['access']=='view':abort(403,'Read only')
            if data['access']=='review':data['tracking']=True
            tx=data.get('tx')
            if not isinstance(tx,str) or len(tx)>80:abort(400,'Invalid edit')
            before=snapshot['content']
            try:updated=apply(before,changes)
            except (ValueError,TypeError):abort(400,'Invalid change')
            if meta.get('staleReview') and data.get('tracking'):abort(409,'File changed outside review. Check existing suggestions.')
            save_rows=bool(rows or data.get('tracking') or data.get('decision'))
            if save_rows:
                if data.get('decision') is not None:
                    rows=tracking.validate_rows(rows,updated)
                else:
                    rows=tracking.revise(rows,changes,before,updated,data['author'],data.get('tracking') is True)
                if rows:records[key]={'hash':tracking.digest(updated),'rows':rows}
                else:records.pop(key,None)
                meta['suggestions']=rows
            history=server.project_history(name)
            with history.lock:
                # A replacement may reuse a path already in history. Compare
                # raw bytes because the editor normalizes CRLF on read.
                if path.is_symlink() or stamp(path)!=doc['stamp']:abort(409,'Document changed')
                if (history.last or {}).get(key)!=hashlib.sha256(path.read_bytes()).hexdigest():
                    history.checkpoint()
                tmp=path.with_name('.save-'+secrets.token_hex(12))
                backup=None
                try:
                    with tmp.open('x',encoding='utf-8') as out:
                        # Atomic replacement should not reset access bits to the worker umask.
                        os.fchmod(out.fileno(),path.stat().st_mode & 0o777)
                        out.write(updated)
                    if stamp(path)!=doc['stamp']:abort(409,'Document changed')
                    # Check again after the potentially long history scan.
                    if path.is_symlink() or path.read_text(encoding='utf-8')!=before:
                        abort(409,'Document changed')
                    # Keep the original inode until the atomic review write
                    # succeeds. Rollback needs no new data blocks on a full disk.
                    if save_rows:
                        old=tmp.with_suffix('.old')
                        os.link(path,old)
                        backup=old
                    replacement=stamp(tmp)
                    os.replace(tmp,path)
                    # Renaming changes ctime. Capture the installed file before
                    # writing review metadata, not after another writer can act.
                    published=stamp(path)
                    if published[:3]!=replacement[:3]:abort(409,'Document changed')
                    if save_rows:
                        try:
                            tracking.write(store,records)
                        except Exception:
                            # Do not overwrite a concurrent external change.
                            if stamp(path)==published and path.read_text(encoding='utf-8')==updated:
                                os.replace(backup,path)
                                restored=stamp(path)
                                if (restored[:3]==doc['stamp'][:3] and
                                        path.read_text(encoding='utf-8')==before):
                                    doc['stamp']=restored
                            raise
                finally:
                    tmp.unlink(missing_ok=True)
                    if backup is not None:backup.unlink(missing_ok=True)
                doc['digest']=tracking.digest(updated)
                doc['stamp']=published
                doc['verify']=True
                doc['version']=secrets.token_hex(12)
                events.append(dict(base=base,tx=tx,changes=changes,size=len(request.body)))
                doc['size']+=len(request.body)
                while len(events)>1000 or doc['size']>8000000:
                    doc['size']-=events.popleft()['size']
                history.checkpoint()
        result=dict(version=doc['version'],peers=peers,accepted=changes is not None,**meta)
        # A stale base returns catch-up events above, also with HTTP 200.
        if changes:
            return JSONResponse(result,headers={'X-Edit-Applied':'1'})
        return result
