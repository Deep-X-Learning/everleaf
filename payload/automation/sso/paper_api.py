"""Personal paper API. Only the gateway sees the credential."""
import asyncio
from contextlib import closing, contextmanager
import errno
import hashlib
import json
import os
import re
import secrets
import sqlite3
import stat
import time
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import parse_qs

from aiohttp import ClientError

import accounts as a
import collaboration
import project_urls
import preferences
import workspaces
from tinyleaf import live, projects, server
from tinyleaf._vendor.httpserver import HTTPException, JSONResponse, Response, StreamingResponse

PREFIX = '/api/v1/papers/'
TEXT = {'.tex', '.ltx', '.bib', '.bst', '.cls', '.sty', '.md', '.txt', '.csv', '.tikz'}
FIGURES = {'.png', '.jpg', '.jpeg', '.pdf', '.svg', '.eps', '.webp', '.gif', '.bmp', '.tif', '.tiff'}
MAX_FIGURE = 25 * 1024**2
MAX_TEXT = live.PAPER_TEXT_LIMIT


def schema(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS paper_keys(
            user_id INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE,
            tag TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
            used INTEGER);
        CREATE TABLE IF NOT EXISTS paper_activity(
            owner INTEGER NOT NULL, project TEXT NOT NULL, imported INTEGER, changed INTEGER NOT NULL,
            PRIMARY KEY(owner, project));
        CREATE TRIGGER IF NOT EXISTS paper_activity_deleted AFTER DELETE ON users BEGIN
            DELETE FROM paper_activity WHERE owner=OLD.id;
        END;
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
    match = re.fullmatch(r'(?i:Bearer) +(el_[A-Za-z0-9_-]{43})', req.headers.get('authorization', ''))
    if not match:
        return None
    now = int(time.time())
    digest = a.digest(match[1])
    with closing(a.connect()) as db, db:
        me = db.execute("""SELECT u.*,k.used AS key_used FROM users u JOIN paper_keys k ON u.id=k.user_id
              WHERE k.digest=? AND k.expires>? AND u.state IN ('owner','approved')""",
              (digest, now)).fetchone()
        if me and (me['key_used'] is None or me['key_used'] < now-30):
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
        if route.startswith('replace-pdf/'):
            response = await asyncio.to_thread(server.api_replace_pdf, req, name, route[len('replace-pdf/'):])
        elif route.startswith('new-asset/'):
            return await asyncio.to_thread(server.api_new_asset, req, name, route[len('new-asset/'):])
        else:
            response = await asyncio.to_thread(handler, req, name)
    if isinstance(response, dict):
        return response
    if isinstance(response, StreamingResponse):
        try:
            if response.status_code != 200:
                raise HTTPException(response.status_code if 400 <= response.status_code < 500 else 503)
            raw = bytearray()
            async for chunk in response._generator:
                raw.extend(chunk)
                if len(raw) > 8_000_000:
                    raise HTTPException(413)
        except (ClientError, asyncio.TimeoutError, OSError) as exc:
            # A write may already have committed. Do not replay it.
            raise HTTPException(503) from exc
        finally:
            await response.background()
    else:
        if response.status_code != 200:
            raise HTTPException(response.status_code if 400 <= response.status_code < 500 else 503)
        raw = response.body
    try:
        result = json.loads(raw)
    except (ValueError, RecursionError) as exc:
        raise HTTPException(503) from exc
    if not isinstance(result, dict):
        raise HTTPException(503)
    return result


def record_change(me, name, imported=False):
    # Store only the most recent mutation, never file contents or credentials.
    now = time.time_ns() // 1000
    with closing(a.connect()) as db, db:
        db.execute("""INSERT INTO paper_activity VALUES(?,?,?,?)
            ON CONFLICT(owner, project) DO UPDATE SET
            imported=coalesce(excluded.imported, imported), changed=max(changed+1, excluded.changed)""",
            (me['id'], name, now if imported else None, now))


def activity(db, uid, project):
    if re.fullmatch('team-[a-f0-9]{32}', project):
        source = db.execute("""SELECT s.owner,s.project FROM shared_sources s
            JOIN teams t ON s.team=t.id WHERE t.name=? AND t.ready""", (project,)).fetchone()
        if not source:
            return
        uid, project = source
    row = db.execute('SELECT imported,changed FROM paper_activity WHERE owner=? AND project=?',
                     (uid, project)).fetchone()
    if row:
        return f"{row['imported'] or 0},{row['changed']}"


def resolve_project(db, me, title, importing):
    """Match the dashboard title or the original name, only in the owner's namespace."""
    if not isinstance(title, str) or not title.strip() or len(title) > 512 or not title.isprintable():
        raise HTTPException(400)
    if re.fullmatch('team-[a-f0-9]{32}', title):
        raise HTTPException(400)
    uid = me['id']
    # desk-title-* takes priority over legacy aliases, just as in dashboard.js.
    aliases = db.execute("""
        SELECT substr(name,12) FROM preferences
        WHERE user_id=?1 AND section='pref' AND name GLOB 'desk-title-*' AND field='' AND value=?2
        UNION
        SELECT name FROM preferences AS item
        WHERE user_id=?1 AND section='item' AND field='alias' AND value=?2
        AND NOT EXISTS (SELECT 1 FROM preferences WHERE user_id=?1 AND section='pref'
                        AND name='desk-title-' || item.name AND field='' AND value!='null')
        """, (uid, json.dumps(title, ensure_ascii=False)))
    candidates = {row[0] for row in aliases}
    candidates.add(title)
    matches = [name for name in candidates if collaboration.source_path(me, name)]
    if len(matches) > 1 or (importing and (matches or preferences.trashed(db, uid, title))):
        raise HTTPException(409)
    if importing:
        if not projects.valid(title):
            raise HTTPException(400)
        return title, None
    if not matches and not projects.valid(title):
        raise HTTPException(400)
    identity = project_urls.editable(db, me, matches[0]) if matches else None
    if not identity:
        raise HTTPException(404)
    return matches[0], identity


def revalidate(req, me, title, resolved):
    # Waiting for a worker or a large file must not extend a key's lifetime.
    # The same dashboard name can refer to a replacement project by now.
    current = authenticate(req)
    if not current or current['id'] != me['id'] or current['state'] != me['state']:
        raise HTTPException(401)
    with closing(a.connect()) as db:
        if resolve_project(db, current, title, False) != resolved:
            raise HTTPException(409)


def source_change(before, content):
    """Preserve collaboration cursors and return one CodeMirror UTF-16 edit."""
    # Compare long unchanged runs in chunks. A one-character revision of a
    # large paper should not loop over a million characters on the event loop.
    start = end = 0
    n, m = len(before), len(content)
    limit = min(n, m)
    for step in (4096, 1):
        while (start + step <= limit and
               before[start:start+step] == content[start:start+step]):
            start += step
    for step in (4096, 1):
        while (end + step <= limit - start and
               before[n-end-step:n-end] == content[m-end-step:m-end]):
            end += step

    def units(text):
        return len(text.encode('utf-16-le')) // 2

    offset = units(before[:start])
    return [offset, offset + units(before[start:n-end]), content[start:m-end]]


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError('Duplicate field')
    return fields


def read_figure(root, file):
    # Resolve each component under an open directory, including for shared
    # projects. Never follow a link or read from a device or pipe.
    flags = os.O_RDONLY | os.O_NOFOLLOW
    parts = file.split('/')

    @contextmanager
    def open_parent():
        parent = os.open(root, flags | os.O_DIRECTORY)
        try:
            for part in parts[:-1]:
                child = os.open(part, flags | os.O_DIRECTORY, dir_fd=parent)
                os.close(parent)
                parent = child
            yield parent
        finally:
            os.close(parent)

    try:
        with open_parent() as parent:
            fd = os.open(parts[-1], flags | os.O_NONBLOCK, dir_fd=parent)
            with os.fdopen(fd, 'rb') as src:
                before = os.fstat(fd)
                if not stat.S_ISREG(before.st_mode) or before.st_nlink != 1:
                    raise HTTPException(404)
                if before.st_size > MAX_FIGURE:
                    raise HTTPException(413)
                raw = src.read(MAX_FIGURE + 1)
                # A renamed parent stays readable through its original descriptor.
                # Walk from the project again to validate the current path.
                with open_parent() as current:
                    after = os.stat(parts[-1], dir_fd=current, follow_symlinks=False)
                if (len(raw) != before.st_size or not os.path.samestat(before, after)
                        or before.st_ctime_ns != after.st_ctime_ns or before.st_mtime_ns != after.st_mtime_ns):
                    raise HTTPException(409)
    except (FileNotFoundError, NotADirectoryError, IsADirectoryError, PermissionError) as exc:
        raise HTTPException(404) from exc
    except OSError as exc:
        if exc.errno == errno.ELOOP:
            raise HTTPException(404) from exc
        raise
    return raw, hashlib.sha256(raw).hexdigest()


async def handle(req):
    if req.method != 'POST':
        return error(405, 'Use POST.')
    try:
        me = authenticate(req)
    except sqlite3.OperationalError:
        return error(503, 'Account service temporarily unavailable.')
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
            if re.search(r'%(?![a-fA-F0-9]{2})', req.query_string):
                return error(400, 'Invalid project name encoding.')
            names = parse_qs(req.query_string, keep_blank_values=True, errors='strict').get('name', [])
            if len(names) != 1:
                return error(400, 'Supply one project name.')
            name = names[0]
        elif op == 'replace-pdf':
            if mime != 'application/pdf':
                return error(415, 'Expected application/pdf.')
            if len(req.body) > MAX_FIGURE:
                return error(413, 'PDF exceeds 25 MiB.')
            if re.search(r'%(?![a-fA-F0-9]{2})', req.query_string):
                return error(400, 'Invalid query encoding.')
            fields = parse_qs(req.query_string, keep_blank_values=True, errors='strict', strict_parsing=True)
            if set(fields) != {'project', 'file', 'version'} or any(len(v) != 1 for v in fields.values()):
                return error(400, 'Supply one project, file and version.')
            data = {k: v[0] for k, v in fields.items()}
            name = data['project']
            if not re.fullmatch('[a-f0-9]{64}', data['version']) or not data['file'].lower().endswith('.pdf'):
                return error(400, 'Use a PDF path and the SHA-256 from download.')
        elif op in ('read', 'update', 'create', 'download'):
            if mime != 'application/json' or len(req.body) > 3_000_000:
                return error(413 if len(req.body) > 3_000_000 else 415, 'Expected JSON up to 3 MB.')
            data = json.loads(req.body.decode('utf-8'), object_pairs_hook=unique_fields)
            name = data['project']
        else:
            return error(404, 'Unknown operation.')
        with closing(a.connect()) as db, db:
            resolved = resolve_project(db, me, name, op == 'import')
            name = resolved[0]
        if op == 'import':
            receipt = await dispatch(me, name, 'import-zip', req.body, mime)
            if receipt.get('name') != name or 'error' in receipt:
                raise HTTPException(503)
            record_change(me, name, imported=True)
            result = {'project': name, 'compiled': False}
            # Workers from an earlier deployment may still return only the name.
            if isinstance(receipt.get('main_file'), str):
                result['main_file'] = receipt['main_file']
            return reply(result, 201)
        file = data['file']
        if (not isinstance(file, str) or len(file.encode()) > 1024 or not file.isprintable()
                or '\\' in file or any(not part or part.startswith('.') or len(part.encode()) > 255
                                      for part in file.split('/'))
                or file.split('/')[0] == 'build' or Path(file).suffix.lower() not in (FIGURES if op in ('download', 'replace-pdf') else TEXT)):
            return error(400, 'Invalid paper source path.')
        if op == 'replace-pdf':
            revalidate(req, me, data['project'], resolved)
            digest = hashlib.sha256(req.body).hexdigest()
            receipt = await dispatch(me, name, 'replace-pdf/' + data['version'] + '/' + file, req.body, mime)
            changed = digest != data['version']
            if receipt.get('version') != digest or receipt.get('changed') is not changed or 'error' in receipt:
                raise HTTPException(503)
            if changed:
                record_change(me, name)
            return reply(dict(version=digest, changed=changed, compiled=False))
        if op == 'download':
            root = collaboration.source_path(me, name)
            if not root:
                raise HTTPException(404)
            raw, digest = await asyncio.to_thread(read_figure, root, file)
            revalidate(req, me, data['project'], resolved)
            return Response(raw, content_type='application/octet-stream', headers={
                'Cache-Control': 'private, no-store', 'Content-Disposition': 'attachment',
                'X-Content-Type-Options': 'nosniff', 'X-Content-SHA256': digest,
            })
        if op != 'read':
            if not isinstance(data.get('content'), str):
                return error(400, 'Expected text content.')
            content = data['content'].replace('\r\n', '\n').replace('\r', '\n')
            if '\x00' in content:
                return error(400, 'Expected UTF-8 text without NUL characters.')
            if len(content.encode()) > MAX_TEXT:
                return error(413, 'Expected UTF-8 text up to 1 MB.')
            if op == 'create':
                receipt = await dispatch(me, name, 'new-asset/' + file, content.encode(), 'application/octet-stream')
                if receipt.get('ok') is not True or 'error' in receipt:
                    raise HTTPException(503)
                record_change(me, name)
                return reply({'project': name, 'file': file, 'compiled': False}, 201)

        async def sync(**fields):
            payload = dict(file=file, client='paper-api', author=me['email'],
                           uid=me['id'], access='owner', **fields)
            return await dispatch(me, name, 'sync', json.dumps(payload, ensure_ascii=False).encode(), mime)

        snapshot = await sync()
        revalidate(req, me, data['project'], resolved)
        before, version = snapshot.get('content'), snapshot.get('version')
        if 'error' in snapshot or not isinstance(before, str) or not isinstance(version, str) or not version:
            return error(503, 'Incomplete workspace response.')
        if '\x00' in before:
            return error(400, 'Convert this file to UTF-8 text without NUL characters before editing.')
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
        change = source_change(before, content)
        result = await sync(base=version, changes=[change], tx=secrets.token_hex(16))
        # Live sync also returns HTTP 200 for version conflicts.
        if 'events' in result or 'content' in result or result.get('accepted') is False:
            return error(409, 'File changed. Read and merge before retrying.')
        if ('error' in result or result.get('accepted') is not True or
                not isinstance(result.get('version'), str) or not result['version'] or result['version'] == version):
            raise HTTPException(503)
        record_change(me, name)
        return reply(dict(version=result['version'], changed=True, compiled=False))
    except HTTPException as exc:
        messages = {
            400: 'Invalid project, archive or file.',
            401: 'Invalid or expired API key.',
            404: 'Owned project or file unavailable.',
            409: 'Project name is ambiguous or taken, or the file already exists or changed.',
            503: 'Workspace interrupted. Verify the result before retrying.',
        }
        return error(exc.status_code, messages.get(exc.status_code, 'Paper request failed.'))
    except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
        return error(400, 'Invalid paper request.')
    except (OSError, RuntimeError, asyncio.TimeoutError, ClientError, sqlite3.OperationalError):
        return error(503, 'Workspace temporarily unavailable.')
