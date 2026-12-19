const { VectorFilmPlayer } = require("../../engine/vectorfilm-player.js");
const app = getApp();

const DEFAULT_REELS = [
  {
    id: "neon-pulse-vertical",
    author: "VectorReel官方",
    avatar: "⚡",
    caption: "不是 MP4 视频！这段 60fps 霓虹星环纯矢量场景仅 5.2 KB，小程序零缓冲秒开。",
    bgm: "VectorReel 原声 — Cyber Pulse Synth",
    sizeLabel: "5.2 KB",
    src: "/works/neon-pulse-vertical.json",
    likes: 12840,
    likesDisplay: "1.3w",
    favorites: 3420,
    favDisplay: "3.4k",
    liked: false,
    favorited: false
  },
  {
    id: "koi-moon-vertical",
    author: "墨染矢量",
    avatar: "锦",
    caption: "明月荷塘双鲤游，全贝塞尔路径 + 实时光晕滤镜，不到 6 KB 的竖屏国风短片。",
    bgm: "月影荷塘 — 矢量古风配乐",
    sizeLabel: "5.8 KB",
    src: "/works/koi-moon-vertical.json",
    likes: 24510,
    likesDisplay: "2.5w",
    favorites: 8120,
    favDisplay: "8.1k",
    liked: false,
    favorited: false
  }
];

Page({
  data: {
    tab: "recommend",
    currentIdx: 0,
    reels: DEFAULT_REELS
  },

  onReady() {
    this._raf = null;
    this._paused = false;
    this._scenes = {};
    this.mountSlide(0);
  },

  onUnload() {
    this.stopLoop();
  },

  switchTab(e) {
    this.setData({ tab: e.currentTarget.dataset.tab });
  },

  onSlideChange(e) {
    const idx = e.detail.current;
    this.setData({ currentIdx: idx });
    this._paused = false;
    this.mountSlide(idx);
  },

  onTapCanvas() {
    if (this._player) {
      this._player.toggle();
    }
    wx.vibrateShort({ type: "light" });
  },

  onLike(e) {
    const idx = e.currentTarget.dataset.index;
    const key = `reels[${idx}].liked`;
    const next = !this.data.reels[idx].liked;
    this.setData({ [key]: next });
    wx.vibrateShort({ type: "medium" });
  },

  onFav(e) {
    const idx = e.currentTarget.dataset.index;
    const key = `reels[${idx}].favorited`;
    this.setData({ [key]: !this.data.reels[idx].favorited });
    wx.vibrateShort({ type: "light" });
  },

  onShareAppMessage() {
    const reel = this.data.reels[this.data.currentIdx] || DEFAULT_REELS[0];
    return { title: `⚡ ${reel.sizeLabel} 60fps 纯矢量：${reel.caption}`, path: `/pages/feed/feed?reel=${reel.id}` };
  },

  stopLoop() {
    if (this._player) {
      this._player.destroy();
      this._player = null;
    }
  },

  mountSlide(idx) {
    this.stopLoop();
    const reel = this.data.reels[idx];
    if (!reel) return;
    const query = wx.createSelectorQuery().in(this);
    query.select(`#vf-canvas-${idx}`).fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const dpr = wx.getWindowInfo().pixelRatio || 2;
      canvas.width = res[0].width * dpr;
      canvas.height = res[0].height * dpr;
      this.fetchScene(reel).then((scene) => {
        if (!scene) return;
        const player = new VectorFilmPlayer(canvas);
        player.setMuted(true);
        player.load(scene, 0);
        player.play();
        this._player = player;
      });
    });
  },

  fetchScene(reel) {
    if (this._scenes[reel.id]) return Promise.resolve(this._scenes[reel.id]);
    const url = (app.globalData.workerApi || app.globalData.apiBase) + reel.src;
    return new Promise((resolve) => {
      wx.request({
        url,
        success: (r) => {
          if (r.statusCode === 200 && r.data) {
            this._scenes[reel.id] = r.data;
            resolve(r.data);
          } else {
            resolve(null);
          }
        },
        fail: () => resolve(null)
      });
    });
  }
});
