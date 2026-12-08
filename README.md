# 见年 · 2026 年度回顾

用几个选择、两段记忆，看见这一年，再带走一个可行动的七天小实验。

**[打开 Demo](https://vanesacoding.github.io/year-in-review-2026/)** · [阅读完整体系设计](docs/体系设计.md)

[直接体验高光故事示例](https://vanesacoding.github.io/year-in-review-2026/#story-example)

**当前验证状态（2026-12-08）**：GitHub Pages 已上线，自动测试 17 项通过；完整回顾、图片编辑和预览、封面与独立网页下载已用浏览器验证。分享存储服务已部署成功，但当前测试网络被其 Cloudflare 防护返回 403，线上发布、读取、撤回尚未在真实服务上验通。对应接口的本地自动测试已通过。

## 功能

- 四步引导：年度底色、六领域生活地图、真实片段、2027 年的一小步。
- 双层雷达图，领域可改名、排除，未填不按零分处理。
- 根据实际输入生成带依据、可修改的观察与建议，无需 AI 密钥。
- 本机自动保存、文字下载、年度卡片、打印 PDF、JSON 备份和恢复。
- 年度高光：1–5 个照片 / 文字片段，排序、三种主题、全屏翻页预览。
- 确认后发布独立链接，90 天有效；支持撤回、撤回凭据备份与导入。
- 朋友圈封面 PNG + 二维码、复制链接、系统分享、单文件 HTML 下载。

分享服务由 [Sites](https://chatgpt.com) 托管，前端由 GitHub Pages 托管。若所在网络无法连接分享服务，仍可使用本地照片编辑、故事预览和独立 HTML 下载。微信原生分享由微信客户端决定，Demo 未接入微信 JS-SDK。

## 本地运行

需要 Node.js 22 或以上，不需要安装依赖：

```sh
npm run dev
```

默认端口 4173。设置 `PORT` 可修改端口；分享服务允许本地测试来源 `http://127.0.0.1:4186` 与 `http://localhost:4186`。

```sh
npm test
npm run build
```

`dist/` 是可部署的静态站点。所有资源使用相对路径，可部署在 GitHub Pages 子路径。二维码组件已内置，保留其 MIT 许可，无远端字体、追踪器或运行时 CDN 依赖。

## GitHub Pages

推送 `main` 后，`.github/workflows/pages.yml` 运行测试、构建并发布 `dist/`。仓库 Settings → Pages 的 Source 应设为 GitHub Actions。

## 数据与分享

完整回顾只保存在 localStorage，高光草稿照片保存在 IndexedDB，只有点击确认发布才上传。公开故事只有编辑器里主动选择的封面与高光，不含评分、风雨片段或私密报告。不要公开撤回凭据。

公开接口地址在 `config.mjs`，它是公开服务地址，不含密钥。服务端源码与迁移位于 `share-service/`，支持 Cloudflare Worker + R2 + D1。端点对每次上传使用一次性凭证，并以所有者凭证授权撤回；静态网页里没有 GitHub 或云服务令牌。

## 实现说明

原生 HTML / CSS / ES Modules，无前端框架依赖。`core.mjs` 实现可复查的建议规则，`views.mjs` 实现页面，`share.mjs` 处理照片、发布与故事浏览。

设计目标是 6–8 分钟完成，尚待真实用户测试验证。该工具不算人生总分，也不是心理测评。
