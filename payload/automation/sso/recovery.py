"""Single-use, short-lived password recovery for local workspace accounts."""
import asyncio
from contextlib import closing
import logging
import re
import secrets
import time

import gmail_sender
import accounts as a

tasks=set()
PATH='/user/password/reset'
VALID="('owner','approved','pending')"
EXPIRED='链接已失效或已使用，请重新申请。'

def schema(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS recoveries(
        digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS reset_user ON recoveries(user_id);
    CREATE TABLE IF NOT EXISTS reset_requests(
        user_id INTEGER PRIMARY KEY, stamp INTEGER NOT NULL, manual INTEGER NOT NULL);
    """)

def clear(db,uid):
    db.execute('DELETE FROM recoveries WHERE user_id=?',(uid,))
    db.execute('DELETE FROM reset_requests WHERE user_id=?',(uid,))

def issue(db,uid,now):
    token=secrets.token_urlsafe(32)
    db.execute('DELETE FROM recoveries WHERE expires<=?',(now,))
    db.execute('INSERT INTO recoveries VALUES(?,?,?)',(a.digest(token),uid,now+1800))
    return 'https://'+a.HOST+PATH+'#'+token

def dispatch(email,auto):
    now=int(time.time())
    with closing(a.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row=db.execute(f'SELECT id FROM users WHERE email=? AND state IN {VALID}',(email,)).fetchone()
        if not row:return
        uid=row[0]
        previous=db.execute('SELECT stamp,manual FROM reset_requests WHERE user_id=?',(uid,)).fetchone()
        if previous and previous[0]>now-120 and not (auto and previous[1] and now-previous[0]>=30):return
        db.execute('INSERT OR REPLACE INTO reset_requests VALUES(?,?,?)',(uid,now,int(not auto)))
        if not auto:return
        url=issue(db,uid,now)
    try:
        gmail_sender.send(email,url)
    except Exception as e:
        logging.warning('Workspace recovery delivery failed (%s)',type(e).__name__)
        with closing(a.connect()) as db,db:
            db.execute('UPDATE reset_requests SET manual=1 WHERE user_id=? AND stamp=?',(uid,now))
            db.execute('DELETE FROM recoveries WHERE digest=?',(a.digest(url.split('#')[1]),))

def manual(data):
    uid=data.get('id')
    if type(uid)!=int or not 0<uid<2**63:return a.failed('请求无效',400)
    now=int(time.time())
    with closing(a.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row=db.execute("""SELECT id,email,state,stamp FROM users JOIN reset_requests ON user_id=id
            WHERE id=? AND state IN ('approved','pending') AND manual=1 AND stamp>?""",(uid,now-86400)).fetchone()
        if (not row or ('expected' in data and data['expected']!=a.account_context(row))
                or ('stamp' in data and data['stamp']!=row['stamp'])):
            return a.failed('申请已变化或处理完毕，请刷新后重新核实。',409)
        db.execute('DELETE FROM reset_requests WHERE user_id=?',(uid,))
        return a.JSONResponse({'url':issue(db,uid,now)})

async def handle(req,data,role):
    if req.path=='/account/reset-link':
        return manual(data) if role=='owner' else a.failed('仅管理员可操作')
    if req.path=='/account/forgot':
        email=data.get('email')
        if not isinstance(email,str) or len(email)>254:return a.failed('请输入有效邮箱',400)
        email=email.strip().lower()
        if not a.EMAIL.fullmatch(email):return a.failed('请输入有效邮箱',400)
        auto=mail_ready()
        if len(tasks)>=8 or a.throttle(req,'forgot',email):return a.failed('请求过多，请稍后重试。',429)
        task=asyncio.create_task(asyncio.to_thread(dispatch,email,auto))
        tasks.add(task)
        task.add_done_callback(tasks.discard)
        return a.JSONResponse({'delivery':'email' if auto else 'manual'})
    token=data.get('token')
    if not isinstance(token,str) or not re.fullmatch('[A-Za-z0-9_-]{43}',token):
        return a.failed(EXPIRED,400)
    key=a.digest(token)
    if a.throttle(req,'redeem',key):return a.failed('请求过多，请稍后重试。',429)
    query=f"""SELECT user_id,email FROM recoveries JOIN users ON id=user_id
        WHERE digest=? AND expires>? AND state IN {VALID}"""
    with closing(a.connect()) as db:
        row=db.execute(query,(key,int(time.time()))).fetchone()
    if not row:return a.failed(EXPIRED,400)
    if req.path=='/account/reset-check':return a.JSONResponse({'valid':True})
    password=data.get('password')
    error=a.new_password_error(password,row['email'])
    if error:return a.failed(error,400)
    if a.slots.locked():return a.failed('请稍后重试。',429)
    async with a.slots:
        encoded=await asyncio.to_thread(a.hasher.hash,password)
    with closing(a.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute(query,(key,int(time.time()))).fetchone():return a.failed(EXPIRED,400)
        a.reset(db,row[0],encoded)
        # reset() already revoked all sessions belonging to the recovered user.
        # Never overwrite a different login in this browser.
        other=db.execute('SELECT 1 FROM sessions WHERE digest=? AND expires>?',
                         (a.digest(req.cookies.get(a.COOKIE,'')),int(time.time()))).fetchone()
    return a.JSONResponse({'otherAccount':bool(other)})

def mail_ready():
    return gmail_sender.CONFIG.is_file()
