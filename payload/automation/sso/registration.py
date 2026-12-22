"""Single-use email proofs for pending workspace applications."""
import asyncio
from contextlib import closing
import hmac
import logging
import os
import tempfile
import re
import secrets
import time

import accounts as a
import gmail_sender

_mail_slots = asyncio.Semaphore(4)
INVALID = '验证码错误或已失效，请检查邮箱或重新获取。'
DUPLICATE = '无法注册该邮箱，请登录或联系管理员。'


def schema(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS signup_codes(
            email TEXT PRIMARY KEY, proof BLOB NOT NULL, expires INTEGER NOT NULL,
            attempts INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS signup_requests(
            mailbox TEXT NOT NULL, origin TEXT NOT NULL, stamp INTEGER NOT NULL);
    """)


def proof(email, code):
    # Publish a complete key atomically, even when workers start together.
    path = a.BASE / 'signup.key'
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=a.BASE) as tmp:
            tmp.write(secrets.token_bytes(32))
            tmp.flush()
            try:
                os.link(tmp.name, path)
            except FileExistsError:
                pass
    key = path.read_bytes()
    if len(key) != 32:
        raise RuntimeError('Invalid signup key')
    return hmac.digest(key, (email + ':' + code).encode(), 'sha256')


def taken(db, email):
    return db.execute('SELECT 1 FROM users WHERE email=? UNION ALL SELECT 1 FROM additional_emails WHERE email=?',
                      (email, email)).fetchone() is not None


def mailbox_key(email):
    local, domain = email.split('@')
    if domain in ('gmail.com', 'googlemail.com'):
        local = local.split('+')[0].replace('.', '')
        domain = 'gmail.com'
    return a.digest(local + '@' + domain)


async def send(req, data):
    email = data.get('email')
    if not isinstance(email, str):
        return a.failed('请填写有效邮箱', 400)
    email = email.strip().lower()
    if len(email) > 254 or not email.isascii() or not a.EMAIL.fullmatch(email):
        return a.failed('请填写有效邮箱', 400)
    if _mail_slots.locked() or a.throttle(req, 'register-code', email):
        return a.failed('请求频繁，请稍后再试。', 429)
    now = int(time.time())
    mailbox = mailbox_key(email)
    origin = a.digest(req.headers.get('cf-connecting-ip') or 'unknown')
    code = f'{secrets.randbelow(1000000):06d}'
    token = proof(email, code)
    with closing(a.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('DELETE FROM signup_requests WHERE stamp<=?', (now-3600,))
        db.execute('DELETE FROM signup_codes WHERE expires<=?', (now,))
        last, count, by_ip, total = db.execute("""
            SELECT max(CASE WHEN mailbox=? THEN stamp END),sum(mailbox=?),sum(origin=?),count(*)
            FROM signup_requests""", (mailbox, mailbox, origin)).fetchone()
        if last and last > now-60:
            return a.JSONResponse({'error':'请稍后重新获取验证码。','retryAfter':last+60-now}, status_code=429)
        if (count or 0)>=5 or (by_ip or 0)>=12 or total>=80:
            return a.failed('本小时发送次数已达上限，请稍后再试。', 429)
        if taken(db, email):
            return a.failed(DUPLICATE, 409)
        db.execute('INSERT INTO signup_requests VALUES(?,?,?)', (mailbox, origin, now))
    try:
        async with _mail_slots:
            await asyncio.to_thread(gmail_sender.verify_address, email, 'register', code)
    except Exception as exc:
        logging.warning('Registration delivery failed (%s)', type(exc).__name__)
        return a.failed('验证码发送失败，请稍后重试或联系管理员。', 503)
    with closing(a.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if taken(db, email):
            return a.failed(DUPLICATE, 409)
        last = db.execute('SELECT max(stamp) FROM signup_requests WHERE mailbox=?', (mailbox,)).fetchone()[0]
        if last != now:
            return a.failed('请使用最新发送的验证码。', 409)
        db.execute('INSERT OR REPLACE INTO signup_codes VALUES(?,?,?,0)', (email, token, int(time.time())+600))
    return a.JSONResponse({'sent':True,'retryAfter':max(0, now+60-int(time.time()))})


def check(db, email, code):
    """Check before password hashing. Consume atomically with user creation."""
    if taken(db, email):
        return None, a.failed(DUPLICATE, 409)
    if not isinstance(code, str) or not re.fullmatch('[0-9]{6}', code):
        return None, a.failed('请输入邮箱收到的 6 位验证码。', 400)
    row = db.execute('SELECT proof,attempts FROM signup_codes WHERE email=? AND expires>?',
                     (email, int(time.time()))).fetchone()
    if not row:
        return None, a.failed(INVALID, 400)
    if not hmac.compare_digest(row['proof'], proof(email, code)):
        if row['attempts']>=4:
            db.execute('DELETE FROM signup_codes WHERE email=?', (email,))
            return None, a.failed('验证码已失效，请重新获取。', 400)
        db.execute('UPDATE signup_codes SET attempts=attempts+1 WHERE email=?', (email,))
        return None, a.failed(INVALID, 400)
    return row['proof'], None
