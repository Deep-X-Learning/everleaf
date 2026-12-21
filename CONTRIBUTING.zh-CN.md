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

按 [README](README.zh-CN.md) 在新目录试装，验证登录、Welcome 编译和匿名访问限制。协作变更请用独立浏览器会话检查 Editor、Reviewer 和 Viewer，覆盖权限撤销和刷新。提交时说明复现步骤、测试环境和结果。界面截图请使用示例项目。更新依赖时同步保留许可证、对应源码和来源说明。
