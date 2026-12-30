"""Public password accounts and workspace approval. Local SSH uses a separate token."""
import asyncio
from contextlib import closing
from collections import Counter
import html
from pathlib import Path
from urllib.parse import quote
import sqlite3
import time

import workspaces
import recovery
import registration
import closure
import email_settings
import collaboration
import project_urls
import json
from tinyleaf import live
import preferences
import chat_history
import paper_api
from tinyleaf import server
from tinyleaf._vendor.httpserver import JSONResponse, Response

HOST='papers.example.org'
HERE=Path(__file__).resolve().parent
BASE=HERE/'state'

def connect():
    BASE.mkdir(mode=0o700,parents=True,exist_ok=True)
    db=sqlite3.connect(BASE/'accounts.db')
    db.row_factory=sqlite3.Row
    return db

def setup():
    with closing(connect()) as db:
        registration.schema(db)
        closure.schema(db)
        recovery.schema(db)
        email_settings.schema(db)
        collaboration.schema(db)
        project_urls.schema(db)
        preferences.schema(db)
        chat_history.schema(db)
        import github_sync
        github_sync.schema(db)
        import group_ai
        group_ai.schema(db)
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY, subject TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL UNIQUE, note TEXT NOT NULL,
          state TEXT NOT NULL CHECK(state IN ('owner','pending','approved','rejected','disabled')),
          created INTEGER NOT NULL, updated INTEGER NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS single_owner ON users(state) WHERE state='owner';
        CREATE TABLE IF NOT EXISTS affiliations(
          user_id INTEGER PRIMARY KEY,institution TEXT NOT NULL,position TEXT NOT NULL,department TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS profiles(
          user_id INTEGER PRIMARY KEY,first_name TEXT NOT NULL,last_name TEXT NOT NULL);
        -- Existing profiles, including intentionally cleared names, are authoritative.
        INSERT OR IGNORE INTO profiles(user_id,first_name,last_name)
          SELECT id,substr(email,1,instr(email,'@')-1),''
          FROM users WHERE subject NOT LIKE 'retired:%' AND instr(email,'@')>1;
        CREATE TABLE IF NOT EXISTS passwords(user_id INTEGER PRIMARY KEY, encoded TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS session_users ON sessions(user_id);
        CREATE TABLE IF NOT EXISTS decisions (
          id INTEGER PRIMARY KEY, actor INTEGER, target INTEGER, action TEXT, stamp INTEGER);
        """)
        paper_api.schema(db)

import hashlib, re, secrets
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

COOKIE='__Host-workspace'
TTL=30*86400
hasher=PasswordHasher(parallelism=1)
dummy=hasher.hash(secrets.token_hex(32))
slots=asyncio.Semaphore(2)
attempts={}
EMAIL=re.compile(r"[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")

def throttle(req,action,email):
    now=time.monotonic()
    if len(attempts)>5000:
        for key in list(attempts):
            if attempts[key][0]<=now:del attempts[key]
        if len(attempts)>5000:return True
    for key,limit in [(('ip',req.headers.get('cf-connecting-ip')),30),
                      ((action,email),10),(('all',),300)]:
        until,count=attempts.get(key,(0,0))
        if now>=until:until,count=now+300,0
        if count>=limit:return True
        attempts[key]=(until,count+1)
    return False

def failed(message,status=403):
    return JSONResponse({'error':message},status_code=status)

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

# Legacy credentials must still be usable for login and password changes.
def password_ok(p):
    return isinstance(p,str) and 8<=len(p)<=128 and bool(p.strip()) and p.isprintable()

def new_password_error(p,email, *, english=False):
    if not isinstance(p,str) or not 8<=len(p)<=72:
        return ('Use 8–72 characters for your password.' if english else '新密码长度须为 8–72 个字符。')
    symbols='@#$%^&*()-_=+[]{};:<>/?!£€.,'
    if any(not (c.isascii() and c.isalnum()) and c not in symbols for c in p):
        return ('Use letters, digits or these symbols without spaces: ' if english else '请使用英文字母、数字或以下符号，不含空格：')+symbols
    if email in p or email.partition('@')[0] in p or p in email:
        return ('Avoid using your email address or username in your password.' if english else '新密码不能包含邮箱地址或邮箱用户名。')
    counts=Counter(p.lower())
    for part in {email.lower(),*email.lower().split('@'),*re.split(r'\W+',email.lower())}:
        matches=sum((counts & Counter(part)).values())
        if 2*matches>0.7*(len(p)+len(part)):
            return ('Choose a password less similar to your email address.' if english else '新密码与邮箱过于相似，请换一个密码。')
    return None

def hash_if_valid(encoded,password,new):
    if encoded:
        try:hasher.verify(encoded,password)
        except VerifyMismatchError:return None
    return hasher.hash(new) if new else encoded

def reset(db,uid,encoded):
    db.execute('DELETE FROM paper_keys WHERE user_id=?',(uid,))
    closure.invalidate(db,uid,'password')
    recovery.clear(db,uid)
    db.execute('DELETE FROM address_checks WHERE user_id=?',(uid,))
    db.execute('INSERT OR REPLACE INTO passwords VALUES(?,?)',(uid,encoded))
    db.execute('DELETE FROM sessions WHERE user_id=?',(uid,))

def account_context(user):
    # Detect stale forms after switching accounts or changing the primary address.
    return digest(json.dumps([user['id'], user['email'], user['state']]))

def session(value=''):
    res=JSONResponse({'authenticated':bool(value)})
    res.set_cookie(COOKIE,value,max_age=TTL if value else 0,httponly=True,
                   samesite='Lax',secure=True,path='/')
    return res

async def credentials(req,action,data,me,sid):
    registering=action=='register'
    changing=action=='password'
    if changing and not me:return failed('请重新登录',401)
    email=me['email'] if changing else data.get('email')
    if not isinstance(email,str) or len(email)>254:return failed('请填写有效邮箱',400)
    email=email.strip().lower()
    if not email.isascii() or (registering and not EMAIL.fullmatch(email)):
        return failed('请填写有效邮箱',400)
    p=data.get('password')
    new=p if registering else data.get('new') if changing else ''
    if registering or changing:
        error=new_password_error(p if registering else new,email)
        if error:return failed(error,400)
    if not registering and not password_ok(p):return failed('邮箱或密码有误',401)
    if changing and p==new:return failed('新密码不能与当前密码相同。',400)
    note=data.get('note','')
    if not isinstance(note,str) or len(note)>300 or any(0xd800<=ord(c)<=0xdfff for c in note):
        return failed('申请说明最多 300 字',400)
    if slots.locked() or throttle(req,action,email):return failed('尝试频繁，请稍后再试',429)
    if registering:
        with closing(connect()) as db,db:
            db.execute('BEGIN IMMEDIATE')
            proof,error=registration.check(db,email,data.get('code'))
            if error is not None:return error
    query='SELECT id,encoded FROM users JOIN passwords ON user_id=id WHERE email=?'
    with closing(connect()) as db:
        row=db.execute(query,(email,)).fetchone()
    async with slots:
        encoded=await asyncio.to_thread(hash_if_valid,None if registering else row['encoded'] if row else dummy,p,new)
    now=int(time.time())
    with closing(connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        if registering:
            if not db.execute('DELETE FROM signup_codes WHERE email=? AND proof=? AND expires>?',(email,proof,int(time.time()))).rowcount:
                return failed(registration.INVALID,400)
            if registration.taken(db,email):
                return failed('无法注册该邮箱，请登录或联系管理员。',409)
            try:
                uid=db.execute("INSERT INTO users VALUES(NULL,?,?,?,'pending',?,?)",
                    ('local:'+secrets.token_hex(20),email,note.strip(),now,now)).lastrowid
            except sqlite3.IntegrityError:return failed('无法注册该邮箱，请登录或联系管理员。',409)
            db.execute("INSERT INTO profiles(user_id,first_name,last_name) VALUES(?,?,'')",
                       (uid,email.partition('@')[0]))
            reset(db,uid,encoded)
            db.execute("INSERT INTO decisions VALUES(NULL,?,?,'apply',?)",(uid,uid,now))
        else:
            if not encoded or not row or db.execute(query,(email,)).fetchone()!=row:
                return failed('邮箱或密码有误',401)
            uid=row['id']
            if changing:
                if not db.execute('SELECT 1 FROM sessions WHERE digest=? AND user_id=? AND expires>?',(sid,uid,now)).fetchone():
                    return failed('请重新登录',401)
                reset(db,uid,encoded)
        value=secrets.token_urlsafe(32)
        db.execute('DELETE FROM sessions WHERE expires<=? OR digest=?',(now,sid))
        db.execute('INSERT INTO sessions VALUES(?,?,?)',(digest(value),uid,now+TTL))
    return session(value)

def update(me,action,data):
    now=int(time.time())
    with closing(connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        actor=me['id']
        uid=data.get('id')
        if type(uid)!=int or not 0<uid<2**63:return False
        row=db.execute("SELECT state,id,email FROM users WHERE id=? AND subject NOT LIKE 'retired:%' AND NOT EXISTS (SELECT 1 FROM closure_requests WHERE user_id=users.id )",(uid,)).fetchone()
        if row and 'expected' in data and data['expected']!=account_context(row):return False
        if not row or action not in {'pending':('approved','rejected'),'approved':('disabled',),
                'rejected':('approved',),'disabled':('approved',)}.get(row[0],()):return False
        if action in ('disabled','rejected'):recovery.clear(db,uid)
        db.execute('UPDATE users SET state=?,updated=? WHERE id=?',(action,now,uid))
        db.execute('DELETE FROM sessions WHERE user_id=? AND ? IN ("disabled","rejected")',(uid,action))
        db.execute('INSERT INTO decisions(actor,target,action,stamp) VALUES(?,?,?,?)',(actor,uid,action,now))
    return True

def page(text):
    return Response(body=text,content_type='text/html; charset=utf-8',headers={'X-Frame-Options':'DENY','Cache-Control':'no-store'})

def redirect(url):
    return Response(body='',status_code=303,headers={'Location':url})

@server.app.on_response_started
def paper_activity_header(req, response):
    activity = getattr(req.state, 'paper_activity', None)
    if activity and response.status_code == 200:
        response.headers['X-Paper-Activity'] = activity


@server.app.after_request
def finish_note_move(req,response):
    change=getattr(req.state,'note_move',None)
    if change and response.status_code==200:
        collaboration.move_notes(change)

async def handle(req,token):
    path=req.path
    if path.startswith(paper_api.PREFIX):
        return await paper_api.handle(req)
    project_page=re.fullmatch(r"/project/([a-f0-9]{24})/?",path)
    post=req.method=='POST'
    read=req.method in ('GET','HEAD')
    if not read and (req.headers.get('origin')!='https://'+HOST or
        req.headers.get('sec-fetch-site','same-origin')!='same-origin'):
        return failed('Invalid origin')
    if read and path.startswith(('/static/','/vendor/')):return None
    if read and path in ('/api-guide','/api-guide/'):
        return page((HERE/'api-guide.html').read_text())
    if path=='/view' and read:
        return page((HERE/'viewer.html').read_text())
    if path=='/view/read' and post:
        import viewer
        return await viewer.read(req)
    sid=digest(req.cookies.get(COOKIE,''))
    with closing(connect()) as db,db:
        me=db.execute('SELECT users.* FROM users JOIN sessions ON id=user_id WHERE digest=? AND expires>?',
                      (sid,int(time.time()))).fetchone()
        # Piggyback on the normal editor sync, including forwarded workspaces.
        editor = re.fullmatch(r'/api/projects/([^/]+)/(?:sync|config)', path)
        if me and editor:
            req.state.paper_activity=paper_api.activity(db, me['id'], editor[1])
        workspace=req.headers.get('x-workspace-id')
        if workspace is not None and (not me or workspace!=str(me['id'])):
            return failed('登录账号已切换，请刷新页面。 Account changed. Reload this page.',401)
        expected=req.headers.get('x-account-context')
        if expected is not None and (not me or expected!=account_context(me)):
            return failed('账号信息已变更，请刷新页面后重试。',409)
        if post and path=='/api/auth/logout':
            db.execute('DELETE FROM address_checks WHERE sid=?',(sid,))
            db.execute('DELETE FROM sessions WHERE digest=?',(sid,))
            return session()
    role=me['state'] if me else None
    if read and path==recovery.PATH:
        return page((HERE/'recover.html').read_text().replace('__MAIL__',str(recovery.mail_ready()).lower()))
    if read and path in ('/login','/register'):
        if me:return redirect('/')
        return page((HERE/'auth.html').read_text().replace('__MODE__',path[1:]))
    if path in ('/account/profile','/account/affiliation','/account/logout-others','/account/emails'):
        if role not in ('owner','approved'):return failed('请重新登录',401)
        if post:
            if len(req.body)>2048 or req.headers.get('content-type','').split(';')[0]!='application/json':
                return failed('Invalid request',400)
            try:data=req.json()
            except (ValueError,RecursionError):return failed('Invalid request',400)
            if not isinstance(data,dict):return failed('Invalid request',400)
        elif req.method!='GET' or path!='/account/profile':return failed('Invalid request',405)
        if path=='/account/emails':
            return await email_settings.handle(req,data,me,sid)
        uid=me['id']
        with closing(connect()) as db,db:
            if post:
                db.execute('BEGIN IMMEDIATE')
                if not db.execute('SELECT 1 FROM sessions WHERE user_id=? AND digest=? AND expires>?',(uid,sid,time.time())).fetchone():
                    return failed('请重新登录',401)
                if path=='/account/logout-others':
                    db.execute('DELETE FROM sessions WHERE user_id=? AND digest<>?',(uid,sid))
                elif path=='/account/affiliation':
                    fields=[data.get(key) for key in ('institution','position','department')]
                    if not all(isinstance(v,str) and len(v)<=120 and v.isprintable() for v in fields):
                        return failed('Invalid affiliation',400)
                    address=data.get('email',me['email'])
                    if not isinstance(address,str):return failed('Invalid email',400)
                    values=[v.strip() for v in fields]
                    if address==me['email']:
                        db.execute('INSERT OR REPLACE INTO affiliations VALUES(?,?,?,?)',(uid,*values))
                    elif not db.execute('UPDATE additional_emails SET institution=?,position=?,department=? WHERE user_id=? AND email=?',(*values,uid,address)).rowcount:
                        return failed('Invalid email',400)
                else:
                    names=[data.get(k) for k in ('first','last')]
                    if not all(isinstance(n,str) and len(n)<=80 and n.isprintable() for n in names):
                        return failed('Invalid name',400)
                    db.execute('INSERT OR REPLACE INTO profiles VALUES(?,?,?)',(uid,*(n.strip() for n in names)))
            emails=email_settings.addresses(db,uid)
            affiliation=db.execute('SELECT institution,position,department FROM affiliations WHERE user_id=?',(uid,)).fetchone()
            profile=db.execute('SELECT first_name,last_name FROM profiles WHERE user_id=?',(uid,)).fetchone()
            count=db.execute('SELECT COUNT(*) FROM sessions WHERE user_id=? AND expires>? AND digest<>?',(uid,time.time(),sid)).fetchone()[0]
        first,last=profile or ('','')
        return JSONResponse({'first':first,'last':last,'email':me['email'],'others':count,
                                 'emails':emails,'affiliation':dict(affiliation) if affiliation else {}},
                                headers={'Cache-Control':'private, no-store'})
    reset_paths=('/account/forgot','/account/reset-check','/account/reset','/account/reset-link')
    if post and path in reset_paths+('/account/closure','/account/register-code','/account/login','/account/register','/account/password','/account/action'):
        if len(req.body)>8192 or req.headers.get('content-type','').split(';')[0]!='application/json':
            return failed('Invalid request',400)
        try:data=req.json()
        except (ValueError,RecursionError):return failed('Invalid JSON',400)
        if not isinstance(data,dict):return failed('Invalid request',400)
        if path=='/account/closure':return await closure.handle(req,me,sid,data)
        if path=='/account/register-code':return await registration.send(req,data)
        if path in reset_paths:return await recovery.handle(req,data,role)
        if path!='/account/action':return await credentials(req,path.split('/')[-1],data,me,sid)
        action=data.get('action')
        if role!='owner' or not isinstance(action,str) or not update(me,action,data):
            return failed('操作未获授权或状态已更新，请刷新页面。')
        if action=='disabled':
            async with workspaces.lock:await workspaces.stop(data['id'])
        return JSONResponse({'ok':True})
    if not me:
        if read and project_page:return redirect('/login?project='+project_page[1])
        if read and path=='/' and req.query_params.get('project'):
            return redirect('/login?legacy='+quote(req.query_params['project'][0],safe=''))
        if read and path in ('/','/index.html','/account','/user/settings'):return redirect('/login')
        return failed('请登录',401)
    if path=='/account/pending-registrations' and req.method=='GET':
        if role!='owner':return failed('Forbidden',403)
        with closing(connect()) as db:
            pending=db.execute("SELECT 1 FROM users WHERE state='pending' AND subject NOT LIKE 'retired:%' LIMIT 1").fetchone()
        return JSONResponse({'pending':bool(pending)},headers={'Cache-Control':'no-store'})
    if path=='/account/users' and role=='owner' and req.method=='GET':
        with closing(connect()) as db:
            users=db.execute("""SELECT id,email,note,state,created,updated,
                (SELECT ticket FROM closure_requests WHERE user_id=users.id) AS ticket,
                (SELECT stamp FROM closure_requests WHERE user_id=users.id) AS requested,
                (SELECT stamp FROM reset_requests WHERE user_id=users.id AND manual=1
                AND stamp>strftime('%s','now')-86400) AS recoveryStamp FROM users
                WHERE state!='owner' AND subject NOT LIKE 'retired:%' ORDER BY state='pending' DESC,updated DESC""")
            return JSONResponse([dict(r,recovery=int(r["recoveryStamp"] is not None),expected=account_context(r)) for r in users],headers={'Cache-Control':'no-store'})
    def themed_page(filename):
        text=(HERE/filename).read_text().replace('__ID__',str(me['id'])).replace('__STATE__',role).replace('__EMAIL__',html.escape(me['email']))
        with closing(connect()) as db:
            fragment=''
            if role!='owner':
                pending=db.execute('SELECT ticket FROM closure_requests WHERE user_id=?',(me['id'],)).fetchone()
                fragment=(HERE/'closure.html').read_text().replace('__TICKET__',pending[0] if pending else '')
            text=text.replace('<!--closure-->',fragment).replace('__ACCOUNT_CONTEXT__',account_context(me))
            text=preferences.theme_page(db,me['id'],text)
        return page(text)
    if read and path=='/user/settings' and role in ('owner','approved'):
        return themed_page('settings.html')
    if path in ('/account','/user/settings') or (path in ('/','/index.html') and role not in ('owner','approved')):
        return themed_page('account.html')
    if role not in ('owner','approved'):return failed('需要管理员批准后才能使用工作区。')
    if path=='/account/paper-key':
        return await paper_api.manage(req,me,sid)
    if 'x-extension-project' in req.headers:
        target=re.fullmatch(r'/api/projects/([^/]+)/new-asset/.+',path)
        if not post or not target or workspace!=str(me['id']):return failed('Project access denied')
        with closing(connect()) as db:
            if project_urls.editable(db,me,target[1])!=req.headers['x-extension-project']:
                return failed('Project access denied')
    if post and path=='/account/github-sync':
        import github_sync
        return await github_sync.handle(req,me)
    if post and path=='/account/extension-chats':
        return chat_history.handle(req,me,connect,BASE)
    if post and path in ('/account/harness','/account/group-ai'):
        import harness
        def permitted(name,pid):
            with closing(connect()) as db:
                current=db.execute('''SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id
                    WHERE u.id=? AND s.digest=? AND s.expires>? AND u.state IN ('owner','approved')''',
                    (me['id'],sid,int(time.time()))).fetchone()
                return bool(current and pid and project_urls.editable(db,current,name)==pid)
        if path=='/account/group-ai':
            if workspace!=str(me['id']):return failed('Account changed',403)
            import group_ai
            return await group_ai.handle(req,me,permitted)
        return await harness.handle(req,me,sid,permitted)
    if path=='/account/preferences':
        return preferences.handle(req,me['id'],connect,failed)
    if read and (project_page or path=='/account/project-urls'):
        with closing(connect()) as db,db:
            urls=project_urls.addresses(db,me,BASE)
        if not project_page:
            return JSONResponse(urls,headers={'Cache-Control':'no-store'})
        if project_page[1] not in urls.values():
            return failed('Project not found',404)
    if path in ('/','/index.html') or (read and project_page):
        with closing(connect()) as db:
            profile=db.execute('SELECT first_name,last_name FROM profiles WHERE user_id=?',(me['id'],)).fetchone()
        name=' '.join(part for part in (profile or ()) if part)
        attrs=(f'data-workspace="{me["id"]}" data-role="{role}" '
               f'data-account-name="{html.escape(name)}" data-account-email="{html.escape(me["email"])}"')
        text=Path(server.STATIC_DIR,'index.html').read_text().replace('<html ',f'<html {attrs} ',1)
        csp=server._SECURITY_HEADERS['Content-Security-Policy'].replace(
            "connect-src 'self';","connect-src 'self' https://api-inference.modelscope.cn/v1/chat/completions https://api.crossref.org/works https://api.github.com https://api.openai.com/v1/ https://api.anthropic.com/v1/ http://127.0.0.1:43187;")
        return Response(body=text,content_type='text/html; charset=utf-8',headers={'Content-Security-Policy':csp,'Cache-Control':'private, no-store'})
    if path.startswith('/account/teams') or re.match(r'^/api/projects/team-[a-f0-9]{32}(/|$)',path):
        return await collaboration.handle(req,me)
    if path.startswith('/api/projects/'):
        shared=collaboration.source_route(path,me['id'])
        if shared:
            req.path=shared
            return await collaboration.handle(req,me)
    if post and re.fullmatch(r'/api/projects/[^/]+/sync',path):
        if len(req.body)>4000000:return failed('Edit too large',413)
        try:data=req.json()
        except (ValueError,RecursionError):return failed('Invalid request',400)
        if not isinstance(data,dict):return failed('Invalid request',400)
        data.update(author=me['email'],uid=me['id'],access='owner')
        req.body=json.dumps(data,ensure_ascii=True).encode()
    if not path.startswith('/api/'):return failed('Not found',404)
    if path.startswith('/api/auth/'):return failed('请使用本站登录')
    change=collaboration.note_move(req,me)
    if role=='approved':
        # Forwarded requests return directly from the access hook, so the
        # normal after-request hook does not run for a member workspace.
        result=await workspaces.forward(BASE,me['id'],req)
        if change and result.status_code==200:
            collaboration.move_notes(change)
        return result
    if change:req.state.note_move=change
    return None
