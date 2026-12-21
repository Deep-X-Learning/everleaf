# 部署与运维

[English](operations.md) · **简体中文**

[返回安装指南](install.zh-CN.md) · [安全边界](../SECURITY.zh-CN.md)

## Agent 部署

[部署技能](../skills/everleaf-deploy/SKILL.md)指导 Agent 处理主机准备、安装、HTTPS 路由、排错和验收。使用专用普通用户在干净的源码目录执行以下命令，需有可用的 systemd 用户会话。请替换示例域名和邮箱。

~~~bash
site="$HOME/everleaf-site"
bash setup.sh doctor --service
bash setup.sh auto --host papers.example.org --owner admin@example.org --dest "$site"
bash setup.sh accept --service --dest "$site"
~~~

- Debian 或 Ubuntu 可给 doctor 或 auto 加 `--prepare`，通过 `sudo -n` 安装依赖并准备 uv。如服务用户没有相应权限，由主机管理员按[安装指南](install.zh-CN.md)准备依赖。
- 未指定 `--port` 时，auto 在 18473–18572 中选择可用的回环端口。反向代理和服务名应使用 `instance.json` 中的实际端口。启用 linger 可在退出登录后保持服务运行。
- auto 在 `~/.config/everleaf/` 下创建权限为 0600 的初始密码文件，仅输出路径。首次登录后更换密码并移除临时文件。使用密码管理器通过 `--password-stdin` 传入密码可避免写入文件。
- 试部署时 doctor 省略 `--service`，auto 加 `--trial`。登录、编译、下载 PDF 和退出失效检查完成后服务停止，目录和生成的密码文件保留。auto 拒绝覆盖已有目录。
- Agent 配好 HTTPS 后运行 `bash setup.sh accept --service --https --dest "$site"`。accept 复查运行中的站点、本机响应、服务状态、HTTPS 证书、登录页和匿名访问限制，不登录或编译。还需从实际使用网络验证访问。

## 脚本安装

按安装指南 准备系统依赖和 uv。在源码根目录执行，示例使用内网域名和默认端口。替换邮箱和域名。安装路径必须在源码目录外，不能存在，不能含空格。域名会写入账号、邮件、前端连接器和服务端配置，安装后仅修改反向代理无法换域名。

~~~bash
bash setup.sh verify
bash setup.sh install --dest "$HOME/everleaf-site" \
  --host papers.test --owner admin@example.org --port 18473 --enable
bash setup.sh check "$HOME/everleaf-site"
~~~

可以让密钥管理器将一行随机密码通过管道传入 `bash setup.sh install ...`。不要把密码写进命令行、Git 或部署日志。新密码为 8–72 个字符，支持英文字母、数字和指定符号，不允许空格、邮箱用户名或与邮箱过于相似的密码。建议使用随机生成的 20 位以上密码。

省略 `--enable` 可以做试装。自检结束后，启动前台服务或按下面的命令为该试装启用常驻服务。先退出前台进程，并确认同名用户服务不存在。使用系统自带的 systemd 用户会话，勿用 sudo 运行安装器。

~~~bash
site="$HOME/everleaf-site"
systemctl --user enable --now "$site/everleaf-18473.service"
systemctl --user status everleaf-18473.service --no-pager
bash setup.sh check "$site"
~~~

完成 HTTPS 后从已信任证书的客户端再检查一次。未设置额外访问网关时，分别应得到 200 和 401。公网部署请将 papers.test 换成实际域名。请不要用忽略证书错误的选项。

~~~bash
origin=https://papers.test
curl -sS -o /dev/null -w '%{http_code}\n' "$origin/login"
curl -sS -o /dev/null -w '%{http_code}\n' "$origin/api/projects"
~~~

### Cloudflare Tunnel 排错

先用 `bash setup.sh check "$HOME/everleaf-site"` 检查应用，再检查本机 `cloudflared` 服务和控制台中的连接器。若使用 systemd 系统服务，可运行 `systemctl is-active cloudflared`。检查路由是否指向本机 HTTP 端口，Host 是否为安装时的域名。请勿公开含令牌的启动命令、状态或日志。外部访问测试应使用实际公网域名和另一网络。参见 [公网部署](install.zh-CN.md#cloudflare-tunnel)。

## 邮件与账号

管理员登录、编辑和 PDF 编译无需配置发信。注册验证、添加邮箱和邮件找回密码需要发信服务。本版提供 Gmail SMTP 适配器。使用专用发信账号，开启两步验证，在该账号允许的情况下创建 16 位应用专用密码。服务机需能访问 `smtp.gmail.com:465`。

~~~bash
sso="$HOME/everleaf-site/.tinyleaf/automation/sso"
"$sso/setup-gmail"
~~~

根据提示输入发信地址和应用密码，配置成功后用自己的测试邮箱验证收信。配置保存在 `~/.config/latex-workspace/gmail.json`，包含凭据，同一 Linux 账号共享。勿上传。成员在 `/register` 完成邮箱验证，管理员在 `/account` 审批后即可使用。管理员忘记密码时，以服务用户在交互终端运行 `"$sso/reset-password"`。指定邮箱可以重置相应账号密码。

## AI 与 GitHub

- **个人 AI**　在可编辑项目的 Integrations 中安装插件，选择 Web API 并连接自己的服务商。默认使用标准模式。聊天订阅和 API 额度可能不同。启用前确认数据处理和付费规则。ModelScope 可在 AI assistant 中单独配置。
- **组内共享**　管理员在 `/account` 的 Group AI services 为每个服务设置独立密钥并开启共享。单独保存密钥不会开启共享，也不会验证余额。已审批成员在可编辑项目中选择 Use group credit。服务端代为调用，关闭开关阻止后续请求。没有单独的成员额度上限，请在服务商端限制预算。
- **可选 CLI**　Local CLI 需要用户电脑上的 Node.js 22+、对应 CLI 和登录状态，按插件提示运行本站提供的本地连接器。托管模式另需运维者按供应商条款自行准备可信、兼容的独立 Linux 可执行文件，放入 `$sso/runtimes/`，文件名为 `rg` 与所需的 `claude` 或 `codex`。服务用户必须能执行。工作进程只挂载指定文件，依赖外部 node_modules 的包装脚本不适用。先在测试项目验证审批、隔离和费用，再开放。仓库不附带商业 CLI、账户或 API 密钥。
- **GitHub**　为论文单独准备私有仓库，使用仅授权该仓库的细粒度令牌，开启 Contents 读写。先手动备份并检查文件。项目所有者可设置每 6 小时或每天指定时区和时间检查一次。开启备份或更换仓库时，服务器立即安排首次备份，将符合条件的已保存文件写入专用 `everleaf-…` 分支。后续检查时跳过未变化的内容，上传失败则在下次检查时重试。旧计划尚无首次备份时，更新计划即可立即安排。网页关闭后服务仍需运行。定时同步不是双向合并，也不备份账号、聊天和项目权限。

## 停服、备份与恢复

~~~bash
unit=everleaf-18473.service
systemctl --user stop "$unit"
~~~

在停服状态对整个安装目录做受控的加密备份，保留权限、隐藏文件和符号链接。包含 Welcome、`.tinyleaf/config`、`.tinyleaf/automation/sso/state` 下的账号库、成员项目和历史。另备份邮件配置、反向代理或隧道配置、用户服务文件。加密密钥 `github-sync.key` 和 `group-ai.key` 如存在需妥善保管，丢失时要重新配置相应凭据。不要把备份放在源码、Web 根目录或共享项目中。

恢复先在无外发权限的受控环境演练，避免重复执行同步任务。使用相同绝对路径和服务用户，恢复文件所有权、uv 管理的 Python 3.10 及原版本运行环境。确认域名和端口后启动。

**切换前核对项目身份。** 项目地址依赖目录的设备号和 inode 编号。即使恢复到原路径，复制文件也可能改变这些编号。请保留原磁盘或快照，逐项验证已有项目链接、AI 会话、协作权限和 GitHub 定时同步。发现关联丢失时，继续隔离恢复实例，切勿仅凭同名目录重新绑定项目。

~~~bash
systemctl --user daemon-reload
systemctl --user start "$unit"
bash setup.sh check "$HOME/everleaf-site"
~~~

逐项确认管理员、普通成员、历史、分享撤销、PDF 编译和定时任务。新装回滚可恢复之前的代理配置或撤销新增的隧道路由，再运行 `systemctl --user disable --now everleaf-18473.service`。保留实例目录。已有实例升级前先做可恢复备份并核对版本差异，本安装器不执行原地升级或数据库迁移。

## 排错

| 现象 | 处理 |
| --- | --- |
| `uv` 不可见 | 将 `$HOME/.local/bin` 加入 PATH，以同一服务用户运行 `uv python install 3.10` |
| bubblewrap 权限错误 | 检查主机是否允许非特权用户命名空间和系统提供的 bwrap 配置。受限容器或 AppArmor 策略可能阻止启动，选择兼容主机或请管理员配置最小范围策略，不要全局关闭安全机制 |
| systemd 无法连接用户总线 | 使用真实登录会话，确认用户服务可用，或先省略 `--enable` 前台运行 |
| 路径或端口错误 | 选短的新路径，检查 `ss -ltn`，同时调整端口、代理和服务名。失败的安装目录保留供排查 |
| 登录后跳回、403 | 核对安装域名、DNS、证书信任、HTTPS、Host 和 Origin，确保未直接访问后端 |
| 缺包、中文字体错误 | 检查编译日志，安装缺失的系统 TeX 包，中文可尝试 XeLaTeX 和已安装字体 |
| 无法收到验证码 | 检查发信账号、应用密码、出站 SMTP、垃圾箱及发信限制 |
| 启动失败或 502 | 检查安装目录下 smoke.log 和下方用户服务日志，分享前移除路径、身份、令牌和项目内容 |

~~~bash
journalctl --user -u everleaf-18473.service -n 80 --no-pager
~~~
