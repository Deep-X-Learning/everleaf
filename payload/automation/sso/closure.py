"""Account retirement. Keep the numeric ID reserved for historical attribution."""
import asyncio
from contextlib import closing
import secrets
import time

import accounts as a
from tinyleaf._vendor.httpserver import JSONResponse


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS closure_requests(
        user_id INTEGER PRIMARY KEY, ticket TEXT UNIQUE NOT NULL, stamp INTEGER NOT NULL)""")


def invalidate(db, uid, reason):
    # Must run in the same transaction as the credential change.
    if db.execute('DELETE FROM closure_requests WHERE user_id=?', (uid,)).rowcount:
        db.execute('INSERT INTO decisions VALUES(NULL,NULL,?,?,?)',
                   (uid, 'closure-cancel-'+reason, int(time.time())))


def retire(db, uid, now):
    teams = [r[0] for r in db.execute('SELECT id FROM teams WHERE owner=?', (uid,))]
    for team in teams:
        a.preferences.revoke(db, team)
    db.execute('UPDATE teams SET ready=0 WHERE owner=?', (uid,))
    for table in ('link_users', 'reviewers', 'teammates'):
        db.execute('DELETE FROM '+table+' WHERE user=?', (uid,))
    db.execute("""DELETE FROM signup_codes WHERE email IN (
        SELECT email FROM users WHERE id=? UNION SELECT email FROM additional_emails WHERE user_id=?)""", (uid, uid))
    a.recovery.clear(db, uid)
    db.execute('DELETE FROM paper_activity WHERE owner=?', (uid,))
    for table in ('passwords','sessions','profiles','affiliations','preferences','extension_chats','github_sync','address_checks','additional_emails'):
        db.execute('DELETE FROM '+table+' WHERE user_id=?', (uid,))
    db.execute("""UPDATE users SET subject=?,email='Deleted user '||id,note='',state='disabled',
                  updated=? WHERE id=?""", ('retired:'+secrets.token_hex(20), now, uid))
    return teams


async def handle(req, me, sid, data):
    if not me:
        return a.failed('请重新登录', 401)
    actor = me['id']
    op = data.get('action')
    admin = me['state'] == 'owner'
    if admin:
        uid = data.get('id')
        if type(uid)!=int or not 0<uid<2**63 or uid==actor or op not in ('approve','deny'):
            return a.failed('无效的审批操作')
    else:
        uid = actor
        if op not in ('request','withdraw'):
            return a.failed('无效的申请操作')
    if op == 'request':
        password = data.get('password')
        if a.throttle(req,'closure',me['email']) or a.slots.locked():
            return a.failed('请稍后重试',429)
        with closing(a.connect()) as db:
            row = db.execute('SELECT encoded FROM passwords WHERE user_id=?',(uid,)).fetchone()
        if not row or not a.password_ok(password):
            return a.failed('密码错误')
        async with a.slots:
            if not await asyncio.to_thread(a.hash_if_valid,row[0],password,None):
                return a.failed('密码错误')
    now = int(time.time())
    with closing(a.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute("""SELECT 1 FROM sessions JOIN users ON users.id=user_id
            WHERE user_id=? AND digest=? AND expires>? AND state=? AND email=?""",
            (actor,sid,now,me['state'],me['email'])).fetchone():
            return a.failed('请重新登录',401)
        if op == 'request':
            if not db.execute("""INSERT OR IGNORE INTO closure_requests
                SELECT user_id,?,? FROM passwords WHERE user_id=? AND encoded=?""",
                (secrets.token_hex(16),now,uid,row[0])).rowcount:
                return a.failed('申请状态已变化，请刷新页面',409)
        else:
            ticket = data.get('ticket')
            if not isinstance(ticket,str) or not db.execute(
                    'DELETE FROM closure_requests WHERE user_id=? AND ticket=?',(uid,ticket)).rowcount:
                return a.failed('申请已撤回或处理，请刷新页面',409)
            if op == 'approve':
                teams = retire(db,uid,now)
        db.execute('INSERT INTO decisions VALUES(NULL,?,?,?,?)',(actor,uid,'closure-'+op,now))
    if op == 'approve':
        async with a.workspaces.lock:
            for worker in [uid,*(-team for team in teams)]:
                await a.workspaces.stop(worker)
    return JSONResponse({'ok':True})
