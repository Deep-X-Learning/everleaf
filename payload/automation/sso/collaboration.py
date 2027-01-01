"""Membership lives outside every project sandbox. Project names are not capabilities."""
import json, os, re, secrets, time
from contextlib import closing
from threading import Lock
import accounts as a
import workspaces
import preferences
from pathlib import Path
from tinyleaf import projects, server
from tinyleaf._vendor.httpserver import JSONResponse

# Only a short-lived indication of a public viewer. Never send the token to a worker.
_guest_lock=Lock()
_guests={}
def viewer_seen(team,token):
    now=time.monotonic()
    with _guest_lock:
        for key in [key for key,(_,expiry) in _guests.items() if expiry<=now]:
            del _guests[key]
        _guests[team]=(token,now+13)

def anonymous_present(db,team):
    with _guest_lock:
        token,expiry=_guests.get(team,(None,0))
    return expiry>time.monotonic() and bool(db.execute(
        'SELECT 1 FROM viewer_links WHERE team=? AND token=?',(team,token)).fetchone())

PREFIX='/api/projects/team-'
def schema(db):
    db.executescript("""
    CREATE VIEW IF NOT EXISTS collaborator_identity AS
      SELECT u.id,u.email,u.state,
        CASE WHEN u.subject LIKE 'retired:%' THEN 'Deleted user'
             ELSE COALESCE(NULLIF(trim(p.first_name||' '||p.last_name),''),
                           substr(u.email,1,instr(u.email,'@')-1)) END AS display_name
      FROM users u LEFT JOIN profiles p ON p.user_id=u.id;
    CREATE TABLE IF NOT EXISTS teams(
      id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,title TEXT,owner INTEGER,modified INTEGER,ready INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS team_last_editor(team INTEGER PRIMARY KEY,user INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS viewer_links(team INTEGER PRIMARY KEY,token TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS team_links(
      team INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, access TEXT NOT NULL CHECK(access IN ('view','review','edit')));
    CREATE TABLE IF NOT EXISTS link_users(team INTEGER,user INTEGER,PRIMARY KEY(team,user));
    CREATE TABLE IF NOT EXISTS teammates(
      team INTEGER,user INTEGER,access TEXT CHECK(access IN ('edit','view')),PRIMARY KEY(team,user));
    CREATE TABLE IF NOT EXISTS reviewers(team INTEGER,user INTEGER,PRIMARY KEY(team,user));
    CREATE TABLE IF NOT EXISTS project_discussions(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL, project TEXT NOT NULL,
      device INTEGER NOT NULL, inode INTEGER NOT NULL, UNIQUE(owner,project,device,inode));
    CREATE TABLE IF NOT EXISTS team_chat(
      id INTEGER PRIMARY KEY,team INTEGER,user INTEGER,stamp INTEGER,body TEXT);
    CREATE TABLE IF NOT EXISTS team_notes(
      id INTEGER PRIMARY KEY,team INTEGER,user INTEGER,stamp INTEGER,file TEXT,line INTEGER,quote TEXT,body TEXT,resolved INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS chat_idx ON team_chat(team,id);
    """)

    # Existing comments keep their original line-only location.
    if not any(row[1]=='source_column' for row in db.execute('PRAGMA table_info(team_notes)')):
        db.execute('ALTER TABLE team_notes ADD COLUMN source_column INTEGER')

    # Keep the original file for delivery retries. An empty current path
    # detaches a deleted source even if the name is later reused.
    if not any(row[1]=='current_path' for row in db.execute('PRAGMA table_info(team_notes)')):
        db.execute('ALTER TABLE team_notes ADD COLUMN current_path TEXT')

    # NULL keeps existing rows and older clients independent. Keeping the ID
    # on the message also follows a private discussion when it becomes shared.
    for table in ('team_chat','team_notes'):
        if not any(row[1]=='delivery_id' for row in db.execute('PRAGMA table_info('+table+')')):
            db.execute('ALTER TABLE '+table+' ADD COLUMN delivery_id TEXT')
        db.execute('CREATE UNIQUE INDEX IF NOT EXISTS '+table+'_delivery ON '+table+
                   '(team,user,delivery_id) WHERE delivery_id IS NOT NULL')

    db.execute("""CREATE TABLE IF NOT EXISTS shared_sources(
        team INTEGER PRIMARY KEY,owner INTEGER NOT NULL,project TEXT NOT NULL,
        device INTEGER NOT NULL,inode INTEGER NOT NULL,UNIQUE(owner,project))""")

def source_path(owner,project):
    if not projects.valid(project) or re.fullmatch(r'team-[a-f0-9]{32}',project):
        return None
    if owner['state']=='owner':
        cfg=server._config
    else:
        root=a.BASE/'members'/str(owner['id'])/'data'
        cfg={'project_path':root/'Welcome','config_dir':root/'config'}
    main=Path(cfg['project_path'])
    path=main if project==main.name else projects.store(cfg)/project
    if path!=main and (projects.store(cfg).is_symlink() or Path(cfg['config_dir']).is_symlink()):return None
    if path.is_dir() and not path.is_symlink():
        return path.resolve()

def note_move(req,me):
    """Capture the project identity before a private file mutation."""
    if req.method=='POST' and (match:=re.fullmatch(r'/api/projects/([^/]+)/rename',req.path)):
        try:
            fields=req.json()
            old,new=fields['old_path'],fields['new_path']
            if not all(isinstance(p,str) and p.strip() and '\0' not in p for p in (old,new)):return None
        except (ValueError,KeyError,AttributeError,TypeError,RecursionError):
            return None
    elif req.method=='DELETE' and (match:=re.fullmatch(r'/api/projects/([^/]+)/files/(.+)',req.path)):
        old,new=match[2],None
    else:
        return None
    root=source_path(me,match[1])
    if not root:return None
    st=root.stat()
    # Match handlers._file_state_change even for paths containing ./ or //.
    old=os.path.relpath(os.path.join(root,old),root)
    if new is not None:new=os.path.relpath(os.path.join(root,new),root)
    return (me['id'],match[1],st.st_dev,st.st_ino),old,new

def move_notes(change):
    identity,old,new=change
    with closing(a.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        thread=db.execute('SELECT id FROM project_discussions WHERE owner=? AND project=? AND device=? AND inode=?',identity).fetchone()
        if not thread:return
        # Exact prefix matching treats underscores and percent signs literally.
        db.execute("""UPDATE team_notes
                      SET current_path=CASE WHEN ? IS NULL THEN ''
                          ELSE ? || substr(coalesce(current_path,file),length(?)+1) END
                      WHERE team=? AND (coalesce(current_path,file)=? OR
                          substr(coalesce(current_path,file),1,length(?)+1)=? || '/')""",
                   (new,new,old,-thread[0],old,old,old))

def source_route(path,uid):
    match=re.fullmatch(r'/api/projects/([^/]+)(/.*)?',path)
    if match:
        with closing(a.connect()) as db:
            row=db.execute("""SELECT t.name FROM shared_sources s JOIN teams t ON t.id=s.team
                WHERE s.owner=? AND s.project=?""",(uid,match[1])).fetchone()
        if row:return '/api/projects/'+row[0]+(match[2] or '')

def rooms(db,uid,name=None):
    return db.execute("""SELECT t.id,t.name,t.title,t.modified,u.email AS owner,
        u.display_name AS ownerName,editor.display_name AS modifiedBy,
        CASE WHEN editor.id=? THEN 1 ELSE 0 END AS modifiedByMe,
        CASE WHEN t.owner=? THEN 'owner' WHEN EXISTS(SELECT 1 FROM reviewers r WHERE r.team=m.team AND r.user=m.user) THEN 'review' ELSE COALESCE(m.access,l.access) END AS access
        FROM teams t JOIN collaborator_identity u ON t.owner=u.id LEFT JOIN teammates m ON t.id=m.team AND m.user=?
        LEFT JOIN team_last_editor e ON e.team=t.id
        LEFT JOIN collaborator_identity editor ON editor.id=e.user
        LEFT JOIN link_users g ON t.id=g.team AND g.user=?
        LEFT JOIN team_links l ON l.team=g.team
        WHERE t.ready AND (t.owner=? OR m.user IS NOT NULL OR l.team IS NOT NULL) AND u.state IN ('owner','approved')
        AND (? IS NULL OR t.name=?)""",(uid,uid,uid,uid,uid,name,name)).fetchall()

def details(db,room,uid):
    members=db.execute("""SELECT u.id,u.email,u.display_name AS displayName,CASE WHEN EXISTS(SELECT 1 FROM reviewers r WHERE r.team=m.team AND r.user=m.user) THEN 'review' ELSE m.access END AS access FROM teammates m JOIN collaborator_identity u ON u.id=m.user
        WHERE m.team=? ORDER BY u.email""",(room['id'],))
    chats=db.execute("""SELECT c.id,c.stamp,c.body,u.email,u.display_name AS displayName FROM team_chat c JOIN collaborator_identity u ON u.id=c.user
        WHERE c.team=? ORDER BY c.id DESC LIMIT 100""",(room['id'],)).fetchall()
    notes=db.execute('''SELECT n.id,n.stamp,coalesce(nullif(n.current_path,''),n.file) AS file,
        coalesce(n.current_path='',0) AS removed,n.line,n.source_column AS "column",n.quote,n.body,n.resolved,u.email,u.display_name AS displayName FROM team_notes n
        JOIN collaborator_identity u ON n.user=u.id WHERE n.team=? ORDER BY n.id DESC LIMIT 200''',(room['id'],))
    link=db.execute('SELECT token,access FROM team_links WHERE team=?',(room['id'],)).fetchone()
    sharing={'linkAccess':link['access'] if link else None}
    if link and room['access']=='owner':sharing['linkToken']=link['token']
    if link and link['access']=='view' and room['access']=='owner':
        guest=db.execute('SELECT token FROM viewer_links WHERE team=?',(room['id'],)).fetchone()
        if guest:sharing['viewerToken']=guest[0]
    return dict(room)|sharing|{'notes':[dict(n) for n in notes],'members':[dict(m) for m in members],'messages':[dict(c) for c in reversed(chats)],'self':uid}

def valid_message(body,limit):
    # Text areas accept pasted indentation, line breaks and joined emoji.
    return (isinstance(body,str) and 0<len(body)<=limit and bool(body.strip())
            and all(c.isprintable() or c in '\n\t\u200d\u200c\u00a0' for c in body))

async def handle(req,me):
    uid=me['id']
    if req.path=='/account/teams' and req.method=='GET':
        with closing(a.connect()) as db:
            sources={r['team']:r['project'] for r in db.execute('SELECT team,project FROM shared_sources WHERE owner=?',(uid,))}
            result=[]
            for r in rooms(db,uid):
                result.append(dict(r,source=sources.get(r['id'])))
            return JSONResponse(result,headers={'Cache-Control':'no-store'})
    if req.path=='/account/teams/join' and req.method=='POST':
        if len(req.body)>512:return a.failed('Invalid link',400)
        try:token=req.json().get('token')
        except (ValueError,AttributeError):return a.failed('Invalid link',400)
        if not isinstance(token,str) or not re.fullmatch('[a-f0-9]{64}',token):return a.failed('Invalid link',400)
        with closing(a.connect()) as db,db:
            db.execute('BEGIN IMMEDIATE')
            row=db.execute("""SELECT t.id,t.name,t.owner FROM teams t JOIN team_links l ON t.id=l.team
                JOIN users u ON u.id=t.owner WHERE t.ready AND l.token=? AND u.state IN ('owner','approved')""",(token,)).fetchone()
            if not row:return a.failed('Sharing link unavailable',404)
            if row['owner']!=uid and not db.execute('SELECT 1 FROM teammates WHERE team=? AND user=?',(row['id'],uid)).fetchone():
                db.execute('INSERT OR IGNORE INTO link_users VALUES(?,?)',(row['id'],uid))
            return JSONResponse({'name':row['name']},headers={'Cache-Control':'no-store'})
    if req.path=='/account/teams/create':
        return a.failed('Refresh the page to share this project directly.',409)
    if req.path=='/account/teams/manage' and req.method=='POST':
        if len(req.body)>12000:return a.failed('Too large',413)
        try:data=req.json()
        except (ValueError,RecursionError):return a.failed('Invalid request',400)
        if not isinstance(data,dict) or not isinstance(data.get('name'),str):return a.failed('Invalid request',400)
        action=data.get('action')
        with closing(a.connect()) as db,db:
            if action:db.execute('BEGIN IMMEDIATE')
            if action=='link' and data.get('access') not in ('view','review','edit','off'):
                return a.failed('Invalid permission',400)
            if action=='invite' or (action=='link' and data['access']!='off'):
                source=db.execute('''SELECT s.project FROM shared_sources s JOIN teams t ON s.team=t.id
                    WHERE t.owner=? AND t.name=?''',(uid,data['name'])).fetchone()
                if preferences.trashed(db,uid,source[0] if source else data['name']):
                    return a.failed('Restore the project before sharing it.',409)
            recipients=[]
            if action=='invite':
                if data.get('direct') is not True and not db.execute('SELECT 1 FROM teams WHERE name=? AND owner=? AND ready',(data['name'],uid)).fetchone():
                    return a.failed('Only the owner can change access')
                email=data.get('email')
                if not isinstance(email,str) or not email.isascii() or data.get('access') not in ('view','edit','review'):
                    return a.failed('Invalid invitation',400)
                addresses=set(x.strip().lower() for x in email.split(','))
                if len(addresses)>50:return a.failed('Too many addresses',400)
                for address in addresses:
                    user=db.execute("SELECT id FROM users WHERE email=? AND id<>? AND state IN ('approved','owner')",(address,uid)).fetchone()
                    if not user:return a.failed('请使用其他已获批准账号的主邮箱。',400)
                    recipients.append(user[0])
            private=None
            if data.get('direct') is True:
                project=data['name']
                if action not in (None,'invite','link','chat','comment','resolve','reopen'):return a.failed('Invalid action',400)
                path=source_path(me,project)
                if not path:return a.failed('Project unavailable',404)
                st=path.stat()
                row=db.execute("""SELECT t.name,s.device,s.inode FROM shared_sources s
                    JOIN teams t ON t.id=s.team WHERE s.owner=? AND s.project=?""",(uid,project)).fetchone()
                if row:
                    if (row['device'],row['inode'])!=(st.st_dev,st.st_ino):return a.failed('Project changed',409)
                    data['name']=row['name']
                elif action!='invite' and not (action=='link' and data['access']!='off'):
                    # Project discussions exist before sharing. Never grant access or
                    # switch the editor to collaboration mode just to post a message.
                    identity=(uid,project,st.st_dev,st.st_ino)
                    if action:
                        db.execute('INSERT OR IGNORE INTO project_discussions(owner,project,device,inode) VALUES(?,?,?,?)',identity)
                    thread=db.execute('SELECT id FROM project_discussions WHERE owner=? AND project=? AND device=? AND inode=?',identity).fetchone()
                    private=dict(id=-thread[0] if thread else 0,owner=me['email'],access='owner')
                else:
                    if a.throttle(req,'create-team',uid):return a.failed('Try again later',429)
                    try:workspaces.hidden_paths(path)
                    except (ValueError,OSError):return a.failed('Remove project links or special files before sharing.',409)
                    data['name']='team-'+secrets.token_hex(16)
                    title=data.get('title')
                    if not isinstance(title,str) or not title.strip() or not title.isprintable() or len(title)>180:title=project
                    tid=db.execute('INSERT INTO teams(name,title,owner,modified,ready) VALUES(?,?,?,?,1)',
                        (data['name'],title,uid,int(time.time()))).lastrowid
                    from tinyleaf import tracking
                    cfg=server._config if me['state']=='owner' else {'config_dir':a.BASE/'members'/str(uid)/'data'/'config'}
                    old=tracking.location(cfg,path)
                    if old.is_file() and not old.is_symlink() and old.resolve()==old.absolute():
                        dest=a.BASE/'members'/str(-tid)/'data'/'config'
                        dest.mkdir(parents=True,exist_ok=True,mode=0o700)
                        if dest.resolve()!=dest.absolute():raise ValueError('Invalid workspace')
                        records=tracking.read(old)
                        tracking.write(dest/old.name,{k:v for k,v in records.items() if not any(p.startswith('.') for p in k.split('/'))})
                    db.execute('INSERT INTO shared_sources VALUES(?,?,?,?,?)',(tid,uid,project,st.st_dev,st.st_ino))
                    thread=db.execute('SELECT id FROM project_discussions WHERE owner=? AND project=? AND device=? AND inode=?',
                                      (uid,project,st.st_dev,st.st_ino)).fetchone()
                    if thread:
                        for table in ('team_chat','team_notes'):
                            db.execute('UPDATE '+table+' SET team=? WHERE team=?',(tid,-thread[0]))
                        db.execute('DELETE FROM project_discussions WHERE id=?',(thread[0],))
            found=[private] if private else rooms(db,uid,data['name'])
            if not found:return a.failed('Project access denied')
            room=found[0];tid=room['id']
            delivery=data.get('deliveryId')
            if action in ('comment','chat') and delivery is not None:
                if not isinstance(delivery,str) or not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}',delivery):
                    return a.failed('Invalid delivery ID',400)
            if action in ('comment','resolve','reopen'):
                if room['access']=='view':return a.failed('Read only')
                if action=='comment':
                    file,line,quote,body=[data.get(k) for k in ('file','line','quote','body')]
                    column=data.get('column')
                    if column is not None and (type(column)!=int or not 0<=column<=8000000):
                        return a.failed('Invalid comment column',400)
                    if not (type(line)==int and 1<=line<=5000000 and isinstance(file,str) and 0<len(file)<500 and file.isprintable()
                            and all(part not in ('','.','..') for part in file.split('/')) and isinstance(quote,str) and len(quote)<=300
                            and valid_message(body,1500)):
                        return a.failed('Invalid comment',400)
                    # The write transaction serializes concurrent retries. Never
                    # change an existing comment or reset its resolved state.
                    prior=delivery and db.execute('SELECT file,line,quote,body,source_column FROM team_notes WHERE team=? AND user=? AND delivery_id=?',
                                                 (tid,uid,delivery)).fetchone()
                    if prior:
                        if tuple(prior)!=(file,line,quote,body.strip(),column):return a.failed('Comment changed',409)
                    else:
                        db.execute('INSERT INTO team_notes(team,user,stamp,file,line,quote,body,delivery_id,source_column) VALUES(?,?,?,?,?,?,?,?,?)',
                            (tid,uid,int(time.time()),file,line,quote,body.strip(),delivery,column))
                elif type(data.get('id')) is int and 0<data['id']<2**63:
                    resolved=int(action=='resolve')
                    if not db.execute('UPDATE team_notes SET resolved=? WHERE id=? AND team=? AND resolved<>?',
                                      (resolved,data['id'],tid,resolved)).rowcount:
                        return a.failed('Comment changed. Refresh and try again.',409)
                else:
                    return a.failed('Invalid comment',400)
            elif action=='chat':
                body=data.get('body')
                if not valid_message(body,2000):
                    return a.failed('Invalid message',400)
                prior=delivery and db.execute('SELECT body FROM team_chat WHERE team=? AND user=? AND delivery_id=?',
                                             (tid,uid,delivery)).fetchone()
                if prior:
                    if prior[0]!=body.strip():return a.failed('Message changed',409)
                else:
                    db.execute('INSERT INTO team_chat(team,user,stamp,body,delivery_id) VALUES(?,?,?,?,?)',
                               (tid,uid,int(time.time()),body.strip(),delivery))
            elif action:
                if room['access']!='owner':return a.failed('Only the owner can change access')
                if action=='link':
                    if 'previousLink' in data:
                        link=db.execute('SELECT token,access FROM team_links WHERE team=?',(tid,)).fetchone()
                        if data['previousLink']!=(dict(link) if link else None):
                            return a.failed('Link changed. Reopen Share to refresh. 链接已变化，请重新打开分享窗口。',409)
                    if data['access']=='view':
                        db.execute('INSERT OR IGNORE INTO viewer_links VALUES(?,?)',(tid,secrets.token_hex(32)))
                    else:
                        db.execute('DELETE FROM viewer_links WHERE team=?',(tid,))
                    if data['access']=='off':
                        db.execute('DELETE FROM team_links WHERE team=?',(tid,))
                        db.execute('DELETE FROM link_users WHERE team=?',(tid,))
                    else:
                        db.execute("""INSERT INTO team_links VALUES(?,?,?)
                            ON CONFLICT(team) DO UPDATE SET access=excluded.access""",(tid,secrets.token_hex(32),data['access']))
                elif action=='invite':
                    if any(db.execute('SELECT 1 FROM teammates WHERE team=? AND user=?',(tid,user)).fetchone() for user in recipients):
                        return a.failed('Already shared',409)
                    for user in recipients:
                        db.execute('DELETE FROM link_users WHERE team=? AND user=?',(tid,user))
                        db.execute('INSERT INTO teammates VALUES(?,?,?)',(tid,user,'view' if data['access']=='review' else data['access']))
                        if data['access']=='review':db.execute('INSERT INTO reviewers VALUES(?,?)',(tid,user))
                elif type(data.get('user')) is int and 0<data['user']<2**63 and action in ('edit','view','review','remove'):
                    current=db.execute('''SELECT CASE WHEN r.user IS NULL THEN m.access ELSE 'review' END,u.email
                        FROM teammates m JOIN users u ON u.id=m.user LEFT JOIN reviewers r ON r.team=m.team AND r.user=m.user
                        WHERE m.team=? AND m.user=?''',(tid,data['user'])).fetchone()
                    if not current or data.get('previousAccess',current[0])!=current[0] or data.get('previousEmail',current[1])!=current[1]:
                        return a.failed('Access changed. Reopen Share to refresh. 权限已变化，请重新打开分享窗口。',409)
                    db.execute('DELETE FROM reviewers WHERE team=? AND user=?',(tid,data['user']))
                    if action=='review':
                        db.execute('INSERT INTO reviewers SELECT team,user FROM teammates WHERE team=? AND user=?',(tid,data['user']))
                        action='view'
                    if action=='remove':db.execute('DELETE FROM teammates WHERE team=? AND user=?',(tid,data['user']))
                    else:db.execute('UPDATE teammates SET access=? WHERE team=? AND user=?',(action,tid,data['user']))
                else:return a.failed('Invalid request',400)
            return JSONResponse(details(db,room,uid))
    match=re.fullmatch(r'/api/projects/(team-[0-9a-f]{32})/(.+)',req.path)
    if not match:return a.failed('Unknown shared project',404)
    name,route=match.groups()
    if any(x in ('','.','..') for x in route.split('/')):return a.failed('Invalid path',400)
    with closing(a.connect()) as db:
        found=rooms(db,uid,name)
    if not found:return a.failed('Project access denied')
    room=found[0];edit=room['access'] in ('owner','edit')
    if route=="reader-build" and req.method=="POST" and room["access"]=="view":
        import reader_build
        if len(req.body)>4096:return a.failed("Invalid request",400)
        with closing(a.connect()) as db:
            src=db.execute("SELECT s.*,u.state,u.id FROM shared_sources s JOIN users u ON s.owner=u.id WHERE team=?",(room["id"],)).fetchone()
        path=source_path(src,src["project"]) if src else None
        if not path:return a.failed("Project unavailable",404)
        return await reader_build.request(src,path,req.json())
    allowed=req.method in ('GET','HEAD') and re.fullmatch(r'files(/.+)?|check/.+|output/.+|config|symbols|wordcount|search|export|synctex(/forward)?|versions(/[0-9]+)?|compile/[a-zA-Z0-9_-]+/stream',route)
    new_asset=req.method=='POST' and route.startswith('new-asset/')
    replace_pdf=req.method=='POST' and route.startswith('replace-pdf/') and room['access']=='owner'
    if replace_pdf or (edit and new_asset):allowed=True
    if edit and req.method=='POST' and (route in ('compile','mkdir','clean-cache') or re.fullmatch('compile/[a-f0-9]+/cancel',route)):allowed=True
    if edit and req.method=='PUT' and route.startswith('files/'):
        req.path='/api/projects/'+name+'/create-text/'+route[6:]
        allowed=True
    if edit and req.method=='PUT' and route=='config':allowed=True
    if edit and req.method=='PUT' and re.fullmatch(r'versions/[0-9]+',route):allowed=True
    if req.method=='POST' and route=='sync':
        if len(req.body)>4000000:return a.failed('Edit too large',413)
        try:data=req.json()
        except (ValueError,RecursionError):return a.failed('Invalid request',400)
        if not isinstance(data,dict):return a.failed('Invalid request',400)
        if not edit and data.get('decision') is not None:return a.failed('Only editors can decide')
        if room['access']=='view' and data.get('changes') is not None:return a.failed('Read only')
        if room['access']=='review':data['tracking']=True
        data['author']=me['email'];data['uid']=uid;data['access']=room['access']
        allowed=True
    if not allowed:return a.failed('This action is unavailable in a shared project')
    with closing(a.connect()) as db:
        if req.method=='POST' and route=='sync':
            data['anonymousPresent']=anonymous_present(db,room['id'])
            profile=db.execute('SELECT display_name FROM collaborator_identity WHERE id=?',(uid,)).fetchone()
            data['displayName']=profile[0] if profile else ''
            req.body=json.dumps(data,ensure_ascii=True).encode()
        src=db.execute("""SELECT s.*,u.state,u.id FROM shared_sources s JOIN users u ON s.owner=u.id
                          WHERE team=?""",(room['id'],)).fetchone()
    mount=None
    if src:
        path=source_path(src,src['project'])
        if not path:return a.failed('Project unavailable',404)
        st=path.stat()
        if (st.st_dev,st.st_ino)!=(src['device'],src['inode']):return a.failed('Project changed',409)
        if any(p.startswith('.') for p in route.split('/')):return a.failed('Private file')
        if route=='sync' and any(p.startswith('.') for p in str(data.get('file')).split('/')):return a.failed('Private file')
        if route=='mkdir':
            try:folder=req.json().get('path','').strip()
            except (ValueError,AttributeError):return a.failed('Invalid path',400)
            if any(not part or part.startswith('.') for part in folder.split('/')):return a.failed('Invalid path',400)
        if req.method=='PUT' and route=='config' and room['access']!='owner':return a.failed('Owner only')
        mount=(path,name)
    result=await workspaces.forward(a.BASE,-room['id'],req,mount)
    applied=result.headers.pop('X-Edit-Applied',None)=='1'
    changed=new_asset or (replace_pdf and applied) or (route=='sync' and req.method=='POST' and applied) or (
        req.method=='PUT' and route.startswith('files/')) or (req.method=='POST' and route=='mkdir')
    if changed and 200<=result.status_code<300:
        with closing(a.connect()) as db,db:
            db.execute('INSERT OR REPLACE INTO team_last_editor VALUES(?,?)',(room['id'],uid))
            db.execute('UPDATE teams SET modified=? WHERE id=?',(int(time.time()),room['id']))
    return result
