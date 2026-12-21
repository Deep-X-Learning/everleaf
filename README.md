# Everleaf

**English** · [简体中文](README.zh-CN.md)

**Turn a spare computer into a shared LaTeX workspace.** Write papers together in the browser, review suggested changes and compile PDFs. Only the host needs TeX.

[Install](#install) · [Set up HTTPS](#set-up-https) · [First steps](#first-steps) · [Deployment skill](skills/everleaf-deploy/SKILL.md) · [License](LICENSE)

![The Welcome project in Everleaf with a file tree, LaTeX editor and compiled PDF side by side](docs/editor.png)

**Can I run Everleaf for free?** If you already have a Linux computer and a network, you can host Everleaf on a LAN or VPN without buying a domain, renting a server or paying per collaborator. Keep the host online and budget for electricity, storage, backups and any paid AI services you choose.

## Features

| Component | What you can do |
| --- | --- |
| Projects and editing | Import ZIP archives, organize files and tags, browse history and switch between code and visual editing |
| LaTeX and PDF | Compile with the host’s TeX Live, inspect logs, follow citations and references, and double-click the PDF to jump to the source |
| Collaboration | Invite editors and reviewers, share read-only links, chat, comment and accept or reject tracked changes in real time |
| Accounts | Verify email addresses, approve members and manage access to separate workspaces |
| Optional AI tools | Get writing suggestions with ModelScope or review proposed file changes with Codex and Claude Code. Administrators can share API credit |
| Optional GitHub backup | Push manually or check for project changes every six hours or at a fixed time each day |

## Install

Use a dedicated, unprivileged account on an x86-64 Linux host that permits unprivileged user namespaces and bubblewrap. The examples target Ubuntu 22.04/24.04 and Debian 12. Installation requires internet access. Collaborators can use a browser on Windows, macOS or Linux.

**Use Everleaf with a trusted group.** Administrator projects compile under the service account. Member workers use bubblewrap isolation. Keep unrelated files and personal keys out of the service account, compile only trusted projects and restrict editing permissions. Do not run an anonymous public compilation service. [Security notes in Chinese](SECURITY.md)

### 1. Prepare the host

As the host administrator, install the packages below. Skip Caddy if you already have an HTTPS proxy. For Chinese documents, add `texlive-lang-chinese` and the fonts your project needs.

~~~bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 pipx bubblewrap \
  latexmk texlive-latex-extra texlive-fonts-recommended texlive-xetex \
  texlive-luatex texlive-bibtex-extra biber ghostscript
sudo apt-get install -y caddy
~~~

If needed, create the service account with `sudo adduser everleaf`. Log in as that user for the following steps. Skip the first command if uv is already installed.

~~~bash
pipx install uv
export PATH="$HOME/.local/bin:$PATH"
uv python install 3.10
bwrap --unshare-all --ro-bind / / -- /usr/bin/true
~~~

The last command should exit successfully. If it fails, check user namespace and AppArmor policies with your administrator. Keep isolation enabled. The core editor runs without Docker, Node.js or a separate database service.

### 2. Download and install

~~~bash
git clone --branch v0.1.0 --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

Alternatively, unpack the [source ZIP](https://github.com/Deep-X-Learning/everleaf/archive/refs/tags/v0.1.0.zip) and run the last two commands in the directory containing `setup.sh`. The verifier checks the application files against the bundled SHA-256 manifest. Download from a trusted source.

| Installer prompt | What to enter |
| --- | --- |
| HTTPS hostname | Use `papers.test` on a private network or your actual domain for public access. Omit the scheme, port and path |
| Administrator email | Your email address. You can sign in before setting up outgoing mail |
| New directory | Default `$HOME/everleaf-site`. Choose a new, short path outside the checkout with no spaces |
| Loopback port | Default `14159`. Keep it accessible only on the host |
| Enable a persistent systemd user service? | Enter `y` for a persistent service. Press Enter for a trial that stops after the checks |
| New owner password | Enter a unique password twice at the hidden prompts. Avoid spaces and your email username |

The installer checks worker isolation, PDF compilation, the login page and anonymous access restrictions. After a trial, run `"$HOME/everleaf-site/run"` and keep the terminal open. Use a fresh directory for each installation. Back up existing instances before upgrading.

### 3. Check the service

For a persistent installation, ask the machine administrator to run `sudo loginctl enable-linger everleaf` with the actual account name so the service stays up after logout. The following commands assume the default port and directory. For a foreground instance, run only the last command in another terminal.

~~~bash
systemctl --user status everleaf-14159.service --no-pager
bash setup.sh check "$HOME/everleaf-site"
~~~

## Set up HTTPS

Login requires HTTPS and a matching origin. Serve the hostname chosen during installation on port 443. Keep the backend port private. Back up the existing proxy configuration and add **one** of these blocks to `/etc/caddy/Caddyfile` on the host. Preserve any existing sites.

**LAN or VPN.** Map `papers.test` to the server’s LAN address through internal DNS or each client’s hosts file, for example `192.168.1.50 papers.test`. Allow connections to port 443 only from trusted networks.

~~~caddyfile
papers.test {
    tls internal
    reverse_proxy 127.0.0.1:14159
}
~~~

Install the verified public CA certificate on each client through a trusted channel. Caddy commonly stores it at `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`. Verify the fingerprint and keep private keys on the server.

**Public domain.** Replace the example hostname here and during installation. Point DNS at the server and make ports 80 and 443 reachable so Caddy can obtain a certificate. If the server is behind carrier-grade NAT, consider the VPN option above.

~~~caddyfile
papers.example.org {
    reverse_proxy 127.0.0.1:14159
}
~~~

As the host administrator, validate and reload Caddy. Other proxies should preserve Host and Origin and allow streaming without buffering.

~~~bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
~~~

## First steps

1. Sign in at `https://papers.test/login` or your configured domain. Open **Welcome**, edit the first paragraph and click **Recompile**. Check the PDF and double-click a sentence to locate its source.
2. In a private browser window, confirm that `/api/projects` returns HTTP 401. Share Viewer links only with people who may read both the source and the PDF.
3. For member registration, run `"$HOME/everleaf-site/.tinyleaf/automation/sso/setup-gmail"` as the service user. Use a dedicated Gmail address and an app password. Test delivery, then ask members to verify their email at `/register` and approve them at `/account`.
4. Use **Share** to test Editor, Reviewer and Viewer access in separate sessions. Revoke sharing and confirm that the old link stops working.

## Deploy with an agent

> Read README.md and skills/everleaf-deploy/SKILL.md. Install a fresh instance under the Linux account I specify. Check namespaces, the port and the destination directory. Use a private terminal prompt for the administrator password. Verify login, access isolation and compilation of the Welcome project. Report the URL, service status, remaining configuration and rollback steps. Preserve existing data and services.

For scripted installation, optional integrations, backups and troubleshooting, see the [operations guide](docs/operations.md) and [contributor guide](CONTRIBUTING.md) in Chinese.

## License

Everleaf is an independent project based on [Tinyleaf](https://github.com/Oaklight/tinyleaf), distributed under [AGPL-3.0-or-later](LICENSE). If you host a modified version, offer network users its corresponding source and update the source links on the login page and Help menu. See [third-party notices](NOTICE.md).
