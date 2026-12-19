# VectorReel · 矢音

**基于 [VectorFilm](https://github.com/fitoe/vectorfilm) 引擎的纯矢量 60fps 短视频流平台（Web / PWA · Apple iOS · 微信小程序）。**

> 不是 MP4 视频流！每条作品都是 **5 KB ~ 70 KB** 的纯矢量场景，60fps 实时渲染、4K 无限清晰、零缓冲秒开，还支持在短视频画面内直接点击/拖拽互动（VF-Action）。

- **在线体验（Web / PWA）**：https://fitoe.github.io/vectorreel/
- **底层引擎**：https://github.com/fitoe/vectorfilm

## 核心特性

- **完整抖音式竖屏交互**：上下滑动惯性吸附、滚轮 / `↑↓` 键盘切换、双击红心点赞特效、右侧点赞/评论/收藏/转发/旋转唱片、进度条拖拽、倍速切换、清屏模式。
- **纯矢量引擎优势**：内置 10 部纯矢量精选作品（含原生 9:16 竖屏与 16:9 影院作品），支持 **VF-Action 画面内实时互动**、一键导出压缩视频与下载 `.json` 矢量源。
- **本地投稿上墙**：点击「＋ 投稿」拖入 `.json` 矢量作品立即发布到推荐流播放。
- **多端统一架构**：
  - `index.html` / `app.js` / `core/feed-store.js` — Web / iOS Safari PWA（支持离线 Service Worker）
  - `platforms/ios/` — Apple iOS SwiftUI + `WKWebView` + 原生触感反馈（`UIImpactFeedbackGenerator`）与 Capacitor 配置
  - `platforms/miniprogram/` — 微信小程序原生 `<swiper vertical>` + Canvas 2D 竖屏信息流
  - `worker/` — Cloudflare Workers + D1 SQL 社区接口（`/api/reels`, `/api/reels/:id/like`, `/api/reels/:id/comments`）

## 本地运行

```bash
# Web / PWA 本地启动
npx serve .

# 部署 Cloudflare Workers + D1 社区后端
cd worker
wrangler d1 create vectorreel
wrangler d1 execute vectorreel --file=schema.sql
wrangler deploy
```
