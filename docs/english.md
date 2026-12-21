# Everleaf installation

Everleaf lets a trusted research group write, review and compile LaTeX in a browser. Reusing a connected Linux computer on a private network can eliminate extra hosting and subscription costs. Power, connectivity, backups and optional API usage can still cost money.

Read the [security notes](../SECURITY.md) before installing. Use a dedicated unprivileged account with its own home on x86-64 Linux. These examples assume Debian or Ubuntu. Keep the host online.

## Prepare the host

As the machine administrator, install the packages below. Skip Caddy if you already have an HTTPS proxy. Add `texlive-lang-chinese` for Chinese documents.

~~~bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 pipx bubblewrap latexmk \
  texlive-latex-extra texlive-fonts-recommended texlive-xetex texlive-luatex \
  texlive-bibtex-extra biber ghostscript caddy
sudo adduser everleaf
sudo loginctl enable-linger everleaf
~~~

Log in as the new user. Check that the host permits unprivileged user namespaces. Stop if the bubblewrap check fails.

~~~bash
pipx install uv
export PATH="$HOME/.local/bin:$PATH"
uv python install 3.10
bwrap --unshare-all --ro-bind / / -- /usr/bin/true
git clone --branch v0.1.0 --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

Choose a hostname without a scheme or port, your admin email, a new directory outside the checkout and an unused port. Choose yes for a persistent systemd user service. Enter the password at the hidden prompt. With the defaults, start a foreground instance after a nonpersistent install with `"$HOME/everleaf-site/run"`. While running, check it with `bash setup.sh check "$HOME/everleaf-site"` from the checkout.

## Serve over HTTPS

Map `papers.test` to the host's LAN address in private DNS or each client's hosts file. Use the same hostname during setup. As the machine administrator, append this site to the existing Caddyfile, adjusting the loopback port if needed.

~~~caddyfile
papers.test {
    tls internal
    reverse_proxy 127.0.0.1:14159
}
~~~

~~~bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
~~~

Trust the verified public CA certificate (`root.crt`) on each client. Keep private keys on the host. For a public domain, configure DNS and ports 80 and 443, use that domain during setup and in Caddy, and omit `tls internal`. Keep the application port private.

Open `https://papers.test/login`, sign in, open Welcome and recompile. Confirm that `/api/projects` returns 401 in a fresh anonymous window. Configure mail before registering members and approve them in `/account`. See [operations](operations.md) for optional services and backups, and the [deployment skill](../skills/everleaf-deploy/SKILL.md) for automated installation.
