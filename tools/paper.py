#!/usr/bin/env python3
"""Everleaf paper client for agents. Python 3.10+, standard library only."""
import argparse
import hashlib
import http.client
import io
import json
import os
from pathlib import Path
import ssl
import sys
import tempfile
from urllib.parse import urlencode, urlsplit
import zipfile


def response_bytes(response, limit):
    # HTTPResponse.read(n) may return a short body without raising IncompleteRead.
    size = response.getheader('Content-Length')
    raw = response.read(limit + 1)
    if len(raw) > limit or (size is not None and size.strip() != str(len(raw))):
        sys.exit('Unexpected response size. Verify the result before retrying.')
    return raw


def unique_fields(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        sys.exit('Ambiguous response. Verify the result before retrying.')
    return result


def checked_result(response, operation, project, path, base_version=None):
    """Fail closed if a proxy returns an unrelated JSON document with HTTP 200."""
    creating = operation in ('import', 'create')
    if response.status not in (200, 201):
        conflict = ('Name already in use or ambiguous. Verify the project and file.'
                    if creating else 'Conflict. Check the project title, review suggestions and current version.')
        message = {400: 'Check the project name, path, archive and UTF-8 encoding.',
                   401: 'Check the key or its expiration.',
                   403: 'Access denied. Check project permissions and ask the administrator to check proxy rules.',
                   404: 'Check the project and file.',
                   409: conflict, 413: 'File too large.',
                   503: 'Workspace unavailable. Verify the result before retrying.'}
        sys.exit(f"HTTP {response.status}. {message.get(response.status, 'Paper request failed.')}")
    if operation == 'download' and response.status == 200 and response.getheader('Content-Type','').split(';')[0].strip().lower() == 'application/octet-stream':
        limit = 25 * 1024**2
        raw = response_bytes(response, limit)
        if hashlib.sha256(raw).hexdigest() != response.getheader('X-Content-SHA256'):
            sys.exit('Download size or checksum mismatch. Local file unchanged.')
        return raw
    if (response.status == (201 if creating else 200)
            and response.getheader('Content-Type', '').split(';')[0].strip().lower() == 'application/json'):
        raw = response_bytes(response, 8_000_000)
        result = json.loads(raw, object_pairs_hook=unique_fields)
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
                if operation in ('update','replace-pdf') and isinstance(result.get('changed'), bool):
                    if base_version is not None and result['changed'] != (version != base_version):
                        sys.exit('Inconsistent update version. Read the file before retrying.')
                    return {'version': version, 'changed': result['changed']}
    sys.exit('Unexpected server response. Verify the result before retrying.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['import', 'read', 'create', 'update', 'download', 'replace-pdf'])
    parser.add_argument('project', help='Owned project name')
    parser.add_argument('path', help='Local ZIP or .tex for import, otherwise project-relative file')
    parser.add_argument('--from-file', type=Path, help='Local UTF-8 text or replacement PDF')
    parser.add_argument('--version', help='Version from read or SHA-256 from download for replace-pdf')
    parser.add_argument('--output', type=Path, help='Local figure destination, replaced after verification')
    args = parser.parse_args()
    if bool(args.output) != (args.operation == 'download'):
        parser.error('Use --output only and always with download.')
    url = urlsplit(os.environ.get('EVERLEAF_URL', ''))
    key = os.environ.get('EVERLEAF_API_KEY', '')
    if (url.scheme != 'https' or not url.hostname or url.username is not None
            or url.path not in ('','/') or url.query or url.fragment or not key):
        parser.error('Set EVERLEAF_URL to the HTTPS site origin and supply EVERLEAF_API_KEY.')
    if bool(args.from_file) != (args.operation in ('create','update','replace-pdf')):
        parser.error('Use --from-file only and always with create, update or replace-pdf.')
    if bool(args.version) != (args.operation in ('update','replace-pdf')):
        parser.error('Use --version only and always with update or replace-pdf.')
    verify_path = None
    endpoint = '/api/v1/papers/' + args.operation
    if args.operation == 'import':
        source = Path(args.path)
        if source.suffix.lower() not in ('.tex', '.zip'):
            parser.error('Import requires a .tex or .zip file.')
        limit = 25 * 1024**2
        with source.open('rb') as stream:
            body = stream.read(limit + 1)
        if len(body) > limit:
            parser.error('Import exceeds 25 MiB.')
        if source.suffix.lower() == '.tex':
            try:
                text = body.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')
            except UnicodeDecodeError:
                parser.error('Convert the source to UTF-8 before importing.')
            if '\x00' in text:
                parser.error('Convert the source to UTF-8 text without NUL characters.')
            if len(body) <= 1_000_000:
                verify_path = 'main.tex'
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as archive:
                archive.writestr('main.tex', body)
            body = buf.getvalue()
            if len(body) > limit:
                parser.error('Compressed import exceeds 25 MiB.')
        endpoint += '?' + urlencode({'name':args.project})
        mime = 'application/zip'
    elif args.operation == 'replace-pdf':
        if not args.path.lower().endswith('.pdf') or len(args.version) != 64 or any(
                c not in '0123456789abcdef' for c in args.version):
            parser.error('Supply the project PDF path and SHA-256 from download.')
        with args.from_file.open('rb') as source:
            body = source.read(25 * 1024**2 + 1)
        if len(body) > 25 * 1024**2 or not body.startswith(b'%PDF-') or b'%%EOF' not in body[-1024:]:
            parser.error('Expected a PDF of up to 25 MiB.')
        endpoint += '?' + urlencode(dict(project=args.project, file=args.path, version=args.version))
        mime = 'application/pdf'
        verify_path = args.path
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
        result = checked_result(response, args.operation, args.project, args.path, args.version)
        if args.operation == 'download':
            with tempfile.NamedTemporaryFile(dir=args.output.parent, delete=False) as tmp:
                try:
                    tmp.write(result)
                    tmp.close()
                    os.replace(tmp.name, args.output)
                finally:
                    Path(tmp.name).unlink(missing_ok=True)
            print(json.dumps(dict(file=args.path, bytes=len(result), verified=True,
                                  sha256=hashlib.sha256(result).hexdigest())))
            return
        if verify_path is not None:
            # Only acknowledge the exact source now visible to another request.
            payload = json.dumps(dict(project=args.project, file=verify_path)).encode()
            # A proxy can close a keep-alive socket between the receipt
            # and this read. Retry only the read on a fresh connection.
            verify_op = 'download' if args.operation == 'replace-pdf' else 'read'
            for attempt in range(2):
                try:
                    conn.request('POST', '/api/v1/papers/' + verify_op, payload,
                                 {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
                    saved = checked_result(conn.getresponse(), verify_op, args.project, verify_path)
                    break
                except (ConnectionError, http.client.IncompleteRead):
                    if attempt:
                        sys.exit('Write acknowledged but verification was interrupted. '
                                 'Read the current file before editing again.')
                    conn.close()
            if verify_op == 'download':
                if saved != body or result['version'] != hashlib.sha256(body).hexdigest():
                    sys.exit('PDF verification failed. Download the current file before retrying.')
                result.update(verified=True, compiled=False, sha256=result['version'])
                print(json.dumps(result))
                return
            if saved['content'] != text:
                sys.exit('Write acknowledged but read-back differs. Read and merge before retrying.')
            if args.operation == 'update' and saved['version'] != result['version']:
                sys.exit('Write acknowledged but the version changed during verification. '
                         'Check the project and read the current file before editing again.')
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
