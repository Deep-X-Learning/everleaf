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
port=$(python3 -c 'import socket
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    print(s.getsockname()[1])')
password=$(python3 -c 'import secrets;print(secrets.token_hex(24))')
printf '%s\n' "$password" | bash setup.sh install --host demo.example.org \
    --owner admin@example.org --port "$port" --dest "$site"
(
    cd "$site/.tinyleaf"
    export PYTHONPATH="$PWD/fast:$PWD/automation/sso:$PWD/automation/sso/lib"
    printf '%s\n' "$password" | venv/bin/python -c '
import accounts, secrets, sys, time
now = int(time.time())
with accounts.connect() as db:
    uid = db.execute("INSERT INTO users(subject,email,note,state,created,updated) VALUES(?,?,?,?,?,?)",
        ("local:"+secrets.token_hex(16),"member@example.org","","approved",now,now)).lastrowid
    accounts.reset(db,uid,accounts.hasher.hash(sys.stdin.readline().strip()))'
)
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
    -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
"$site/run" >"$tmp/server.log" 2>&1 &
pid=$!
for attempt in {1..60}; do
    kill -0 "$pid"
    if bash setup.sh check "$site" >/dev/null 2>&1; then break; fi
    sleep 0.5
done
bash setup.sh check "$site"
printf '%s\n' "$password" | node tests/browser.cjs "$tmp" "$port"
