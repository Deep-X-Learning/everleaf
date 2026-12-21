<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/everleaf-dark.svg">
    <img src="payload/fast/tinyleaf/static/assets/everleaf.svg" width="240" alt="Everleaf">
  </picture>
</h1>

<p align="center"><strong>用一台闲置的 Linux 电脑，为整个课题组搭建 LaTeX 协作平台。</strong></p>
<p align="center">
  <a href="docs/install.zh-CN.md"><strong>安装 Everleaf</strong></a> ·
  <a href="docs/install.zh-CN.md#cloudflare-tunnel">公网访问</a> ·
  <a href="docs/operations.zh-CN.md">运维手册</a> ·
  <a href="CONTRIBUTING.zh-CN.md">参与开发</a> ·
  <a href="README.md">English</a>
</p>
<p align="center">
  <a href="https://github.com/Deep-X-Learning/everleaf/actions/workflows/verify.yml"><img alt="构建与安装检查" src="https://github.com/Deep-X-Learning/everleaf/actions/workflows/verify.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="AGPL-3.0-or-later" src="https://img.shields.io/badge/license-AGPL--3.0--or--later-087f4f"></a>
</p>

在浏览器里共同写作、审阅修订、编译 PDF。整个课题组只需在主机上维护**一套 TeX Live**，合作者打开浏览器就能参与。

![Everleaf 演示，依次展示源码与 PDF、可视化编辑与插件、修订与评论、历史版本对比，以及 Claude Code 修改表题的过程](docs/everleaf.gif)

[源码与 PDF](docs/editor.png) · [可视化编辑与插件](docs/integrations.png) · [修订与评论](docs/review.png) · [历史版本对比](docs/history.png)

**Claude Code** · [批准临时副本中的修改](docs/claude-approval.png) · [审阅差异](docs/claude-diff.png) · [查看重新编译的 PDF](docs/claude-pdf.png)

## 从初稿到投稿

- **开始写作。** 导入已有的 ZIP 项目，或打开随附的 Welcome 示例。在源码和可视化编辑之间切换，跨文件搜索，通过大纲跳转到指定章节。
- **与合作者审稿。** 编辑者可以直接修改正文，审阅者的修改会保留为建议。通过评论或聊天讨论，逐条接受或拒绝修订，随时查看项目历史。
- **对照 PDF 排查问题。** 重新编译后查看日志，在内置 PDF 预览里双击文字即可定位源码。修改后，再从编辑器跳回 PDF 核对排版。
- **分享草稿。** 只读链接无需登录。持有链接的人可以查看**项目源码和 PDF**。审阅结束后可在 Share 中撤销链接。

## 用已有的设备部署

Everleaf 不按人数收费。课题组已有常开的联网电脑时，可以省下服务器租金。电费、存储、备份、域名和可选的付费服务仍可能产生费用。

> [!IMPORTANT]
> Everleaf 适用于相互信任的团队。管理员项目以 Linux 服务账号的身份编译，成员工作进程使用 bubblewrap 隔离。开放访问前请阅读[安全说明](SECURITY.zh-CN.md)。

请在**安装前选好域名**。Everleaf 默认只监听本机回环地址，可根据网络条件选择 HTTPS 接入方式。

| 团队的网络条件 | 推荐方案 |
| --- | --- |
| 合作者分布在不同地点，主机位于校园网或 NAT 后方 | [Cloudflare Tunnel](docs/install.zh-CN.md#cloudflare-tunnel)。需要由 Cloudflare 管理的域名，无需公网 IP 或入站端口映射。 |
| 已有可从公网访问的服务器 | [Caddy](docs/install.zh-CN.md#caddy)。配置公网 DNS，开放 80 和 443 端口。 |
| 只允许局域网或 VPN 内访问 | [内网 HTTPS](docs/install.zh-CN.md#caddy)。配置内部域名解析，并让各设备信任所用证书。 |

### 交给 Agent 部署

让能执行终端命令的 Agent 连接目标 Linux 主机。替换下面的域名和邮箱，按需选择 Cloudflare Tunnel、Caddy 或内网 HTTPS，并授权 Agent 管理相应的访问入口。

> 请从 https://github.com/Deep-X-Learning/everleaf.git 克隆 main 分支，读取并执行 skills/everleaf-deploy/SKILL.md。在本机持久部署 Everleaf，域名 papers.example.org，管理员邮箱 admin@example.org，使用 Cloudflare Tunnel。自动安装依赖、排错、修复并复测，保留已有站点，严禁输出密钥。完成后给出已验证的访问地址、验收结果、阻塞项和回滚步骤。

只想试用时，将部署要求换成「只做隔离试部署，验收后停止，不启用常驻服务，不发布到公网」。详见[部署技能](skills/everleaf-deploy/SKILL.md)和[命令说明](docs/operations.zh-CN.md#agent-部署)。

### 快速开始

第一次部署请先[准备 Debian 或 Ubuntu x86-64 主机](docs/install.zh-CN.md#1-准备主机)，安装 TeX Live、由 uv 管理的 Python 3.10，并确认普通用户能运行 bubblewrap。然后使用独立的非 root 服务账号执行以下命令。

~~~bash
git clone --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

安装程序会检查工作区隔离、编译示例 PDF，并验证匿名访问限制。**默认试装会在检查完成后停止服务。** 如果使用默认安装目录，可执行以下命令启动服务，并保持终端开启。

~~~bash
"$HOME/everleaf-site/run"
~~~

[配置 HTTPS](docs/install.zh-CN.md#https) 后，访问 `https://<你的域名>/login` 并[编译 Welcome 示例](docs/install.zh-CN.md#首次登录)。管理员可直接登录。邀请成员注册前，请先[配置邮件服务](docs/operations.zh-CN.md#邮件与账号)。

长期运行时，建议在安装过程中选择 [systemd 用户服务](docs/install.zh-CN.md#3-启动与验证)。如需复现指定版本，可下载[带版本标签的源码](https://github.com/Deep-X-Learning/everleaf/tags)，并按该版本随附的指南安装。

## 可选集成

写作、多人协作和编译都无需 AI 密钥或 GitHub 账号。

| 集成 | 用途 |
| --- | --- |
| GitHub | 手动备份项目文件，或每 6 小时、每天定时检查更新。关闭浏览器后，服务器仍会执行计划任务。 |
| ModelScope | 针对选中文字或项目文件获取写作建议。 |
| Claude Code 与 Codex | 结合项目上下文处理任务，查看文件差异，审阅后再应用修改。CLI 运行程序需另行安装。 |

向外部服务发送论文内容前，请阅读[集成配置说明](docs/operations.zh-CN.md#ai-与-github)。GitHub 项目备份不包含账号、聊天和共享权限。恢复整个站点请参考[完整备份与恢复流程](docs/operations.zh-CN.md#停服备份与恢复)。

## 参与开发与维护

- **自动化部署**　查看[部署技能](skills/everleaf-deploy/SKILL.md)和[脚本安装指南](docs/operations.zh-CN.md#脚本安装)。
- **日常运维**　查阅[故障排查](docs/operations.zh-CN.md#排错)和[更新日志](CHANGELOG.md)。
- **参与开发**　按[贡献指南](CONTRIBUTING.zh-CN.md)重建聊天组件，运行浏览器、PDF 和多人协作测试。[反馈问题](https://github.com/Deep-X-Learning/everleaf/issues)时请提供最小复现项目，避免附带私人论文或密钥。

## 许可

Everleaf 是基于 [Tinyleaf](https://github.com/Oaklight/tinyleaf) 开发的独立项目，以 [AGPL-3.0-or-later](LICENSE) 发布。对外提供修改版本时，请向网络用户提供该运行版本的对应源码，并更新登录页和帮助菜单的源码入口。第三方许可见 [NOTICE.md](NOTICE.md)。
