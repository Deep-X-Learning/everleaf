"""Opt-in, owner-only scheduled snapshots. No browser session or git checkout."""
import asyncio, base64, hashlib, json, logging, os, re, secrets, stat, threading, time
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import aiohttp
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from tinyleaf._vendor.httpserver import JSONResponse
import accounts, collaboration, project_urls, viewer

def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS github_sync(
        user_id INTEGER, pid TEXT, project TEXT, repo TEXT, repo_id INTEGER,
        branch TEXT, token BLOB, cadence TEXT, clock TEXT, zone TEXT,
        due INTEGER, checked INTEGER, result TEXT, digest TEXT, head TEXT,
        revision TEXT, PRIMARY KEY(user_id,pid))""")

    # Record only the candidate commit and content hash, never a second token.
    db.execute("""CREATE TABLE IF NOT EXISTS github_pending(
        branch TEXT PRIMARY KEY, candidate TEXT NOT NULL, digest TEXT NOT NULL)""")
    db.execute("""CREATE TRIGGER IF NOT EXISTS github_pending_cleanup AFTER DELETE ON github_sync
        BEGIN DELETE FROM github_pending WHERE branch=OLD.branch; END""")

def resolve(db,uid,name):
    user=db.execute("SELECT * FROM users WHERE id=? AND state IN ('owner','approved')",(uid,)).fetchone()
    if not user or not isinstance(name,str):raise PermissionError()
    if name.startswith('team-') and re.fullmatch('team-[a-f0-9]{32}',name):
        row=db.execute("""SELECT s.project FROM teams t JOIN shared_sources s ON s.team=t.id
            WHERE t.name=? AND t.owner=? AND s.owner=? AND t.ready""",(name,uid,uid)).fetchone()
        if not row:raise PermissionError()
        name=row[0]
    pid=project_urls.editable(db,user,name)
    if not pid:raise PermissionError()
    return pid,name,collaboration.source_path(user,name)

def cipher():
    path=accounts.BASE/'github-sync.key'
    try:
        fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    except FileExistsError:pass
    else:
        with os.fdopen(fd,'wb') as f:f.write(AESGCM.generate_key(bit_length=256))
    return AESGCM(path.read_bytes())

def binding(r):
    return json.dumps([r[k] for k in ('user_id','pid','repo_id','branch')]).encode()

def next_due(now,cadence,clock,zone):
    if cadence=='6h':return now+21600
    if not isinstance(clock,str):raise ValueError('Missing schedule time')
    local=datetime.fromtimestamp(now,ZoneInfo(zone))
    h,m=map(int,clock.split(':'))
    target=local.replace(hour=h,minute=m,second=0,microsecond=0,fold=0)
    if target.timestamp()<=now:target+=timedelta(days=1)
    return int(target.timestamp())

ALLOWED=set('tex ltx bib bst sty cls clo dtx ins def cfg bbx cbx lbx dbx tikz pgf pdf png jpg jpeg svg eps ps webp gif otf ttf woff woff2 md txt csv tsv dat lua py r m json yaml yml'.split())
def snapshot(row):
    with closing(accounts.connect()) as db,db:
        pid,name,path=resolve(db,row['user_id'],row['project'])
        if pid!=row['pid']:raise PermissionError()
        root=os.open(path,viewer.DIR)
        try:
            info=os.fstat(root)
            if project_urls.address(db,row['user_id'],name,info.st_dev,info.st_ino)!=pid:raise PermissionError()
            files={}
            # Publishing builds a complete Git tree. Skipping an unreadable
            # directory would otherwise look like a deliberate deletion.
            def fail_scan(error):
                raise error
            def inventory():
                stamps={}
                total=0
                for parent,dirs,entries,fd in os.fwalk('.',dir_fd=root,follow_symlinks=False,onerror=fail_scan):
                    dirs[:]=[d for d in dirs if not d.startswith('.') and d.lower() not in ('build','dist','venv','out','node_modules','__pycache__')]
                    for entry in entries:
                        p=str(Path(parent)/entry)
                        if entry.startswith('.') or Path(entry).suffix[1:].lower() not in ALLOWED:continue
                        if re.search(r'[\\\x00-\x1f]|(?:^|/)(?:credentials?|secrets?|passwords?|tokens?|id_rsa)(?:[._-]|$)',p,re.I):continue
                        st=os.stat(entry,dir_fd=fd,follow_symlinks=False)
                        if not stat.S_ISREG(st.st_mode):continue
                        # A concurrent save may temporarily link an existing
                        # source to its rollback copy. Never publish a deletion.
                        if st.st_nlink!=1:raise ValueError('Linked file during backup')
                        total+=st.st_size
                        if len(stamps)>=2000 or total>100*1024**2:raise ValueError()
                        stamps[p]=(st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns,st.st_ctime_ns)
                return stamps
            before=inventory()
            for p,stamp in before.items():
                files[p]=viewer.content(root,p,50*1024**2)
                if len(files[p])!=stamp[2]:raise ValueError()
            main=viewer.main_file(root,sorted(files))
            # An editor can atomically replace a file without changing its size.
            if before!=inventory():raise ValueError('Project changed during backup')
            if main:files.pop(main[:-4]+'.pdf',None)
            if not files:raise ValueError()
            hashes={p:hashlib.sha256(data).hexdigest() for p,data in files.items()}
            return hashlib.sha256(json.dumps(hashes,sort_keys=True).encode()).hexdigest(),files
        finally:os.close(root)

class MissingRef(ValueError):
    pass

class GitHub:
    def __init__(self,session,repo):
        self.session=session
        self.base='/repos/'+repo
    async def call(self,path,method='GET',payload=None):
        url='https://api.github.com'+('' if path=='/user' else self.base)+path
        async with self.session.request(method,url,json=payload,allow_redirects=False) as response:
            if response.status==404 and path.startswith('/git/ref/heads/'):raise MissingRef()
            if response.status not in (200,201):raise ValueError()
            return await response.json()
    async def verify(self):
        user=await self.call('/user')
        repo=await self.call('')
        if (not repo['private'] or repo['owner']['id']!=user['id'] or repo['archived']
            or repo.get('permissions',{}).get('push') is False or not await self.call('/branches?per_page=1')):
            raise ValueError()
        return repo['id']

def client(token):
    return aiohttp.ClientSession(headers={'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json'},
                                 timeout=aiohttp.ClientTimeout(total=45))

def guard(row):
    with closing(accounts.connect()) as db,db:
        if not db.execute('SELECT 1 FROM github_sync WHERE revision=?',(row['revision'],)).fetchone():raise PermissionError()
        if resolve(db,row['user_id'],row['project'])[0]!=row['pid']:raise PermissionError()

async def reconcile(gh,row,pending):
    # A lost HTTP response or restart can leave the remote ref ahead of
    # the local record. Only adopt a commit we actually tried to publish.
    guard(row)
    if await gh.verify()!=row['repo_id']:raise PermissionError()
    try:
        remote=(await gh.call('/git/ref/heads/'+row['branch']))['object']['sha']
    except MissingRef:
        if row['head']:raise
        return False
    if remote==pending['candidate']:return True
    if remote!=row['head']:raise PermissionError()
    return False

async def publish(gh,row,files,digest):
    ref='/heads/'+row['branch']
    async def verify():
        guard(row)
        if await gh.verify()!=row['repo_id']:raise PermissionError()
        if row['head'] and (await gh.call('/git/ref'+ref))['object']['sha']!=row['head']:raise PermissionError()
    await verify()
    previous=set()
    if row['head']:
        tree_sha=(await gh.call('/git/commits/'+row['head']))['tree']['sha']
        old=await gh.call('/git/trees/'+tree_sha+'?recursive=1')
        previous={f['sha'] for f in old['tree'] if f['type']=='blob'}
    tree=[]
    for path,data in sorted(files.items()):
        sha=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data,usedforsecurity=False).hexdigest()
        if sha not in previous:
            guard(row)
            blob=await gh.call('/git/blobs','POST',dict(content=base64.b64encode(data).decode(),encoding='base64'))
            sha=blob['sha']
            previous.add(sha)
        tree.append(dict(path=path,mode='100644',type='blob',sha=sha))
    tree_id=(await gh.call('/git/trees','POST',dict(tree=tree)))['sha']
    commit=await gh.call('/git/commits','POST',dict(message='Everleaf scheduled backup',tree=tree_id,parents=[row['head']] if row['head'] else []))
    await verify()
    with closing(accounts.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        # Persist any recovered parent before replacing its pending record.
        updated=db.execute('UPDATE github_sync SET head=?,digest=? WHERE revision=?',
                           (row['head'],row['digest'],row['revision']))
        if not updated.rowcount:raise PermissionError()
        db.execute('INSERT OR REPLACE INTO github_pending VALUES(?,?,?)',(row['branch'],commit['sha'],digest))
    guard(row)
    if row['head']:await gh.call('/git/refs'+ref,'PATCH',dict(sha=commit['sha'],force=False))
    else:await gh.call('/git/refs','POST',dict(ref='refs'+ref,sha=commit['sha']))
    return commit['sha']

async def run(row):
    digest,head=row['digest'],row['head']
    try:
        guard(row)
        current,files=snapshot(row)
        result='unchanged'
        with closing(accounts.connect()) as db:
            pending=db.execute('SELECT * FROM github_pending WHERE branch=?',(row['branch'],)).fetchone()
        if pending or current!=digest:
            data=row['token']
            token=cipher().decrypt(data[:12],data[12:],binding(row)).decode()
            async with client(token) as session:
                gh=GitHub(session,row['repo'])
                if pending and await reconcile(gh,row,pending):
                    head,digest,result=pending['candidate'],pending['digest'],'uploaded'
                    row=dict(row,head=head,digest=digest)
                if current!=digest:
                    head=await publish(gh,row,files,current)
                    digest,result=current,'uploaded'
    except Exception:
        result='failed'
    now=int(time.time())
    try:
        due=next_due(now,row['cadence'],row['clock'],row['zone'])
    except (KeyError,ValueError,TypeError,OSError):
        # An unavailable time zone must not keep this job at the front
        # of the queue or cause another upload of a successful snapshot.
        due=now+3600
        result='failed'
    with closing(accounts.connect()) as db,db:
        updated=db.execute('UPDATE github_sync SET due=?,checked=?,result=?,digest=?,head=? WHERE revision=?',
                   (due,now,result,digest,head,row['revision']))
        if updated.rowcount and result!='failed':
            db.execute('DELETE FROM github_pending WHERE branch=?',(row['branch'],))

wake=threading.Event()

def worker():
    while True:
        wake.clear()
        try:
            with closing(accounts.connect()) as db:
                row=db.execute('SELECT * FROM github_sync WHERE due<=? ORDER BY due LIMIT 1',(int(time.time()),)).fetchone()
            if row:
                asyncio.run(run(row))
                continue
        except Exception:
            logging.warning('Scheduled backup check failed')
        wake.wait(30)

def start():
    threading.Thread(target=worker,name='github-backup',daemon=True).start()

async def handle(req,me):
    def reply(data,status=200):
        return JSONResponse(data,status_code=status,headers={'Cache-Control':'no-store'})
    uid=me['id']
    if req.headers.get('x-workspace-id')!=str(uid):return reply({},403)
    try:
        d=req.json()
        with closing(accounts.connect()) as db,db:
            if d['op']=='disable':db.execute('BEGIN IMMEDIATE')
            pid,name,_=resolve(db,uid,d['project'])
            key=(uid,pid)
            old=db.execute('SELECT * FROM github_sync WHERE user_id=? AND pid=?',key).fetchone()
            if d['op']=='status':
                pending=bool(old and not old['digest'] and old['result']=='waiting')
                return reply(dict(pid=pid,pending=pending,settings={k:old[k] for k in ('repo','branch','cadence','zone','clock','due','checked','result','head','revision')} if old else None))
            if d['pid']!=pid or d['revision']!=(old['revision'] if old else ''):return reply({},409)
            if d['op']=='disable':
                db.execute('DELETE FROM github_sync WHERE user_id=? AND pid=?',key)
                return reply({})
        if d['op']!='enable':return reply({},400)
        repo,token,cadence,clock,zone=(d[k] for k in ('repo','token','cadence','clock','zone'))
        if not (re.fullmatch('[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}',repo) and repo.split('/')[1].strip('.')
            and re.fullmatch('github_pat_[A-Za-z0-9_]{1,240}',token) and cadence in ('daily','6h')
            and re.fullmatch('(?:[01][0-9]|2[0-3]):[0-5][0-9]',clock) and len(zone)<100):return reply({},400)
        ZoneInfo(zone)  # Also used to display six-hour schedules.
        async with client(token) as session:
            rid=await GitHub(session,repo).verify()
        same=old and old['repo_id']==rid
        branch=old['branch'] if same else 'everleaf-'+secrets.token_hex(8)
        row=dict(user_id=uid,pid=pid,project=name,repo_id=rid,branch=branch)
        head=old['head'] if same else ''
        nonce=os.urandom(12)
        sealed=nonce+cipher().encrypt(nonce,token.encode(),binding(row))
        with closing(accounts.connect()) as db,db:
            db.execute('BEGIN IMMEDIATE')
            if resolve(db,uid,name)[0]!=pid:return reply({},403)
            latest=db.execute('SELECT revision,head,digest,checked,result FROM github_sync WHERE user_id=? AND pid=?',key).fetchone()
            if (latest[:2] if latest else None)!=((old['revision'],old['head']) if old else None):return reply({},409)
            # A check can finish during verification without changing the head.
            # Read its outcome under the write lock and schedule from save time.
            due=int(time.time())
            if head:
                digest,checked,result=latest['digest'],latest['checked'],latest['result']
                due=next_due(due,cadence,clock,zone)
            else:
                if same and not latest['digest'] and latest['result']=='waiting':
                    return reply({},409)
                digest,checked,result='',0,'waiting'
            if old and not same:
                db.execute('DELETE FROM github_pending WHERE branch=?',(old['branch'],))
            db.execute('INSERT OR REPLACE INTO github_sync VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (*key,name,repo,rid,branch,sealed,cadence,clock,zone,due,checked,result,digest,head,secrets.token_hex(16)))
        if not head:wake.set()
        return reply({})
    except PermissionError:return reply({},403)
    except (TypeError,KeyError,ValueError,OSError,RuntimeError,asyncio.TimeoutError,aiohttp.ClientError):return reply({},400)
