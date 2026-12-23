// Lemon chat: local history, streaming replies, model picker inside the composer.
const $ = (s) => document.querySelector(s);
const thread = $("#thread"), empty = $("#empty"), form = $("#composer"), input = $("#input"), sendBtn = $("#send");
const modelBtn = $("#model"), modelList = $("#model-list"), modelName = $("#model-name"), swatch = modelBtn.querySelector(".swatch");
const KEY = "lemon.chats.v1";
// API base: same origin when served by server.mjs; on GitHub Pages it comes from config.json (or ?api=...).
let API = "";
async function initApi() {
  const q = new URLSearchParams(location.search).get("api");
  if (q) { API = q.replace(/\/+$/, ""); return; }
  try { const c = await (await fetch("config.json", { cache: "no-store" })).json(); API = (c.api_base || "").replace(/\/+$/, ""); } catch { API = ""; }
  if (["localhost", "127.0.0.1"].includes(location.hostname)) API = "";
}

let models = [{ id: "lemon-1", name: "Lemon 1", blurb: "Fast answers" }, { id: "lemon-1-think", name: "Lemon 1 Think", blurb: "Thinks before it answers" }];
let chats = load(), current = null, busy = null;
let model = new URLSearchParams(location.search).get("model") || localStorage.getItem("lemon.model") || "lemon-1";

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save() { localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 60))); }
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// ---------------------------------------------------------------- markdown (escape first, then a small safe subset)
function esc(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
function inline(s) {
  return s.replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
function md(src) {
  const parts = src.split(/```/);
  let html = "";
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const nl = part.indexOf("\n");
      const code = nl >= 0 ? part.slice(nl + 1) : part;
      html += `<pre><button class="copy" type="button">COPY</button><code>${esc(code.replace(/\n$/, ""))}</code></pre>`;
      return;
    }
    const lines = esc(part).split("\n");
    let list = null, para = [];
    const flushP = () => { if (para.length) { html += `<p>${inline(para.join("<br>"))}</p>`; para = []; } };
    const flushL = () => { if (list) { html += `<${list.t}>${list.items.map((x) => `<li>${inline(x)}</li>`).join("")}</${list.t}>`; list = null; } };
    for (const line of lines) {
      const ul = line.match(/^\s*[-*•]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/), h = line.match(/^#{1,4}\s+(.*)/);
      if (ul || ol) { flushP(); const t = ul ? "ul" : "ol"; if (!list || list.t !== t) { flushL(); list = { t, items: [] }; } list.items.push((ul || ol)[1]); }
      else if (h) { flushP(); flushL(); html += `<h4>${inline(h[1])}</h4>`; }
      else if (!line.trim()) { flushP(); flushL(); }
      else { flushL(); para.push(line); }
    }
    flushP(); flushL();
  });
  return html;
}
thread.addEventListener("click", (e) => {
  const b = e.target.closest(".copy");
  if (!b) return;
  navigator.clipboard.writeText(b.nextElementSibling.textContent).then(() => { b.textContent = "COPIED"; setTimeout(() => (b.textContent = "COPY"), 1400); });
});

// ---------------------------------------------------------------- rendering
function bubbleUser(text) {
  const el = document.createElement("div");
  el.className = "msg user";
  el.innerHTML = `<div class="bubble"></div>`;
  el.firstChild.textContent = text;
  thread.appendChild(el);
}
function bubbleBot(m) {
  const el = document.createElement("div");
  el.className = "msg bot";
  el.innerHTML = `<div class="av" aria-hidden="true"></div><div class="body"><div class="who"></div><div class="slot"></div><div class="bubble"></div></div>`;
  el.querySelector(".who").textContent = (models.find((x) => x.id === m.model) || models[0]).name;
  thread.appendChild(el);
  const view = { el, bubble: el.querySelector(".bubble"), slot: el.querySelector(".slot"), think: null };
  paint(view, m);
  return view;
}
function paint(v, m) {
  if (m.think) {
    if (!v.think) {
      v.think = document.createElement("details");
      v.think.className = "think";
      v.think.innerHTML = `<summary></summary><div class="t"></div>`;
      v.slot.appendChild(v.think);
    }
    v.think.querySelector("summary").textContent = m.content ? "Squeezed thoughts" : "Squeezing thoughts…";
    v.think.querySelector(".t").textContent = m.think;
  }
  v.bubble.classList.toggle("err", !!m.error);
  if (m.error) v.bubble.textContent = m.error;
  else if (m.content) v.bubble.innerHTML = md(m.content);
  else v.bubble.innerHTML = `<span class="squeeze" aria-label="Lemon is thinking"><i></i><i></i><i></i></span>`;
  v.bubble.parentElement.querySelector(".meta")?.remove();
  if (m.ms && !m.error) {
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${m.tokens || 0} tokens · ${(m.ms / 1000).toFixed(1)}s`;
    v.bubble.after(meta);
  }
}
const nearBottom = () => thread.scrollHeight - thread.scrollTop - thread.clientHeight < 140;
const toBottom = () => { thread.scrollTop = thread.scrollHeight; };

function renderThread() {
  thread.querySelectorAll(".msg").forEach((n) => n.remove());
  empty.hidden = !!(current && current.messages.length);
  if (current) for (const m of current.messages) (m.role === "user" ? bubbleUser(m.content) : bubbleBot(m));
  $("#crumb").textContent = `LMN-01 / ${current?.title || "New chat"}`;
  toBottom();
}
function renderHistory() {
  const ul = $("#history");
  ul.innerHTML = "";
  for (const c of chats) {
    const li = document.createElement("li");
    li.className = c === current ? "on" : "";
    li.innerHTML = `<button class="open" type="button"></button><button class="del" type="button" aria-label="Delete chat">✕</button>`;
    li.querySelector(".open").textContent = c.title;
    li.querySelector(".open").onclick = () => { if (busy) return; current = c; renderThread(); renderHistory(); closeSide(); };
    li.querySelector(".del").onclick = () => {
      if (busy && c === current) return;
      chats = chats.filter((x) => x !== c); save();
      if (c === current) { current = null; renderThread(); }
      renderHistory();
    };
    ul.appendChild(li);
  }
}

// ---------------------------------------------------------------- model picker
function setModel(id) {
  const m = models.find((x) => x.id === id) || models[0];
  model = m.id; localStorage.setItem("lemon.model", model);
  modelName.textContent = m.name;
  swatch.classList.toggle("think", m.id.includes("think"));
  modelList.querySelectorAll("li").forEach((li) => li.setAttribute("aria-selected", String(li.dataset.id === model)));
}
function buildList() {
  modelList.innerHTML = "";
  for (const m of models) {
    const li = document.createElement("li");
    li.role = "option"; li.dataset.id = m.id; li.tabIndex = -1;
    li.innerHTML = `<span class="swatch${m.id.includes("think") ? " think" : ""}" aria-hidden="true"></span><span><b></b><small></small></span>`;
    li.querySelector("b").textContent = m.name; li.querySelector("small").textContent = m.blurb;
    li.onclick = () => { setModel(m.id); toggleList(false); input.focus(); };
    modelList.appendChild(li);
  }
  setModel(model);
}
function toggleList(open) {
  modelList.hidden = !open;
  modelBtn.setAttribute("aria-expanded", String(open));
  if (open) (modelList.querySelector('[aria-selected="true"]') || modelList.firstChild)?.focus();
}
modelBtn.onclick = () => toggleList(modelList.hidden);
modelList.addEventListener("keydown", (e) => {
  const items = [...modelList.children], i = items.indexOf(document.activeElement);
  if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.activeElement.click(); }
  if (e.key === "Escape") { toggleList(false); modelBtn.focus(); }
});
document.addEventListener("click", (e) => { if (!e.target.closest(".picker")) toggleList(false); });

// ---------------------------------------------------------------- sending
function grow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 220) + "px"; updateSend(); }
function updateSend() {
  sendBtn.classList.toggle("stop", !!busy);
  sendBtn.setAttribute("aria-label", busy ? "Stop" : "Send");
  sendBtn.disabled = !busy && !input.value.trim();
}
input.addEventListener("input", grow);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
});
$("#chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { input.value = b.textContent; grow(); form.requestSubmit(); } });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) { busy.abort(); return; }
  const text = input.value.trim();
  if (!text) return;
  input.value = ""; grow();
  if (!current) {
    current = { id: uid(), title: text.slice(0, 48), messages: [] };
    chats.unshift(current);
  } else {
    chats = [current, ...chats.filter((c) => c !== current)];
  }
  current.messages.push({ role: "user", content: text });
  const reply = { role: "assistant", model, content: "", think: "" };
  current.messages.push(reply);
  save(); renderHistory();
  empty.hidden = true; $("#crumb").textContent = `LMN-01 / ${current.title}`;
  bubbleUser(text);
  const view = bubbleBot(reply);
  toBottom();

  const history = current.messages.slice(0, -1).filter((m) => !m.error && (m.role === "user" || m.content)).map(({ role, content }) => ({ role, content }));
  busy = new AbortController(); updateSend();
  try {
    const r = await fetch(`${API}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, signal: busy.signal,
      body: JSON.stringify({ model, messages: history }) });
    if (!r.ok || !r.body) throw new Error("http");
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const ev = JSON.parse(line);
        if (ev.think) reply.think += ev.think;
        if (ev.text) reply.content += ev.text;
        if (ev.error) reply.error = ev.error;
        if (ev.done) { reply.ms = ev.ms; reply.tokens = ev.tokens; }
        const stick = nearBottom();
        paint(view, reply);
        if (stick) toBottom();
      }
    }
  } catch (err) {
    if (err.name !== "AbortError") reply.error = "Couldn't reach Lemon. Is the server running?";
  } finally {
    if (!reply.content && !reply.error) reply.error = busy?.signal.aborted ? "Stopped." : "No answer came back.";
    paint(view, reply);
    busy = null; updateSend(); save();
    input.focus();
  }
});

// ---------------------------------------------------------------- sidebar, new chat, status
const side = $("#side"), menu = $("#menu");
function closeSide() { side.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); }
menu.onclick = () => { const o = !side.classList.contains("open"); side.classList.toggle("open", o); menu.setAttribute("aria-expanded", String(o)); };
$("#new").onclick = () => { if (busy) return; current = null; renderThread(); renderHistory(); closeSide(); input.focus(); };

async function status() {
  const el = $("#status");
  try {
    const r = await (await fetch(`${API}/api/health`, { cache: "no-store" })).json();
    el.className = `status mono ${r.online ? "up" : "down"}`;
    el.querySelector(".txt").textContent = r.online ? "Kitchen open" : "Kitchen closed";
  } catch { el.className = "status mono down"; el.querySelector(".txt").textContent = "Kitchen closed"; }
}

buildList(); renderThread(); renderHistory(); grow();
initApi().then(() => {
  fetch(`${API}/api/models`).then((r) => r.json()).then((d) => { if (d.models?.length) models = d.models; buildList(); }).catch(() => {});
  status(); setInterval(status, 30000);
});
input.focus();
