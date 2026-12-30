#!/usr/bin/env python3
"""Everleaf paper client for agents. Python 3.10+, standard library only."""
import argparse
import http.client
import io
import json
import os
from pathlib import Path
import ssl
import sys
from urllib.parse import urlencode, urlsplit
import zipfile


def checked_result(response, operation, project, path):
    """Fail closed if a proxy returns an unrelated JSON document with HTTP 200."""
    creating = operation in ('import', 'create')
    if response.status not in (200, 201):
        conflict = ('Name already in use or ambiguous. Verify the project and file.'
                    if creating else 'Conflict. Check the project title, review suggestions and current version.')
        message = {400: 'Check the project name, path, archive and UTF-8 encoding.',
                   401: 'Check the key or its expiration.', 404: 'Check the project and file.',
                   409: conflict, 413: 'File too large.',
                   503: 'Workspace unavailable. Verify the result before retrying.'}
        sys.exit(f"HTTP {response.status}. {message.get(response.status, 'Paper request failed.')}")
    if (response.status == (201 if creating else 200)
            and response.getheader('Content-Type', '').split(';')[0].strip().lower() == 'application/json'):
        raw = response.read(8_000_001)
        if len(raw) > 8_000_000:
            sys.exit('Unexpected response size. Verify the result before retrying.')
        result = json.loads(raw)
        if isinstance(result, dict) and 'error' not in result:
            if operation == 'import' and result.get('project') == project:
                imported = {'project': project}
                if isinstance(result.get('main_file'), str):
                    imported['main_file'] = result['main_file']
                return imported
            if (operation == 'create' and result.get('file') == path
                    and isinstance(result.get('project'), str) and result['project']):
                return {'project': result['project'], 'file': path}
            version = result.get('version')
            if isinstance(version, str) and version:
                if operation == 'read' and isinstance(result.get('content'), str):
                    return {'content': result['content'], 'version': version}
                if operation == 'update' and isinstance(result.get('changed'), bool):
                    return {'version': version, 'changed': result['changed']}
    sys.exit('Unexpected server response. Verify the result before retrying.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['import', 'read', 'create', 'update'])
    parser.add_argument('project', help='Owned project name')
    parser.add_argument('path', help='Local ZIP or .tex for import, otherwise project-relative file')
    parser.add_argument('--from-file', type=Path, help='Local UTF-8 content for create/update')
    parser.add_argument('--version', help='Version returned by read, required for update')
    args = parser.parse_args()
    url = urlsplit(os.environ.get('EVERLEAF_URL', ''))
    key = os.environ.get('EVERLEAF_API_KEY', '')
    if (url.scheme != 'https' or not url.hostname or url.username is not None
            or url.path not in ('','/') or url.query or url.fragment or not key):
        parser.error('Set EVERLEAF_URL to the HTTPS site origin and supply EVERLEAF_API_KEY.')
    if bool(args.from_file) != (args.operation in ('create','update')):
        parser.error('Use --from-file only and always with create or update.')
    if bool(args.version) != (args.operation == 'update'):
        parser.error('Use --version only and always with update.')
    verify_path = None
    endpoint = '/api/v1/papers/' + args.operation
    if args.operation == 'import':
        source = Path(args.path)
        if source.stat().st_size > 25 * 1024**2:
            parser.error('Import exceeds 25 MiB.')
        if source.suffix.lower() == '.tex':
            raw = source.read_bytes()
            if len(raw) <= 1_000_000:
                try:
                    text = raw.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')
                except UnicodeDecodeError:
                    parser.error('Convert the source to UTF-8 before importing.')
                if '\x00' in text:
                    parser.error('Convert the source to UTF-8 text without NUL characters.')
                verify_path = 'main.tex'
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as archive:
                archive.writestr('main.tex', raw)
            body = buf.getvalue()
        elif source.suffix.lower() == '.zip':
            body = source.read_bytes()
        else:
            parser.error('Import requires a .tex or .zip file.')
        endpoint += '?' + urlencode({'name':args.project})
        mime = 'application/zip'
    else:
        data = dict(project=args.project, file=args.path)
        if args.from_file:
            with args.from_file.open(encoding='utf-8') as source:
                text = source.read(1_000_001)
            if len(text.encode('utf-8')) > 1_000_000:
                parser.error('Source exceeds 1,000,000 UTF-8 bytes.')
            if '\x00' in text:
                parser.error('Convert the source to UTF-8 text without NUL characters.')
            data['content'] = text
            verify_path = args.path
        if args.version:
            data['version'] = args.version
        body = json.dumps(data, ensure_ascii=False).encode()
        mime = 'application/json'
    # Do not follow redirects or put the credential in argv, URLs or output.
    conn = http.client.HTTPSConnection(url.hostname, url.port, timeout=90,
                                       context=ssl.create_default_context())
    try:
        conn.request('POST', endpoint, body, {'Authorization':'Bearer '+key, 'Content-Type':mime})
        response = conn.getresponse()
        result = checked_result(response, args.operation, args.project, args.path)
        if verify_path is not None:
            # Only acknowledge the exact source now visible to another request.
            payload = json.dumps(dict(project=args.project, file=verify_path)).encode()
            conn.request('POST', '/api/v1/papers/read', payload,
                         {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
            saved = checked_result(conn.getresponse(), 'read', args.project, verify_path)
            if saved['content'] != text:
                sys.exit('Write acknowledged but read-back differs. Read and merge before retrying.')
            result.update(verified=True, version=saved['version'])
        if args.operation != 'read':
            result['compiled'] = False
        print(json.dumps(result, ensure_ascii=False))
    finally:
        conn.close()


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, http.client.HTTPException) as error:
        sys.exit(f'{type(error).__name__}. Check the HTTPS origin and local file. Verify the result before retrying.')
