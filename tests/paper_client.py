"""Check the agent's exit behavior without making network requests."""
import io
import json
import sys
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.paper import checked_result


def parse(operation, status, payload, base=None):
    response = Mock(status=status)
    response.getheader.side_effect = {'Content-Type':'application/json; charset=utf-8'}.get
    response.read = io.BytesIO(json.dumps(payload).encode()).read
    return checked_result(response, operation, 'demo', 'a.tex', base)


for operation, status, good in [
    ('read', 200, dict(version='v', content='')),
    ('update', 200, dict(version='v', changed=False)),
    ('create', 201, dict(project='demo', file='a.tex')),
    ('import', 201, dict(project='demo')),
]:
    assert parse(operation, status, dict(good, extra='private')) == good
    for code, invalid in [(200, {}), (status, []), (status, dict(good, error='private')),
                          (status, dict(project='wrong', file='wrong.tex')),
                          (status, dict(version='', content='', changed=True)),
                          (409, good), (503, good), (302, good)]:
        try:
            parse(operation, code, invalid)
        except SystemExit as exc:
            assert exc.code and 'private' not in str(exc)
        else:
            raise AssertionError(f'{operation} accepted invalid reply with status {code}')
print('PASS paper client validates all response shapes, errors and redirects')

response = Mock(status=200)
response.getheader.side_effect = {'Content-Type':'application/octet-stream','X-Content-SHA256':'0'*64}.get
response.read.return_value = b'partial'
try:
    checked_result(response, 'download', 'demo', 'chart.pdf')
except SystemExit as exc:
    assert 'checksum' in str(exc)
else:
    raise AssertionError('Partial figure accepted')
print('PASS invalid figure checksum rejected')

for changed in (True, False):
    receipt = dict(version='new' if changed else 'old', changed=changed)
    assert parse('update', 200, receipt, 'old') == receipt
    try:
        parse('update', 200, dict(receipt, changed=not changed), 'old')
    except SystemExit as exc:
        assert 'version' in str(exc)
    else:
        raise AssertionError('Inconsistent version accepted')
print('PASS update receipts match the submitted base version')

from contextlib import redirect_stderr
from tempfile import TemporaryDirectory
from unittest.mock import patch
from tools.paper import main

with TemporaryDirectory() as directory:
    source = Path(directory) / 'main.tex'
    for bad in (b'\xff', b'\x00'):
        source.write_bytes(b'a' * 1_000_000 + bad)
        with patch.dict('os.environ', EVERLEAF_URL='https://example.org', EVERLEAF_API_KEY='test'), \
                patch.object(sys, 'argv', ['paper', 'import', 'demo', str(source)]), \
                patch('http.client.HTTPSConnection') as conn, redirect_stderr(io.StringIO()) as err:
            try:
                main()
            except SystemExit as exc:
                assert exc.code == 2 and 'UTF-8' in err.getvalue()
            else:
                raise AssertionError('Invalid source accepted')
            conn.assert_not_called()
print('PASS large invalid TeX is rejected before upload')

# A complete-looking JSON prefix can arrive before a connection drops.
for raw, missing in [(b'{"version":"v","changed":true}', 9),
                     (b'{"version":"v","changed":true,"changed":false}', 0)]:
    response = Mock(status=200)
    response.getheader.side_effect = {'Content-Type':'application/json',
                                      'Content-Length':str(len(raw)+missing)}.get
    response.read = io.BytesIO(raw).read
    try:
        checked_result(response, 'update', 'demo', 'a.tex')
    except SystemExit as exc:
        assert exc.code
    else:
        raise AssertionError('Truncated or ambiguous receipt accepted')
print('PASS incomplete and duplicate-field JSON receipts are rejected')

# Exercise http.client's bounded read behavior with a short, valid prefix.
import hashlib
from http.client import HTTPResponse

for body, mime, operation in [(b'{"content":"ok","version":"v"}', 'application/json', 'read'),
                              (b'image', 'application/octet-stream', 'download')]:
    for missing in (0, 1):
        sock = Mock()
        sock.makefile.return_value = io.BytesIO((
            f'HTTP/1.1 200 OK\r\nContent-Type: {mime}\r\n'
            f'Content-Length: {len(body) + missing}\r\n'
            f'X-Content-SHA256: {hashlib.sha256(body).hexdigest()}\r\n\r\n'
        ).encode() + body)
        with HTTPResponse(sock) as response:
            response.begin()
            try:
                result = checked_result(response, operation, 'demo', 'a.tex')
            except SystemExit as exc:
                assert missing and 'size' in str(exc)
            else:
                assert not missing
                assert result == (body if operation == 'download' else json.loads(body))
print('PASS bounded HTTP reads verify declared length for text and binary files')
