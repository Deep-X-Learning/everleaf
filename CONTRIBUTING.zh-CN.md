# 参与开发

[English](CONTRIBUTING.md) · **简体中文**

从干净的 Git 工作区开始，使用虚构账号和示例论文。生产实例包含配置、密钥和用户文件，切勿从实例目录直接提交。

| 路径 | 内容 |
| --- | --- |
| `payload/automation/sso` | 登录、账号、工作区隔离、协作、AI 与 GitHub 服务 |
| `payload/fast/tinyleaf` | 编辑器、编译、PDF 及静态资源 |
| `payload/config/vendor` | 浏览器依赖 |
| `skills/everleaf-deploy/scripts` | 安装、检查和示例项目 |

修改 payload 后先审阅变更，确认没有部署数据或本机路径，再运行以下检查。

~~~bash
python3 tools/manifest.py
bash setup.sh verify
bash -n setup.sh
git diff --check
~~~

按 [安装指南](docs/install.zh-CN.md) 在新目录试装，验证登录、Welcome 编译和匿名访问限制。协作变更请用独立浏览器会话检查 Editor、Reviewer 和 Viewer，覆盖权限撤销和刷新。提交时说明复现步骤、测试环境和结果。界面截图请使用示例项目。更新依赖时同步保留许可证、对应源码和来源说明。

## 复现检查

在 Linux x86-64 的仓库根目录执行。开发检查使用 Node.js 22.22.2 和 npm。直接部署预构建应用时可跳过。

~~~bash
npm ci --prefix tools/checks --ignore-scripts --no-audit --no-fund
bash tests/check.sh
~~~

脚本校验发布清单、执行 Node 测试，并在临时目录重建聊天渲染、语法高亮、差异比较组件和许可证文件。逐字节比较不一致会导致检查失败。需要更新这些组件时，运行 `(cd tools/checks && node build.mjs)`，审阅生成文件后重新生成清单。其他预打包资源通过校验和检查，来源见[第三方声明](NOTICE.md)。

## 全新安装测试

按 [安装指南](docs/install.zh-CN.md) 准备 Linux 主机，确保 OpenSSL 和 bubblewrap 可用。在一次性测试机安装 Chromium 及系统依赖，用普通用户执行测试。

~~~bash
node tools/checks/node_modules/playwright-core/cli.js install --with-deps chromium
bash tests/install.sh
~~~

已有 Chromium 时可设置 `CHROMIUM_PATH` 指向可执行文件，跳过浏览器安装。脚本随机生成密码、证书和回环端口，退出时清理临时站点。测试覆盖登录、语言偏好、PDF 渲染和所有者、成员、访客三个独立会话的协作权限。测试成员直接在临时库创建，AI 使用模拟响应。真实邮件、外部模型、公网域名、隧道及 systemd 持久运行需另行验证。

## 发布检查

1. 检查暂存内容与署名，排除实例数据、令牌、私人路径、终端日志和测试截图。
2. 在干净的检出目录运行两组测试，核对 [Verify 工作流](.github/workflows/verify.yml)，修复失败项后再打标签。
3. 在[更新日志](CHANGELOG.md)记录变更及升级影响，为测试过的提交创建新的附注标签，保留旧标签指向。
