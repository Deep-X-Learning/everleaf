<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/everleaf-dark.svg">
    <img src="payload/fast/tinyleaf/static/assets/everleaf.svg" width="240" alt="Everleaf">
  </picture>
</h1>

<p align="center"><strong>A collaborative LaTeX editor you can run on a spare Linux computer.</strong></p>
<p align="center">
  <a href="docs/install.md"><strong>Install Everleaf</strong></a> ·
  <a href="docs/install.md#cloudflare-tunnel">Public access</a> ·
  <a href="docs/operations.md">Operations</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>
<p align="center">
  <a href="https://github.com/Deep-X-Learning/everleaf/actions/workflows/verify.yml"><img alt="Build and installation checks" src="https://github.com/Deep-X-Learning/everleaf/actions/workflows/verify.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="AGPL-3.0-or-later" src="https://img.shields.io/badge/license-AGPL--3.0--or--later-087f4f"></a>
</p>

Write a paper together, review suggested edits and compile the PDF in one browser workspace. Your group maintains **one TeX Live installation** on the host. Coauthors only need a browser.

![Everleaf demo showing source and PDF, visual editing and integrations, suggested edits and comments, version history, and Claude Code editing a table caption](docs/everleaf.gif)

[Editor and PDF](docs/editor.png) · [Visual editor and integrations](docs/integrations.png) · [Review and comments](docs/review.png) · [Version history](docs/history.png)

**Claude Code** · [Approve an edit in the temporary copy](docs/claude-approval.png) · [Review the diff](docs/claude-diff.png) · [Check the recompiled PDF](docs/claude-pdf.png)

## From first draft to submission

- **Start with your paper.** Import a ZIP project or open the bundled Welcome example. Switch between source and visual editing, search across files and navigate by section.
- **Review with coauthors.** Give editors direct write access and reviewers tracked suggestions. Discuss changes in comments or chat, then accept or reject edits and inspect project history.
- **Find the source of a problem.** Recompile, inspect the log and double-click text in the built-in PDF preview to jump to the corresponding source. Jump back from the editor to check the result.
- **Share a draft.** Send a read-only Viewer link without requiring an account. Anyone with that link can read **both the project source and the PDF**. Revoke it from Share.

## Run it on your own hardware

Everleaf charges no per-seat fee. An always-on lab computer can serve the whole group without a rented server. Budget separately for electricity, storage, backups, a domain if needed and any paid integrations.

> [!IMPORTANT]
> Use Everleaf with trusted collaborators. Administrator projects compile as the Linux service user. Member workers use bubblewrap. Read the [security guide](SECURITY.md) before opening access.

Choose the hostname **before installation**. Everleaf binds to loopback by default. Pick one way to serve it over HTTPS.

| Where are your coauthors? | Setup |
| --- | --- |
| Anywhere, with the host behind a campus router or NAT | [Cloudflare Tunnel](docs/install.md#cloudflare-tunnel) with a Cloudflare-managed domain. No public IP or inbound port forwarding required. |
| Anywhere, with a publicly reachable server | [Caddy](docs/install.md#caddy) with public DNS and ports 80 and 443. |
| On the same private network or VPN | [Internal HTTPS](docs/install.md#caddy) with private DNS and a certificate trusted by each device. |

### Deploy with an agent

Give a terminal-capable agent access to the target Linux host. Replace the hostname and email in this prompt. Choose Cloudflare Tunnel, Caddy or private HTTPS. The agent needs permission to manage the selected route.

> Clone https://github.com/Deep-X-Learning/everleaf.git from main. Read skills/everleaf-deploy/SKILL.md and follow it on this host. Deploy a persistent instance at papers.example.org for admin@example.org via Cloudflare Tunnel. Install required dependencies, diagnose failures, repair and retest. Preserve existing sites and keep credentials private. Report the verified URL, checks, blockers and rollback steps.

For a disposable test, replace the deployment sentence with “Run an isolated trial only, without publishing or enabling a service.” See the [agent runbook](skills/everleaf-deploy/SKILL.md) and [command reference](docs/operations.md#agent-deployment).

### Quick start

**New host?** [Prepare Debian or Ubuntu on x86-64](docs/install.md#1-prepare-the-host) first. You need TeX Live, uv-managed Python 3.10 and working unprivileged bubblewrap. Then run these commands as a dedicated non-root user.

~~~bash
git clone --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

The installer checks workspace isolation, compiles a sample PDF and tests anonymous access. **A trial stops after these checks.** To start it with the default installation path, run the following command and leave the terminal open.

~~~bash
"$HOME/everleaf-site/run"
~~~

[Configure HTTPS](docs/install.md#https), open `https://<your-hostname>/login` and [compile Welcome](docs/install.md#first-sign-in). The administrator can sign in immediately. [Configure mail](docs/operations.md#mail-and-accounts) before inviting members to register.

For an unattended host, choose the [persistent systemd service](docs/install.md#3-start-and-verify) during setup. For a reproducible checkout, use a [version tag](https://github.com/Deep-X-Learning/everleaf/tags) and follow the instructions included with it.

## Optional integrations

Writing, collaboration and compilation work without an AI key or GitHub account.

| Integration | What it does |
| --- | --- |
| GitHub | Back up project files manually, every six hours or daily. Scheduled checks run on the server even when the browser is closed. |
| ModelScope | Ask for writing suggestions on selected text or project files. |
| Claude Code and Codex | Work with project context, inspect proposed edits and review changes before applying them. CLI runtimes require separate installation. |

[Configure integrations](docs/operations.md#integrations) before sending manuscript content to an external provider. GitHub project backups omit accounts, chat and permissions. Use the [full backup procedure](docs/operations.md#backup-and-recovery) to recover an instance.

## Community and maintenance

- [Deployment skill](skills/everleaf-deploy/SKILL.md) and [scripted installation](docs/operations.md#scripted-installation) for automated provisioning.
- [Troubleshooting](docs/operations.md#troubleshooting) and [change history](CHANGELOG.md) for operators.
- [Contributor guide](CONTRIBUTING.md) for rebuilding chat assets and running the browser, PDF and multi-user tests. [Report a bug](https://github.com/Deep-X-Learning/everleaf/issues) with a minimal sample project. Keep private manuscripts and credentials out of reports.

## License

Everleaf is an independent project based on [Tinyleaf](https://github.com/Oaklight/tinyleaf), distributed under [AGPL-3.0-or-later](LICENSE). If you host a modified version, offer network users its corresponding source and update the source links on the login page and Help menu. See [third-party notices](NOTICE.md).
