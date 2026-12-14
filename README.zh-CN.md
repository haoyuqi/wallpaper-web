<h1 align="center">Wallpaper Web</h1>

<p align="center">
  <a href="https://github.com/haoyuqi/wallpaper-web/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/haoyuqi/wallpaper-web/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/haoyuqi/wallpaper-web/actions/workflows/ci.yml?query=branch%3Amain"><img alt="覆盖率" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fhaoyuqi%2Fwallpaper-web%2Fcoverage-badge%2Fcoverage.json"></a>
  <a href="https://github.com/haoyuqi/wallpaper-web/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/release/haoyuqi/wallpaper-web.svg"></a>
  <a href="LICENSE"><img alt="MIT 许可证" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="README.md">English</a> | 简体中文
</p>

一个用于浏览 Bing 壁纸归档的静态前端。使用 Vue 3、TypeScript、Vue Router 与原生 CSS，由项目内置的 Vite+ 构建；界面采用影院式布局、暖亚麻配色与 LXGW WenKai 字体。元数据来自 v1 API，不存在生产环境的模拟数据模式。

## 功能

- 通过 URL 按日期浏览归档，例如 `/?date=2026-10-18`；不带日期时显示最近 30 个 UTC 日历日。
- 首图轮播支持播放、上一张和下一张，下方画廊每次追加六张卡片。
- 首图与卡片共用同一个详情弹窗，包含键盘焦点锁定、滚动位置恢复和带大小上限的下载。
- 英语与简体中文界面。首次访问跟随浏览器语言偏好，手动选择会被保存并在之后复用。
- 空数据、错误、限流与图片加载失败都有如实的界面状态，应用不会回退到假数据。

## 环境要求

- Node.js 26.12.1 或更高版本，以及 `package.json` 中声明的 npm 版本。
- 一个提供 `GET /api/v1/wallpapers` 的 v1 API，接受 `date` 或 `from`/`to` 区间参数。本仓库不包含后端。

## 快速开始

```sh
npm ci
npm run dev
```

开发服务器监听 `http://127.0.0.1:5174/`，并把 `/api` 代理到 `API_PROXY_TARGET`，默认值为 `http://wallpaper-api.test:8100`；该主机名只是本地默认值，不是本仓库自带的后端。要接入其它 API，请把 `.env.example` 复制为 `.env.local`，并将 `API_PROXY_TARGET` 设为它的源。请求不会携带凭据。

## 环境变量

| 变量                | 作用范围     | 用途                                                                                                                                                                                                                                                                                       |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `API_PROXY_TARGET`  | 仅开发服务器 | `/api` 代理的上游源，不会进入浏览器产物。                                                                                                                                                                                                                                                  |
| `ASSET_URL`         | 构建时       | 可选的 HTTPS 静态资源前缀，如 `https://static.example.org/wallpaper`。通过环境变量、发布时的 Actions 公开变量或 Docker `--build-arg ASSET_URL=...` 设置。启用前需在该前缀下提供对应版本的 `dist/assets/` 和 `dist/fonts/`，并允许跨域读取。更改后需重新构建，页面路由与 API 地址独立配置。 |
| `ASSET_PRECONNECT`  | 构建时       | 默认为 `true`。当 `ASSET_URL` 有效时，为其源添加预连接和 DNS 预解析提示。设为 `false` 可关闭这两项提示。                                                                                                                                                                                   |
| `ASSET_BROTLI`      | 构建时       | 默认为 `true`。设为 `false` 可跳过 Brotli 预压缩，仍生成 gzip 文件。                                                                                                                                                                                                                       |
| `VITE_API_BASE_URL` | 构建时       | 浏览器访问的公开 API 源。留空则调用同源 `/api`。不要在 `VITE_*` 变量中放密钥。                                                                                                                                                                                                             |

发布工作流从 Actions 公开变量读取这三项 `ASSET_*` 设置，Docker 构建接受同名参数。未设置 `ASSET_URL` 或其无效时，静态资源使用同源地址，且不添加静态资源主机提示。

## 命令

| 命令                    | 用途                                                          |
| ----------------------- | ------------------------------------------------------------- |
| `npm run dev`           | 启动 Vite 开发服务器。                                        |
| `npm run build`         | 先用 `vue-tsc` 做类型检查，再把静态产物构建到 `dist/`。       |
| `npm run preview`       | 在本地预览构建产物。                                          |
| `npm test`              | 运行单元/组件测试与端到端测试。                               |
| `npm run test:unit`     | 只运行单元与组件测试。                                        |
| `npm run test:coverage` | 运行单元测试并采集覆盖率、校验阈值。                          |
| `npm run test:e2e`      | 构建后针对预览服务器运行 Playwright Chromium 与 WebKit 套件。 |
| `npm run check`         | 检查格式与静态规则，再做类型检查。                            |
| `npm run typecheck`     | 只运行 `vue-tsc`。                                            |
| `npm run format`        | 格式化仓库。                                                  |

在全新环境中首次运行端到端测试前，先安装一次浏览器：

```sh
npx playwright install chromium webkit
```

## 测试与质量门禁

单元与组件测试通过 `vp test` 在 `happy-dom` 中运行；Playwright 驱动无头 Chromium 与 WebKit 针对生产预览构建运行，API 与图片请求均已 mock，因此不需要后端或真实外部服务。

覆盖率统计覆盖每个 `src/**/*.{ts,vue}` 模块，statements、branches、functions、lines 必须全部保持 100%。CI 检查格式、静态规则与类型，构建产物，使用 OSV-Scanner 审计依赖（任何未被 `osv-scanner.toml` 豁免的公告都会导致失败），并在 amd64 和 arm64 上构建、验证容器。

Playwright 的 HTML 报告与失败附件输出到 `tests/e2e/.results/`。

## 部署

生产产物是 `dist/`，一个静态单页应用，不包含开发用的 API 代理。如果自行托管静态文件，请在构建时配置公开的 `VITE_API_BASE_URL`，或添加同源 API 反向代理，并让未知路径回退到 `index.html`。

[生产镜像](Dockerfile)包含静态文件与监听 8080 端口的 Nginx，负责前端路由回退，并把 `/api/` 转发到 `API_UPSTREAM` 指定的 API 源（默认 `http://wallpaper-api:8080`）。启动时修改这一环境变量，即可让**同一个镜像**连接不同 API，无需在服务器安装 Node.js 或重新构建；浏览器不会收到这个变量。请填写无路径、无结尾斜杠的 HTTP(S) 源地址，并保证容器能通过 Docker 网络访问。示例：

```sh
docker run --rm --name wallpaper-web --network wallpaper \
  -p 8080:8080 \
  -e API_UPSTREAM=http://wallpaper-api:8080 \
  ghcr.io/haoyuqi/wallpaper-web:latest
```

`GET /healthz` 只检查静态服务；还应请求真实的 `GET /api/v1/wallpapers?date=YYYY-MM-DD` 检查 API 连通。API 端口宜只在 Docker 网络内开放，对外入口配置 TLS。可以用 `vX.Y.Z` 版本标签固定升级或回滚，`latest` 指向最新稳定版本。发布前要求质量检查和双架构容器检查通过；已发布版本标签不会被覆盖。GHCR 包首次创建后可能需要设置为公开，其他用户才能匿名拉取。前端与 API 的组合 Compose 由 Wallpaper API 仓库维护。

## 手动浏览器检查

改动涉及布局或交互时，发布前请在 Chrome 中验证：真实 API 加载、日期查询、刷新、后退与清除、每次追加六张卡片、三个弹窗入口、查看器内不提供上一张/下一张切换、键盘焦点与 Escape、滚动位置恢复、轮播暂停与 reduced motion，以及下载或明确的回退提示。同时检查 320、390、700、701、768、1120、1121、1440、1920 像素宽度和 844x390 横屏，以及缩放与重排、长文本和空数据、错误、限流、图片失败等状态。

## 字体重新生成

字体资源以 `public/fonts/OFL.txt` 授权。重新生成是可选的，使用 Python 3 以及 FontTools 与 Brotli；仓库中的资源由 fonttools 4.67.0 与 brotli 1.2.0 生成。请为这些依赖使用虚拟环境，然后运行：

```sh
python3 scripts/build-fonts.py /path/to/LXGWWenKai-Regular.ttf
```

原始 LXGW WenKai Regular v1.530 TTF 是设计源文件，需要另行准备；仓库自带的 WOFF2 分片足以构建和运行应用。脚本会校验完整的字符映射与源文件一致，折叠连续的 `unicode-range` 区间，并为每个分片 URL 附加 8 位内容哈希以便穿透长效缓存。重新生成后运行 `npm run format` 使 `public/fonts/wenkai.css` 符合仓库格式。改动固定界面文案后，可重新生成优先子集；无论是否重新生成，源字符始终完整覆盖。

## 许可证

基于 [MIT 许可证](LICENSE) 发布。
