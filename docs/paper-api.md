# Personal paper API

[简体中文](paper-api.zh-CN.md)

Open **Account settings → Personal API key** at `/user/settings`. Enter your current password and generate a key. Copy it once to the secret manager of a trusted agent. Set `EVERLEAF_URL` to the HTTPS origin, for example `https://papers.example.org`, and inject the credential as `EVERLEAF_API_KEY`. Never paste it into a prompt, a command line, a repository or a URL.

Each approved account or administrator has one active key. It expires after 90 days. Replacing or revoking it, resetting the password, disabling the account or closing the account invalidates the old key for new requests. The server stores a digest and the last eight characters. The settings page shows expiration and approximate last use, including unsuccessful operations authenticated with the key.

A key can import projects and read, create or edit supported text files in **all projects you own**, including projects shared with collaborators. It cannot access projects owned by others, trashed projects, account management, compilation or deletion. Changes are visible to collaborators. Review imported source before compiling it.

## Agent workflow

Use Python 3.10 or newer from the repository root. No packages or browser session are needed.

```sh
python3 tools/paper.py import "My paper" manuscript.zip
python3 tools/paper.py read "My paper" main.tex
python3 tools/paper.py create "My paper" sections/method.tex --from-file method.tex
python3 tools/paper.py update "My paper" main.tex --from-file revised.tex --version "$VERSION"
```

Import also accepts a single local `.tex` file and names it `main.tex`. Read returns JSON with `content` and `version`. Keep that version with the source you edited and pass it as `VERSION`. File updates replace the complete text of one file. Other files stay intact. The client prints the reply as JSON. Treat the output as private manuscript data.

Suggested instructions for an agent

> Use tools/paper.py with the configured environment. Read main.tex in My paper, revise only the introduction and save a local copy. Update using the exact version you read. If it conflicts, read the latest version and merge my change without discarding collaborators’ edits. Stop for unresolved review suggestions. Read back and compare the result. Never print the key.

## HTTP contract

Send POST requests over HTTPS with `Authorization: Bearer <key>`. All replies are JSON. Use the exact owned project name, not the URL ID.

| Endpoint | Body | Success |
| --- | --- | --- |
| `/api/v1/papers/import?name=My%20paper` | Raw `application/zip`, up to 25 MiB, containing a TeX file | 201, project name |
| `/api/v1/papers/read` | `{"project":"My paper","file":"main.tex"}` | 200, content and version |
| `/api/v1/papers/create` | Same fields plus `content` | 201, project and file |
| `/api/v1/papers/update` | Same fields plus `content` and `version` from read | 200, version and changed flag |

Use `application/json` for file operations. UTF-8 sources up to 1,000,000 bytes are supported. Line endings normalize to LF. Allowed extensions are tex, ltx, bib, bst, cls, sty, md, txt, csv and tikz. Hidden paths and the top-level build directory are excluded. The ZIP importer follows the browser's archive rules and removes a common enclosing folder.

A 401 requires a valid key. A 404 means the project or file is unavailable. A 409 means a name is taken, the version is stale, or suggestions need resolution. Imports and creates never overwrite existing entries. After a timeout, read back before retrying. A worker restart can invalidate a version. Multi-file updates are independent operations.
