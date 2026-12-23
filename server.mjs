// Lemon website + chat API. No dependencies beyond Node 18+.
//   npm run build && node server.mjs     -> http://localhost:8787
// Env:
//   PORT                   default 8787
//   HOST                   bind address (default 127.0.0.1)
//   LEMON_OLLAMA           Ollama base URL serving the model (default http://127.0.0.1:11434)
//   LEMON_MODEL            Ollama tag behind "Lemon 1" (default lemon-1)
//   QWEN_MODEL             Ollama tag behind "Qwen3 0.6B" (default qwen3:0.6b)
//   LEMON_MODELS           comma-separated model ids to offer (default: every model that is installed)
//   QWEN_SYSTEM            Qwen's system prompt; set it empty for none (default: a one-line language hint)
//   LEMON_ALLOWED_ORIGINS  sites allowed to call /api from elsewhere, e.g. https://you.github.io (comma separated)
//   LEMON_KEY_SIGNUPS      on/off: whether the dev console can create API keys (default on)
//   LEMON_RATE_PER_MIN     /v1 requests per minute per API key (default 30)
//   LEMON_COLLECT_DIR      where chats from people who allowed collection are saved (default ./data/collected)
// The browser only ever sees Lemon model ids; the backend model name stays on the server.
import { createServer } from "node:http";
import { appendFile, mkdir, readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenAI } from "./openai.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(HERE, "dist");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const OLLAMA = (process.env.LEMON_OLLAMA || "http://127.0.0.1:11434").replace(/\/+$/, "");
const ALLOWED = (process.env.LEMON_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);

const COLLECT_DIR = process.env.LEMON_COLLECT_DIR || join(HERE, "data", "collected");
const STARTED = Date.now();

// Every model the server knows. Only those whose Ollama tag is installed are offered (see probe()).
const ALL_MODELS = [
  { id: "lemon-1", name: "Lemon 1", blurb: "Our flagship model for chat, code and tools", backend: process.env.LEMON_MODEL || "lemon-1", owner: "lemon", effortPrompt: true },
  { id: "qwen3-0.6b", name: "Qwen3 0.6B", blurb: "Open-weight model from Qwen", backend: process.env.QWEN_MODEL || "qwen3:0.6b", owner: "qwen",
    // Qwen isn't trained on our "Reasoning effort: …" system line (it makes it refuse short messages), so it doesn't get one.
    // With no system prompt it answers "yo" in Spanish 7 times in 8. Any longer prompt (e.g. "match casual messages…") makes it
    // ask questions instead of doing tasks, so this is the one short line that fixes the language and keeps real Spanish Spanish.
    // QWEN_SYSTEM="" turns it off (benchmarks evaluate Qwen as published, with no system prompt).
    systemPrompt: process.env.QWEN_SYSTEM ?? "The user writes in English unless their message is clearly in another language, in which case reply in that language.",
    // Qwen's recommended sampling for Qwen3: one set when thinking, another when answering directly.
    sampling: { think: { temperature: 0.6, top_p: 0.95, top_k: 20, min_p: 0 }, direct: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0 } } },
];
// LEMON_MODELS (comma-separated ids) limits which models this server offers at all, e.g. LEMON_MODELS=lemon-1 for public hosting.
const ENABLED = (process.env.LEMON_MODELS || "").split(",").map((x) => x.trim()).filter(Boolean);
if (ENABLED.length) ALL_MODELS.splice(0, ALL_MODELS.length, ...ALL_MODELS.filter((m) => ENABLED.includes(m.id)));
const installed = new Set();                       // ids of models whose backend tag is in Ollama right now
const MODELS = { list: () => ALL_MODELS.filter((m) => installed.has(m.id)), find: (id) => ALL_MODELS.find((m) => m.id === id && installed.has(m.id)) };
const publicModel = ({ id, name, blurb }) => ({ id, name, blurb });
/** Sampling for a model: its own recommended settings if it has them, otherwise ours. */
const DEFAULT_SAMPLING = { think: { temperature: 0.6, top_p: 0.9 }, direct: { temperature: 0.7, top_p: 0.9 } };
export const samplingFor = (model, thinking) => (model.sampling ?? DEFAULT_SAMPLING)[thinking ? "think" : "direct"];

// Reasoning effort. Low answers directly; medium and high think first, within a token budget.
// The system line also tells the model the effort, so a model trained on effort-tagged data can follow it on its own.
const EFFORT = {
  low: { think: false, budget: 0, answer: 1024, system: "Reasoning effort: low. Answer directly." },
  medium: { think: true, budget: 700, answer: 1200, system: "Reasoning effort: medium. Think briefly, then answer." },
  high: { think: true, budget: 2600, answer: 1600, system: "Reasoning effort: high. Think carefully and check your work, then answer." },
};

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json", ".ico": "image/x-icon" };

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

// One streamed Ollama /api/chat call. onChunk(message) returns false to stop early.
async function ollamaChat(body, signal, onChunk) {
  const r = await fetch(`${OLLAMA}/api/chat`, { method: "POST", signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok || !r.body) throw new Error(`backend ${r.status}`);
  const dec = new TextDecoder(); let buf = "", tokens = 0;
  const reader = r.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.error) throw new Error("backend error");
      if (ev.done) tokens = ev.eval_count || 0;
      const m = ev.message || {};
      if ((m.thinking || m.content) && onChunk(m) === false) { await reader.cancel(); return { stopped: true, tokens }; }
    }
  }
  return { stopped: false, tokens };
}

// POST /api/chat {model, effort, messages} -> NDJSON: {think} | {text} | {done, ms, tokens, thinkMs} | {error}
async function chat(req, res) {
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: "bad request" }); }
  const model = MODELS.find(body.model || "lemon-1") ?? (!body.model ? MODELS.list()[0] : undefined);
  const cfg = EFFORT[body.effort] || EFFORT.medium;
  const messages = cleanMessages(body.messages);
  if (!model || !messages) return send(res, 400, { error: "bad request" });

  res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
  const write = (o) => res.write(JSON.stringify(o) + "\n");
  const ctrl = new AbortController();
  res.on("close", () => ctrl.abort());
  const t0 = Date.now();
  const sys = [model.systemPrompt, model.effortPrompt ? cfg.system : ""].filter(Boolean).join("\n");
  const convo = [...(sys ? [{ role: "system", content: sys }] : []), ...messages];
  const opts = samplingFor(model, cfg.think);
  let thinking = "", content = "", thinkTokens = 0, thinkEnd = 0, tokens = 0;

  try {
    const first = await ollamaChat({ model: model.backend, messages: convo, stream: true, think: cfg.think, keep_alive: "30m",
      options: { ...opts, num_predict: cfg.budget + cfg.answer } }, ctrl.signal, (m) => {
      if (m.thinking) {
        thinking += m.thinking; thinkTokens++; write({ think: m.thinking });
        if (thinkTokens >= cfg.budget) return false;
      }
      if (m.content) { if (!thinkEnd) thinkEnd = Date.now(); content += m.content; write({ text: m.content }); }
    });
    tokens = first.tokens;
    // Thought past its budget (or ran out before answering): answer now, using the notes so far.
    if (cfg.think && !content.trim()) {
      thinkEnd = thinkEnd || Date.now();
      const notes = thinking.slice(-4000);
      const followUp = [...convo.slice(0, -1),
        { role: "user", content: `${messages.at(-1).content}\n\n[Your notes so far, for reference: ${notes}]\nGive your final answer now.` }];
      const second = await ollamaChat({ model: model.backend, messages: followUp, stream: true, think: false, keep_alive: "30m",
        options: { ...samplingFor(model, false), num_predict: cfg.answer } }, ctrl.signal, (m) => { if (m.content) { content += m.content; write({ text: m.content }); } });
      tokens += second.tokens;
    }
    write({ done: true, ms: Date.now() - t0, tokens: tokens || thinkTokens, thinkMs: cfg.think && thinking ? (thinkEnd || Date.now()) - t0 : 0 });
    // Only when the person left collection on (the chat's notice): save the exchange, with no IP or other identifiers.
    if (body.collect === true && content.trim()) saveExchange({ at: new Date().toISOString(), effort: body.effort || "medium", messages, thinking, reply: content });
  } catch (e) {
    if (!ctrl.signal.aborted) {
      const offline = /fetch failed|ECONNREFUSED|backend 404/.test(String(e?.cause?.code || e?.message || e));
      write({ error: offline ? "Lemon is offline right now. Please try again soon." : "Something went wrong. Please try again." });
    }
  }
  res.end();
}

// Chat titles. The same system line is in the training data (pipeline/gen_synthetic.py TITLE_SYSTEM), so Lemon learns this exact task.
const TITLE_SYSTEM = "Write a title for this chat in 2 to 6 words. Reply with the title only: no quotes, no full stop.";
function cleanTitle(t) {
  t = String(t || "").trim().split("\n")[0] || "";
  t = t.replace(/^(title|chat title)\s*:\s*/i, "").replace(/^(\d+[.)]|[-*•])\s+/, "").trim().replace(/^["'`*#]+|["'`*#]+$/g, "").trim();
  t = t.replace(/[.!:;,]+$/, "").trim().slice(0, 60);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

async function title(req, res) {
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: "bad request" }); }
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 2000) : "";
  if (!text) return send(res, 400, { error: "bad request" });
  const model = MODELS.find(body.model) ?? MODELS.list()[0];
  if (!model) return send(res, 503, { error: "unavailable" });
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ model: model.backend, stream: false, think: false, keep_alive: "30m",
        messages: [{ role: "system", content: TITLE_SYSTEM }, { role: "user", content: text }],
        options: { temperature: 0.3, num_predict: 24 } }),
    });
    if (!r.ok) throw new Error(`backend ${r.status}`);
    const t = cleanTitle((await r.json()).message?.content);
    const words = t.split(/\s+/).filter(Boolean).length;
    if (!t || words > 8) return send(res, 502, { error: "no title" });
    send(res, 200, { title: t });
  } catch { send(res, 503, { error: "unavailable" }); }
}

async function saveExchange(row) {
  try {
    await mkdir(COLLECT_DIR, { recursive: true });
    await appendFile(join(COLLECT_DIR, `${row.at.slice(0, 10)}.jsonl`), JSON.stringify(row) + "\n");
  } catch (e) { console.error("collect:", e?.message || e); }
}

// Health: is the model backend up, and is Lemon 1 loaded on it? Checked once a minute; the last 90 results are kept for /status.
async function probe() {
  const t = Date.now();
  try {
    const r = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(2500) });
    const tags = r.ok ? (await r.json()).models || [] : [];
    const has = (tag) => tags.some((m) => m.name === tag || m.name === `${tag}:latest`);
    if (r.ok) { installed.clear(); for (const m of ALL_MODELS) if (has(m.backend)) installed.add(m.id); }
    return { at: t, backend: r.ok, model: installed.size > 0, ms: Date.now() - t };
  } catch { return { at: t, backend: false, model: false, ms: Date.now() - t }; }
}
const HISTORY = [];
async function record() { HISTORY.push(await probe()); if (HISTORY.length > 90) HISTORY.shift(); }
record(); setInterval(record, 60_000).unref();

async function health(res) {
  const now = await probe();
  send(res, 200, { online: now.model });
}

async function status(res) {
  const now = await probe();
  send(res, 200, { now, history: HISTORY, uptimeS: Math.round((Date.now() - STARTED) / 1000), models: MODELS.list().map((m) => m.name) });
}

async function serveFile(res, path) {
  try {
    const s = await stat(path);
    if (!s.isFile()) throw new Error();
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream",
      "Cache-Control": path.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache" });
    res.end(await readFile(path));
  } catch { send(res, 404, "Not found", "text/plain"); }
}

const openai = createOpenAI({ OLLAMA, MODELS, EFFORT, samplingFor, DATA: join(HERE, "data"), readBody });

createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/v1" || path.startsWith("/v1/")) return openai.v1(req, res, path);   // OpenAI-compatible API, open CORS, key auth
  const origin = req.headers.origin;
  if (origin && ALLOWED.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (req.method === "POST" && p === "/api/chat") return chat(req, res);
  if (req.method === "POST" && p === "/api/title") return title(req, res);
  if (p === "/api/keys" || p.startsWith("/api/keys/")) return openai.keysRoute(req, res, p);
  if (req.method === "GET" && p === "/api/models") return send(res, 200, { models: MODELS.list().map(publicModel) });
  if (req.method === "GET" && p === "/api/health") return health(res);
  if (req.method === "GET" && p === "/api/status") return status(res);
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "method not allowed" });
  const route = p === "/" ? "/index.html" : p === "/chat" || p === "/chat/" ? "/chat.html" : p === "/blog" || p === "/blog/" ? "/blog.html" : p === "/login" || p === "/login/" ? "/login.html" : p === "/status" || p === "/status/" ? "/status.html" : p === "/console" || p === "/console/" ? "/console.html" : p;
  const file = normalize(join(PUBLIC, route));
  if (!file.startsWith(PUBLIC)) return send(res, 403, "Forbidden", "text/plain");
  return serveFile(res, file);
}).listen(PORT, HOST, () => console.log(`Lemon web on http://localhost:${PORT}  (backend ${OLLAMA}; models ${ALL_MODELS.map((m) => `${m.id} -> ${m.backend}`).join(", ")})`));
