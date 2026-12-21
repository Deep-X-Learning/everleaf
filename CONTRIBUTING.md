# Contributing

**English** · [简体中文](CONTRIBUTING.zh-CN.md)

Start from a clean checkout. Use sample manuscripts and test accounts. Never commit a running instance, its configuration, or user data.

| Location | Contents |
| --- | --- |
| `payload/automation/sso` | Authentication, workspace isolation, collaboration, AI and GitHub services |
| `payload/fast/tinyleaf` | Editor, compiler, PDF viewer and static assets |
| `payload/config/vendor` | Browser dependencies |
| `skills/everleaf-deploy/scripts` | Installation, preflight checks and sample project |

After editing `payload/`, review the changes for credentials, local paths and runtime files before updating the checksum manifest.

~~~bash
python3 tools/manifest.py
bash setup.sh verify
bash -n setup.sh
git diff --check
~~~

Follow the [installation guide](docs/install.md) in a new directory. Test sign-in, compilation of Welcome and anonymous access restrictions. For collaboration changes, use separate browser sessions to test Editor, Reviewer and Viewer access, revocation and refresh.

Include reproduction steps, the test environment and results with your change. Use sample projects in screenshots. Preserve dependency licenses, source references and corresponding source when updating dependencies.

## Reproduce the checks

Run from the repository root on Linux x86-64. The development tools require Node.js 22.22.2 and npm. Users of the prebuilt application can skip these steps.

~~~bash
npm ci --prefix tools/checks --ignore-scripts --no-audit --no-fund
bash tests/check.sh
~~~

This verifies the payload, runs the Node tests and rebuilds the chat renderer, syntax highlighting, diff library and license files in a temporary directory. Any byte difference fails the check. To update those bundles deliberately, run `(cd tools/checks && node build.mjs)`, review the generated files and regenerate the manifest. Other vendored assets are checked by checksum. See [third-party notices](NOTICE.md).

## Test a fresh installation

Prepare the [Linux host](docs/install.md#1-prepare-the-host) with OpenSSL and working bubblewrap. Install Chromium and its system dependencies on a disposable machine. Run the test as a non-root user.

~~~bash
node tools/checks/node_modules/playwright-core/cli.js install --with-deps chromium
bash tests/install.sh
~~~

Alternatively, set `CHROMIUM_PATH` to an installed Chromium executable. The script generates credentials and a test certificate, uses random loopback ports and removes its temporary site at exit. It exercises sign-in, language preferences, PDF rendering and collaboration through independent owner, member and guest sessions. The member fixture skips email delivery. AI tests use simulated responses. Live provider calls, public DNS, tunnels and systemd persistence require separate checks.

## Maintainer checklist

1. Review the staged files and author identity. Exclude instance data, tokens, private paths, terminal logs and test screenshots.
2. Run both suites on a clean checkout. Check the [Verify workflow](.github/workflows/verify.yml) and investigate failures before tagging.
3. Document changes and upgrade implications in [CHANGELOG.md](CHANGELOG.md). Use a new annotated version tag on the tested commit. Never move an existing release tag.
