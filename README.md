# YouTube for YoDX

在 YoDX 桌面版中导入自己点赞的 YouTube 视频，保留原链接和时间戳。支持手动同步和定时同步。

A signed, declarative YouTube source for YoDX. Requires a desktop host with the `yodx-source-v1` YouTube adapter. This repository contains the source manifest, build tool and tests. YoDX handles sign-in, media retrieval, scheduling and analysis.

## 从 GitHub 安装

1. 在支持来源插件的 YoDX 桌面版中打开**插件 → 从 GitHub 安装**。
2. 粘贴仓库地址 `https://github.com/Song367/yodx-youtube`。请通过独立可信渠道核对发布者公钥指纹，再填入下方的 64 位值。
3. 选择**检查并预览权限**，核对发布者 `Song367`、插件 ID `song367.youtube`、访问范围和版本。
4. 新用户确认安装后，按提示连接 YouTube。已有连接的用户可在同一个安装页面确认是否沿用账号和原定时计划。安装本身不会立即发起同步。
5. 如需导入视频，在插件详情中选择同步。已启用的定时计划会继续按原时间运行，自动分析可能消耗额度。

**发布者公钥指纹**（Ed25519 公钥 SPKI DER 的 SHA-256）

```text
d778a172b265e00ea44a10d2f59b13461d94f86defa020a2869f37e9e3ded97a
```

如需离线安装，请从[发布页](https://github.com/Song367/yodx-youtube/releases/latest)下载 `yodx-source.json`，选择本地安装并核对同一指纹。源文件 `source.json` 和仓库 ZIP 用于开发，安装时请选择签名附件。

每个平台只能启用一个来源。若已安装另一个发布者的 YouTube 插件，YoDX 会拒绝直接覆盖。请先核对已安装插件、账号及计划，避免重复安装。

## 权限与数据

| 权限 | 用途 |
| --- | --- |
| `connect` | 由 YoDX 连接用户选定的 YouTube 账号 |
| `import` | 导入点赞视频并保留来源 |
| `schedule` | 允许用户设置定时同步 |

[来源清单](source.json)声明了受支持的域名和权限。发布包只包含清单、公钥和签名。YoDX 宿主管理账号凭据、媒体获取和 AI 分析。该仓库不包含宿主、独立下载器或用户数据。仅导入你有权访问和处理的内容。

## 构建与测试

使用 Node.js 22，无需安装额外依赖。以下命令在仓库根目录执行。

```sh
node --test build.test.mjs
node build.mjs verify yodx-source.json d778a172b265e00ea44a10d2f59b13461d94f86defa020a2869f37e9e3ded97a
```

验证前请下载与当前源码版本匹配的签名附件。第二条命令会同时对照源码、发布者指纹和签名。

维护者使用仓库外的 Ed25519 PKCS#8 PEM 私钥签名。也可将私钥通过标准输入传入并用 `-` 代替文件路径。构建工具拒绝覆盖已有输出。

```sh
node build.mjs build /path/outside/repository/private-key.pem yodx-source.json
```

发布时将 `yodx-source.json` 作为稳定版 GitHub Release 的附件。更新须沿用发布者、仓库、签名密钥和插件 ID，并提高版本号。自行分发时请更换自己的发布者和 ID，同步修改构建校验规则和测试，使用独立密钥，并通过独立渠道提供新指纹。

## 许可

[Apache License 2.0](LICENSE) · 独立社区插件，与 YouTube 或 Google 无隶属关系。
