# Everleaf

[English](README.md) · **简体中文**

**把一台闲置的联网电脑变成课题组的 LaTeX 协作工作站。** 在浏览器里一起写论文、留评论、审阅修改、编译和查看 PDF。作者电脑上无需安装 TeX，也无需为每个合作者购买席位。

[安装](#安装) · [接入 HTTPS](#接入-https) · [运维与排错](docs/operations.md) · [部署技能](skills/everleaf-deploy/SKILL.md) · [许可证](LICENSE)

![全新实例中的 Welcome 项目，左侧为文件树和大纲，中间为 LaTeX 源码，右侧为实际编译的 PDF](docs/editor.png)

**什么情况下可以零新增成本？** 已有 Linux 主机和网络，在校园网、家庭局域网或 VPN 内使用内部域名和受信任的本地证书，即可免去软件订阅、额外云主机和域名购买。主机需要保持开机，电力、网络、存储、备份，以及可选的商业 AI 服务等可能产生费用。公网访问还需要可达的网络入口。

## 可以用它做什么

| 组件 | 典型用法 |
| --- | --- |
| 项目和编辑器 | 导入 ZIP，管理文件、标签和项目历史，在代码与可视化界面间切换 |
| LaTeX 和 PDF | 使用系统 TeX Live，查看编译日志，双击 PDF 回到源码，点击文献或图表引用跳转 |
| 多人协作 | 邀请 Editor、Reviewer，分享只读 Viewer 链接，实时同步、聊天、评论、接受或拒绝修订 |
| 账号管理 | 邮箱验证、成员审批、独立工作区、项目访问控制 |
| 可选 AI | ModelScope 写作辅助，Codex 和 Claude Code 集成，审阅文件差异后应用，支持管理员共享 API 额度 |
| 可选 GitHub 备份 | 手动同步，或配置每 6 小时、每天定时检查有变化的项目 |

适合相互信任的实验室和研究小组。**不要将它直接作为匿名公共编译服务。** 管理员项目在服务用户环境编译，成员工作进程使用 bubblewrap 隔离。请使用独立、无特权的 Linux 账号，避免在同一账号存放密钥或其他工作资料。只编译可信项目，谨慎发放编辑权限。详见 [安全边界](SECURITY.md)。

## 安装

面向全新实例。使用 Linux x86_64，推荐 Ubuntu 22.04/24.04 或 Debian 12，需允许非特权用户命名空间和 bubblewrap。安装时需要联网获取 Python 与依赖。常驻运行推荐 systemd 用户服务。浏览器可在 Windows、macOS 或 Linux 上使用。

### 1. 准备主机

以下系统包由主机管理员安装。已有反向代理可跳过 Caddy。中文论文可另装 `texlive-lang-chinese` 和所需字体。

~~~bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 pipx bubblewrap \
  latexmk texlive-latex-extra texlive-fonts-recommended texlive-xetex \
  texlive-luatex texlive-bibtex-extra biber ghostscript
sudo apt-get install -y caddy
~~~

后续以独立普通用户登录，该用户应有自己的 home 目录。需要创建用户时，管理员可执行 `sudo adduser everleaf`，再以新用户启动登录会话。已有 uv 可跳过第一行。

~~~bash
pipx install uv
export PATH="$HOME/.local/bin:$PATH"
uv python install 3.10
bwrap --unshare-all --ro-bind / / -- /usr/bin/true
~~~

最后一条应成功退出。失败时先看[隔离排错](docs/operations.md)，请勿禁用隔离。无需 Docker、Node.js 或单独的数据库服务即可使用核心编辑器。

### 2. 下载与安装

~~~bash
git clone --branch v0.1.0 --depth 1 https://github.com/Deep-X-Learning/everleaf.git
cd everleaf
bash setup.sh verify
bash setup.sh
~~~

也可以解压 GitHub 的源码 ZIP，进入含 `setup.sh` 的目录直接执行最后两行。`verify` 比对应用文件与仓库中的 SHA-256 清单，用来发现缺失或改动。请从可信来源获取源码。

| 安装提示 | 如何填写 |
| --- | --- |
| HTTPS hostname | 先决定访问方式。局域网用 `papers.test`，公网填自己的域名。不要带协议、端口或路径 |
| Administrator email | 自己的管理员邮箱。首次登录无需邮件服务 |
| New directory | 默认 `$HOME/everleaf-site`，必须是源码目录外不存在的短路径，避免空格 |
| Loopback port | 默认 `14159`，仅供同机反向代理访问 |
| Enable a persistent systemd user service? | 输入 `y` 启用常驻服务。直接回车仅试装，自检后会停止 |
| New owner password | 隐藏输入两次。建议使用密码管理器生成的独立长密码，避开邮箱用户名和空格 |

安装器创建独立 Python 3.10 环境、空账号库和 Welcome 项目，测试隔离工作进程、PDF 编译、登录页和匿名访问限制。试装后如需前台运行，执行 `"$HOME/everleaf-site/run"` 并保持终端打开。**不要对已有实例重复安装。**

### 3. 检查常驻服务

以下命令按默认端口示例。若选择前台运行，只需另开终端执行最后一行。需要退出 SSH 后继续运行时，主机管理员执行 `sudo loginctl enable-linger everleaf`，将用户名改成实际服务账号。

~~~bash
systemctl --user status everleaf-14159.service --no-pager
bash setup.sh check "$HOME/everleaf-site"
~~~

## 接入 HTTPS

登录要求 HTTPS 安全 Cookie 和匹配的来源。请勿直接把 `14159` 开放给外网。浏览器使用安装时填写的域名，标准 HTTPS 端口 443。下面两种方式选一种。已有代理请保留其他站点并备份配置，将对应站点块加入同机 `/etc/caddy/Caddyfile`，勿直接覆盖原文件。

**局域网或 VPN**　无需购买域名。在内部 DNS 或每台客户端的 hosts 文件中将 `papers.test` 指向服务机的内网 IP，例如 `192.168.1.50 papers.test`。只在可信网段放行 443。

~~~caddyfile
papers.test {
    tls internal
    reverse_proxy 127.0.0.1:14159
}
~~~

将 Caddy 本地 CA 的 **root.crt 公共证书** 经可信渠道安装到每台客户端的受信任根证书存储。常见位置为 `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`。核对指纹，绝不要复制私钥。已有单位证书也可使用单位代理。

**公网域名**　安装时把示例域名换成真实域名，DNS 指向主机，确认公网能访问 80 和 443。使用下列站点块让 Caddy 申请证书。只有内网地址或位于运营商 NAT 后时，优先用上面的 VPN 方案。

~~~caddyfile
papers.example.org {
    reverse_proxy 127.0.0.1:14159
}
~~~

由主机管理员验证并重载。使用其他代理时需保留原始 Host、Origin，支持流式响应，避免缓冲编译日志和 AI 输出。

~~~bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
~~~

## 第一次使用

1. 访问 `https://papers.test/login` 或你配置的公网域名。登录管理员账号，打开 **Welcome**，修改首段，点击 **Recompile**。检查右侧 PDF 和双击反向定位。
2. 在无痕窗口访问 `/api/projects`，未登录应返回 HTTP 401。仅将 Viewer 链接交给允许查看项目源码和 PDF 的人。
3. 如果需要新成员注册，先[配置邮件](docs/operations.md#邮件与账号)，再让成员访问 `/register`，输入邮箱验证码。管理员在 `/account` 审批。
4. 在 **Share** 邀请成员，分别测试编辑、审阅和只读访问。撤销共享后用另一浏览器验证旧链接不可再访问。

## 交给部署 Agent

> 阅读 README.zh-CN.md 和 skills/everleaf-deploy/SKILL.md，在我指定的 Linux 账号下部署全新独立实例。检查命名空间、端口和安装目录。通过终端安全输入管理员密码。验证登录、访问隔离和 Welcome 项目编译，报告访问地址、服务状态、未配置项和回滚方法。不要覆盖已有服务或数据。

[维护手册](docs/operations.md) 包含非交互安装、邮件、共享 AI、GitHub、日志、备份和恢复。源码入口见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

Everleaf 基于 [Tinyleaf](https://github.com/Oaklight/tinyleaf) 开发，以 [AGPL-3.0-or-later](LICENSE) 发布。对外提供修改版本时，请向网络用户提供该运行版本的对应源码，并更新登录页和帮助菜单的源码入口。第三方许可见 [NOTICE.md](NOTICE.md)。Everleaf 是独立项目。
