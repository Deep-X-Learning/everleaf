# Personal API key guide


[简体中文](paper-api.zh-CN.md)

Use this API to upload a manuscript or revise a file in an existing project. Start a new project with `import`. For later revisions, use `read` and `update`. Add files with `create`.

Writes save project files. The client reads back creates, updates and single-file TeX imports up to 1,000,000 bytes before reporting `verified: true`. For ZIP imports, check `main_file` and read the files you need to verify. When the project is open for editing, agent updates automatically refresh the PDF and source map. Otherwise the editor catches up on the next open. The auto compile setting for typing is unchanged.

## 1. Generate a key

Open **Account settings → Personal API key** at `/user/settings`. Enter your current password and generate a key. Copy it once to the secret manager of a trusted agent. Set `EVERLEAF_URL` to the HTTPS origin, for example `https://papers.example.org`, and inject the credential as `EVERLEAF_API_KEY`. Never paste it into a prompt, a command line, a repository or a URL.

Each approved account or administrator has one active key. It expires after 90 days. Replacing or revoking it, resetting the password, disabling the account or closing the account invalidates the old key for new requests. The server stores a digest and the last eight characters. The settings page shows expiration and approximate last use, including unsuccessful operations authenticated with the key.

A key can import projects, download figures, replace PDF attachments and read, create or edit supported text files in **all projects you own**, including projects shared with collaborators. It cannot access projects owned by others, trashed projects, account management, compilation or deletion. Changes are visible to collaborators. Review imported source before compiling it.

## 2. Configure your agent

Use Python 3.10 or newer. No packages or browser session are required. You can download [paper.py](../tools/paper.py) alone and save it as `tools/paper.py` under your working directory. Run the commands from that directory.

| Environment variable | Value |
| --- | --- |
| `EVERLEAF_URL` | The HTTPS origin you use to sign in, such as `https://papers.example.org`. Omit project and API paths. |
| `EVERLEAF_API_KEY` | Inject the full key through the agent’s secret manager without a `Bearer` prefix. |

For direct HTTP clients the example base URL is `https://papers.example.org/api/v1/papers/`. Substitute your own hostname.

## 3. Try an upload and revision

Run this Bash example with both variables configured. It creates a timestamped test project, reads the source and version, changes one sentence, submits the revision and reads it back. Look for `Revised draft.` in the final response. You can delete the test project in the web app afterwards.

```bash
set -eu
umask 077
work=$(mktemp -d)
project="API-demo-$(date +%s)"
printf '%s\n' '\documentclass{article}' '\begin{document}' 'First draft.' '\end{document}' > "$work/demo.tex"
python3 tools/paper.py import "$project" "$work/demo.tex"
python3 tools/paper.py read "$project" main.tex > "$work/before.json"
version=$(python3 - "$work" <<'PYTHON'
import json, pathlib, sys
folder = pathlib.Path(sys.argv[1])
snapshot = json.loads((folder / "before.json").read_text(encoding="utf-8"))
text = snapshot["content"].replace("First draft.", "Revised draft.", 1)
(folder / "revision.tex").write_text(text, encoding="utf-8")
print(snapshot["version"])
PYTHON
)
python3 tools/paper.py update "$project" main.tex --from-file "$work/revision.tex" --version "$version"
python3 tools/paper.py read "$project" main.tex
```

## 4. Work with your manuscript

Run these commands individually as needed. For updates, set `VERSION` to the `version` returned by the read that produced your working copy. The example above extracts it automatically.

```sh
python3 tools/paper.py import "My paper" manuscript.zip
python3 tools/paper.py read "My paper" main.tex
python3 tools/paper.py download "My paper" figures/plot.png --output plot.png
python3 tools/paper.py download "My paper" figures/plot.pdf --output previous.pdf
python3 tools/paper.py replace-pdf "My paper" figures/plot.pdf --version SHA256 --from-file revised.pdf
python3 tools/paper.py create "My paper" sections/method.tex --from-file method.tex
python3 tools/paper.py update "My paper" main.tex --from-file revised.tex --version "$VERSION"
```

Import also accepts a single local `.tex` file and names it `main.tex`. Read returns JSON with `content` and `version`. Keep that version with the source you edited and pass it as `VERSION`. File updates replace the complete text of one file. Other files stay intact. The client prints the reply as JSON. Treat the output as private manuscript data.

Suggested instructions for an agent

> Use tools/paper.py with the configured environment. Read main.tex in My paper, revise only the introduction and save a local copy. Update using the exact version you read. If it conflicts, read the latest version and merge my change without discarding collaborators’ edits. Stop for unresolved review suggestions. Read back and compare the result. Never print the key.

Use `download` for PNG, JPG/JPEG, PDF, SVG, EPS, WebP, GIF, BMP and TIF/TIFF files up to 25 MiB. The client verifies X-Content-SHA256 before replacing the local file.

Replace `SHA256` above with the old `sha256` returned by `download`. Use `replace-pdf` only for existing PDF figures or attachments up to 25 MiB. The compiled paper is protected. The client downloads the result and compares the bytes. On 409, download and review the current file before retrying.

If the connection drops after a write is acknowledged, the client retries the verification read once. It never retries the write automatically.

If the client reports an incomplete or ambiguous reply, check the saved file before retrying. The server may already have applied your change. For an update, the client checks both the text and the version returned by the server. If the version changes during verification, confirm the project title and read the current file before editing again. Do not resend the original update automatically.

## 5. HTTP contract

Send POST requests over HTTPS with `Authorization: Bearer <key>`. Replies are JSON except successful figure downloads. Use the current dashboard title or the original project name. If the name matches multiple projects, rename them to give each a unique title. Project URL IDs are unsupported.

| Endpoint | Body | Success |
| --- | --- | --- |
| `/api/v1/papers/import?name=My%20paper` | Raw `application/zip`, up to 25 MiB, containing a TeX file | 201, project name and detected `main_file` |
| `/api/v1/papers/read` | `{"project":"My paper","file":"main.tex"}` | 200, content and version |
| `/api/v1/papers/download` | `{"project":"My paper","file":"figures/plot.png"}` | 200, raw binary file |
| `/api/v1/papers/replace-pdf?project=My%20paper&file=figures%2Fplot.pdf&version=SHA256` | Raw `application/pdf` with the previous SHA-256 in the query | 200, `version`, `changed`, `compiled: false` |
| `/api/v1/papers/create` | Same fields plus `content` | 201, project and file |
| `/api/v1/papers/update` | Same fields plus `content` and `version` from read | 200, version and changed flag |

Use `application/json` for text operations and downloads. Each UTF-8 source may contain up to 1,000,000 bytes. Convert UTF-16 files to UTF-8 first. NUL characters are rejected. The JSON body may contain up to 3,000,000 bytes. Line endings normalize to LF. Allowed extensions are tex, ltx, bib, bst, cls, sty, md, txt, csv and tikz. Hidden paths and the top-level build directory are excluded. The ZIP importer follows the browser's archive rules and removes a common enclosing folder.

A 401 requires a valid key. A 404 means the project or file is unavailable. A 409 means a name is ambiguous or taken, the version is stale, or suggestions need resolution. Imports and creates never overwrite existing entries. After a timeout or a 503, read back before retrying. A worker restart can invalidate a version. Multi-file updates are independent operations.

If an agent receives **403** while the editor works, check project permissions and the site's proxy logs. A proxy can reject a request before Everleaf checks the key. Give the administrator the request time, endpoint and HTTP status. Omit authorization headers, manuscript text and keys.
