"""Account-scoped address verification. No changes until the challenge succeeds."""
import asyncio
import secrets
import time
from contextlib import closing
import gmail_sender
import recovery

def schema(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS additional_emails(
      email TEXT PRIMARY KEY,user_id INTEGER NOT NULL,
      institution TEXT NOT NULL DEFAULT '',position TEXT NOT NULL DEFAULT '',department TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS secondary_users ON additional_emails(user_id);
    CREATE TABLE IF NOT EXISTS address_checks(
      user_id INTEGER PRIMARY KEY,sid TEXT NOT NULL,operation TEXT NOT NULL,
      source TEXT NOT NULL,target TEXT NOT NULL,proof TEXT NOT NULL,
      stamp INTEGER NOT NULL,tries INTEGER NOT NULL);
    """)

def addresses(db,uid):
    return [dict(r) for r in db.execute('SELECT email,institution,position,department FROM additional_emails WHERE user_id=? ORDER BY email',(uid,))]

def send(target,source,op,pin,approval):
    gmail_sender.verify_address(target,op,pin)
    if approval:gmail_sender.verify_address(source,'approve',approval,target)

async def handle(req,data,me,sid):
    import accounts as a
    uid,source=me['id'],me['email']
    op=data.get('operation')
    target=data.get('email')
    if op not in ('add','primary','remove') or not isinstance(target,str):
        return a.failed('Invalid request',400)
    target=target.strip().lower()
    if not target.isascii() or len(target)>254 or len(target.split('@')[0])>64 or not a.EMAIL.fullmatch(target) or target==source:
        return a.failed('请输入不同的有效邮箱。',400)
    check='code' in data
    if a.throttle(req,'email-check' if check else 'email-send',uid):
        return a.failed('操作过于频繁，请稍后重试。',429)
    now=int(time.time())
    with closing(a.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute("SELECT 1 FROM sessions JOIN users ON users.id=user_id WHERE user_id=? AND digest=? AND expires>? AND email=? AND state IN ('owner','approved')",(uid,sid,now,source)).fetchone():
            return a.failed('请重新登录。',401)
        row=db.execute('SELECT * FROM additional_emails WHERE email=?',(target,)).fetchone()
        if op=='add':
            if row or db.execute('SELECT 1 FROM users WHERE email=?',(target,)).fetchone():
                return a.failed('无法添加该邮箱。',409)
        elif not row or row['user_id']!=uid:
            return a.failed('请刷新页面。',409)
        if op=='remove':
            db.execute('DELETE FROM additional_emails WHERE email=? AND user_id=?',(target,uid))
            db.execute('DELETE FROM address_checks WHERE user_id=? AND target=?',(uid,target))
            return a.JSONResponse({'emails':addresses(db,uid)})
        db.execute('DELETE FROM address_checks WHERE stamp<=?',(now-600,))
        if check:
            code=data.get('code')
            old=data.get('approval','') if op=='primary' else ''
            # Allow outstanding eight-digit add challenges until their normal expiry.
            lengths=(6,8) if op=='add' else (8,)
            if not all(isinstance(v,str) and v.isascii() and v.isdigit() and len(v) in lengths for v in ([code,old] if op=='primary' else [code])):
                return a.failed('请输入 6 位验证码。' if op=='add' else '请输入 8 位验证码。',400)
            if op=='add':
                fields=[data.get(k,'') for k in ('institution','position','department')]
                if not all(isinstance(v,str) and len(v)<=120 and v.isprintable() for v in fields):
                    return a.failed('Invalid affiliation',400)
            challenge=db.execute('SELECT * FROM address_checks WHERE user_id=? AND sid=? AND operation=? AND source=? AND target=?',(uid,sid,op,source,target)).fetchone()
            if not challenge or challenge['tries']>=5:
                return a.failed('验证码已失效，请重新发送。',400)
            if not secrets.compare_digest(challenge['proof'],a.digest(sid+code+old)):
                db.execute('UPDATE address_checks SET tries=tries+1 WHERE user_id=?',(uid,))
                return a.failed('验证码不正确。',400)
            db.execute('DELETE FROM address_checks WHERE user_id=?',(uid,))
            if op=='add':
                db.execute('INSERT INTO additional_emails(email,user_id,institution,position,department) VALUES(?,?,?,?,?)',(target,uid,*(v.strip() for v in fields)))
            else:
                previous=db.execute('SELECT institution,position,department FROM affiliations WHERE user_id=?',(uid,)).fetchone() or ('','','')
                db.execute('DELETE FROM additional_emails WHERE email=?',(target,))
                db.execute('UPDATE users SET email=?,updated=? WHERE id=?',(target,now,uid))
                db.execute('INSERT INTO additional_emails VALUES(?,?,?,?,?)',(source,uid,*previous))
                db.execute('INSERT OR REPLACE INTO affiliations VALUES(?,?,?,?)',(uid,row['institution'],row['position'],row['department']))
                a.closure.invalidate(db,uid,'email')
                recovery.clear(db,uid)
                db.execute('DELETE FROM sessions WHERE user_id=? AND digest<>?',(uid,sid))
            return a.JSONResponse({'emails':addresses(db,uid)})
        if db.execute('SELECT 1 FROM address_checks WHERE (user_id=? OR target=?) AND stamp>?',(uid,target,now-60)).fetchone():
            return a.failed('请在上次发送 60 秒后重试。',429)
        pin=f'{secrets.randbelow(1000000):06d}' if op=='add' else f'{secrets.randbelow(100000000):08d}'
        approval=f'{secrets.randbelow(100000000):08d}' if op=='primary' else ''
        proof=a.digest(sid+pin+approval)
        db.execute('INSERT OR REPLACE INTO address_checks VALUES(?,?,?,?,?,?,?,0)',(uid,sid,op,source,target,proof,now))
    try:
        await asyncio.to_thread(send,target,source,op,pin,approval)
    except Exception:
        with closing(a.connect()) as db,db:
            db.execute('DELETE FROM address_checks WHERE user_id=? AND proof=?',(uid,proof))
        return a.failed('发送失败，请稍后重试。',503)
    return a.JSONResponse({'sent':True,'digits':len(pin)})
