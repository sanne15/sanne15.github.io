// 수정 제안을 받는 Cloudflare Worker (D1 사용). 배포 방법은 같은 폴더의 README.md.
//   POST /suggest               누구나: { path, kind, name, note, base, text }
//   GET  /suggestions?status=   주인: Authorization: Bearer <ADMIN_KEY>
//   POST /suggestions/:id       주인: { status: "done" | "rejected" | "open" }
const MAX_TEXT = 200000, PER_HOUR = 10;
// 대시보드에 ADMIM_KEY라는 이름으로 저장된 열쇠도 받는다. ADMIN_KEY로 다시 넣으면 그쪽이 우선이고, 그때 뒤쪽은 지워도 된다.
const adminKey = (env) => env.ADMIN_KEY || env.ADMIM_KEY || "";

function cors(env) {
  return {
    "Access-Control-Allow-Origin": env.SITE || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}
function json(env, data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(env) } });
}
async function ready(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT NOT NULL, path TEXT NOT NULL, kind TEXT,
    name TEXT, note TEXT, base TEXT, text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', ipkey TEXT)`).run();
}
async function ipKey(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + day + "|" + (adminKey(env) || "")));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function isAdmin(req, env) {
  const h = req.headers.get("Authorization") || "";
  return !!adminKey(env) && h === "Bearer " + adminKey(env);
}
const okPath = (p) => typeof p === "string" && p.length < 300 && /^(_posts|_wiki)\/[^\\]+\.md$/.test(p) && !p.includes("..");

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });
    // 관리 열쇠가 없으면 받아도 읽을 수 없고 접속 주소를 가릴 비밀값도 없으므로 아예 받지 않는다
    if (!adminKey(env)) return json(env, { error: "아직 제안을 받을 준비가 되지 않았습니다." }, 503);
    try {
      await ready(env.DB);

      if (req.method === "POST" && url.pathname === "/suggest") {
        let b;
        try { b = await req.json(); } catch { return json(env, { error: "형식이 맞지 않습니다." }, 400); }
        if (!okPath(b.path)) return json(env, { error: "고칠 수 없는 파일입니다." }, 400);
        if (typeof b.text !== "string" || !b.text.trim() || b.text.length > MAX_TEXT) return json(env, { error: "내용이 비었거나 너무 깁니다." }, 400);
        if (typeof b.base === "string" && b.base === b.text) return json(env, { error: "바뀐 곳이 없습니다." }, 400);
        const key = await ipKey(req, env);
        const since = new Date(Date.now() - 3600e3).toISOString();
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE ipkey = ? AND created > ?").bind(key, since).first();
        if (n && n.n >= PER_HOUR) return json(env, { error: "잠시 뒤에 다시 보내 주십시오." }, 429);
        const r = await env.DB.prepare("INSERT INTO suggestions (created, path, kind, name, note, base, text, ipkey) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(new Date().toISOString(), b.path, String(b.kind || "edit").slice(0, 10), String(b.name || "").slice(0, 40),
            String(b.note || "").slice(0, 2000), typeof b.base === "string" ? b.base.slice(0, MAX_TEXT) : "", b.text, key).run();
        return json(env, { ok: true, id: r.meta && r.meta.last_row_id });
      }

      if (url.pathname === "/suggestions" && req.method === "GET") {
        if (!isAdmin(req, env)) return json(env, { error: "권한이 없습니다." }, 401);
        const status = url.searchParams.get("status") || "open";
        const rows = await env.DB.prepare("SELECT id, created, path, kind, name, note, text, status FROM suggestions WHERE status = ? ORDER BY id DESC LIMIT 50").bind(status).all();
        return json(env, { items: rows.results || [] });
      }

      const m = url.pathname.match(/^\/suggestions\/(\d+)$/);
      if (m && req.method === "POST") {
        if (!isAdmin(req, env)) return json(env, { error: "권한이 없습니다." }, 401);
        const b = await req.json().catch(() => ({}));
        if (!["open", "done", "rejected"].includes(b.status)) return json(env, { error: "상태 값이 틀렸습니다." }, 400);
        await env.DB.prepare("UPDATE suggestions SET status = ? WHERE id = ?").bind(b.status, +m[1]).run();
        return json(env, { ok: true });
      }

      return json(env, { error: "없는 주소입니다." }, 404);
    } catch (e) {
      return json(env, { error: "서버 오류입니다." }, 500);
    }
  },
};
