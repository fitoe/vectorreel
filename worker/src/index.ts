export interface Env {
  DB: D1Database;
}

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    const url = new URL(request.url);
    const path = url.pathname;

    // GET /api/reels — list community vector reels (Web / iOS / WeChat Mini Program)
    if (request.method === "GET" && path === "/api/reels") {
      const { results } = await env.DB.prepare(
        "SELECT id,title,author,avatar,caption,tags_json,bgm,category,orientation,interactive,size_bytes,scene_json,likes,favorites,shares,created_at FROM reels ORDER BY created_at DESC LIMIT 50"
      ).all();
      const reels = (results || []).map((r: any) => ({
        id: r.id,
        title: r.title,
        author: r.author,
        avatar: r.avatar,
        caption: r.caption,
        tags: JSON.parse(r.tags_json || "[]"),
        bgm: r.bgm,
        category: r.category,
        orientation: r.orientation,
        interactive: !!r.interactive,
        sizeBytes: r.size_bytes,
        inlineProject: JSON.parse(r.scene_json),
        likes: r.likes,
        favorites: r.favorites,
        shares: r.shares,
      }));
      return json({ ok: true, reels });
    }

    // POST /api/reels — publish a new pure-vector reel
    if (request.method === "POST" && path === "/api/reels") {
      const body: any = await request.json().catch(() => null);
      if (!body || !body.inlineProject || !body.title) {
        return json({ ok: false, error: "Missing title or inlineProject" }, 400);
      }
      const id = String(body.id || `reel-${Date.now()}`);
      const sceneStr = JSON.stringify(body.inlineProject);
      await env.DB.prepare(
        "INSERT OR REPLACE INTO reels (id,title,author,avatar,caption,tags_json,bgm,category,orientation,interactive,size_bytes,scene_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
      )
        .bind(
          id,
          String(body.title).slice(0, 80),
          String(body.author || "矢量创作者").slice(0, 32),
          String(body.avatar || "⚡").slice(0, 4),
          String(body.caption || body.title).slice(0, 200),
          JSON.stringify(body.tags || ["#VectorFilm"]),
          String(body.bgm || "VectorFilm 原声").slice(0, 80),
          String(body.category || "recommend"),
          String(body.orientation || "vertical"),
          body.interactive ? 1 : 0,
          sceneStr.length,
          sceneStr
        )
        .run();
      return json({ ok: true, id }, 201);
    }

    // POST /api/reels/:id/like
    const likeMatch = path.match(/^\/api\/reels\/([^/]+)\/like$/);
    if (request.method === "POST" && likeMatch) {
      const id = decodeURIComponent(likeMatch[1]);
      const body: any = await request.json().catch(() => ({ liked: true }));
      const delta = body.liked === false ? -1 : 1;
      await env.DB.prepare("UPDATE reels SET likes = MAX(0, likes + ?) WHERE id = ?").bind(delta, id).run();
      return json({ ok: true });
    }

    // GET / POST /api/reels/:id/comments
    const cmtMatch = path.match(/^\/api\/reels\/([^/]+)\/comments$/);
    if (cmtMatch) {
      const id = decodeURIComponent(cmtMatch[1]);
      if (request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT user_name AS user, body AS text, created_at AS time FROM comments WHERE reel_id = ? ORDER BY id DESC LIMIT 100"
        )
          .bind(id)
          .all();
        return json({ ok: true, comments: results || [] });
      }
      if (request.method === "POST") {
        const body: any = await request.json().catch(() => null);
        if (!body || !body.text) return json({ ok: false, error: "Empty comment" }, 400);
        await env.DB.prepare("INSERT INTO comments (reel_id, user_name, body) VALUES (?,?,?)")
          .bind(id, String(body.user || "矢音访客").slice(0, 32), String(body.text).slice(0, 200))
          .run();
        return json({ ok: true }, 201);
      }
    }

    return json({ ok: false, error: "Not found" }, 404);
  },
};
