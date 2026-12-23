// Lemon website + chat API. No dependencies beyond Node 18+.
//   node server.mjs                      -> http://localhost:8787
// Env:
//   PORT            default 8787
//   LEMON_OLLAMA    Ollama base URL serving the model (default http://127.0.0.1:11434)
//   LEMON_MODEL     model name inside Ollama (default lemon-1)
//   LEMON_ALLOWED_ORIGINS  sites allowed to call /api from elsewhere, e.g. https://you.github.io
//   HOST            bind address (default 127.0.0.1)
// The browser only ever sees Lemon model ids; the backend model name stays on the server.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(HERE, "public");
const VENDOR = { "/vendor/three.module.js": join(HERE, "node_modules/three/build/three.module.js"),
                 "/vendor/three.core.js": join(HERE, "node_modules/three/build/three.core.js") };
const PORT = Number(process.env.PORT || 8787);
const OLLAMA = (process.env.LEMON_OLLAMA || "http://127.0.0.1:11434").replace(/\/+$/, "");
const BACKEND_MODEL = process.env.LEMON_MODEL || "lemon-1";
// Sites allowed to call the API from another origin, e.g. the GitHub Pages URL. Comma separated.
const ALLOWED = (process.env.LEMON_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
const HOST = process.env.HOST || "127.0.0.1";

const MODELS = [
  { id: "lemon-1", name: "Lemon 1", blurb: "Fast answers", think: false },
  { id: "lemon-1-think", name: "Lemon 1 Think", blurb: "Thinks before it answers", think: true },
];
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".ico": "image/x-icon" };

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function readBody(req, limit = 1 << 20) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw new Error("too large"); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function cleanMessages(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const m of list.slice(-40)) {
    if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string") return null;
    out.push({ role: m.role, content: m.content.slice(0, 12000) });
  }
  return out.length && out[out.length - 1].role === "user" ? out : null;
}

// POST /api/chat {model, messages:[{role,content}]} -> NDJSON stream of {think}|{text}|{done,ms,tokens}|{error}
async function chat(req, res) {
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: "bad request" }); }
  const model = MODELS.find((m) => m.id === body.model);
  const messages = cleanMessages(body.messages);
  if (!model || !messages) return send(res, 400, { error: "bad request" });

  res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
  const write = (o) => res.write(JSON.stringify(o) + "\n");
  const ctrl = new AbortController();
  res.on("close", () => ctrl.abort());
  const t0 = Date.now();
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: BACKEND_MODEL, messages, stream: true, think: model.think, keep_alive: "30m",
                             options: { temperature: model.think ? 0.6 : 0.7, top_p: 0.9, num_predict: model.think ? 1536 : 1024 } }),
    });
    if (!r.ok || !r.body) throw new Error(`backend ${r.status}`);
    const dec = new TextDecoder(); let buf = "", tokens = 0;
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const ev = JSON.parse(line);
        if (ev.error) throw new Error("backend error");
        const m = ev.message || {};
        if (m.thinking) write({ think: m.thinking });
        if (m.content) write({ text: m.content });
        if (ev.done) tokens = ev.eval_count || tokens;
      }
    }
    write({ done: true, ms: Date.now() - t0, tokens });
  } catch (e) {
    if (!ctrl.signal.aborted) {
      const offline = /fetch failed|ECONNREFUSED|backend 404/.test(String(e?.cause?.code || e?.message || e));
      write({ error: offline ? "Lemon is offline right now. The kitchen is closed, try again soon." : "Something went wrong squeezing that answer." });
    }
  }
  res.end();
}

async function health(res) {
  try {
    const r = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(2500) });
    const tags = r.ok ? (await r.json()).models || [] : [];
    const up = tags.some((t) => t.name === BACKEND_MODEL || t.name === `${BACKEND_MODEL}:latest`);
    send(res, 200, { online: up });
  } catch { send(res, 200, { online: false }); }
}

async function serveFile(res, path) {
  try {
    const s = await stat(path);
    if (!s.isFile()) throw new Error();
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream",
      "Cache-Control": extname(path) === ".woff2" ? "public, max-age=31536000" : "no-cache" });
    res.end(await readFile(path));
  } catch { send(res, 404, "Not found", "text/plain"); }
}

createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, "http://x");
  const p = decodeURIComponent(url.pathname);
  if (req.method === "POST" && p === "/api/chat") return chat(req, res);
  if (req.method === "GET" && p === "/api/models") return send(res, 200, { models: MODELS.map(({ id, name, blurb }) => ({ id, name, blurb })) });
  if (req.method === "GET" && p === "/api/health") return health(res);
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "method not allowed" });
  if (VENDOR[p]) return serveFile(res, VENDOR[p]);
  if (p.startsWith("/vendor/jsm/")) {
    const root = join(HERE, "node_modules/three/examples/jsm");
    const f = normalize(join(root, p.slice("/vendor/jsm/".length)));
    return f.startsWith(root) ? serveFile(res, f) : send(res, 403, "Forbidden", "text/plain");
  }
  const route = p === "/" ? "/index.html" : p === "/chat" || p === "/chat/" ? "/chat.html" : p;
  const file = normalize(join(PUBLIC, route));
  if (!file.startsWith(PUBLIC)) return send(res, 403, "Forbidden", "text/plain");
  return serveFile(res, file);
}).listen(PORT, HOST, () => console.log(`Lemon web on http://localhost:${PORT}  (backend ${OLLAMA}, model ${BACKEND_MODEL})`));
