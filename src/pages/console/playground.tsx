import { useEffect, useMemo, useRef, useState } from "react"
import { Code2, Plus, RotateCcw, Square, X } from "lucide-react"

import { EffortMark } from "@/components/brand"
import { StreamingProse } from "@/components/motion"
import { complete, listModels, snippets, store, type Result, type SavedKey, type ToolCall } from "@/lib/console"
import type { Effort } from "@/lib/api"
import { cn } from "@/lib/utils"
import { CopyButton, Empty, field, Label, RED, Tabs } from "./ui"

/* Playground: settings on the left, the conversation in the middle, the response (or code) on the right. */

type Row = { id: number; role: "user" | "assistant" | "tool"; content: string; tool_calls?: ToolCall[]; tool_call_id?: string }
let nid = 1

const EXAMPLE_TOOLS = JSON.stringify([{
  type: "function",
  function: { name: "get_weather", description: "Current weather for a city", parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] } },
}], null, 2)

export type Seed = { body: Record<string, unknown>; n: number }

export default function Playground({ base, apiKey, seed, go }: { base: string; apiKey: SavedKey | null; seed: Seed | null; go: (s: string) => void }) {
  const [models, setModels] = useState<string[]>(["lemon-1"])
  const [model, setModel] = useState("lemon-1")
  const [effort, setEffort] = useState<Effort>("medium")
  const [temperature, setTemperature] = useState<number | null>(null)   // null: the model's recommended value
  const [topP, setTopP] = useState<number | null>(null)
  const [maxTokens, setMaxTokens] = useState("")
  const [stop, setStop] = useState("")
  const [stream, setStream] = useState(true)
  const [useTools, setUseTools] = useState(false)
  const [tools, setTools] = useState(EXAMPLE_TOOLS)
  const [system, setSystem] = useState("")
  const [rows, setRows] = useState<Row[]>([{ id: nid++, role: "user", content: "" }])

  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState("")
  const [running, setRunning] = useState<AbortController | null>(null)
  const [tab, setTab] = useState<"response" | "raw" | "code">("response")
  const [lang, setLang] = useState<"python" | "node" | "curl">("python")
  const [showThought, setShowThought] = useState(false)
  const lastUser = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!apiKey) return
    listModels(base, apiKey.key).then((m) => { if (m.length) { setModels(m); if (!m.includes(model)) setModel(m[0]) } }).catch(() => {})
  }, [base, apiKey?.id])

  // A request opened from Logs: load it into the editor.
  useEffect(() => {
    if (!seed) return
    const b = seed.body as Record<string, any>
    if (typeof b.model === "string") setModel(b.model)
    if (["low", "medium", "high"].includes(b.reasoning_effort)) setEffort(b.reasoning_effort)
    setTemperature(typeof b.temperature === "number" ? b.temperature : null)
    setTopP(typeof b.top_p === "number" ? b.top_p : null)
    setMaxTokens(b.max_tokens ? String(b.max_tokens) : "")
    setStop(Array.isArray(b.stop) ? b.stop.join(", ") : "")
    setStream(!!b.stream)
    setUseTools(Array.isArray(b.tools)); if (Array.isArray(b.tools)) setTools(JSON.stringify(b.tools, null, 2))
    const msgs: any[] = Array.isArray(b.messages) ? b.messages : []
    setSystem(msgs.filter((m) => m.role === "system").map((m) => m.content).join("\n\n"))
    const r = msgs.filter((m) => m.role !== "system").map((m) => ({ id: nid++, role: m.role, content: m.content ?? "", tool_calls: m.tool_calls, tool_call_id: m.tool_call_id }))
    setRows(r.length ? r : [{ id: nid++, role: "user", content: "" }])
    setResult(null); setError("")
  }, [seed?.n])

  const toolsParsed = useMemo(() => { try { return { ok: true, v: JSON.parse(tools) } } catch { return { ok: false, v: null } } }, [tools])

  const body = useMemo(() => {
    const messages = [
      ...(system.trim() ? [{ role: "system", content: system }] : []),
      ...rows.map((r) => r.role === "tool" ? { role: "tool", tool_call_id: r.tool_call_id, content: r.content }
        : r.role === "assistant" && r.tool_calls ? { role: "assistant", content: r.content || null, tool_calls: r.tool_calls }
        : { role: r.role, content: r.content }),
    ]
    const b: Record<string, unknown> = { model, messages, reasoning_effort: effort }
    if (temperature != null) b.temperature = temperature
    if (topP != null) b.top_p = topP
    if (maxTokens && Number(maxTokens) > 0) b.max_tokens = Number(maxTokens)
    const stops = stop.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 4)
    if (stops.length) b.stop = stops
    if (useTools && toolsParsed.ok) b.tools = toolsParsed.v
    if (stream) { b.stream = true; b.stream_options = { include_usage: true } }
    return b
  }, [model, effort, temperature, topP, maxTokens, stop, stream, useTools, toolsParsed, system, rows])

  const code = useMemo(() => snippets(body), [body])
  const canRun = !!apiKey && rows.some((r) => r.content.trim()) && (!useTools || toolsParsed.ok)

  async function run() {
    if (running) { running.abort(); return }
    if (!canRun || !apiKey) return
    const ctrl = new AbortController()
    setRunning(ctrl); setError(""); setResult(null); setTab("response"); setShowThought(false)
    let final: Result | null = null, err = ""
    try { final = await complete(base, apiKey.key, body, (r) => { final = r; setResult(r) }, ctrl.signal) }
    catch (e) {
      if (!ctrl.signal.aborted) { err = (e as Error).message === "Failed to fetch" ? `Can't reach ${base}.` : (e as Error).message; setError(err) }
    }
    const f = final as Result | null
    store.log({
      id: crypto.randomUUID(), at: Date.now(), base, keyName: apiKey.name, model, effort, stream,
      status: err ? "error" : ctrl.signal.aborted ? "stopped" : "ok", error: err || undefined,
      finish: f?.finish ?? null, ms: f?.ms ?? 0, firstMs: f?.firstMs ?? null, usage: f?.usage ?? null,
      request: body, reasoning: f?.reasoning ?? "", content: f?.content ?? "", toolCalls: f?.toolCalls ?? [],
    })
    setRunning(null)
  }

  /** Put the reply into the conversation, with an empty tool result per tool call, ready to fill in. */
  function keep() {
    if (!result) return
    const add: Row[] = [{ id: nid++, role: "assistant", content: result.content, tool_calls: result.toolCalls.length ? result.toolCalls : undefined }]
    if (result.toolCalls.length) for (const c of result.toolCalls) add.push({ id: nid++, role: "tool", content: "", tool_call_id: c.id })
    else add.push({ id: nid++, role: "user", content: "" })
    setRows((r) => [...r, ...add]); setResult(null)
    setTimeout(() => lastUser.current?.focus(), 50)
  }

  function reset() {
    running?.abort()
    setRows([{ id: nid++, role: "user", content: "" }]); setSystem(""); setResult(null); setError("")
  }

  const update = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const live = !!running

  return (
    <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]"
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run() } }}>
      {/* settings */}
      <aside className="flex min-h-0 flex-col gap-5 overflow-y-auto border-b border-line px-5 py-5 md:border-r md:border-b-0">
        <div>
          <Label htmlFor="pg-model">Model</Label>
          <select id="pg-model" className={cn(field, "h-9")} value={model} onChange={(e) => setModel(e.target.value)}>
            {models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <Label hint={<code className="font-mono text-[11px]">reasoning_effort</code>}>Effort</Label>
          <div className="grid grid-cols-3 shadow-[0_0_0_1px_var(--line)]">
            {(["low", "medium", "high"] as Effort[]).map((e) => (
              <button key={e} onClick={() => setEffort(e)} aria-pressed={effort === e}
                className={cn("flex h-9 items-center justify-center gap-1 text-[12.5px] capitalize transition-colors", effort === e ? "bg-ink font-medium text-paper" : "text-dim hover:bg-secondary hover:text-ink")}>
                <EffortMark level={e} scale={1} key={effort === e ? e + "on" : e} build={effort === e} className={effort === e ? "now" : undefined} />{e}
              </button>
            ))}
          </div>
        </div>
        <Slider label="Temperature" value={temperature} set={setTemperature} min={0} max={2} step={0.1} fallback={0.7} />
        <Slider label="Top P" value={topP} set={setTopP} min={0} max={1} step={0.05} fallback={0.9} />
        <div>
          <Label htmlFor="pg-max" hint="optional">Max tokens</Label>
          <input id="pg-max" className={cn(field, "h-9")} inputMode="numeric" placeholder="Model default" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div>
          <Label htmlFor="pg-stop" hint="comma separated">Stop</Label>
          <input id="pg-stop" className={cn(field, "h-9 font-mono text-[12px]")} placeholder="e.g. ###" value={stop} onChange={(e) => setStop(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] select-none">
          <input type="checkbox" checked={stream} onChange={(e) => setStream(e.target.checked)} className="size-4 accent-[#15130e]" /> Stream
        </label>
        <div>
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] select-none">
            <input type="checkbox" checked={useTools} onChange={(e) => setUseTools(e.target.checked)} className="size-4 accent-[#15130e]" /> Tools
          </label>
          {useTools && (
            <textarea spellCheck={false} value={tools} onChange={(e) => setTools(e.target.value)} rows={12} aria-label="Tools JSON"
              className={cn(field, "mt-2.5 py-2 font-mono text-[11.5px] leading-5", !toolsParsed.ok && "shadow-[0_0_0_2px_#c2412d]")} />
          )}
          {useTools && !toolsParsed.ok && <p className="mt-1 text-[12px]" style={{ color: RED }}>Not valid JSON.</p>}
        </div>
      </aside>

      {/* conversation */}
      <section className="flex min-h-0 flex-col border-b border-line xl:border-r xl:border-b-0">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-5">
            <Label htmlFor="pg-system">System</Label>
            <textarea id="pg-system" rows={2} className={cn(field, "resize-y py-2 leading-6")} placeholder="Optional instructions for the model" value={system} onChange={(e) => setSystem(e.target.value)} />
          </div>
          <ol className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <li key={r.id} className="chat-row group">
                <div className="mb-1.5 flex items-center justify-between">
                  {r.role === "tool"
                    ? <span className="text-[12px] font-medium tracking-[0.02em] text-dim uppercase">Tool result <code className="font-mono normal-case tracking-normal">{r.tool_call_id}</code></span>
                    : <button className="text-[12px] font-medium tracking-[0.02em] text-dim uppercase hover:text-ink" title="Switch role"
                        onClick={() => update(r.id, { role: r.role === "user" ? "assistant" : "user", tool_calls: undefined })}>{r.role} ⇄</button>}
                  {rows.length > 1 && <button aria-label="Remove message" className="icon-btn text-dim opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-ink" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><X className="size-4" /></button>}
                </div>
                {r.tool_calls?.map((c) => (
                  <pre key={c.id} className="mb-2 overflow-x-auto bg-secondary px-3 py-2 font-mono text-[12px]">{c.function.name}({c.function.arguments})</pre>
                ))}
                <textarea ref={i === rows.length - 1 ? lastUser : undefined} rows={r.role === "user" ? 3 : 2} value={r.content} onChange={(e) => update(r.id, { content: e.target.value })}
                  placeholder={r.role === "user" ? "Write a message" : r.role === "tool" ? "What the tool returned, e.g. {\"temp_c\": 18}" : "Assistant reply"}
                  className={cn(field, "resize-y py-2 leading-6", r.role === "tool" && "font-mono text-[13px]")} />
              </li>
            ))}
          </ol>
          <button className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink"
            onClick={() => setRows((r) => [...r, { id: nid++, role: r.at(-1)?.role === "user" ? "assistant" : "user", content: "" }])}><Plus className="size-4" /> Add message</button>
        </div>
        <div className="flex items-center gap-3 border-t border-line px-6 py-3">
          <button className="inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink" onClick={reset}><RotateCcw className="size-3.5" /> Clear</button>
          <button className="inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink xl:hidden" onClick={() => setTab("code")}><Code2 className="size-3.5" /> Code</button>
          {!apiKey && <button className="text-[13px] text-dim underline hover:text-ink" onClick={() => go("keys")}>Create an API key to run</button>}
          <button className={cn("ml-auto !h-9", running ? "btn-line" : "btn-ink")} disabled={!running && !canRun} onClick={run}>
            {running ? <><Square className="size-3 fill-current" /> Stop</> : <>Run <kbd className="font-mono text-[11px] opacity-60">⌘↵</kbd></>}
          </button>
        </div>
      </section>

      {/* response */}
      <section className="flex min-h-[420px] flex-col md:col-span-2 xl:col-span-1 xl:min-h-0">
        <div className="flex items-center border-b border-line pr-4">
          <Tabs value={tab} onChange={setTab} items={[["response", "Response"], ["raw", "Raw"], ["code", "Code"]]} className="w-[300px]" />
          {tab === "code" && <CopyButton text={code[lang]} className="ml-auto" />}
          {tab === "raw" && result?.raw.length ? <CopyButton text={result.raw.join("\n\n")} className="ml-auto" /> : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
          {tab === "response" && (
            <>
              {error && <p data-reveal="wipe" data-shown className="px-4 py-3 text-[14px] text-paper" style={{ background: RED }}>{error}</p>}
              {!error && !result && !live && <Empty title="No response yet">Write a message and press Run, or ⌘↵.</Empty>}
              {!error && live && !result?.reasoning && !result?.content && !result?.toolCalls.length && <p className="pulse text-[14px] text-dim">Waiting for the first token…</p>}
              {result?.reasoning && (
                <div className="mb-4">
                  <button className="text-[13px] text-dim hover:text-ink" onClick={() => setShowThought((v) => !v)}>
                    {live && !result.content ? "Thinking…" : "Reasoning"} · {result.reasoning.length.toLocaleString()} chars {showThought ? "▾" : "▸"}
                  </button>
                  {(showThought || (live && !result.content)) && (
                    <p className="mt-2 max-h-56 overflow-y-auto border-l-2 border-line pl-3 text-[13px] leading-6 whitespace-pre-wrap text-dim">{result.reasoning}</p>
                  )}
                </div>
              )}
              {result?.content && <StreamingProse text={result.content} live={live} className="prose-lemon text-[15px] leading-7 [overflow-wrap:anywhere]" />}
              {result?.toolCalls.map((c, i) => (
                <div key={i} className="mt-3 bg-secondary px-3 py-2.5">
                  <div className="text-[12px] text-dim">Tool call · <code className="font-mono">{c.id}</code></div>
                  <code className="mt-1 block font-mono text-[13px] break-all">{c.function.name}({c.function.arguments})</code>
                </div>
              ))}
              {result && !live && (
                <div className="mt-auto pt-6">
                  <dl className="grid grid-cols-2 gap-px bg-line text-[13px] sm:grid-cols-4">
                    <Stat k="Finish" v={result.finish ?? "—"} />
                    <Stat k="Tokens in → out" v={result.usage ? `${result.usage.prompt_tokens} → ${result.usage.completion_tokens}` : "—"}
                      sub={result.usage?.completion_tokens_details?.reasoning_tokens ? `${result.usage.completion_tokens_details.reasoning_tokens} reasoning` : undefined} />
                    <Stat k="Latency" v={`${(result.ms / 1000).toFixed(2)}s`} />
                    <Stat k="First token" v={result.firstMs != null && stream ? `${(result.firstMs / 1000).toFixed(2)}s` : "—"} />
                  </dl>
                  <button className="mt-3 text-[13px] font-medium hover:underline" onClick={keep}>{result.toolCalls.length ? "Answer the tool call" : "Add to conversation"} →</button>
                </div>
              )}
            </>
          )}
          {tab === "raw" && (
            result?.raw.length
              ? <pre className="font-mono text-[12px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">{result.raw.join(stream ? "\n\n" : "")}</pre>
              : <Empty title="Nothing yet">The raw response body shows here after a run.</Empty>
          )}
          {tab === "code" && (
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex gap-1">
                {(["python", "node", "curl"] as const).map((l) => (
                  <button key={l} onClick={() => setLang(l)} className={cn("h-7 px-2.5 text-[12px] font-medium", lang === l ? "bg-ink text-paper" : "text-dim hover:bg-secondary hover:text-ink")}>{l === "node" ? "Node" : l === "python" ? "Python" : "curl"}</button>
                ))}
              </div>
              <pre className="overflow-x-auto bg-ink px-4 py-4 font-mono text-[12px] leading-[1.6] text-paper">{code[lang]}</pre>
              <p className="text-[12px] leading-5 text-dim">
                {lang === "python" ? <>pip install openai · </> : lang === "node" ? <>npm install openai · </> : null}
                Set <code className="font-mono">LEMON_API_KEY</code> to your key.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

/** A slider that starts on "Auto" (the model's recommended value, not sent) until it's moved. */
function Slider({ label, value, set, min, max, step, fallback }: { label: string; value: number | null; set: (n: number | null) => void; min: number; max: number; step: number; fallback: number }) {
  return (
    <div>
      <Label hint={value == null
        ? <span className="text-[12px] text-dim">Auto</span>
        : <span className="flex items-center gap-2"><span className="font-mono text-[12px] text-ink">{value.toFixed(step < 0.1 ? 2 : 1)}</span><button className="text-[11px] text-dim underline hover:text-ink" onClick={() => set(null)}>auto</button></span>}>{label}</Label>
      <input type="range" min={min} max={max} step={step} value={value ?? fallback} onChange={(e) => set(Number(e.target.value))}
        className={cn("w-full accent-[#15130e]", value == null && "opacity-40")} aria-label={label} />
    </div>
  )
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="bg-background px-3 py-2">
      <dt className="text-[11px] tracking-[0.02em] whitespace-nowrap text-dim uppercase">{k}</dt>
      <dd className="mt-0.5 font-mono text-[12.5px]">{v}{sub && <span className="block text-[11px] text-dim">{sub}</span>}</dd>
    </div>
  )
}
