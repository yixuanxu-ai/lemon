// Client for the OpenAI-compatible Lemon API, used by the dev console.
import { useSyncExternalStore } from "react"

export const PUBLIC_BASE = "https://main.tail8c8f14.ts.net:10000/v1"  // Tailscale Funnel to main; switch back to https://api.lemon.bot.nu/v1 once that domain is wired up

/** Where the console sends requests: ?api= wins, then a saved choice, then same-origin on localhost, then the public API. */
export function defaultBase(): string {
  const q = new URLSearchParams(location.search).get("api")
  if (q) return q.replace(/\/+$/, "").replace(/(\/v1)?$/, "/v1")
  const saved = localStorage.getItem("lemon.console.base")
  if (saved) return saved
  return selfHosted() ? `${location.origin}/v1` : PUBLIC_BASE
}

/** True when this page is served by the Lemon server itself (local or a private address), not by the static public site. */
export const selfHosted = () => !/(^|\.)github\.io$|(^|\.)lemon\.bot\.nu$/.test(location.hostname)

/** Keys are minted by the same server, next to /v1. */
const keysRoot = (base: string) => base.replace(/\/v1\/?$/, "")

export type Day = { date: string; requests: number; prompt_tokens: number; completion_tokens: number }
export type KeyInfo = { id: string; name: string; prefix: string; created: number; requests: number; tokens: number; last_used: number | null; daily?: Day[] }

async function errorOf(r: Response) {
  try { const j = await r.json(); return j?.error?.message || `HTTP ${r.status}` } catch { return `HTTP ${r.status}` }
}

export async function createKey(base: string, name: string): Promise<KeyInfo & { key: string }> {
  const r = await fetch(`${keysRoot(base)}/api/keys`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) })
  if (!r.ok) throw new Error(await errorOf(r))
  return r.json()
}

export async function keyInfo(base: string, key: string): Promise<KeyInfo> {
  const r = await fetch(`${keysRoot(base)}/api/keys/me`, { headers: { Authorization: `Bearer ${key}` } })
  if (!r.ok) throw new Error(await errorOf(r))
  return r.json()
}

export async function revokeKey(base: string, key: string) {
  const r = await fetch(`${keysRoot(base)}/api/keys/revoke`, { method: "POST", headers: { Authorization: `Bearer ${key}` } })
  if (!r.ok) throw new Error(await errorOf(r))
}

export async function listModels(base: string, key: string): Promise<string[]> {
  const r = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } })
  if (!r.ok) throw new Error(await errorOf(r))
  return (await r.json()).data.map((m: { id: string }) => m.id)
}

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } }
export type ApiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string }

export type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number; completion_tokens_details?: { reasoning_tokens: number } }
export type Result = { reasoning: string; content: string; toolCalls: ToolCall[]; finish: string | null; usage: Usage | null; ms: number; firstMs: number | null; raw: string[] }

/** POST /chat/completions. Streams when body.stream is true; calls onUpdate with the result so far. */
export async function complete(base: string, key: string, body: Record<string, unknown>, onUpdate: (r: Result) => void, signal: AbortSignal): Promise<Result> {
  const t0 = performance.now()
  const res: Result = { reasoning: "", content: "", toolCalls: [], finish: null, usage: null, ms: 0, firstMs: null, raw: [] }
  const r = await fetch(`${base}/chat/completions`, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(await errorOf(r))

  if (!body.stream) {
    const j = await r.json()
    const m = j.choices?.[0]?.message ?? {}
    Object.assign(res, { reasoning: m.reasoning_content ?? "", content: m.content ?? "", toolCalls: m.tool_calls ?? [], finish: j.choices?.[0]?.finish_reason ?? null,
      usage: j.usage ?? null, raw: [JSON.stringify(j, null, 2)] })
    res.ms = res.firstMs = performance.now() - t0
    onUpdate({ ...res })
    return res
  }

  const reader = r.body!.getReader(), dec = new TextDecoder()
  let buf = ""
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const ev = buf.slice(0, i); buf = buf.slice(i + 2)
      const data = ev.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("")
      if (!data) continue
      res.raw.push(`data: ${data}`)
      if (data === "[DONE]") continue
      const j = JSON.parse(data)
      if (j.error) throw new Error(j.error.message)
      if (j.usage) res.usage = j.usage
      const c = j.choices?.[0]
      if (!c) continue
      const d = c.delta ?? {}
      if (d.reasoning_content) res.reasoning += d.reasoning_content
      if (d.content) res.content += d.content
      for (const tc of d.tool_calls ?? []) {
        const at = res.toolCalls[tc.index] ??= { id: tc.id ?? "", type: "function", function: { name: "", arguments: "" } }
        if (tc.id) at.id = tc.id
        if (tc.function?.name) at.function.name += tc.function.name
        if (tc.function?.arguments) at.function.arguments += tc.function.arguments
      }
      if (c.finish_reason) res.finish = c.finish_reason
      if (res.firstMs === null && (d.reasoning_content || d.content || d.tool_calls)) res.firstMs = performance.now() - t0
      res.ms = performance.now() - t0
      onUpdate({ ...res, toolCalls: res.toolCalls.map((t) => ({ ...t, function: { ...t.function } })) })
    }
  }
  res.ms = performance.now() - t0
  onUpdate({ ...res })
  return res
}

/** Code samples for the current request. The key is never written in: they read LEMON_API_KEY. */
export function snippets(body: Record<string, unknown>): Record<"curl" | "python" | "node", string> {
  const json = JSON.stringify(body, null, 2)
  const py = (v: unknown, ind = 4): string => {
    const s = JSON.stringify(v, null, ind).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None")
    return s.split("\n").join("\n" + " ".repeat(ind))
  }
  const { model, messages, stream, ...rest } = body
  const pyArgs = [`model=${JSON.stringify(model)}`, `messages=${py(messages)}`, ...Object.entries(rest).map(([k, v]) => `${k}=${py(v)}`), ...(stream ? ["stream=True"] : [])]
  const jsArgs = JSON.stringify({ model, messages, ...rest, ...(stream ? { stream: true } : {}) }, null, 2).split("\n").join("\n  ")
  return {
    curl: `curl ${PUBLIC_BASE}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $LEMON_API_KEY" \\${stream ? "\n  -N \\" : ""}
  -d '${json.replace(/'/g, "'\\''")}'`,
    python: `from openai import OpenAI
import os

client = OpenAI(base_url="${PUBLIC_BASE}", api_key=os.environ["LEMON_API_KEY"])

${stream ? "stream" : "response"} = client.chat.completions.create(
    ${pyArgs.join(",\n    ")},
)
${stream
  ? `for chunk in stream:
    delta = chunk.choices[0].delta if chunk.choices else None
    if delta and delta.content:
        print(delta.content, end="", flush=True)`
  : `print(response.choices[0].message.content)`}`,
    node: `import OpenAI from "openai"

const client = new OpenAI({ baseURL: "${PUBLIC_BASE}", apiKey: process.env.LEMON_API_KEY })

const ${stream ? "stream" : "response"} = await client.chat.completions.create(${jsArgs})
${stream
  ? `for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "")
}`
  : `console.log(response.choices[0].message.content)`}`,
  }
}

// ------------------------------------------------------------------ local store (this browser only)
/** A key this browser holds. The full secret never leaves localStorage except as the Authorization header. */
export type SavedKey = { id: string; name: string; prefix: string; key: string; created: number; base: string }
export type LogEntry = {
  id: string; at: number; base: string; keyName: string; model: string; effort: string; stream: boolean
  status: "ok" | "error" | "stopped"; error?: string; finish: string | null; ms: number; firstMs: number | null; usage: Usage | null
  request: Record<string, unknown>; reasoning: string; content: string; toolCalls: ToolCall[]
}

type State = { keys: SavedKey[]; active: string | null; logs: LogEntry[] }
const STORE = "lemon.console.v2"
function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || "")
    return { keys: s.keys ?? [], active: s.active ?? null, logs: s.logs ?? [] }
  } catch {
    // carry over a key saved by the first version of the console
    const old = localStorage.getItem("lemon.console.key")
    const keys = old ? [{ id: "legacy", name: "Console key", prefix: old.slice(0, 7) + "…" + old.slice(-4), key: old, created: Math.floor(Date.now() / 1000), base: defaultBase() }] : []
    return { keys, active: keys[0]?.id ?? null, logs: [] }
  }
}
let state = load()
const subs = new Set<() => void>()
function set(next: Partial<State>) {
  state = { ...state, ...next }
  try { localStorage.setItem(STORE, JSON.stringify(state)) } catch { /* full: drop logs */ state.logs = state.logs.slice(0, 10); localStorage.setItem(STORE, JSON.stringify(state)) }
  subs.forEach((f) => f())
}
export const store = {
  get: () => state,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  addKey: (k: SavedKey) => set({ keys: [k, ...state.keys.filter((x) => x.id !== k.id)], active: k.id }),
  removeKey: (id: string) => { const keys = state.keys.filter((k) => k.id !== id); set({ keys, active: state.active === id ? keys[0]?.id ?? null : state.active }) },
  setActive: (id: string) => set({ active: id }),
  log: (e: LogEntry) => set({ logs: [e, ...state.logs].slice(0, 100) }),
  clearLogs: () => set({ logs: [] }),
}
export const useStore = () => useSyncExternalStore(store.subscribe, store.get)
