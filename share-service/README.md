# 高光分享服务

此目录是已部署服务的可审阅源码镜像，不包含凭据。服务在另一个本地 checkout `jiannian-share-service` 中通过 Sites 发布。前端仍由 GitHub Pages 承载。

Worker 使用 `fetch(request, env, ctx)`，需要 R2 绑定 `BUCKET` 和 D1 绑定 `DB`；按顺序应用 `drizzle/` 的 SQL 迁移。可迁移到自有 Cloudflare Workers 环境。迁移时更新 Worker 的 `FRONTEND`、`ALLOWED_ORIGINS` 及前端的 `SHARE_API`。

接口：

- `POST /api/session`：允许来源申请一次性发布凭证，有效 15 分钟，有持久化频率限制。
- `POST /api/stories`：校验发布凭证、大小及字段，白名单保存公开故事；返回随机 UUID 链接。
- `GET /api/stories/:id`：公开读取，隐藏撤回摘要和内部数据，不缓存，90 天后失效。
- `DELETE /api/stories/:id`：以对应的所有者凭证撤回，删除 R2 内容。

所有者凭证仅在浏览器与下载的撤回文件中保存，服务端存 SHA-256 摘要。照片只接受前端重绘压缩的 JPEG Data URL，禁止 SVG / HTML 等主动内容。服务不保存私密回顾字段。

这是受限额保护的功能 demo。未访问的过期 R2 对象尚无定时清理，扩大使用前应补充定时清理与内容治理。
