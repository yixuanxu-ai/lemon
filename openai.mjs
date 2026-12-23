// OpenAI-compatible API for Lemon, served at /v1 (public base URL: https://api.lemon.bot.nu/v1).
//   GET  /v1/models
//   POST /v1/chat/completions   stream or not, reasoning_effort, tools, temperature, top_p, max_tokens, stop
// Auth: "Authorization: Bearer lk-...". Keys are minted by the dev console (POST /api/keys) and stored hashed
// in data/keys.json. Reasoning comes back as `reasoning_content` (message and stream deltas), like other reasoning APIs.
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export function createOpenAI({ OLLAMA, MODELS, EFFORT, samplingFor, DATA, readBody }) {
  const KEYS_FILE = join(DATA, "keys.json");
  const SIGNUPS = (process.env.LEMON_KEY_SIGNUPS || "on") !== "off";
  const PER_MIN = Number(process.env.LEMON_RATE_PER_MIN || 30);
  const CREATED = Math.floor(Date.now() / 1000);

  // ------------------------------------------------------------------ keys
  let keys = [];                                   // {id, name, hash, prefix, created, requests, tokens, lastUsed}
  const loaded = readFile(KEYS_FILE, "utf8").then((t) => { keys = JSON.parse(t); }).catch(() => {});
  // Writes run one at a time (a chain), so two saves never race on the same .tmp file; a failed write is logged,
  // never thrown, because an unhandled rejection would take the whole server down.
  let saveTimer = null, writing = Promise.resolve();
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      writing = writing.then(async () => {
        await mkdir(DATA, { recursive: true });
        await writeFile(KEYS_FILE + ".tmp", JSON.stringify(keys, null, 1));
        await rename(KEYS_FILE + ".tmp", KEYS_FILE);
      }).catch((e) => console.error("saving keys failed:", e.message));
    }, 500);
  };
  const sha = (s) => createHash("sha256").update(s).digest("hex");
  const show = (k) => ({ id: k.id, name: k.name, prefix: k.prefix, created: k.created, requests: k.requests, tokens: k.tokens, last_used: k.lastUsed || null,
    daily: Object.entries(k.days || {}).map(([date, d]) => ({ date, requests: d.r, prompt_tokens: d.p, completion_tokens: d.c })) });

  async function keyFrom(req) {
    await loaded;
    const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || "");
    return m ? keys.find((k) => k.hash === sha(m[1])) || null : null;
  }

  const hits = new Map();                          // in memory only: key id or IP -> recent request times
  function limited(id, max, windowMs) {
    const now = Date.now(), list = (hits.get(id) || []).filter((t) => now - t < windowMs);
    list.push(now); hits.set(id, list);
    return list.length > max;
  }
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();

  // ------------------------------------------------------------------ responses
  const json = (res, code, body, extra = {}) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra }); res.end(JSON.stringify(body)); };
  const fail = (res, code, message, type = "invalid_request_error", param = null, codeName = null) =>
    json(res, code, { error: { message, type, param, code: codeName } });

  // ------------------------------------------------------------------ /api/keys (dev console)
  async function keysRoute(req, res, p) {
    await loaded;
    if (req.method === "POST" && p === "/api/keys") {
      if (!SIGNUPS) return fail(res, 403, "New API keys are turned off on this server.", "permission_error");
      if (limited("mint:" + ipOf(req), 5, 3600_000)) return fail(res, 429, "Too many new keys from here. Try again in an hour.", "rate_limit_error");
      let body = {};
      try { body = await readBody(req, 4096); } catch { /* name is optional */ }
      const key = "lk-" + randomBytes(24).toString("base64url");
      const k = { id: "key_" + randomBytes(6).toString("hex"), name: String(body.name || "Untitled key").slice(0, 60), hash: sha(key),
        prefix: key.slice(0, 7) + "…" + key.slice(-4), created: Math.floor(Date.now() / 1000), requests: 0, tokens: 0, lastUsed: 0 };
      keys.push(k); save();
      return json(res, 200, { key, ...show(k) });
    }
    const k = await keyFrom(req);
    if (!k) return fail(res, 401, "Invalid API key.", "authentication_error", null, "invalid_api_key");
    if (req.method === "GET" && p === "/api/keys/me") return json(res, 200, show(k));
    if (req.method === "POST" && p === "/api/keys/revoke") { keys = keys.filter((x) => x !== k); save(); return json(res, 200, { revoked: k.id }); }
    return fail(res, 404, "Not found.");
  }

  // ------------------------------------------------------------------ messages: OpenAI -> backend
  function toBackend(list) {
    if (!Array.isArray(list) || !list.length) throw new Error("`messages` must be a non-empty array.");
    if (list.length > 400) throw new Error("Too many messages (400 at most).");
    const names = {};                               // tool_call_id -> function name, for tool results
    const system = [], out = [];
    for (const m of list) {
      if (!m || typeof m !== "object") throw new Error("Each message must be an object.");
      let content = m.content ?? "";
      if (Array.isArray(content)) {
        if (content.some((c) => c?.type && c.type !== "text")) throw new Error("Only text content is supported.");
        content = content.map((c) => c?.text ?? "").join("");
      }
      if (typeof content !== "string") throw new Error("Message content must be a string or text parts.");
      if (m.role === "system" || m.role === "developer") { system.push(content); continue; }
      if (m.role === "user") { out.push({ role: "user", content }); continue; }
      if (m.role === "assistant") {
        const a = { role: "assistant", content };
        if (Array.isArray(m.tool_calls) && m.tool_calls.length) {
          a.tool_calls = m.tool_calls.map((c) => {
            names[c.id] = c.function?.name;
            let args = c.function?.arguments ?? {};
            if (typeof args === "string") { try { args = JSON.parse(args || "{}"); } catch { throw new Error("Tool call arguments must be valid JSON."); } }
            return { function: { name: c.function?.name, arguments: args } };
          });
        }
        out.push(a); continue;
      }
      if (m.role === "tool") { out.push({ role: "tool", content, tool_name: names[m.tool_call_id] || m.name }); continue; }
      throw new Error(`Unknown role "${m.role}".`);
    }
    return { system: system.join("\n\n"), messages: out };
  }

  function toolsToBackend(tools) {
    if (tools == null) return undefined;
    if (!Array.isArray(tools)) throw new Error("`tools` must be an array.");
    return tools.map((t) => {
      if (t?.type !== "function" || !t.function?.name) throw new Error("Only function tools are supported.");
      return { type: "function", function: { name: t.function.name, description: t.function.description || "", parameters: t.function.parameters || { type: "object", properties: {} } } };
    });
  }

  // ------------------------------------------------------------------ generation
  async function backend(body, signal, onMsg) {
    const r = await fetch(`${OLLAMA}/api/chat`, { method: "POST", signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok || !r.body) throw Object.assign(new Error(`backend ${r.status}`), { offline: true });
    const dec = new TextDecoder(), reader = r.body.getReader();
    let buf = "", prompt = 0, completion = 0, reason = "stop";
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
        if (ev.done) { prompt = ev.prompt_eval_count || 0; completion = ev.eval_count || 0; reason = ev.done_reason || "stop"; }
        if (ev.message && onMsg(ev.message) === false) { await reader.cancel(); return { prompt, completion, reason: "budget", stopped: true }; }
      }
    }
    return { prompt, completion, reason, stopped: false };
  }

  /** Runs one completion. emit({reasoning}|{content}|{tool_calls}) as it goes; resolves to finish + usage. */
  async function complete({ backendModel, effortPrompt, defaultSystem, effort, system, messages, tools, opts, maxTokens, signal }, emit) {
    const cfg = EFFORT[effort];
    const sys = [effortPrompt ? cfg.system : "", system || defaultSystem || ""].filter(Boolean).join("\n\n");
    const convo = [...(sys ? [{ role: "system", content: sys }] : []), ...messages];
    const answer = maxTokens ?? cfg.answer;
    let thinking = "", content = "", thinkTokens = 0, calls = [];
    const take = (m) => {
      if (m.thinking) { thinking += m.thinking; thinkTokens++; emit({ reasoning: m.thinking }); if (thinkTokens >= cfg.budget) return false; }
      if (m.content) { content += m.content; emit({ content: m.content }); }
      if (m.tool_calls?.length) {
        const add = m.tool_calls.map((c) => ({ id: "call_" + randomBytes(9).toString("base64url"), type: "function",
          function: { name: c.function?.name, arguments: JSON.stringify(c.function?.arguments ?? {}) } }));
        calls.push(...add); emit({ tool_calls: add, offset: calls.length - add.length });
      }
    };
    const first = await backend({ model: backendModel, messages: convo, tools, stream: true, think: cfg.think, keep_alive: "30m",
      options: { ...opts, num_predict: cfg.budget + answer } }, signal, take);
    let prompt = first.prompt, completion = first.stopped ? thinkTokens : first.completion, reason = first.reason;
    // thought past its budget (or never answered): answer now from the notes so far
    if (cfg.think && !content.trim() && !calls.length) {
      const last = messages.at(-1);
      const follow = [...convo.slice(0, -1), { ...last, content: `${last.content}\n\n[Your notes so far, for reference: ${thinking.slice(-4000)}]\nGive your final answer now.` }];
      const second = await backend({ model: backendModel, messages: follow, tools, stream: true, think: false, keep_alive: "30m",
        options: { ...opts, num_predict: answer } }, signal, (m) => { m.thinking = ""; return take(m); });
      completion += second.completion; reason = second.reason; prompt ||= second.prompt;
    }
    const finish = calls.length ? "tool_calls" : reason === "length" ? "length" : "stop";
    return { finish, content, thinking, calls,
      usage: { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion, completion_tokens_details: { reasoning_tokens: thinkTokens } } };
  }

  // ------------------------------------------------------------------ /v1
  async function v1(req, res, p) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    const k = await keyFrom(req);
    if (!k) return fail(res, 401, "Missing or invalid API key. Create one in the Lemon dev console.", "authentication_error", null, "invalid_api_key");
    if (req.method === "GET" && (p === "/v1/models" || p === "/v1/models/")) {
      return json(res, 200, { object: "list", data: MODELS.list().map((m) => ({ id: m.id, object: "model", created: CREATED, owned_by: m.owner })) });
    }
    const one = p.match(/^\/v1\/models\/([^/]+)$/);
    if (req.method === "GET" && one) {
      const m = MODELS.find(one[1]);
      return m ? json(res, 200, { id: m.id, object: "model", created: CREATED, owned_by: m.owner }) : fail(res, 404, `The model "${one[1]}" does not exist.`, "invalid_request_error", "model", "model_not_found");
    }
    if (!(req.method === "POST" && p === "/v1/chat/completions")) return fail(res, 404, `Unknown endpoint ${req.method} ${p}.`);
    if (limited("key:" + k.id, PER_MIN, 60_000)) return fail(res, 429, `Rate limit: ${PER_MIN} requests a minute per key.`, "rate_limit_error", null, "rate_limit_exceeded");

    let body;
    try { body = await readBody(req, 4 << 20); } catch { return fail(res, 400, "The request body must be JSON (4 MB at most)."); }
    const model = MODELS.find(body.model);
    const avail = MODELS.list().map((m) => `"${m.id}"`).join(" or ");
    if (!model) return fail(res, 404, `The model "${body.model}" does not exist${avail ? `. Try ${avail}` : " or isn't available right now"}.`, "invalid_request_error", "model", "model_not_found");
    const effort = body.reasoning_effort == null ? "medium" : body.reasoning_effort === "minimal" ? "low" : body.reasoning_effort;
    if (!EFFORT[effort]) return fail(res, 400, "`reasoning_effort` must be low, medium or high.", "invalid_request_error", "reasoning_effort");
    if ((body.n ?? 1) !== 1) return fail(res, 400, "Only n = 1 is supported.", "invalid_request_error", "n");
    let conv, tools;
    try { conv = toBackend(body.messages); tools = toolsToBackend(body.tools); } catch (e) { return fail(res, 400, e.message, "invalid_request_error", "messages"); }
    if (body.tool_choice === "none") tools = undefined;
    const num = (v, lo, hi) => (typeof v === "number" && v >= lo && v <= hi ? v : undefined);
    const maxTokens = num(body.max_completion_tokens ?? body.max_tokens, 1, 8192);
    // The model's recommended sampling, with anything the caller set on top.
    const base = samplingFor(model, EFFORT[effort].think);
    const opts = { ...base, temperature: num(body.temperature, 0, 2) ?? base.temperature, top_p: num(body.top_p, 0, 1) ?? base.top_p };
    if (body.stop) opts.stop = Array.isArray(body.stop) ? body.stop.slice(0, 4) : [String(body.stop)];
    if (typeof body.seed === "number") opts.seed = body.seed;

    const id = "chatcmpl-" + randomBytes(12).toString("base64url"), created = Math.floor(Date.now() / 1000);
    const ctrl = new AbortController();
    res.on("close", () => ctrl.abort());
    const job = { backendModel: model.backend, effortPrompt: !!model.effortPrompt, defaultSystem: model.systemPrompt, effort, system: conv.system, messages: conv.messages, tools, opts, maxTokens, signal: ctrl.signal };
    const count = (u) => {
      k.requests++; k.tokens += u.total_tokens; k.lastUsed = Math.floor(Date.now() / 1000);
      const day = new Date().toISOString().slice(0, 10), days = (k.days ||= {}), d = (days[day] ||= { r: 0, p: 0, c: 0 });
      d.r++; d.p += u.prompt_tokens; d.c += u.completion_tokens;
      for (const old of Object.keys(days).sort().slice(0, -90)) delete days[old];          // keep 90 days
      save();
    };

    if (!body.stream) {
      try {
        const r = await complete(job, () => {});
        count(r.usage);
        const message = { role: "assistant", content: r.calls.length && !r.content ? null : r.content };
        if (r.thinking) message.reasoning_content = r.thinking;
        if (r.calls.length) message.tool_calls = r.calls;
        return json(res, 200, { id, object: "chat.completion", created, model: model.id, choices: [{ index: 0, message, finish_reason: r.finish }], usage: r.usage });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        return fail(res, 503, e.offline || /fetch failed|ECONNREFUSED/.test(String(e?.cause?.code || e?.message)) ? "Lemon is unavailable right now. Try again soon." : "The model failed to answer. Try again.", "server_error", null, "unavailable");
      }
    }

    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    const chunk = (delta, finish = null, extra = {}) => res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model: model.id, choices: [{ index: 0, delta, finish_reason: finish }], ...extra })}\n\n`);
    chunk({ role: "assistant", content: "" });
    try {
      const r = await complete(job, (e) => {
        if (e.reasoning) chunk({ reasoning_content: e.reasoning });
        else if (e.content) chunk({ content: e.content });
        else if (e.tool_calls) chunk({ tool_calls: e.tool_calls.map((c, i) => ({ index: e.offset + i, ...c })) });
      });
      count(r.usage);
      chunk({}, r.finish);
      if (body.stream_options?.include_usage) res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model: model.id, choices: [], usage: r.usage })}\n\n`);
      res.write("data: [DONE]\n\n");
    } catch {
      if (!ctrl.signal.aborted) res.write(`data: ${JSON.stringify({ error: { message: "Lemon is unavailable right now. Try again soon.", type: "server_error", code: "unavailable" } })}\n\n`);
    }
    res.end();
  }

  return { v1, keysRoute };
}
