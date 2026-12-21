# Everleaf

[English](README.md) · **简体中文** · [更新日志](CHANGELOG.md)

**面向研究团队的自托管 LaTeX 协作编辑器。** 团队成员可以在浏览器中共同撰写和审阅论文，在自己的 Linux 主机上编译，并在源码和 PDF 之间双向定位。

[安装](#安装) · [HTTPS](#https) · [首次登录](#首次登录) · [运维](docs/operations.zh-CN.md) · [安全](SECURITY.zh-CN.md) · [参与开发](CONTRIBUTING.zh-CN.md)

![全新实例中的 Welcome 项目，左侧为文件树和大纲，中间为 LaTeX 源码，右侧为实际编译的 PDF](docs/editor.png)

## 主要功能

- **写作**　导入 ZIP 项目，在源码与可视化编辑器之间切换，查看项目历史。
- **审阅**　邀请编辑者和审阅者，通过评论、修订和聊天协作，也可以分享只读链接。
- **编译**　使用 TeX Live 编译，查看日志，在内置 PDF 预览中双击定位源码。
- **扩展**　按需配置 GitHub 备份、ModelScope 写作辅助、Codex 或 Claude Code。[集成要求](docs/operations.zh-CN.md#ai-与-github)

## 部署方式

一台常开的 Linux 电脑即可运行编辑器和 TeX 编译器。协作者通过浏览器访问，可跨校园、跨机构使用。请在**安装之前**选定访问方式和域名。

| 访问方式 | 适用条件 | 域名示例 |
| --- | --- | --- |
| [Cloudflare Tunnel 公网访问](#cloudflare-tunnel) | 主机可联网，无需公网 IP 或入站端口映射。你有一个已接入 Cloudflare 的域名 | `papers.example.org` |
| [Caddy 公网访问](#caddy) | 服务器可从公网接收 80 和 443 端口的请求 | `papers.example.org` |
| [局域网或 VPN](#caddy) | 团队成员均可访问内部网络并信任内部证书 | `papers.test` |

**成本说明**　Everleaf 不收取席位费。已有设备、网络和合适的域名或内网环境时，可零新增服务器租用成本运行核心工作区。域名注册、电力、存储、备份和可选付费服务仍可能产生费用。

> **适用于相互信任的团队。** 管理员项目以服务账号的身份编译，成员工作进程使用 bubblewrap 隔离。请使用独立的非特权账号，只编译可信项目，并在开放访问前阅读[安全说明](SECURITY.zh-CN.md)。

## 安装

以下步骤使用 Debian 或 Ubuntu 系统包，在 Linux x86-64 主机上全新安装当前 `main` 分支。安装时需要联网，系统须支持非特权用户命名空间和 bubblewrap。已有实例请先阅读[备份与恢复](docs/operations.zh-CN.md#停服备份与恢复)。

### 1. 准备主机

由主机管理员执行。仅选择下方 Caddy 方案时才需要安装 Caddy。中文排版可另装 `texlive-lang-chinese` 和所需字体。

~~~bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 pipx bubblewrap \
  latexmk texlive-latex-extra texlive-fonts-recommended texlive-xetex \
  texlive-luatex texlive-bibtex-extra biber ghostscript
~~~

如需新建服务用户，执行 `sudo adduser everleaf`。随后以该用户登录并执行以下命令。已安装 uv 可跳过第一行。

~~~bash
pipx install uv
export PATH="${PIPX_BIN_DIR:-$HOME/.local/bin}:$PATH"
uv python install 3.10
/usr/bin/bwrap --unshare-all --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 -- /usr/bin/true
~~~

最后一条命令若失败，请先[检查系统隔离支持](docs/operations.zh-CN.md#排错)，再继续安装。

### 2. 以服务用户安装

~~~bash
git clone --branch main --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

也可解压 [main 分支源码 ZIP](https://github.com/Deep-X-Learning/everleaf/archive/refs/heads/main.zip)，在 `setup.sh` 所在目录执行最后两行。校验器会将应用文件与随附的 SHA-256 清单比对。

| 安装提示 | 如何填写 |
| --- | --- |
| HTTPS hostname | 先决定访问方式。局域网用 `papers.test`，公网填自己的域名。不要带协议、端口或路径 |
| Administrator email | 自己的管理员邮箱。首次登录无需邮件服务 |
| New directory | 默认 `$HOME/everleaf-site`，必须是源码目录外不存在的短路径，避免空格 |
| Loopback port | 默认 `18473`，仅供同机反向代理访问 |
| Enable a persistent systemd user service? | 输入 `y` 启用常驻服务。直接回车仅试装，自检后会停止 |
| New owner password | 隐藏输入两次。建议使用密码管理器生成的独立长密码，避开邮箱用户名和空格 |

### 3. 启动与验证

安装器会启动隔离工作进程，试编译 PDF，并检查登录页、静态资源和匿名访问限制。根据安装时的选择，使用下列一种启动方式。

**常驻服务（输入 `y`）**　安装器会自动启动服务。执行 `systemctl --user status everleaf-18473.service --no-pager` 检查状态。若需退出登录后继续运行，主机管理员可执行 `sudo loginctl enable-linger everleaf`，请替换为实际服务用户名。

**试装（默认）**　自检完成后服务会停止。请执行 `"$HOME/everleaf-site/run"` 在前台运行，并保持该终端打开。

服务运行后，在另一终端进入源码目录执行检查。若未使用默认配置，请同步调整下文的目录、端口和服务名。

~~~bash
bash setup.sh check "$HOME/everleaf-site"
~~~

## HTTPS

以下方案任选其一。后端只监听本机回环地址。请将 `papers.example.org` 替换为安装时填写的域名，并使用实际后端端口。

### Cloudflare Tunnel

~~~text
Browser → HTTPS → Cloudflare → Tunnel → cloudflared → http://127.0.0.1:18473
~~~

1. 将域名接入 Cloudflare，选择空闲的子域名。在 **Networking → Tunnels** 创建远程管理的隧道，或使用这台主机已有的连接器。
2. 新建隧道时，按控制台提示在 Everleaf 所在主机安装 `cloudflared` 服务。妥善保管隧道令牌，等待连接器上线。若防火墙限制出站流量，需允许通过 `7844` 端口建立隧道。
3. 在 **Routes → Add route → Published application** 选择安装时填写的域名，路径留空。服务类型选 **HTTP**，地址填 `127.0.0.1:18473`。保留原始公网 Host 请求头。若设置了 HTTP Host Header，请填入安装时的完整域名。
4. 保存路由，用另一网络打开 `https://papers.example.org/login`。保持 Everleaf 和隧道服务运行。此方案无需在本机安装 Caddy，也无需配置入站端口映射。

发布路由后，公网用户可以访问登录页。账号和项目权限由 Everleaf 校验。若希望整个站点仅限指定人员访问，可配置 Cloudflare Access，并验证匿名 Viewer 链接是否符合预期。详见 [Cloudflare 官方指南](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)。

### Caddy

如需在本机直接提供 HTTPS，请安装 Caddy（系统包可用时执行 `sudo apt-get install -y caddy`）。备份 `/etc/caddy/Caddyfile`，保留原有站点并追加以下一个站点块。

**公网域名**　安装时把示例域名换成真实域名，DNS 指向主机，确认公网能访问 80 和 443。使用下列站点块让 Caddy 申请证书。只有内网地址或位于运营商 NAT 后时，优先使用 Cloudflare Tunnel。

~~~caddyfile
papers.example.org {
    reverse_proxy 127.0.0.1:18473
}
~~~

**局域网或 VPN**　无需购买域名。在内部 DNS 或每台客户端的 hosts 文件中将 `papers.test` 指向服务机的内网 IP，例如 `192.168.1.50 papers.test`。只在可信网段放行 443。

~~~caddyfile
papers.test {
    tls internal
    reverse_proxy 127.0.0.1:18473
}
~~~

将 Caddy 本地 CA 的 **root.crt 公共证书** 经可信渠道安装到每台客户端的受信任根证书存储。常见位置为 `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`。核对指纹，绝不要复制私钥。已有单位证书也可使用单位代理。

由主机管理员验证并重载。使用其他代理时需保留原始 Host、Origin，支持流式响应，避免缓冲编译日志和 AI 输出。

~~~bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
~~~

## 首次登录

1. 访问 `https://<你的域名>/login`。登录管理员账号，打开 **Welcome**，修改首段，点击 **Recompile**。检查右侧 PDF 和双击反向定位。
2. 在无痕窗口访问 `/api/projects`，未设置额外访问网关时，未登录应返回 HTTP 401。仅将 Viewer 链接交给允许查看项目源码和 PDF 的人。
3. 如果需要新成员注册，先[配置邮件](docs/operations.zh-CN.md#邮件与账号)，再让成员访问 `/register`，输入邮箱验证码。管理员在 `/account` 审批。
4. 在 **Share** 邀请成员，分别测试编辑、审阅和只读访问。撤销共享后用另一浏览器验证旧链接不可再访问。

界面默认英文。登录页可点击 **简体中文**。编辑器内请前往 **Settings → Spelling and language → Language**。登录页、编辑器账号和匿名 Viewer 各自保留语言偏好。

## 部署与维护

使用 Agent 安装时，请让它阅读[部署技能](skills/everleaf-deploy/SKILL.md)和本文，通过私有终端或密钥管理器输入密码。[运维手册](docs/operations.zh-CN.md)包含脚本安装、邮件、集成、备份与排错。

## 许可

Everleaf 基于 [Tinyleaf](https://github.com/Oaklight/tinyleaf) 开发，以 [AGPL-3.0-or-later](LICENSE) 发布。对外提供修改版本时，请向网络用户提供该运行版本的对应源码，并更新登录页和帮助菜单的源码入口。第三方许可见 [NOTICE.md](NOTICE.md)。Everleaf 是独立项目。
