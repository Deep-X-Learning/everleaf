#!/usr/bin/env bash
# Only use a disposable installation. Never import a real account database.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
tmp=$(mktemp -d /tmp/everleaf.XXXXXXXX)
site=$tmp/site
cleanup() {
    if [[ -n ${pid:-} ]]; then
        kill "$pid" 2>/dev/null || true
        wait "$pid" || true
    fi
    rm -rf -- "$tmp"
}
trap cleanup EXIT
if bash setup.sh auto --trial --host demo.example.org --owner bad..name@example.org \
    --dest "$site" >"$tmp/invalid.log" 2>&1; then exit 1; fi
grep -q 'valid administrator email' "$tmp/invalid.log"
test ! -e "$site"

port=$(python3 -c 'import socket
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    print(s.getsockname()[1])')
password=$(python3 -c 'import secrets;print(secrets.token_hex(24))')
printf '%s\n' "$password" | bash setup.sh auto --trial --password-stdin --host demo.example.org \
    --owner admin@example.org --port "$port" --dest "$site"
(
    cd "$site/.tinyleaf"
    export PYTHONPATH="$PWD/fast:$PWD/automation/sso:$PWD/automation/sso/lib"
    venv/bin/python "$OLDPWD/tests/backup.py"
    venv/bin/python "$OLDPWD/tests/compile_cancel.py"
    venv/bin/python "$OLDPWD/tests/tracked_edits.py"
    venv/bin/python "$OLDPWD/tests/project_mutations.py"
    venv/bin/python "$OLDPWD/tests/workspace_state.py"
    venv/bin/python "$OLDPWD/tests/paper_keys.py"
    printf '%s\n' "$password" | venv/bin/python -c '
import accounts, secrets, sys, time
now = int(time.time())
with accounts.connect() as db:
    uid = db.execute("INSERT INTO users(subject,email,note,state,created,updated) VALUES(?,?,?,?,?,?)",
        ("local:"+secrets.token_hex(16),"member@example.org","","approved",now,now)).lastrowid
    db.execute("INSERT INTO users(subject,email,note,state,created,updated) VALUES(?,?,?,?,?,?)",
        ("local:"+secrets.token_hex(16),"waiting@example.org","","pending",now,now))
    accounts.reset(db,uid,accounts.hasher.hash(sys.stdin.readline().strip()))'
)
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -addext subjectAltName=IP:127.0.0.1 \
    -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
"$site/run" >"$tmp/server.log" 2>&1 &
pid=$!
for attempt in {1..60}; do
    kill -0 "$pid"
    if bash setup.sh check "$site" >/dev/null 2>&1; then break; fi
    sleep 0.5
done
bash setup.sh accept --dest "$site"
printf '%s\n' "$password" | node tests/browser.cjs "$tmp" "$port"
node --test tests/guest-viewer.cjs tests/source-search.cjs tests/latex-completion.cjs
# A second disposable HOME exercises generated credentials and occupied ports.
export UV_PYTHON_INSTALL_DIR="$(uv python dir)"
export UV_CACHE_DIR="$(uv cache dir)"
mkdir "$tmp/home"
HOME="$tmp/home" python3 - "$tmp/other" <<'PY'
import json, socket, subprocess, sys
from pathlib import Path
site = Path(sys.argv[1])
cmd = ['bash', 'setup.sh', 'auto', '--trial', '--host', 'demo.example.org',
       '--owner', 'a@example.org', '--dest', str(site)]
with socket.socket() as busy:
    try:
        busy.bind(('127.0.0.1', 18473))
        busy.listen()
    except OSError:
        pass
    first = subprocess.run(cmd, stdout=subprocess.PIPE, text=True)
    assert first.returncode == 0, first.stdout
    config = (site/'instance.json').read_bytes()
    port = json.loads(config)['port']
    assert port != 18473
    with socket.socket() as probe:
        assert probe.connect_ex(('127.0.0.1', port)) != 0
    second = subprocess.run(cmd, capture_output=True, text=True)
    assert second.returncode and 'Destination exists' in second.stderr
    assert config == (site/'instance.json').read_bytes()
    key, = (Path.home()/'.config/everleaf').glob('owner-*')
    assert key.stat().st_mode & 0o777 == 0o600
    assert key.read_text().strip() not in first.stdout + (site/'smoke.log').read_text()
print('PASS port fallback, trial shutdown, repeat deployment guard and private credentials')
PY
