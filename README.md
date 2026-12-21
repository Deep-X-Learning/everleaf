# Everleaf

**English** · [简体中文](README.zh-CN.md) · [Changelog](CHANGELOG.md)

**Self-hosted collaborative LaTeX editing for research groups.** Write and review papers together in a browser, compile them on your own Linux host and navigate between source and PDF.

[Installation](#installation) · [HTTPS](#https) · [First sign-in](#first-sign-in) · [Operations](docs/operations.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

![The Welcome project in Everleaf with a file tree, LaTeX editor and compiled PDF side by side](docs/editor.png)

## What you can do

- **Write** in the code or visual editor, import ZIP projects and browse project history.
- **Review** with comments, tracked changes and chat. Invite editors and reviewers or send a read-only Viewer link.
- **Compile** with TeX Live, inspect logs and double-click the built-in PDF preview to find the corresponding source.
- **Extend** the workspace with optional GitHub backups, ModelScope writing assistance, Codex or Claude Code. [Integration requirements](docs/operations.md#integrations)

## Deployment model

Run the editor and TeX compiler on one always-on Linux computer. Collaborators connect through a browser from anywhere you allow. Choose a hostname **before installation**.

| Access | Choose this when | Hostname example |
| --- | --- | --- |
| [Public via Cloudflare Tunnel](#cloudflare-tunnel) | The host can reach the internet but has no public IP or inbound port forwarding. You control a domain on Cloudflare | `papers.example.org` |
| [Public via Caddy](#caddy) | Your server accepts inbound traffic on ports 80 and 443 | `papers.example.org` |
| [Private via LAN or VPN](#caddy) | Everyone can reach your private network and trust its certificate | `papers.test` |

**Cost.** Everleaf has no per-seat fee. With existing hardware, connectivity and a suitable domain or private network, you can run the core workspace without renting a server. Domain registration, electricity, storage, backups and optional paid services may add costs.

> **For trusted groups only.** Administrator projects compile as the service user. Member workers use bubblewrap. Use a dedicated unprivileged account and compile only trusted projects. Read the [security notes](SECURITY.md) before granting access.

## Installation

These steps install the current `main` branch on a fresh Linux x86-64 host using Debian or Ubuntu packages. You need internet access during installation, unprivileged user namespaces and a working bubblewrap configuration. For an existing instance, see [backup and recovery](docs/operations.md#backup-and-recovery).

### 1. Prepare the host

Run as the host administrator. Install Caddy only if you choose the Caddy option below. For Chinese typesetting, add `texlive-lang-chinese` and the fonts the project needs.

~~~bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 pipx bubblewrap \
  latexmk texlive-latex-extra texlive-fonts-recommended texlive-xetex \
  texlive-luatex texlive-bibtex-extra biber ghostscript
~~~

Create a dedicated user if needed with `sudo adduser everleaf`. Log in as that user, then run the following commands. Skip the first command if uv is installed.

~~~bash
pipx install uv
export PATH="${PIPX_BIN_DIR:-$HOME/.local/bin}:$PATH"
uv python install 3.10
/usr/bin/bwrap --unshare-all --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 -- /usr/bin/true
~~~

If the last command fails, [check host isolation support](docs/operations.md#troubleshooting) before continuing.

### 2. Install as the service user

~~~bash
git clone --branch main --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

Alternatively, extract the [main branch ZIP](https://github.com/Deep-X-Learning/everleaf/archive/refs/heads/main.zip) and run the last two commands from the directory containing `setup.sh`. The verifier compares application files with the included SHA-256 manifest.

| Installer prompt | What to enter |
| --- | --- |
| HTTPS hostname | Use `papers.test` on a private network or your actual domain for public access. Omit the scheme, port and path |
| Administrator email | Your email address. You can sign in before setting up outgoing mail |
| New directory | Default `$HOME/everleaf-site`. Choose a new, short path outside the checkout with no spaces |
| Loopback port | Default `18473`. Keep it accessible only on the host |
| Enable a persistent systemd user service? | Enter `y` for a persistent service. Press Enter for a trial that stops after the checks |
| New owner password | Enter a unique password twice at the hidden prompts. Avoid spaces and your email username |

### 3. Start and verify

The installer starts an isolated worker, compiles a sample PDF and checks the login page, static assets and anonymous access. Choose the startup method that matches your answer to the systemd prompt.

**Persistent service (`y`)** — The installer starts the service. Check it with `systemctl --user status everleaf-18473.service --no-pager`. To keep it running after logout, the host administrator can run `sudo loginctl enable-linger everleaf` using the actual service username.

**Trial (default)** — The installer stops the service after testing. Run `"$HOME/everleaf-site/run"` in the foreground and keep that terminal open.

With the service running, check it from the source directory in another terminal. Adjust paths, port numbers and service names throughout this guide if you changed the defaults.

~~~bash
bash setup.sh check "$HOME/everleaf-site"
~~~

## HTTPS

Use one of the following options. Keep the application bound to loopback. Replace `papers.example.org` with the hostname entered at installation and use the actual backend port.

### Cloudflare Tunnel

~~~text
Browser → HTTPS → Cloudflare → Tunnel → cloudflared → http://127.0.0.1:18473
~~~

1. Add your domain to Cloudflare and choose an unused hostname. In **Networking → Tunnels**, create a remotely managed tunnel or use an existing connector on this host.
2. For a new tunnel, follow the dashboard instructions to install `cloudflared` as a service on the Everleaf host. Keep the tunnel token private. Wait for the connector to come online. A restrictive firewall must allow outbound tunnel traffic on port `7844`.
3. Under **Routes → Add route → Published application**, select the hostname and leave the path blank. Set the service to **HTTP** at `127.0.0.1:18473`. Keep the public Host header intact. If you override HTTP Host Header, use the exact installation hostname.
4. Save the route. From another network, open `https://papers.example.org/login`. Keep both services running. This setup needs no local Caddy instance or inbound port forwarding.

The route makes the sign-in page public. Everleaf still checks account and project permissions. To restrict the entire site, configure Cloudflare Access and test the effect on shared Viewer links. See [Cloudflare’s setup guide](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/).

### Caddy

For direct HTTPS, install Caddy on the same machine (`sudo apt-get install -y caddy` where available). Back up `/etc/caddy/Caddyfile` and append one site block. Preserve existing sites.

**Public domain.** Replace the example hostname here and during installation. Point DNS at the server and make ports 80 and 443 reachable so Caddy can obtain a certificate. If the server is behind carrier-grade NAT, consider Cloudflare Tunnel.

~~~caddyfile
papers.example.org {
    reverse_proxy 127.0.0.1:18473
}
~~~

**LAN or VPN.** Map `papers.test` to the server’s LAN address through internal DNS or each client’s hosts file, for example `192.168.1.50 papers.test`. Allow connections to port 443 only from trusted networks.

~~~caddyfile
papers.test {
    tls internal
    reverse_proxy 127.0.0.1:18473
}
~~~

Install the verified public CA certificate on each client through a trusted channel. Caddy commonly stores it at `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`. Verify the fingerprint and keep private keys on the server.

As the host administrator, validate and reload Caddy. Other proxies should preserve Host and Origin and allow streaming without buffering.

~~~bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
~~~

## First sign-in

1. Sign in at `https://<your-hostname>/login`. Open **Welcome**, edit the first paragraph and click **Recompile**. Check the PDF and double-click a sentence to locate its source.
2. In a private browser window, confirm that `/api/projects` returns HTTP 401 when there is no additional access gateway. Share Viewer links only with people who may read both the source and the PDF.
3. For member registration, run `"$HOME/everleaf-site/.tinyleaf/automation/sso/setup-gmail"` as the service user. Use a dedicated Gmail address and an app password. Test delivery, then ask members to verify their email at `/register` and approve them at `/account`.
4. Use **Share** to test Editor, Reviewer and Viewer access in separate sessions. Revoke sharing and confirm that the old link stops working.

The interface defaults to English. Select **简体中文** on the sign-in page. In the editor, use **Settings → Spelling and language → Language**. The sign-in page, editor account and anonymous viewer keep separate preferences.

## Deployment and maintenance

For automated installation, give your agent the [deployment skill](skills/everleaf-deploy/SKILL.md) and this README. Enter passwords through a private terminal or secret manager. The [operations guide](docs/operations.md) covers scripted setup, email, integrations, backups and troubleshooting.

## License

Everleaf is an independent project based on [Tinyleaf](https://github.com/Oaklight/tinyleaf), distributed under [AGPL-3.0-or-later](LICENSE). If you host a modified version, offer network users its corresponding source and update the source links on the login page and Help menu. See [third-party notices](NOTICE.md).
