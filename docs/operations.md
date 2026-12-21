# Deployment and operations

**English** · [简体中文](operations.zh-CN.md)

[Installation](install.md) · [Security](../SECURITY.md)

## Agent deployment

The [deployment skill](../skills/everleaf-deploy/SKILL.md) coordinates host preparation, installation, HTTPS routing, repairs and acceptance. Run from a clean checkout as the service user. These commands assume an active systemd user manager. Replace the sample values.

~~~bash
site="$HOME/everleaf-site"
bash setup.sh doctor --service
bash setup.sh auto --host papers.example.org --owner admin@example.org --dest "$site"
bash setup.sh accept --service --dest "$site"
~~~

- On Debian or Ubuntu, add `--prepare` to doctor or auto to install packages with `sudo -n` and prepare uv. Otherwise follow [host preparation](install.md#1-prepare-the-host) with a separate administrator.
- Auto picks an available loopback port from 18473–18572 unless given `--port`. Use the actual port from `instance.json` in the proxy and unit name. Enable linger for persistence after logout.
- Auto creates a mode 0600 password file in `~/.config/everleaf/` and prints only its path. Rotate the password after login and retire the temporary file. Use `--password-stdin` with a secret manager to skip file creation.
- For a trial omit `--service` from doctor and add `--trial` to auto. It checks login, compilation, PDF retrieval and session invalidation, then stops. The directory and any password file remain. Auto refuses existing destinations.
- After the agent configures [HTTPS](install.md#https), run `bash setup.sh accept --service --https --dest "$site"`. Accept probes an existing running instance without signing in or compiling. It checks local responses, the selected unit and optionally the trusted HTTPS login page and anonymous API denial. Also test from an intended client.

## Scripted installation

Prepare the host and uv as described in the installation guide. Run the commands below from the checkout as the dedicated service user. Replace the example email and hostname. Use a new, short directory outside the checkout without spaces. The installer embeds the hostname in the application, mail and connector configuration. Changing the proxy alone will not migrate a domain.

~~~bash
bash setup.sh verify
bash setup.sh install --dest "$HOME/everleaf-site" \
  --host papers.test --owner admin@example.org --port 18473 --enable
bash setup.sh check "$HOME/everleaf-site"
~~~

The installer accepts one line from a secret manager on standard input. Keep passwords out of arguments, logs and Git. Use a unique password of 8–72 characters, preferably 20 or more random characters. Avoid spaces, your email username and passwords similar to your address.

Omit `--enable` for a trial. To enable a user service later, stop the foreground instance first and check for conflicting units. Use the service account’s own login session.

~~~bash
site="$HOME/everleaf-site"
systemctl --user enable --now "$site/everleaf-18473.service"
systemctl --user status everleaf-18473.service --no-pager
bash setup.sh check "$site"
~~~

After configuring HTTPS, run these checks from a client that trusts the certificate. Replace `papers.test` with the actual hostname. Without an extra access gateway, expect 200 and 401 respectively. Keep TLS verification enabled.

~~~bash
origin=https://papers.test
curl -sS -o /dev/null -w '%{http_code}\n' "$origin/login"
curl -sS -o /dev/null -w '%{http_code}\n' "$origin/api/projects"
~~~

### Cloudflare Tunnel troubleshooting

Check the application with `bash setup.sh check "$HOME/everleaf-site"` first. Check the local connector with `systemctl is-active cloudflared` if installed as a system service, then inspect its status in the dashboard. Confirm the route targets the local HTTP port and preserves the installation hostname. Keep commands, status output and logs containing tokens private. Test the public hostname from another network. See [public deployment](install.md#cloudflare-tunnel).

## Mail and accounts

An administrator can sign in and compile without mail. Registration and adding email addresses require verification codes. Email-based password recovery requires outgoing mail. This version supports Gmail SMTP. Configure a dedicated sender with two-step verification and a 16-character app password if available. Allow outbound access to `smtp.gmail.com:465`.

~~~bash
sso="$HOME/everleaf-site/.tinyleaf/automation/sso"
"$sso/setup-gmail"
~~~

Enter the sender address and app password. Test delivery with your own address. The service account shares credentials across its instances in `~/.config/latex-workspace/gmail.json`. Keep this file private. Members verify their address at `/register` and wait for approval at `/account`. To reset the administrator password, run `"$sso/reset-password"` in a private interactive terminal. Pass an email argument to target a specific account.

## Integrations

- **Personal AI.** Install the extension from Integrations in an editable project. Choose Web API and connect a provider. Review the data sent to that provider and its billing terms. Chat subscriptions and API usage may be billed separately. Configure ModelScope in AI assistant.
- **Group credit.** On `/account`, save a dedicated key for each provider under Group AI services and enable sharing. Saving a key alone neither enables sharing nor checks the balance. Approved members can select Use group credit in editable projects. The server forwards requests. Disabling sharing blocks new requests. Set a budget with the provider because there is no separate member spending cap.
- **CLI.** Local CLI requires Node.js 22 or later, an authenticated CLI on the user’s machine and the local connector described by the extension. For hosted execution, operators must separately supply trusted standalone Linux executables under the provider’s terms. Put `rg` and the required `claude` or `codex` in `$HOME/everleaf-site/.tinyleaf/automation/sso/runtimes/` and grant the service account execute permission. The worker mounts specific files. Wrappers relying on external node_modules will not work. Test approval, isolation and billing before enabling access. The repository includes no commercial CLI or API credentials.
- **GitHub.** Create a dedicated private repository and grant a fine-grained token Contents read/write access only there. Back up manually and inspect the files first. Owners can schedule checks every six hours or once daily in a selected time zone. Enabling backup or changing repositories immediately queues all eligible saved files on a dedicated `everleaf-…` branch. Later checks skip unchanged snapshots and retry failed uploads. Updating a schedule without a first backup also queues one immediately. Keep the server running even when the browser is closed. This is a one-way project backup. Accounts, chat and sharing permissions require a full instance backup.

## Backup and recovery

~~~bash
unit=everleaf-18473.service
systemctl --user stop "$unit"
~~~

While the service is stopped, encrypt a backup of the entire installation directory, preserving permissions, hidden files and symlinks. Include Welcome, `.tinyleaf/config` and `.tinyleaf/automation/sso/state` with accounts, member projects and history. Back up mail settings, proxy or tunnel configuration and user service files separately. Protect `github-sync.key` and `group-ai.key` if present. Losing them requires reconfiguring credentials. Store backups outside the checkout, web root and shared projects.

Rehearse restoration with outbound traffic blocked to prevent duplicate sync tasks. Restore the same paths, service user, file ownership, uv-managed Python 3.10 and runtime versions. Check the hostname and port before restarting.

**Check project identity before switching over.** Project addresses depend on the directory's device and inode numbers. A file copy can change these even at the same path. Keep the original volume or snapshot until you have checked existing project URLs, AI conversations, collaborator permissions and GitHub schedules. If an association is missing, keep the restored instance isolated. Do not reconnect projects by name alone.

~~~bash
systemctl --user daemon-reload
systemctl --user start "$unit"
bash setup.sh check "$HOME/everleaf-site"
~~~

Verify administrator and member access, history, link revocation, compilation and scheduled tasks. To roll back a new deployment, restore the previous proxy configuration or remove the new tunnel route, then run `systemctl --user disable --now everleaf-18473.service`. Keep the instance directory. Before upgrading, test a backup and review version differences. The installer does not perform in-place upgrades or database migrations.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| uv missing | Add `$HOME/.local/bin` to PATH. Install managed Python 3.10 as the service user |
| bubblewrap denied | Check user namespaces, container restrictions and AppArmor policies. Use a compatible host or narrowly scoped administrator policy. Keep isolation enabled |
| User bus unavailable | Log in directly as the service user or omit `--enable` and run in the foreground |
| Path or port rejected | Use a short, new path and check `ss -ltn`. Update the proxy and unit name with the port |
| Login loops or 403 | Check DNS, certificate trust, HTTPS, Host and Origin against the configured hostname |
| Missing TeX packages or fonts | Read compile logs. Install the required packages and fonts. For Chinese, try XeLaTeX |
| Missing verification email | Check sender credentials, outbound SMTP, spam folders and delivery limits |
| Startup failure or 502 | Inspect smoke.log in the installation directory and the user service logs below. Redact private information before sharing |

~~~bash
journalctl --user -u everleaf-18473.service -n 80 --no-pager
~~~
