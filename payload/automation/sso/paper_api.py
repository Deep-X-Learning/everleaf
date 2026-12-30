"""Personal paper API. Only the gateway sees the credential."""
import asyncio
from contextlib import closing
import json
import re
import secrets
import time
from pathlib import Path
from types import SimpleNamespace

import accounts as a
import collaboration
import project_urls
import workspaces
from tinyleaf import live, projects, server
from tinyleaf._vendor.httpserver import HTTPException, JSONResponse, StreamingResponse

PREFIX = '/api/v1/papers/'
TEXT = {'.tex', '.ltx', '.bib', '.bst', '.cls', '.sty', '.md', '.txt', '.csv', '.tikz'}
MAX_TEXT = 1_000_000


def schema(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS paper_keys(
            user_id INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE,
            tag TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
            used INTEGER);
        CREATE TRIGGER IF NOT EXISTS paper_key_disabled AFTER UPDATE OF state ON users
        WHEN NEW.state NOT IN ('owner','approved') BEGIN
            DELETE FROM paper_keys WHERE user_id=NEW.id;
        END;
        CREATE TRIGGER IF NOT EXISTS paper_key_deleted AFTER DELETE ON users BEGIN
            DELETE FROM paper_keys WHERE user_id=OLD.id;
        END;
    """)


def reply(data, status=200):
    return JSONResponse(data, status_code=status, headers={'Cache-Control': 'no-store'})


def error(status, message):
    return reply({'error': message}, status)


async def manage(req, me, sid):
    uid = me['id']
    if req.headers.get('x-account-context') != a.account_context(me):
        return error(409, 'Reload account settings.')
    if req.method not in ('GET', 'POST'):
        return error(405, 'Use GET or POST.')
    try:
        data = req.json() if req.method == 'POST' and len(req.body) <= 2048 else {}
    except (ValueError, RecursionError):
        return error(400, 'Invalid request.')
    if not isinstance(data, dict):
        return error(400, 'Invalid request.')
    op = 'status' if req.method == 'GET' else data.get('op')
    if op == 'generate':
        if a.slots.locked() or a.throttle(req, 'paper-key', me['email']):
            return error(429, 'Please try again later.')
        with closing(a.connect()) as db:
            row = db.execute('SELECT encoded FROM passwords WHERE user_id=?', (uid,)).fetchone()
        password = data.get('password')
        if not row or not a.password_ok(password):
            return error(400, 'Incorrect password.')
        async with a.slots:
            if not await asyncio.to_thread(a.hash_if_valid, row[0], password, ''):
                return error(400, 'Incorrect password.')
    now = int(time.time())
    with closing(a.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute("""SELECT 1 FROM sessions JOIN users ON users.id=sessions.user_id
                WHERE user_id=? AND digest=? AND expires>? AND state IN ('owner','approved')""",
                (uid, sid, now)).fetchone():
            return error(401, 'Sign in again.')
        current = db.execute('SELECT tag,created,expires,used FROM paper_keys WHERE user_id=?', (uid,)).fetchone()
        if op == 'status':
            return reply({'key': dict(current) if current else None})
        if data.get('tag') != (current['tag'] if current else None):
            return error(409, 'Key changed. Reload settings.')
        if op == 'revoke':
            db.execute('DELETE FROM paper_keys WHERE user_id=?', (uid,))
            return reply({'key': None})
        if op != 'generate':
            return error(400, 'Invalid request.')
        token = 'el_' + secrets.token_urlsafe(32)
        expires = now + 90 * 86400
        db.execute('INSERT OR REPLACE INTO paper_keys VALUES(?,?,?,?,?,NULL)',
                   (uid, a.digest(token), token[-8:], now, expires))
        return reply({'token': token, 'key': dict(tag=token[-8:], created=now, expires=expires, used=None)})


def authenticate(req):
    match = re.fullmatch(r'Bearer (el_[A-Za-z0-9_-]{43})', req.headers.get('authorization', ''))
    if not match:
        return None
    now = int(time.time())
    digest = a.digest(match[1])
    with closing(a.connect()) as db, db:
        me = db.execute("""SELECT u.* FROM users u JOIN paper_keys k ON u.id=k.user_id
              WHERE k.digest=? AND k.expires>? AND u.state IN ('owner','approved')""",
              (digest, now)).fetchone()
        if me:
            db.execute('UPDATE paper_keys SET used=? WHERE digest=? AND (used IS NULL OR used<?)',
                       (now, digest, now-30))
        return me


async def dispatch(me, name, route, body, mime):
    # Construct a fresh internal request. No bearer, cookies, arbitrary route,
    # author fields, or query parameters cross the worker boundary.
    path = '/api/projects/' + name + '/' + route
    req = SimpleNamespace(method='POST', path=path, query_string='', body=body,
                          headers={'content-type': mime})
    req.json = lambda: json.loads(req.body)
    shared = route != 'import-zip' and collaboration.source_route(path, me['id'])
    if shared:
        req.path = shared
        response = await collaboration.handle(req, me)
    elif me['state'] == 'approved':
        response = await workspaces.forward(a.BASE, me['id'], req)
    else:
        handler = server.import_project if route == 'import-zip' else live.sync
        if route.startswith('new-asset/'):
            return await asyncio.to_thread(server.api_new_asset, req, name, route[len('new-asset/'):])
        response = await asyncio.to_thread(handler, req, name)
    if isinstance(response, dict):
        return response
    if isinstance(response, StreamingResponse):
        try:
            if response.status_code != 200:
                raise HTTPException(response.status_code)
            raw = bytearray()
            async for chunk in response._generator:
                raw.extend(chunk)
                if len(raw) > 8_000_000:
                    raise HTTPException(413)
        finally:
            await response.background()
    else:
        if response.status_code != 200:
            raise HTTPException(response.status_code)
        raw = response.body
    return json.loads(raw)


async def handle(req):
    if req.method != 'POST':
        return error(405, 'Use POST.')
    me = authenticate(req)
    if not me:
        return error(401, 'Invalid or expired API key.')
    op = req.path[len(PREFIX):]
    mime = req.headers.get('content-type', '').split(';')[0].strip().lower()
    try:
        if op == 'import':
            if mime != 'application/zip' or not req.body:
                return error(415, 'Send a ZIP archive.')
            if len(req.body) > 25 * 1024**2:
                return error(413, 'ZIP exceeds 25 MiB.')
            name = req.query_params.get('name', [''])[0]
        elif op in ('read', 'update', 'create'):
            if mime != 'application/json' or len(req.body) > 3_000_000:
                return error(413 if len(req.body) > 3_000_000 else 415, 'Expected JSON up to 3 MB.')
            data = req.json()
            name = data['project']
        else:
            return error(404, 'Unknown operation.')
        if not projects.valid(name) or re.fullmatch('team-[a-f0-9]{32}', name):
            return error(400, 'Use an owned project name.')
        if op == 'import':
            await dispatch(me, name, 'import-zip', req.body, mime)
            return reply({'project': name}, 201)
        file = data['file']
        if (not isinstance(file, str) or len(file.encode()) > 1024 or not file.isprintable()
                or '\\' in file or any(not part or part.startswith('.') or len(part.encode()) > 255
                                      for part in file.split('/'))
                or file.split('/')[0] == 'build' or Path(file).suffix.lower() not in TEXT):
            return error(400, 'Invalid paper source path.')
        with closing(a.connect()) as db, db:
            if not project_urls.editable(db, me, name):
                return error(404, 'Owned project unavailable.')
        if op != 'read':
            content = data['content'].replace('\r\n', '\n').replace('\r', '\n')
            if '\x00' in content or len(content.encode()) > MAX_TEXT:
                return error(413, 'Expected UTF-8 text up to 1 MB.')
            if op == 'create':
                await dispatch(me, name, 'new-asset/' + file, content.encode(), 'application/octet-stream')
                return reply({'project': name, 'file': file}, 201)

        async def sync(**fields):
            payload = dict(file=file, client='paper-api', author=me['email'],
                           uid=me['id'], access='owner', **fields)
            return await dispatch(me, name, 'sync', json.dumps(payload, ensure_ascii=False).encode(), mime)

        snapshot = await sync()
        before, version = snapshot['content'], snapshot['version']
        if len(before.encode()) > MAX_TEXT:
            return error(413, 'File exceeds 1 MB.')
        if op == 'read':
            return reply(dict(content=before, version=version))
        if data.get('version') != version:
            return error(409, 'File changed. Read and merge before retrying.')
        if before == content:
            return reply(dict(version=version, changed=False))
        if snapshot.get('suggestions') or snapshot.get('staleReview'):
            return error(409, 'Resolve outstanding suggestions first.')
        # Keep unchanged prefixes and suffixes intact for live editor cursors.
        start = end = 0
        limit = min(len(before), len(content))
        while start < limit and before[start] == content[start]:
            start += 1
        while end < limit-start and before[-1-end] == content[-1-end]:
            end += 1
        def units(n):
            return len(before[:n].encode('utf-16-le')) // 2
        change = [units(start), units(len(before)-end), content[start:len(content)-end]]
        result = await sync(base=version, changes=[change], tx=secrets.token_hex(16))
        if not result.get('accepted'):
            return error(409, 'File changed. Read and merge before retrying.')
        return reply(dict(version=result['version'], changed=True))
    except HTTPException as exc:
        return error(exc.status_code, {409:'Project or file already exists or changed.',404:'File unavailable.',
                                     400:'Invalid archive or file.'}.get(exc.status_code, 'Paper request failed.'))
    except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
        return error(400, 'Invalid paper request.')
    except (OSError, RuntimeError, asyncio.TimeoutError):
        return error(503, 'Workspace temporarily unavailable.')
