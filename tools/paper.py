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
    endpoint = '/api/v1/papers/' + args.operation
    if args.operation == 'import':
        source = Path(args.path)
        if source.stat().st_size > 25 * 1024**2:
            parser.error('Import exceeds 25 MiB.')
        if source.suffix.lower() == '.tex':
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as archive:
                archive.write(source, 'main.tex')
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
            data['content'] = args.from_file.read_text(encoding='utf-8')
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
        if response.status not in (200,201):
            message = {401:'Check the key or its expiration.', 404:'Check the project and file.',
                       409:'Conflict. Read current content and reconcile before retrying.',
                       413:'File too large.'}.get(response.status, 'Paper request failed.')
            sys.exit(f'HTTP {response.status}. {message}')
        if response.getheader('Content-Type','').split(';')[0] != 'application/json':
            sys.exit('Unexpected server response.')
        print(json.dumps(json.load(response), ensure_ascii=False))
    finally:
        conn.close()


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, http.client.HTTPException) as error:
        sys.exit(f'{type(error).__name__}. Check the HTTPS origin and local file. Verify the result before retrying.')
