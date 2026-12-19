(() => {
  "use strict";

  const { FeedStore, formatCount, formatBytes, formatTime } = window.VectorReelCore;

  // Optional Cloudflare Workers API endpoint (configure via ?api=https://... or window.VECTORREEL_API)
  const urlParams = new URLSearchParams(location.search);
  const apiBase = urlParams.get("api") || window.VECTORREEL_API || "";
  const initialReelId = urlParams.get("reel") || "";

  const store = new FeedStore({ apiBase, storage: window.localStorage });
  const sceneCache = new Map();
  const players = new Map(); // slideEl -> { player, reel, canvas, rafId }

  let currentTab = "recommend";
  let currentQuery = "";
  let currentReels = [];
  let activeIndex = 0;
  let globalMuted = true;
  let clearScreen = false;
  let speedOptions = [1, 1.5, 2, 0.5];
  let speedIdx = 0;
  let observer = null;
  let pendingUpload = null;

  // DOM refs
  const reelStage = document.getElementById("reelStage");
  const feedScroller = document.getElementById("feedScroller");
  const searchToggleBtn = document.getElementById("searchToggleBtn");
  const searchBar = document.getElementById("searchBar");
  const searchInput = document.getElementById("searchInput");
  const searchClearBtn = document.getElementById("searchClearBtn");
  const exitClearBtn = document.getElementById("exitClearBtn");
  const prevReelBtn = document.getElementById("prevReelBtn");
  const nextReelBtn = document.getElementById("nextReelBtn");
  const globalMuteBtn = document.getElementById("globalMuteBtn");
  const globalClearBtn = document.getElementById("globalClearBtn");
  const statWorksCount = document.getElementById("statWorksCount");
  const statAvgSize = document.getElementById("statAvgSize");

  // Drawers & Modals
  const commentBackdrop = document.getElementById("commentBackdrop");
  const commentDrawer = document.getElementById("commentDrawer");
  const commentCountTitle = document.getElementById("commentCountTitle");
  const commentList = document.getElementById("commentList");
  const commentForm = document.getElementById("commentForm");
  const commentInput = document.getElementById("commentInput");
  const closeCommentBtn = document.getElementById("closeCommentBtn");

  const shareBackdrop = document.getElementById("shareBackdrop");
  const shareDrawer = document.getElementById("shareDrawer");
  const closeShareBtn = document.getElementById("closeShareBtn");
  const shareCopyLinkBtn = document.getElementById("shareCopyLinkBtn");
  const shareExportLivePngBtn = document.getElementById("shareExportLivePngBtn");
  const shareExportMp4Btn = document.getElementById("shareExportMp4Btn");
  const shareDownloadJsonBtn = document.getElementById("shareDownloadJsonBtn");
  const shareExportStatus = document.getElementById("shareExportStatus");

  const uploadModal = document.getElementById("uploadModal");
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const filePickedInfo = document.getElementById("filePickedInfo");
  const pubTitle = document.getElementById("pubTitle");
  const pubAuthor = document.getElementById("pubAuthor");
  const pubCategory = document.getElementById("pubCategory");
  const pubTags = document.getElementById("pubTags");
  const uploadError = document.getElementById("uploadError");
  const confirmPublishBtn = document.getElementById("confirmPublishBtn");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2200);
  }

  // Native iOS WKWebView / Capacitor haptic bridge (no-op on desktop web)
  function triggerHaptic(style = "light") {
    try {
      window.webkit?.messageHandlers?.vectorReelHaptic?.postMessage(style);
      if (navigator.vibrate) navigator.vibrate(style === "medium" ? 18 : 10);
    } catch {}
  }

  function updateEngineStats() {
    const all = store.reels;
    if (statWorksCount) statWorksCount.textContent = String(all.length);
    if (statAvgSize && all.length > 0) {
      const avg = all.reduce((s, r) => s + (r.sizeBytes || 12000), 0) / all.length;
      statAvgSize.textContent = formatBytes(avg);
    }
  }

  async function loadSceneData(reel) {
    if (reel.inlineProject) return reel.inlineProject;
    if (sceneCache.has(reel.id)) return sceneCache.get(reel.id);
    const res = await fetch(reel.src);
    if (!res.ok) throw new Error(`加载作品失败 (${res.status})`);
    const project = await res.json();
    sceneCache.set(reel.id, project);
    return project;
  }

  function destroyAllPlayers() {
    if (observer) { observer.disconnect(); observer = null; }
    for (const entry of players.values()) {
      if (entry.rafId) cancelAnimationFrame(entry.rafId);
      try { entry.player?.destroy?.(); } catch {}
    }
    players.clear();
  }

  function renderFeed(jumpToReelId = "") {
    destroyAllPlayers();
    currentReels = store.getFiltered(currentTab, currentQuery);
    feedScroller.innerHTML = "";
    updateEngineStats();

    if (currentReels.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-feed";
      empty.innerHTML = `
        <div style="font-size:38px;">🎬</div>
        <div style="font-size:15px;font-weight:700;color:#fff;">暂无匹配作品</div>
        <div style="font-size:12.5px;">切换频道、清除搜索，或点击「＋ 投稿」导入你的 VectorFilm 作品</div>
      `;
      feedScroller.appendChild(empty);
      return;
    }

    currentReels.forEach((reel, idx) => {
      const slide = buildSlideElement(reel, idx);
      feedScroller.appendChild(slide);
    });

    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const idx = Number(e.target.dataset.index);
        if (e.isIntersecting && e.intersectionRatio >= 0.65) {
          activateSlide(idx);
        } else if (!e.isIntersecting) {
          pauseSlide(e.target);
        }
      }
    }, { root: feedScroller, threshold: [0.1, 0.65] });

    Array.from(feedScroller.children).forEach((el) => observer.observe(el));

    let startIdx = 0;
    if (jumpToReelId) {
      const found = currentReels.findIndex((r) => r.id === jumpToReelId);
      if (found >= 0) startIdx = found;
    }
    activeIndex = startIdx;
    const targetSlide = feedScroller.children[startIdx];
    if (targetSlide) {
      feedScroller.scrollTop = targetSlide.offsetTop;
      activateSlide(startIdx);
    }
  }

  function buildSlideElement(reel, idx) {
    const slide = document.createElement("article");
    slide.className = "reel-slide";
    slide.dataset.index = String(idx);
    slide.dataset.reelId = reel.id;

    const liked = store.isLiked(reel.id);
    const fav = store.isFavorited(reel.id);
    const followed = store.isFollowed(reel.author);
    const commentsCount = store.getComments(reel).length;

    const tagsHtml = (reel.tags || [])
      .map((t) => `<span class="meta-tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
      .join("");

    slide.innerHTML = `
      <div class="reel-ambient" style="background:${reel.avatarBg || 'radial-gradient(circle,#1e293b,#000)'}"></div>
      <div class="reel-canvas-wrap">
        <canvas class="reel-canvas ${reel.orientation === "vertical" ? "vertical-fill" : "landscape-fit"}"></canvas>
      </div>
      ${reel.interactive ? `<div class="interactive-pill">🎮 画面内可直接点击 / 拖拽互动</div>` : ""}
      <div class="center-play-badge">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="#fff"><path d="M8 5v14l11-7z"/></svg>
      </div>
      <aside class="action-rail">
        <div class="avatar-wrap">
          <div class="author-avatar" style="background:${reel.avatarBg || '#fe2c55'}">${escapeHtml(reel.avatar || "V")}</div>
          <button class="follow-badge ${followed ? "followed" : ""}" data-action="follow" title="关注作者">${followed ? "✓" : "+"}</button>
        </div>
        <button class="rail-btn ${liked ? "liked" : ""}" data-action="like" aria-label="点赞">
          <svg viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)" stroke="none"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          <span class="rail-count" data-role="like-count">${formatCount(store.getLikeCount(reel))}</span>
        </button>
        <button class="rail-btn" data-action="comment" aria-label="评论">
          <svg viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          <span class="rail-count" data-role="comment-count">${formatCount(commentsCount)}</span>
        </button>
        <button class="rail-btn ${fav ? "favorited" : ""}" data-action="favorite" aria-label="收藏">
          <svg viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          <span class="rail-count" data-role="fav-count">${formatCount(store.getFavoriteCount(reel))}</span>
        </button>
        <button class="rail-btn" data-action="share" aria-label="分享与导出">
          <svg viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z"/></svg>
          <span class="rail-count">${formatCount(reel.shares || 0)}</span>
        </button>
        <div class="vinyl-disc" data-role="vinyl" title="${escapeHtml(reel.bgm || "")}"></div>
      </aside>
      <div class="meta-overlay">
        <div class="meta-author">
          <span>@${escapeHtml(reel.author)}</span>
          <span class="vector-badge">⚡ ${formatBytes(reel.sizeBytes)} · 60fps</span>
        </div>
        <div class="meta-caption">${escapeHtml(reel.caption)} ${tagsHtml}</div>
        <div class="meta-bgm"><span>🎵</span><span class="bgm-marquee">${escapeHtml(reel.bgm || "VectorFilm 原声")}</span></div>
      </div>
      <div class="scrubber-bar">
        <div class="scrub-track" data-role="scrub-track">
          <div class="scrub-rail"><div class="scrub-fill" data-role="scrub-fill"></div></div>
        </div>
        <span class="scrub-time" data-role="scrub-time">00:00 / 00:00</span>
        <button class="speed-pill" data-action="speed">${speedOptions[speedIdx]}x</button>
      </div>
    `;

    // Wire tap / double-tap on canvas wrap
    const canvasWrap = slide.querySelector(".reel-canvas-wrap");
    let lastTap = 0;
    let tapTimer = null;
    canvasWrap.addEventListener("click", (ev) => {
      if (reel.interactive) {
        // For interactive VF-Action scenes, let double-tap like work, but don't pause on single click!
        const now = Date.now();
        if (now - lastTap < 280) {
          spawnHeartBurst(slide, ev.clientX, ev.clientY);
          applyLike(slide, reel, true);
          lastTap = 0;
        } else {
          lastTap = now;
        }
        return;
      }
      const now = Date.now();
      if (now - lastTap < 280) {
        clearTimeout(tapTimer);
        lastTap = 0;
        spawnHeartBurst(slide, ev.clientX, ev.clientY);
        applyLike(slide, reel, true);
      } else {
        lastTap = now;
        tapTimer = setTimeout(() => {
          togglePlayPause(slide);
        }, 240);
      }
    });

    // Wire right rail actions
    slide.addEventListener("click", (ev) => {
      const tagEl = ev.target.closest(".meta-tag");
      if (tagEl) {
        ev.stopPropagation();
        const tag = tagEl.dataset.tag || "";
        searchBar.classList.remove("hidden");
        searchInput.value = tag;
        currentQuery = tag;
        renderFeed();
        return;
      }
      const btn = ev.target.closest("[data-action]");
      if (!btn) return;
      ev.stopPropagation();
      const act = btn.dataset.action;
      if (act === "like") applyLike(slide, reel, false);
      else if (act === "favorite") applyFavorite(slide, reel);
      else if (act === "follow") applyFollow(reel.author);
      else if (act === "comment") openComments(reel, slide);
      else if (act === "share") openShare(reel, slide);
      else if (act === "speed") cycleSpeed();
    });

    // Wire timeline scrubber
    const scrubTrack = slide.querySelector('[data-role="scrub-track"]');
    const seekFromEvent = (ev) => {
      const entry = players.get(slide);
      if (!entry || !entry.player || !entry.player.project) return;
      const rect = scrubTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const dur = entry.player.project.duration || 1;
      entry.player.seek(ratio * dur);
    };
    scrubTrack.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      scrubTrack.setPointerCapture(ev.pointerId);
      seekFromEvent(ev);
      const onMove = (m) => seekFromEvent(m);
      const onUp = () => {
        scrubTrack.removeEventListener("pointermove", onMove);
        scrubTrack.removeEventListener("pointerup", onUp);
      };
      scrubTrack.addEventListener("pointermove", onMove);
      scrubTrack.addEventListener("pointerup", onUp);
    });

    return slide;
  }

  async function activateSlide(idx) {
    activeIndex = idx;
    const slide = feedScroller.children[idx];
    if (!slide) return;
    const reel = currentReels[idx];
    if (!reel) return;

    // Pause all other slides
    for (const [otherSlide] of players.entries()) {
      if (otherSlide !== slide) pauseSlide(otherSlide);
    }

    let entry = players.get(slide);
    if (!entry) {
      const canvas = slide.querySelector(".reel-canvas");
      try {
        const project = await loadSceneData(reel);
        canvas.width = project.canvas?.width || 720;
        canvas.height = project.canvas?.height || 1280;
        const player = new window.VectorFilmPlayer(canvas);
        player.setMuted(globalMuted);
        if (typeof player.setSpeed === "function") player.setSpeed(speedOptions[speedIdx]);
        player.load(project, 0);
        entry = { player, reel, canvas, rafId: 0 };
        players.set(slide, entry);
      } catch (err) {
        showToast("作品加载失败：" + err.message);
        return;
      }
    }

    entry.player.setMuted(globalMuted);
    if (typeof entry.player.setSpeed === "function") entry.player.setSpeed(speedOptions[speedIdx]);
    entry.player.play();
    updatePlayVisual(slide, true);
    startProgressLoop(slide, entry);

    // Preload next reel JSON in background for instant 0ms swipe!
    const nextReel = currentReels[idx + 1];
    if (nextReel && !nextReel.inlineProject && !sceneCache.has(nextReel.id)) {
      loadSceneData(nextReel).catch(() => {});
    }
  }

  function pauseSlide(slide) {
    const entry = players.get(slide);
    if (!entry) return;
    entry.player.pause();
    if (entry.rafId) { cancelAnimationFrame(entry.rafId); entry.rafId = 0; }
    updatePlayVisual(slide, false);
  }

  function togglePlayPause(slide) {
    const entry = players.get(slide);
    if (!entry) return;
    if (entry.player.playing) {
      pauseSlide(slide);
    } else {
      entry.player.play();
      updatePlayVisual(slide, true);
      startProgressLoop(slide, entry);
    }
  }

  function updatePlayVisual(slide, isPlaying) {
    const badge = slide.querySelector(".center-play-badge");
    const vinyl = slide.querySelector('[data-role="vinyl"]');
    if (badge) badge.classList.toggle("visible", !isPlaying);
    if (vinyl) vinyl.classList.toggle("paused", !isPlaying);
  }

  function startProgressLoop(slide, entry) {
    const fill = slide.querySelector('[data-role="scrub-fill"]');
    const timeEl = slide.querySelector('[data-role="scrub-time"]');
    const tick = () => {
      if (!entry.player || !entry.player.project) return;
      const dur = Math.max(0.1, entry.player.project.duration || 1);
      const cur = entry.player.curTime || 0;
      if (fill) fill.style.width = `${Math.min(100, (cur / dur) * 100)}%`;
      if (timeEl) timeEl.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
      if (entry.player.playing) {
        entry.rafId = requestAnimationFrame(tick);
      }
    };
    if (entry.rafId) cancelAnimationFrame(entry.rafId);
    entry.rafId = requestAnimationFrame(tick);
  }

  function spawnHeartBurst(slide, clientX, clientY) {
    const rect = slide.getBoundingClientRect();
    const h = document.createElement("div");
    h.className = "heart-burst";
    h.textContent = "❤️";
    h.style.left = `${clientX - rect.left}px`;
    h.style.top = `${clientY - rect.top}px`;
    h.style.setProperty("--rot", `${(Math.random() * 32 - 16).toFixed(1)}deg`);
    slide.appendChild(h);
    setTimeout(() => h.remove(), 800);
  }

  function applyLike(slide, reel, forceOn) {
    const liked = store.toggleLike(reel.id, forceOn);
    triggerHaptic("medium");
    const btn = slide.querySelector('[data-action="like"]');
    const count = slide.querySelector('[data-role="like-count"]');
    if (btn) btn.classList.toggle("liked", liked);
    if (count) count.textContent = formatCount(store.getLikeCount(reel));
  }

  function applyFavorite(slide, reel) {
    const fav = store.toggleFavorite(reel.id);
    triggerHaptic("light");
    const btn = slide.querySelector('[data-action="favorite"]');
    const count = slide.querySelector('[data-role="fav-count"]');
    if (btn) btn.classList.toggle("favorited", fav);
    if (count) count.textContent = formatCount(store.getFavoriteCount(reel));
    showToast(fav ? "已添加到收藏" : "已取消收藏");
  }

  function applyFollow(author) {
    const followed = store.toggleFollow(author);
    triggerHaptic("light");
    document.querySelectorAll(".reel-slide").forEach((s) => {
      const r = currentReels[Number(s.dataset.index)];
      if (r && r.author === author) {
        const b = s.querySelector('[data-action="follow"]');
        if (b) { b.classList.toggle("followed", followed); b.textContent = followed ? "✓" : "+"; }
      }
    });
    showToast(followed ? `已关注 @${author}` : `已取消关注 @${author}`);
  }

  function cycleSpeed() {
    speedIdx = (speedIdx + 1) % speedOptions.length;
    const spd = speedOptions[speedIdx];
    document.querySelectorAll('[data-action="speed"]').forEach((b) => { b.textContent = `${spd}x`; });
    const slide = feedScroller.children[activeIndex];
    const entry = players.get(slide);
    if (entry?.player && typeof entry.player.setSpeed === "function") {
      entry.player.setSpeed(spd);
    }
    showToast(`播放倍速：${spd}x`);
  }

  function scrollByStep(delta) {
    const nextIdx = Math.max(0, Math.min(currentReels.length - 1, activeIndex + delta));
    const el = feedScroller.children[nextIdx];
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  function setClearScreen(on) {
    clearScreen = on;
    reelStage.classList.toggle("clear-screen", clearScreen);
    exitClearBtn.classList.toggle("hidden", !clearScreen);
  }

  function toggleMute() {
    globalMuted = !globalMuted;
    if (globalMuteBtn) globalMuteBtn.textContent = globalMuted ? "🔇" : "🔊";
    const slide = feedScroller.children[activeIndex];
    const entry = players.get(slide);
    if (entry?.player) entry.player.setMuted(globalMuted);
    showToast(globalMuted ? "已静音" : "已开启声音");
  }

  // Comments Drawer
  let activeCommentReel = null;
  let activeCommentSlide = null;
  function openComments(reel, slide) {
    activeCommentReel = reel;
    activeCommentSlide = slide;
    renderCommentsList();
    commentBackdrop.classList.remove("hidden");
    commentDrawer.classList.remove("hidden");
  }
  function closeComments() {
    commentBackdrop.classList.add("hidden");
    commentDrawer.classList.add("hidden");
  }
  function renderCommentsList() {
    if (!activeCommentReel) return;
    const list = store.getComments(activeCommentReel);
    commentCountTitle.textContent = `${list.length} 条评论`;
    if (activeCommentSlide) {
      const cnt = activeCommentSlide.querySelector('[data-role="comment-count"]');
      if (cnt) cnt.textContent = formatCount(list.length);
    }
    if (list.length === 0) {
      commentList.innerHTML = `<div style="text-align:center;color:var(--muted);padding:32px 0;font-size:13px;">还没有评论，快来抢沙发吧～</div>`;
      return;
    }
    commentList.innerHTML = list.map((c) => `
      <div class="comment-item">
        <div class="comment-ava">${escapeHtml((c.user || "访").slice(0, 1))}</div>
        <div class="comment-body">
          <div class="comment-user">${escapeHtml(c.user)}</div>
          <div class="comment-text">${escapeHtml(c.text)}</div>
          <div class="comment-meta">${escapeHtml(c.time)}</div>
        </div>
      </div>
    `).join("");
  }

  commentForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!activeCommentReel) return;
    const added = store.addComment(activeCommentReel.id, commentInput.value);
    if (added) {
      commentInput.value = "";
      renderCommentsList();
      showToast("评论已发布");
    }
  });
  closeCommentBtn.onclick = closeComments;
  commentBackdrop.onclick = closeComments;

  // Share & Export Sheet
  let activeShareReel = null;
  let activeShareSlide = null;
  function openShare(reel, slide) {
    activeShareReel = reel;
    activeShareSlide = slide;
    shareExportStatus.classList.add("hidden");
    shareBackdrop.classList.remove("hidden");
    shareDrawer.classList.remove("hidden");
  }
  function closeShare() {
    shareBackdrop.classList.add("hidden");
    shareDrawer.classList.add("hidden");
  }
  closeShareBtn.onclick = closeShare;
  shareBackdrop.onclick = closeShare;

  shareCopyLinkBtn.onclick = async () => {
    if (!activeShareReel) return;
    const shareUrl = `${location.origin}${location.pathname}?reel=${encodeURIComponent(activeShareReel.id)}`;
    try { await navigator.clipboard.writeText(shareUrl); } catch {}
    showToast("作品直链已复制！");
    closeShare();
  };

  shareExportLivePngBtn.onclick = async () => {
    if (!activeShareSlide || !activeShareReel) return;
    const entry = players.get(activeShareSlide);
    if (!entry?.player || !entry.canvas || typeof window.VectorFilmPlayer.packLiveWebp !== "function") {
      showToast("当前浏览器不支持活图打包");
      return;
    }
    shareExportStatus.classList.remove("hidden");
    shareExportStatus.textContent = "正在生成极轻活图（.vf.webp）...";
    try {
      const { blob, ext } = await window.VectorFilmPlayer.packLiveWebp(entry.canvas, entry.player.project, { fps: 24, maxDim: 720, quality: 0.76 });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${activeShareReel.id}.${ext}`;
      a.click();
      URL.revokeObjectURL(a.href);
      shareExportStatus.textContent = `极轻活图已导出（${formatBytes(blob.size)} · .${ext}）！发出去是图，拖回矢音秒变 60fps 动画！`;
    } catch (err) {
      shareExportStatus.textContent = "活图导出失败：" + err.message;
    }
  };

  shareDownloadJsonBtn.onclick = async () => {
    if (!activeShareReel) return;
    try {
      const data = await loadSceneData(activeShareReel);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${activeShareReel.id}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast("已下载纯矢量源码 (.json)");
    } catch (e) {
      showToast("下载失败：" + e.message);
    }
  };

  shareExportMp4Btn.onclick = async () => {
    if (!activeShareSlide || !activeShareReel) return;
    const entry = players.get(activeShareSlide);
    if (!entry?.player || typeof entry.player.exportVideo !== "function") {
      showToast("当前浏览器不支持直接视频录制");
      return;
    }
    shareExportStatus.classList.remove("hidden");
    shareExportStatus.textContent = "正在实时编码压缩视频（24fps · 矢量优化）...";
    try {
      const { blob, ext } = await entry.player.exportVideo({
        fps: 24,
        bitrate: 600_000,
        onProgress: (p) => {
          shareExportStatus.textContent = `正在编码压缩视频 ${Math.round(p * 100)}%...`;
        }
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${activeShareReel.id}.${ext}`;
      a.click();
      URL.revokeObjectURL(a.href);
      shareExportStatus.textContent = `导出完成（${formatBytes(blob.size)}）！`;
      entry.player.play();
    } catch (err) {
      shareExportStatus.textContent = "导出失败：" + err.message;
    }
  };

  // Upload / Local Publish Modal
  function openUploadModal() {
    pendingUpload = null;
    filePickedInfo.textContent = "纯矢量直出 · 立即发布到推荐流播放";
    pubTitle.value = "";
    pubTags.value = "#VectorFilm #矢量动画";
    uploadError.classList.add("hidden");
    confirmPublishBtn.disabled = true;
    uploadModal.classList.remove("hidden");
  }
  function closeUploadModal() { uploadModal.classList.add("hidden"); }

  async function handlePickedFile(file) {
    if (!file) return;
    uploadError.classList.add("hidden");
    const name = file.name.toLowerCase();
    try {
      let project = null;
      let coverInfo = null;
      if (name.endsWith(".json")) {
        const text = await file.text();
        project = JSON.parse(text);
      } else if (name.endsWith(".vf") || name.endsWith(".png") || name.endsWith(".webp")) {
        const buf = await file.arrayBuffer();
        coverInfo = window.VectorFilmPlayer.extractCover(buf);
        const decoded = await window.VectorFilmPlayer.decodeVf(buf);
        if (!decoded || !decoded.shots) {
          throw new Error("该图片或文件未内嵌有效的 VectorFilm (VF02) 矢量数据");
        }
        project = decoded;
      } else {
        throw new Error("请上传 .json / .vf / .vf.png / .vf.webp 格式的 VectorFilm 作品");
      }
      if (!project.shots || !Array.isArray(project.shots)) {
        throw new Error("无效的 VectorFilm 场景（缺少 shots 字段）");
      }
      const w = project.canvas?.width || 1280;
      const h = project.canvas?.height || 720;
      pendingUpload = {
        project,
        coverUrl: coverInfo?.blobUrl || "",
        sizeBytes: file.size,
        orientation: h > w ? "vertical" : "landscape",
        fileName: file.name
      };
      const coverTag = coverInfo ? " · 含内置封面" : "";
      filePickedInfo.textContent = `已就绪：${file.name}（${formatBytes(file.size)} · ${w}×${h}${coverTag}）`;
      if (!pubTitle.value.trim()) pubTitle.value = project.project || file.name.replace(/\.(vf\.png|vf\.webp|vf|json)$/i, "");
      confirmPublishBtn.disabled = false;
    } catch (err) {
      pendingUpload = null;
      confirmPublishBtn.disabled = true;
      uploadError.textContent = err.message;
      uploadError.classList.remove("hidden");
    }
  }

  fileInput.addEventListener("change", (e) => handlePickedFile(e.target.files?.[0]));
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    handlePickedFile(e.dataTransfer?.files?.[0]);
  });

  confirmPublishBtn.onclick = () => {
    if (!pendingUpload) return;
    const title = pubTitle.value.trim() || "我的矢量作品";
    const author = (pubAuthor.value.trim() || "矢量创作者").replace(/^@/, "");
    const category = pubCategory.value || "recommend";
    const tags = (pubTags.value.trim() || "#VectorFilm").split(/\s+/).filter(Boolean).map((t) => (t.startsWith("#") ? t : "#" + t));
    const id = "user-" + Date.now();
    const newReel = {
      id,
      title,
      author,
      avatar: author.slice(0, 1).toUpperCase(),
      avatarBg: "linear-gradient(135deg,#25F4EE,#3b82f6)",
      caption: title,
      tags,
      bgm: `${author} 的原创矢量原声`,
      category,
      featured: category === "featured",
      interactive: category === "interactive",
      orientation: pendingUpload.orientation,
      sizeBytes: pendingUpload.sizeBytes,
      inlineProject: pendingUpload.project,
      likes: 1,
      favorites: 0,
      shares: 0,
      comments: []
    };
    store.publishLocalReel(newReel);
    closeUploadModal();
    setTab("recommend", id);
    showToast("🎉 作品已发布上墙，60fps 矢量秒开！");
  };

  // Tab switching across topbar, desktop sidebar, and mobile bottom nav
  function setTab(tab, jumpId = "") {
    currentTab = tab;
    document.querySelectorAll("[data-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    renderFeed(jumpId);
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setTab(btn.dataset.tab));
  });

  // Search
  searchToggleBtn.onclick = () => {
    searchBar.classList.toggle("hidden");
    if (!searchBar.classList.contains("hidden")) searchInput.focus();
  };
  searchInput.addEventListener("input", () => {
    currentQuery = searchInput.value;
    renderFeed();
  });
  searchClearBtn.onclick = () => {
    searchInput.value = "";
    currentQuery = "";
    searchBar.classList.add("hidden");
    renderFeed();
  };

  // Upload triggers
  document.getElementById("desktopUploadBtn")?.addEventListener("click", openUploadModal);
  document.getElementById("mobileUploadBtn")?.addEventListener("click", openUploadModal);
  document.getElementById("mobileBottomUploadBtn")?.addEventListener("click", openUploadModal);
  document.getElementById("closeUploadBtn")?.addEventListener("click", closeUploadModal);
  document.getElementById("cancelUploadBtn")?.addEventListener("click", closeUploadModal);

  // Desktop quick controls
  prevReelBtn?.addEventListener("click", () => scrollByStep(-1));
  nextReelBtn?.addEventListener("click", () => scrollByStep(1));
  globalMuteBtn?.addEventListener("click", toggleMute);
  globalClearBtn?.addEventListener("click", () => setClearScreen(!clearScreen));
  exitClearBtn?.addEventListener("click", () => setClearScreen(false));

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); scrollByStep(1); }
    else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); scrollByStep(-1); }
    else if (e.code === "Space") {
      e.preventDefault();
      const slide = feedScroller.children[activeIndex];
      if (slide) togglePlayPause(slide);
    }
    else if (e.key === "m" || e.key === "M") toggleMute();
    else if (e.key === "c" || e.key === "C") setClearScreen(!clearScreen);
  });

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  // Register PWA Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // Boot
  store.syncFromApi().finally(() => {
    renderFeed(initialReelId);
  });
})();
