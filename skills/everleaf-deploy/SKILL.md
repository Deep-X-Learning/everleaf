---
name: everleaf-deploy
description: Deploy a clean Everleaf instance on Linux and verify its editor, authentication boundary and compiler.
---

Read README.md and docs/install.md from the release root. Use the installer in this checkout. Never copy a live instance into the repository.

1. Confirm the target user, HTTPS hostname, port, new installation directory and owner email. Check Python, uv, managed Python 3.10, TeX, Git and bubblewrap. Run bash setup.sh verify.
2. Use bash setup.sh install as a dedicated unprivileged user. Read the password from a private terminal or secret manager on stdin. Never put it into chat, command arguments, repository files or logs. Use --enable for a requested persistent user service.
3. If installation fails, preserve the directory and inspect smoke.log. Never disable isolation or expose the backend. Never overwrite an instance, proxy or existing service.
4. For persistent installs, check the user unit and run bash setup.sh check with the installation path. For public access behind NAT, follow the Cloudflare Tunnel route in docs/install.md using the public hostname and loopback HTTP port. Keep tunnel credentials private. Configure only authorized routes or proxies. Check login, private API denial and PDF rendering. For a smoke test, verify the temporary service stopped.
5. Report what was tested, optional integrations, access URL and rollback. Existing installations require a separate backup and migration plan.
