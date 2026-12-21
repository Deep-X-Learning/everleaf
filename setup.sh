#!/usr/bin/env bash
# Run as the dedicated non-root service user.
set -eu
cd "$(dirname "$0")"
if [ "$(id -u)" = 0 ]; then echo 'Run as your service user, without sudo.' >&2; exit 1; fi
installer=skills/everleaf-deploy/scripts/deploy.py
case "${1:-}" in auto|doctor|accept) exec python3 skills/everleaf-deploy/scripts/agent.py "$@" ;; esac
if [ "$#" -gt 0 ]; then exec python3 "$installer" "$@"; fi
python3 "$installer" verify
read -r -p 'HTTPS hostname (e.g. papers.example.org, no port): ' host
read -r -p 'Administrator email: ' owner
read -r -p "New directory [$HOME/everleaf-site]: " dest
read -r -p 'Loopback port [18473]: ' port
read -r -p 'Enable a persistent systemd user service? [y/N] ' enable
args=(install --host "$host" --owner "$owner" --dest "${dest:-$HOME/everleaf-site}" --port "${port:-18473}")
case "$enable" in y|Y|yes|YES) args+=(--enable);; esac
exec python3 "$installer" "${args[@]}"
