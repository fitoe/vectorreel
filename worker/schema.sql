-- VectorReel Community Schema (Cloudflare D1 / SQLite)
-- Shared by Web/PWA, Apple iOS, and WeChat Mini Program

CREATE TABLE IF NOT EXISTS reels (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  avatar TEXT DEFAULT '⚡',
  caption TEXT DEFAULT '',
  tags_json TEXT DEFAULT '[]',
  bgm TEXT DEFAULT 'VectorFilm 原声',
  category TEXT DEFAULT 'recommend',
  orientation TEXT DEFAULT 'vertical',
  interactive INTEGER DEFAULT 0,
  size_bytes INTEGER DEFAULT 0,
  scene_json TEXT NOT NULL,
  likes INTEGER DEFAULT 0,
  favorites INTEGER DEFAULT 0,
  shares INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reel_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (reel_id) REFERENCES reels(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reels_created ON reels(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_reel ON comments(reel_id, created_at DESC);
