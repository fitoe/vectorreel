/**
 * VectorReel Shared Core (Web / iOS / WeChat Mini Program)
 * Zero DOM dependencies — manages feed catalog, likes, favorites, follows, comments,
 * and optional Cloudflare Workers + D1 community API sync.
 */
(function (global) {
  "use strict";

  const CURATED_REELS = [
    {
      id: "neon-pulse-vertical",
      title: "霓虹星环 · 60fps 竖屏纯矢量",
      author: "VectorReel官方",
      avatar: "⚡",
      avatarBg: "linear-gradient(135deg,#25F4EE,#FE2C55)",
      caption: "不是 MP4 视频！这段 60fps 霓虹星环纯矢量场景仅 5.2 KB，4K 放大不糊、零缓冲秒开。",
      tags: ["#VectorFilm", "#纯矢量", "#60fps", "#竖屏"],
      bgm: "VectorReel 原声 — Cyber Pulse Synth",
      category: "recommend",
      featured: true,
      interactive: false,
      orientation: "vertical",
      sizeBytes: 5300,
      src: "./works/neon-pulse-vertical.json",
      likes: 12840,
      favorites: 3420,
      shares: 918,
      comments: [
        { user: "动效狂人", text: "5KB 跑 60fps 也太离谱了，比 MP4 小一千倍！", time: "2分钟前" },
        { user: "前端老王", text: "丝滑度拉满，而且放大完全没有锯齿", time: "18分钟前" }
      ]
    },
    {
      id: "koi-moon-vertical",
      title: "月影锦鲤 · 国风矢量意境",
      author: "墨染矢量",
      avatar: "锦",
      avatarBg: "linear-gradient(135deg,#f59e0b,#ef4444)",
      caption: "明月荷塘双鲤游，全贝塞尔路径 + 实时光晕滤镜，不到 6 KB 的竖屏国风短片。",
      tags: ["#国风矢量", "#锦鲤", "#精选"],
      bgm: "月影荷塘 — 矢量古风配乐",
      category: "featured",
      featured: true,
      interactive: false,
      orientation: "vertical",
      sizeBytes: 5800,
      src: "./works/koi-moon-vertical.json",
      likes: 24510,
      favorites: 8120,
      shares: 2104,
      comments: [
        { user: "阿茶", text: "水波纹和锦鲤太治愈了，清屏模式当壁纸绝了！", time: "5分钟前" }
      ]
    },
    {
      id: "vf-action-playground",
      title: "VF-Action 能量球互动游乐场",
      author: "交互实验室",
      avatar: "🎮",
      avatarBg: "linear-gradient(135deg,#38bdf8,#6366f1)",
      caption: "直接上手玩！拖拽画面里的橙色能量球撞击星星，或点击底部脉冲按钮实时得分！",
      tags: ["#互动动画", "#VFAction", "#可玩短视频"],
      bgm: "Interactive Arcade — VF-Action Audio",
      category: "interactive",
      featured: true,
      interactive: true,
      orientation: "landscape",
      sizeBytes: 9407,
      src: "./works/vf-action-playground.json",
      likes: 19320,
      favorites: 6410,
      shares: 1580,
      comments: [
        { user: "闪客回归", text: "在抖音刷视频居然能直接拖能量球互动，爷青回！", time: "12分钟前" }
      ]
    },
    {
      id: "snow-white-vector-scene",
      title: "白雪公主 · 奇幻月夜木屋",
      author: "童话矢影社",
      avatar: "雪",
      avatarBg: "linear-gradient(135deg,#a855f7,#ec4899)",
      caption: "电影级运镜 + 景深辉光 + 多层矢量森林，整段 8 秒动画片源仅 70 KB。",
      tags: ["#白雪公主", "#矢量动画", "#精选"],
      bgm: "Forest Nocturne — 童话交响原声",
      category: "featured",
      featured: true,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 72138,
      src: "./works/snow-white-vector-scene.json",
      likes: 41200,
      favorites: 14900,
      shares: 5320,
      comments: [
        { user: "动画导演K", text: "这运镜和光晕质感居然是 70KB 纯矢量算出来的？", time: "1小时前" }
      ]
    },
    {
      id: "vector-morph-poem",
      title: "贝塞尔形变诗意 · Vector Morph",
      author: "线条诗人",
      avatar: "诗",
      avatarBg: "linear-gradient(135deg,#10b981,#0ea5e9)",
      caption: "一根曲线的万千形态，VectorFilm 逐顶点路径插值形变演示。",
      tags: ["#形变动画", "#设计美学", "#纯矢量"],
      bgm: "Minimal Piano — Morphing Lines",
      category: "recommend",
      featured: false,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 14375,
      src: "./works/vector-morph-poem.json",
      likes: 8760,
      favorites: 2940,
      shares: 612,
      comments: []
    },
    {
      id: "spine-live2d-showcase",
      title: "2D 骨骼与 Live2D 角色演武",
      author: "骨骼工坊",
      avatar: "骨",
      avatarBg: "linear-gradient(135deg,#f43f5e,#fb923c)",
      caption: "IK 逆向动力学骨骼 + 网格蒙皮变形，17 KB 驱动完整角色表演。",
      tags: ["#骨骼动画", "#Live2D", "#角色"],
      bgm: "Character Stage — Synth Beat",
      category: "featured",
      featured: true,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 17619,
      src: "./works/spine-live2d-showcase.json",
      likes: 15430,
      favorites: 5100,
      shares: 1205,
      comments: []
    },
    {
      id: "snow-white-7dwarfs-vector",
      title: "白雪公主与七个小矮人 · 纯矢量短片",
      author: "童话矢影社",
      avatar: "雪",
      avatarBg: "linear-gradient(135deg,#a855f7,#ec4899)",
      caption: "全员矢量元件复用 + 独立时间轴，30 KB 装下整支群像镜头。",
      tags: ["#白雪公主", "#七个小矮人", "#矢量短片"],
      bgm: "Seven Dwarfs March — 原创配乐",
      category: "recommend",
      featured: false,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 30083,
      src: "./works/snow-white-7dwarfs-vector.json",
      likes: 11200,
      favorites: 3890,
      shares: 840,
      comments: []
    },
    {
      id: "interactive-swf-demo",
      title: "6.7KB 极轻交互矢量秀",
      author: "闪客复兴计划",
      avatar: "闪",
      avatarBg: "linear-gradient(135deg,#eab308,#ef4444)",
      caption: "向经典 Flash 时代致敬！点击画面按钮直接跳转分镜，仅 6.7 KB。",
      tags: ["#交互矢量", "#闪客", "#极轻体积"],
      bgm: "Flashback Chiptune — 8-Bit Mix",
      category: "interactive",
      featured: false,
      interactive: true,
      orientation: "landscape",
      sizeBytes: 6867,
      src: "./works/interactive-swf-demo.json",
      likes: 9840,
      favorites: 3120,
      shares: 720,
      comments: []
    },
    {
      id: "snow-white-25d-showcase",
      title: "2.5D 景深视差童话镜头",
      author: "视差导演",
      avatar: "2.5",
      avatarBg: "linear-gradient(135deg,#06b6d4,#3b82f6)",
      caption: "多图层 Z 轴景深视差 + 镜头推拉，2D 矢量也能拍出 3D 立体纵深感。",
      tags: ["#25D视差", "#运镜", "#VectorFilm"],
      bgm: "Parallax Dreams — Ambient",
      category: "recommend",
      featured: false,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 14229,
      src: "./works/snow-white-25d-showcase.json",
      likes: 7650,
      favorites: 2410,
      shares: 480,
      comments: []
    },
    {
      id: "snow-white-flash-showcase",
      title: "高速矢量动效 · 60fps 丝滑运镜",
      author: "矢影引擎",
      avatar: "V",
      avatarBg: "linear-gradient(135deg,#ec4899,#8b5cf6)",
      caption: "19 KB 完整动效演示，支持 Web、微信小程序与苹果 iOS 多端一致渲染。",
      tags: ["#跨端渲染", "#60fps", "#VectorReel"],
      bgm: "Velocity Vector — Electro",
      category: "recommend",
      featured: false,
      interactive: false,
      orientation: "landscape",
      sizeBytes: 19910,
      src: "./works/snow-white-flash-showcase.json",
      likes: 6420,
      favorites: 1850,
      shares: 390,
      comments: []
    }
  ];

  function formatCount(n) {
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "w";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return String(n);
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace(/\.0$/, "") + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  class FeedStore {
    constructor(opts = {}) {
      this.apiBase = opts.apiBase || "";
      this.storage = opts.storage || null;
      this.state = this._loadState();
      this.reels = [...(this.state.userReels || []), ...CURATED_REELS.map((r) => ({ ...r }))];
    }

    _loadState() {
      const fallback = { liked: {}, favorited: {}, followed: {}, comments: {}, userReels: [] };
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem("vectorreel_state_v1");
        if (!raw) return fallback;
        return Object.assign(fallback, JSON.parse(raw));
      } catch {
        return fallback;
      }
    }

    _saveState() {
      if (!this.storage) return;
      try {
        this.storage.setItem("vectorreel_state_v1", JSON.stringify(this.state));
      } catch {}
    }

    async syncFromApi() {
      if (!this.apiBase || typeof fetch === "undefined") return;
      try {
        const res = await fetch(`${this.apiBase}/api/reels`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.reels) && data.reels.length > 0) {
          const existingIds = new Set(this.reels.map((r) => r.id));
          for (const remote of data.reels) {
            if (!existingIds.has(remote.id)) this.reels.unshift(remote);
          }
        }
      } catch {}
    }

    getFiltered(tab, query) {
      const q = (query || "").trim().toLowerCase();
      return this.reels.filter((r) => {
        if (tab === "following" && !this.state.followed[r.author]) return false;
        if (tab === "interactive" && !r.interactive) return false;
        if (tab === "featured" && !r.featured) return false;
        if (tab === "favorites" && !this.state.favorited[r.id]) return false;
        if (q) {
          const hay = [r.title, r.author, r.caption, ...(r.tags || [])].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    isLiked(id) { return !!this.state.liked[id]; }
    isFavorited(id) { return !!this.state.favorited[id]; }
    isFollowed(author) { return !!this.state.followed[author]; }

    getLikeCount(reel) { return (reel.likes || 0) + (this.isLiked(reel.id) ? 1 : 0); }
    getFavoriteCount(reel) { return (reel.favorites || 0) + (this.isFavorited(reel.id) ? 1 : 0); }

    toggleLike(id, forceOn = false) {
      const cur = !!this.state.liked[id];
      const next = forceOn ? true : !cur;
      this.state.liked[id] = next;
      this._saveState();
      if (this.apiBase && typeof fetch !== "undefined") {
        fetch(`${this.apiBase}/api/reels/${encodeURIComponent(id)}/like`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ liked: next })
        }).catch(() => {});
      }
      return next;
    }

    toggleFavorite(id) {
      const next = !this.state.favorited[id];
      this.state.favorited[id] = next;
      this._saveState();
      return next;
    }

    toggleFollow(author) {
      const next = !this.state.followed[author];
      this.state.followed[author] = next;
      this._saveState();
      return next;
    }

    getComments(reel) {
      const userAdded = this.state.comments[reel.id] || [];
      return [...userAdded, ...(reel.comments || [])];
    }

    addComment(reelId, text, user = "矢音访客") {
      const clean = (text || "").trim();
      if (!clean) return null;
      const item = { user, text: clean, time: "刚刚" };
      if (!this.state.comments[reelId]) this.state.comments[reelId] = [];
      this.state.comments[reelId].unshift(item);
      this._saveState();
      if (this.apiBase && typeof fetch !== "undefined") {
        fetch(`${this.apiBase}/api/reels/${encodeURIComponent(reelId)}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        }).catch(() => {});
      }
      return item;
    }

    publishLocalReel(reel) {
      this.reels.unshift(reel);
      if (reel.sizeBytes && reel.sizeBytes <= 400_000) {
        this.state.userReels = [reel, ...(this.state.userReels || [])].slice(0, 6);
        this._saveState();
      }
      if (this.apiBase && typeof fetch !== "undefined") {
        fetch(`${this.apiBase}/api/reels`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(reel)
        }).catch(() => {});
      }
      return reel;
    }
  }

  const exported = { CURATED_REELS, FeedStore, formatCount, formatBytes, formatTime };
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
  global.VectorReelCore = exported;
})(typeof window !== "undefined" ? window : globalThis);
