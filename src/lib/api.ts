// Chat API client. Same origin when served by server.mjs (or the Vite dev proxy);
// on GitHub Pages the API base comes from config.json, or ?api=... for testing.
export type Role = "user" | "assistant"
export type Model = { id: string; name: string; blurb: string }
export type Effort = "low" | "medium" | "high"
export type Msg = { role: Role; content: string; model?: string; effort?: Effort; think?: string; error?: string; ms?: number; tokens?: number; thinkMs?: number }

export const DEFAULT_MODELS: Model[] = [{ id: "lemon-1", name: "Lemon 1", blurb: "Our flagship model for chat, code and tools" }]

export const EFFORTS: { id: Effort; name: string; blurb: string }[] = [
  { id: "low", name: "Low", blurb: "Answers right away" },
  { id: "medium", name: "Medium", blurb: "Thinks briefly first" },
  { id: "high", name: "High", blurb: "Thinks deeply on hard problems" },
]

let base: string | null = null

export async function apiBase(): Promise<string> {
  if (base !== null) return base
  const q = new URLSearchParams(location.search).get("api")
  if (q) return (base = q.replace(/\/+$/, ""))
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return (base = "")
  try {
    const c = await (await fetch("config.json", { cache: "no-store" })).json()
    base = String(c.api_base || "").replace(/\/+$/, "")
  } catch {
    base = ""
  }
  return base
}

export async function fetchModels(): Promise<Model[]> {
  try {
    const r = await fetch(`${await apiBase()}/api/models`)
    const d = await r.json()
    return d.models?.length ? d.models : DEFAULT_MODELS
  } catch {
    return DEFAULT_MODELS
  }
}

export async function fetchOnline(): Promise<boolean> {
  try {
    const r = await fetch(`${await apiBase()}/api/health`, { cache: "no-store" })
    return Boolean((await r.json()).online)
  } catch {
    return false
  }
}

type Event = { think?: string; text?: string; error?: string; done?: boolean; ms?: number; tokens?: number; thinkMs?: number }

/** Stream one reply; calls onEvent for every server event. */
export async function streamChat(model: string, effort: Effort, messages: { role: Role; content: string }[], onEvent: (e: Event) => void, signal: AbortSignal) {
  const r = await fetch(`${await apiBase()}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, effort, messages, collect: localStorage.getItem("lemon.consent") === "allow" }),
    signal,
  })
  if (!r.ok || !r.body) throw new Error(`http ${r.status}`)
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let buf = ""
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (line) onEvent(JSON.parse(line))
    }
  }
}

export type Probe = { at: number; backend: boolean; model: boolean; ms: number }
export type Status = { now: Probe; history: Probe[]; uptimeS: number; models: string[] }

export async function fetchStatus(): Promise<Status | null> {
  try {
    const r = await fetch(`${await apiBase()}/api/status`, { cache: "no-store" })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

/** Ask Lemon to name a chat from its first message. null if it can't (the chat keeps its first words as the name). */
export async function fetchTitle(text: string): Promise<string | null> {
  try {
    const r = await fetch(`${await apiBase()}/api/title`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
    })
    return r.ok ? ((await r.json()).title as string) || null : null
  } catch {
    return null
  }
}
