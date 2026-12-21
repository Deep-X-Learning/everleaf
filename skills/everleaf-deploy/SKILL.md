---
name: everleaf-deploy
description: Install, troubleshoot and acceptance-test self-hosted Everleaf on Linux. Use for unattended deployments, Cloudflare Tunnel or Caddy setup, trial installs and checking a running instance. 支持全自动部署、排错和验收。
---

# Deploy Everleaf

Execute the job on the requested host. Keep going through diagnosis, repair and retest. Use the user's language for the report. Never post passwords, cookies, tunnel tokens, private inventory or unfiltered logs.

## Decide the scope once

- Discover the target, service account, hostname, owner email, exposure method and authorization from the request and host. Ask for missing essentials together. Use a dedicated non-root account, a short new path outside the checkout and automatic port selection. Never invent production identity or publish a private trial.
- For a trial use `demo.example.org`, `admin@example.org`, a private temporary directory and `--trial`. No DNS, proxy or persistent service is needed.
- For a running site, go directly to acceptance and diagnosis. Preserve the site, owner, keys and hostname. Installation is for empty destinations only. For upgrades follow the backup and recovery guide and establish a separate migration plan.
- Assume trusted collaborators only. Administrator TeX runs as the service account. Never weaken isolation, open a public backend port, replace existing infrastructure or enable unrelated integrations.

## Get matching code and prepare the machine

Use the requested clean checkout. If given this skill alone, clone the repository as the service user and record the revision. Run all setup commands from its root. Use the scripts shipped alongside this file in that checkout. If a pinned release lacks agent.py, report the version mismatch before changing versions.

~~~bash
work=$(mktemp -d)
git clone --depth 1 --branch main https://github.com/Deep-X-Learning/everleaf.git "$work/everleaf"
cd "$work/everleaf"
git rev-parse HEAD
bash setup.sh verify
~~~

Read SECURITY.md, docs/install.md and docs/operations.md. Check Linux x86-64, free disk space, package network access and the service user's home. On a fresh Debian/Ubuntu host with admin authorization, bootstrap git, ca-certificates and python3 before cloning. If the service user is absent, as administrator run `sudo -n adduser --disabled-password --gecos "" everleaf`. For a persistent installation check `loginctl show-user everleaf -p Linger` and enable persistence with `sudo -n loginctl enable-linger everleaf` when authorized. Substitute the actual username.

Use the service user's login environment. When switching from the administrator, use `sudo -iu everleaf` and set XDG_RUNTIME_DIR to /run/user/$(id -u) inside that session if its user bus exists. Check `systemctl --user is-system-running` and diagnose any failed units. Do not grant the service user general sudo privileges.

~~~bash
bash setup.sh doctor --service
~~~

Omit --service for trials. If dependencies are missing, run `bash setup.sh doctor --prepare --service` when the account already has the necessary noninteractive package privileges. Otherwise use the administrator session to install the packages listed in docs/install.md, then run pipx and uv as the service user per that guide. Repeat doctor until it passes. Do not run setup.sh as root.

## Install and test

Set HOST and OWNER to the chosen DNS name and administrator email. Use an explicit port only if required. If the destination already exists, inspect it before proceeding.

~~~bash
site="$HOME/everleaf-site"
bash setup.sh auto --host "$HOST" --owner "$OWNER" --dest "$site"
~~~

For a trial run this instead. Keep the process exit status and the PASS lines.

~~~bash
site="$(mktemp -d)/site"
bash setup.sh auto --trial --host demo.example.org --owner admin@example.org --dest "$site"
~~~

The installer generates a private initial password file under ~/.config/everleaf. Give its path privately to the operator for rotation. Never read it into conversation. Alternatively pipe one line from a secret manager to auto with --password-stdin and tracing disabled. Do not use literal secrets in commands.

Require successful isolated compilation, local authentication boundary, owner login, Welcome compile stream, PDF download and logout denial. A trial must stop. A persistent install must also start the matching enabled user unit. Read host and port from the new instance.json. Confirm the listener is loopback-only with `ss -ltn`. For a trial verify that it is gone and finish without publishing.

## Serve and accept

Run `bash setup.sh accept --service --dest "$site"` first. Configure only the requested HTTPS route following docs/install.md. Use available authorized credentials and automation directly. If DNS or provider access is missing, complete local checks and identify the exact blocked step.

- For Cloudflare Tunnel, use the designated tunnel and published hostname, targeting http://127.0.0.1:PORT on the same host. Preserve Host. Verify connector health, DNS and the route from a client outside the origin network.
- For Caddy, check DNS and port ownership first. Back up the config, add only the requested host block, validate with caddy validate and reload. Use internal TLS only for private clients with the CA installed.
- Run `bash setup.sh accept --service --https --dest "$site"`. Require a trusted certificate, login form and anonymous projects denial. With an access gateway, separately check denial outside the gateway and run equivalent tests through an authorized client. Never bypass TLS checks.
- Where browser access is available, open the target HTTPS URL, sign in privately, open Welcome on the fresh site, recompile, inspect the rendered PDF and sign out. For an existing site use an authorized disposable project only. Report any untested browser or gateway path. For independent browser and collaboration regression use tests/install.sh in a disposable environment with the dependencies in .github/workflows/verify.yml.

## Repair and repeat

Find the first failing stage. Inspect only relevant local diagnostics, redact output, apply the smallest authorized fix and repeat the failed check and subsequent checks.

| Symptom | Action |
| --- | --- |
| Manifest mismatch | Use a clean checkout at the intended revision. Never regenerate hashes to silence a mismatch. |
| apt, pipx or uv fails | Check disk, DNS, clock, CA trust, package mirrors and user PATH. Run uv python install 3.10 as the service user. |
| Missing TeX file | Identify it with kpsewhich, install the matching TeX package, run doctor again. |
| bwrap denied | Check /usr/bin/bwrap, user namespaces, container and AppArmor policy per operations.md. Use a compatible host if isolation is unavailable. |
| Port, socket length or directory conflict | Use a shorter fresh path or omit --port. Never kill another listener. Preserve partial installs and smoke.log. Retry in a fresh sibling only after fixing the cause and confirming no unit was enabled. |
| Service unavailable | Check the user bus, linger, unit WorkingDirectory, smoke.log and journalctl --user -u everleaf-PORT.service. For a verified new unit fix the cause and restart that unit. Never initialize a second owner. |
| 502, 403, wrong page, TLS or cookie errors | Compare loopback acceptance with DNS, tunnel health, upstream HTTP port, forwarded hostname, certificate and gateway policy. Retest from the intended client. |
| Compile or stream failure | Inspect smoke.log and TeX errors privately. Check worker isolation, disk, proxy buffering and timeouts. Repeat the compile and PDF check. |

On rollback remove only routes created by this run, restore and validate any changed proxy config and use `systemctl --user disable --now everleaf-PORT.service` only for the verified new unit. Preserve data and credentials for recovery. Report revision, site path, service and actual port, URL when verified, tests passed, repairs, blocked checks, credential handoff and rollback. Distinguish local success from verified remote availability.
