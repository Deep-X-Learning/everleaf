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

# A restart, title change or intervening edit can produce the same text under
# a different version. Never silently substitute that version for the receipt.
from contextlib import redirect_stdout
with TemporaryDirectory() as directory:
    source = Path(directory) / 'main.tex'
    source.write_text('updated', encoding='utf-8')
    for observed in ('accepted', 'different'):
        replies = []
        for payload in (dict(changed=True, version='accepted'), dict(content='updated', version=observed)):
            response = Mock(status=200)
            response.getheader.side_effect = {'Content-Type':'application/json'}.get
            response.read = io.BytesIO(json.dumps(payload).encode()).read
            replies.append(response)
        argv = ['paper', 'update', 'demo', 'main.tex', '--from-file', str(source), '--version', 'base']
        with patch.dict('os.environ', EVERLEAF_URL='https://example.org', EVERLEAF_API_KEY='test'), \
                patch.object(sys, 'argv', argv), patch('http.client.HTTPSConnection') as conn, \
                redirect_stdout(io.StringIO()) as out:
            conn.return_value.getresponse.side_effect = replies
            try:
                main()
            except SystemExit as exc:
                assert observed == 'different' and 'version' in str(exc) and not out.getvalue()
            else:
                receipt = json.loads(out.getvalue())
                assert observed == 'accepted' and receipt['verified'] and receipt['version'] == observed
            assert conn.return_value.request.call_count == 2
print('PASS update verification preserves the acknowledged version and never replays writes')

# An acknowledged update must not be replayed if the proxy drops the
# connection just before the verification read.
from http.client import RemoteDisconnected
with TemporaryDirectory() as directory:
    source = Path(directory) / 'main.tex'
    source.write_text('updated', encoding='utf-8')
    argv = ['paper','update','demo','main.tex','--from-file',str(source),'--version','base']
    def reply(**fields):
        response = Mock(status=200)
        response.getheader.side_effect = {'Content-Type':'application/json'}.get
        response.read = io.BytesIO(json.dumps(fields).encode()).read
        return response
    for failure, expected in [('write',['update']), ('read',['update','read','read']),
                              ('repeat',['update','read','read']), ('denied',['update','read'])]:
        with patch.dict('os.environ', EVERLEAF_URL='https://example.org', EVERLEAF_API_KEY='test'), \
                patch.object(sys,'argv',argv), patch('http.client.HTTPSConnection') as conn, \
                redirect_stdout(io.StringIO()) as out:
            denied = Mock(status=401)
            conn.return_value.getresponse.side_effect = [
                RemoteDisconnected() if failure=='write' else reply(changed=True,version='next'),
                denied if failure=='denied' else RemoteDisconnected(),
                ConnectionResetError() if failure=='repeat' else reply(content='updated',version='next')]
            try:
                main()
            except (SystemExit, ConnectionError):
                assert failure!='read' and not out.getvalue()
            else:
                assert failure=='read' and json.loads(out.getvalue())['verified']
            calls = conn.return_value.request.call_args_list
            assert [c.args[1].split('/')[-1] for c in calls] == expected
print('PASS only the verification read is retried once on a dropped connection')

try:
    parse('read', 403, {'detail': 'private'})
except SystemExit as exc:
    assert '403' in str(exc) and 'proxy' in str(exc) and 'private' not in str(exc)
else:
    raise AssertionError('Forbidden read accepted')
print('PASS access denials distinguish proxy and permission checks from an expired key')
