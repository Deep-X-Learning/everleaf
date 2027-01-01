# 个人 API 密钥使用指南


[English](paper-api.md)

用这套接口，Agent 可以上传整篇论文，也可以只修改现有项目中的一个文件。首次上传用 `import`，之后用 `read` 和 `update`。添加新文件用 `create`。

接口保存项目文件。命令行工具新增或更新文件、导入不超过 1,000,000 字节的单个 TeX 文件时会回读核对，一致时才返回 `verified: true`。导入 ZIP 后，请查看返回的主文件路径 `main_file`，再用 `read` 核对需要确认的文件。打开可编辑的项目后，Agent 的更新会自动触发编译，刷新 PDF 和定位数据。项目关闭期间的更新会在下次打开时处理。手动编辑的自动编译设置保持不变。

## 1. 生成密钥

进入 **账户设置 → 个人 API 密钥**（`/user/settings`），输入当前密码，点击「生成密钥」。完整密钥只显示一次，请将它保存到可信 Agent 的密钥管理器，通过环境变量 `EVERLEAF_API_KEY` 注入。另设 `EVERLEAF_URL` 为本站 HTTPS 地址，例如 `https://papers.example.org`。不要把密钥放到聊天、命令行参数、仓库或网址中。

管理员和已获批准的用户每人同时可用一把密钥，有效期 90 天。更换、撤销、修改或重置密码、禁用或注销账户后，旧密钥不能再发起新请求。服务器只保存摘要及末八位用于识别。设置页显示过期时间和最近一次认证的大致时间，即使后续操作失败也可能更新。

密钥可导入新项目，并读写**你拥有的所有项目**中的指定类型源码、下载项目图片，包括你已分享的项目。其他人拥有的项目、回收站、账户管理、编译和删除不在权限范围内。协作者能看到更新。编译外部来源的论文前请先检查源码。

## 2. 配置 Agent

使用 Python 3.10 或更高版本，无需安装依赖。可以单独下载 [paper.py](../tools/paper.py) 并保存到工作目录下的 `tools/paper.py`。在该工作目录执行以下命令。

| 环境变量 | 设置方法 |
| --- | --- |
| `EVERLEAF_URL` | 填写你登录 Everleaf 时使用的 HTTPS 站点地址，如 `https://papers.example.org`。不要附加项目路径或 API 路径。 |
| `EVERLEAF_API_KEY` | 通过 Agent 的密钥管理器注入完整密钥，无需加 `Bearer`。 |

直接调用 HTTP 时，示例接口根地址为 `https://papers.example.org/api/v1/papers/`。请将示例域名替换为自己的站点域名。

## 3. 跑通首次上传和更新

在配置好上述变量的 Bash 环境中运行。示例会新建一个带时间戳的测试项目，读取正文及版本号，修改一句话，提交后再次读取。最后一次响应应包含 `Revised draft.`。测试完成后可在网页中删除测试项目。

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

## 4. 操作自己的论文

以下命令按需单独执行。更新前请先从本次读取结果中取得 `version`，保存为变量 `VERSION`。上面的完整示例演示了如何自动提取版本号。

```sh
python3 tools/paper.py import "我的论文" manuscript.zip
python3 tools/paper.py read "我的论文" main.tex
python3 tools/paper.py download "我的论文" figures/plot.png --output plot.png
python3 tools/paper.py download "My paper" figures/plot.pdf --output previous.pdf
python3 tools/paper.py replace-pdf "My paper" figures/plot.pdf --version SHA256 --from-file revised.pdf
python3 tools/paper.py create "我的论文" sections/method.tex --from-file method.tex
python3 tools/paper.py update "我的论文" main.tex --from-file revised.tex --version "$VERSION"
```

导入也支持单个本地 `.tex` 文件，会命名为 `main.tex`。读取操作返回 JSON，包含正文 `content` 和版本号 `version`。请把本次读取的版本号作为 `VERSION`，和基于该正文修改的文件一起提交。更新只替换指定文件的全文。客户端以 JSON 输出结果，注意保护论文内容。

可以直接交给 Agent 的指令

> 用已配置的环境变量和 tools/paper.py，读取「我的论文」中的 main.tex，只润色引言，保存本地副本。用读取时拿到的版本号提交修改。如果冲突，重新读取并合并，保留协作者的修改。遇到未解决的审阅建议就暂停。提交后读回核对。不要输出密钥。

使用 `download` 获取当前图片，支持 PNG、JPG/JPEG、PDF、SVG、EPS、WebP、GIF、BMP 和 TIF/TIFF，最大 25 MiB。客户端核对 X-Content-SHA256 后才会替换本地文件。

用 `download` 返回的旧文件 `sha256` 替换示例中的 `SHA256`。`replace-pdf` 仅替换已有 PDF 图片或附件，最大 25 MiB，禁止写入主文档编译输出。命令行工具会重新下载并逐字节核对。遇到 409 请下载当前版本并核对差异，避免覆盖协作者的更新。

服务器确认写入后，若回读时连接断开，客户端会重新连接并重试一次回读。客户端不会自动重复写入。

如果客户端提示响应不完整或存在歧义，请先回读文件再决定是否重试。服务器可能已经保存了这次修改。更新文件后，客户端会回读并核对正文和版本号。若核对时版本已变化，请先确认项目名称并重新读取文件，再继续编辑。不要自动重发原更新。

## 5. HTTP 接口

通过 HTTPS 发送 POST 请求，设置请求头 `Authorization: Bearer <key>`。项目可填写项目列表中显示的名称或最初的项目名。若名称对应多个项目，请先改成唯一的名称。不支持填写网址中的项目 ID。

| 接口 | 请求体 | 成功响应 |
| --- | --- | --- |
| `/api/v1/papers/import?name=My%20paper` | `application/zip` 原始 ZIP，最大 25 MiB，须包含 TeX 文件 | 201，项目名和主文件路径 `main_file` |
| `/api/v1/papers/read` | `{"project":"My paper","file":"main.tex"}` | 200，正文和版本号 |
| `/api/v1/papers/download` | `{"project":"My paper","file":"figures/plot.png"}` | 200，原始二进制文件 |
| `/api/v1/papers/replace-pdf?project=My%20paper&file=figures%2Fplot.pdf&version=SHA256` | 原始 PDF，`application/pdf`，版本为旧文件的 SHA-256 | 200, `version`, `changed`, `compiled: false` |
| `/api/v1/papers/create` | 同上，增加 `content` | 201，项目和文件名 |
| `/api/v1/papers/update` | 同上，增加 `content` 和读取时的 `version` | 200，新版本号及是否变更 |

文本操作和下载使用 `application/json`。单个 UTF-8 源文件上限 1,000,000 字节，JSON 请求体上限 3,000,000 字节。换行统一为 LF。请先将 UTF-16 文件转换为 UTF-8，文件中不能包含 NUL 字符。支持 tex、ltx、bib、bst、cls、sty、md、txt、csv 和 tikz。不允许隐藏路径和顶层 build 目录。ZIP 沿用网页导入规则，自动去掉共同的最外层目录。

401 表示密钥无效或过期，404 表示项目或文件不存在或不可用，409 表示同名、版本冲突或存在待处理的审阅建议。导入和新建都不会覆盖已有内容。请求超时或收到 503 时，先读回确认，再决定是否重试。工作进程重启也可能导致版本号失效。多文件更新按文件分别提交。

如果网页可用但 Agent 收到 **403**，请核对项目权限，并请管理员检查站点的代理日志。代理可能在 Everleaf 验证密钥前就拒绝了请求。排查时只需提供请求时间、接口路径和 HTTP 状态码，请勿发送认证头、论文内容或密钥。
