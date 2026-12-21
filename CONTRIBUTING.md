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

Follow the [installation guide](README.md) in a new directory. Test sign-in, compilation of Welcome and anonymous access restrictions. For collaboration changes, use separate browser sessions to test Editor, Reviewer and Viewer access, revocation and refresh.

Include reproduction steps, the test environment and results with your change. Use sample projects in screenshots. Preserve dependency licenses, source references and corresponding source when updating dependencies.
