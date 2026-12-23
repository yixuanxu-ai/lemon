import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, Plus, Square, X } from "lucide-react"

import { EffortMark } from "@/components/brand"
import { StreamingProse, Words } from "@/components/motion"
import { PAD, SiteFooter, SiteHeader } from "@/components/site"
import { complete, createKey, defaultBase, keyInfo, listModels, PUBLIC_BASE, revokeKey, snippets, type KeyInfo, type Result, type ToolCall } from "@/lib/console"
import type { Effort } from "@/lib/api"
import { cn } from "@/lib/utils"

/* The dev console: an API key, a request builder and the streamed response for the OpenAI-compatible Lemon API. */

type Row = { id: number; role: "user" | "assistant" | "tool"; content: string; tool_calls?: ToolCall[]; tool_call_id?: string }
let nid = 1

const EXAMPLE_TOOLS = JSON.stringify([{
  type: "function",
  function: { name: "get_weather", description: "Current weather for a city", parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] } },
}], null, 2)

const KEY_STORE = "lemon.console.key"

function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className={cn("icon-btn inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink", className)}
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400) }}>
      <span key={String(done)} className="icon-swap inline-flex">{done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}</span>
      {done ? "Copied" : label}
    </button>
  )
}

function Label({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return <div className="mb-2 flex items-baseline justify-between text-[13px] text-dim"><span>{children}</span>{hint}</div>
}

const field = "w-full bg-panel px-3 text-[15px] outline-none shadow-[0_0_0_1px_var(--ink)] transition-shadow duration-200 focus:shadow-[0_0_0_2px_var(--ink)] placeholder:text-[#b3ad9c]"

function Tabs<T extends string>({ value, items, onChange }: { value: T; items: [T, string][]; onChange: (v: T) => void }) {
  const i = items.findIndex(([v]) => v === value)
  return (
    <div className="relative flex border-b border-line" role="tablist">
      {items.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}
          className={cn("h-11 flex-1 text-[14px] font-medium transition-colors", v === value ? "text-ink" : "text-dim hover:text-ink")}>{l}</button>
      ))}
      <span aria-hidden className="tab-bar" style={{ width: `${100 / items.length}%`, transform: `translateX(${i * 100}%)` }} />
    </div>
  )
}

/** API key: create one (shown once), or paste one. Kept in this browser only. */
function KeyPanel({ base, apiKey, setKey, refresh }: { base: string; apiKey: string; setKey: (k: string) => void; refresh: number }) {
  const [info, setInfo] = useState<KeyInfo | null>(null)
  const [fresh, setFresh] = useState("")
  const [name, setName] = useState("")
  const [paste, setPaste] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setErr("")
    if (!apiKey) return setInfo(null)
    keyInfo(base, apiKey).then(setInfo).catch((e) => setErr(e.message === "Failed to fetch" ? `Can't reach ${base}.` : e.message))
  }, [base, apiKey, refresh])

  async function make() {
    setBusy(true); setErr("")
    try { const k = await createKey(base, name.trim() || "Console key"); setFresh(k.key); setKey(k.key) }
    catch (e) { setErr((e as Error).message === "Failed to fetch" ? `Can't reach ${base}.` : (e as Error).message) }
    setBusy(false)
  }

  if (!apiKey) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Label>New API key</Label>
          <div className="flex gap-2">
            <input className={cn(field, "h-11")} placeholder="Name it, e.g. my-repo-agent" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && make()} />
            <button className="btn-ink shrink-0 !h-11" disabled={busy} onClick={make}><Plus className="size-4" /> Create key</button>
          </div>
        </div>
        <div>
          <Label>Or use a key you have</Label>
          <div className="flex gap-2">
            <input className={cn(field, "h-11 font-mono text-[14px]")} placeholder="lk-…" value={paste} onChange={(e) => setPaste(e.target.value)} onKeyDown={(e) => e.key === "Enter" && paste.trim() && setKey(paste.trim())} />
            <button className="btn-line shrink-0 !h-11" onClick={() => paste.trim() && setKey(paste.trim())}>Use key</button>
          </div>
        </div>
        {err && <p className="text-[14px] text-[#c2412d] md:col-span-2">{err}</p>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {fresh && (
        <div data-reveal="wipe" data-shown className="bg-lemon/40 p-4 shadow-[0_0_0_1px_var(--lemon-deep)]">
          <p className="text-[14px] font-medium">Copy your key now. It won't be shown again.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <code className="min-w-0 flex-1 bg-panel px-3 py-2 font-mono text-[13px] break-all shadow-[0_0_0_1px_var(--ink)]">{fresh}</code>
            <CopyButton text={fresh} label="Copy key" className="!text-ink" />
            <button className="text-[13px] text-dim hover:text-ink" onClick={() => setFresh("")}>Done</button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-[14px]">
        <span className="flex items-center gap-2"><span className={cn("size-2.5", info ? "bg-leaf pulse" : err ? "bg-[#c2412d]" : "bg-line")} />
          <span className="font-medium">{info?.name ?? "API key"}</span> <code className="font-mono text-[13px] text-dim">{info?.prefix ?? apiKey.slice(0, 7) + "…"}</code></span>
        {info && <span className="text-dim">{info.requests} requests · {info.tokens.toLocaleString()} tokens</span>}
        {err && <span className="text-[#c2412d]">{err}</span>}
        <span className="ml-auto flex gap-5">
          <button className="text-dim hover:text-ink" onClick={() => setKey("")}>Use another key</button>
          <button className="text-dim hover:text-[#c2412d]" onClick={async () => {
            if (!confirm("Revoke this key? Apps using it stop working.")) return
            try { await revokeKey(base, apiKey) } catch { /* already gone */ }
            setKey("")
          }}>Revoke</button>
        </span>
      </div>
    </div>
  )
}

export default function ConsolePage() {
  const [base, setBaseRaw] = useState(defaultBase)
  const setBase = (b: string) => { setBaseRaw(b); localStorage.setItem("lemon.console.base", b) }
  const [apiKey, setKeyRaw] = useState(() => localStorage.getItem(KEY_STORE) ?? "")
  const setKey = (k: string) => { setKeyRaw(k); k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE) }

  const [models, setModels] = useState<string[]>(["lemon-1"])
  const [model, setModel] = useState("lemon-1")
  const [effort, setEffort] = useState<Effort>("medium")
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState("")
  const [stream, setStream] = useState(true)
  const [useTools, setUseTools] = useState(false)
  const [tools, setTools] = useState(EXAMPLE_TOOLS)
  const [system, setSystem] = useState("")
  const [rows, setRows] = useState<Row[]>([{ id: nid++, role: "user", content: "" }])

  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState("")
  const [running, setRunning] = useState<AbortController | null>(null)
  const [runs, setRuns] = useState(0)
  const [tab, setTab] = useState<"response" | "raw" | "code">("response")
  const [lang, setLang] = useState<"curl" | "python" | "node">("python")
  const [showThought, setShowThought] = useState(false)
  const out = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!apiKey) return
    listModels(base, apiKey).then((m) => { if (m.length) { setModels(m); if (!m.includes(model)) setModel(m[0]) } }).catch(() => {})
  }, [base, apiKey])

  const toolsParsed = useMemo(() => { try { return { ok: true, v: JSON.parse(tools) } } catch { return { ok: false, v: null } } }, [tools])

  const body = useMemo(() => {
    const messages = [
      ...(system.trim() ? [{ role: "system", content: system }] : []),
      ...rows.map((r) => r.role === "tool" ? { role: "tool", tool_call_id: r.tool_call_id, content: r.content }
        : r.role === "assistant" && r.tool_calls ? { role: "assistant", content: r.content || null, tool_calls: r.tool_calls }
        : { role: r.role, content: r.content }),
    ]
    const b: Record<string, unknown> = { model, messages, reasoning_effort: effort, temperature }
    if (maxTokens && Number(maxTokens) > 0) b.max_tokens = Number(maxTokens)
    if (useTools && toolsParsed.ok) b.tools = toolsParsed.v
    if (stream) { b.stream = true; b.stream_options = { include_usage: true } }
    return b
  }, [model, effort, temperature, maxTokens, stream, useTools, toolsParsed, system, rows])

  const code = useMemo(() => snippets(body), [body])
  const canRun = !!apiKey && rows.some((r) => r.content.trim()) && (!useTools || toolsParsed.ok)

  async function run() {
    if (running) { running.abort(); return }
    if (!canRun) return
    const ctrl = new AbortController()
    setRunning(ctrl); setError(""); setResult(null); setTab("response"); setShowThought(false)
    out.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    try { await complete(base, apiKey, body, setResult, ctrl.signal) }
    catch (e) {
      if (!ctrl.signal.aborted) setError((e as Error).message === "Failed to fetch" ? `Can't reach ${base}. Check the base URL.` : (e as Error).message)
    }
    setRunning(null); setRuns((n) => n + 1)
  }

  /** Put the reply into the conversation, with an empty tool result for each tool call, ready to fill in. */
  function keep() {
    if (!result) return
    const add: Row[] = [{ id: nid++, role: "assistant", content: result.content, tool_calls: result.toolCalls.length ? result.toolCalls : undefined }]
    if (result.toolCalls.length) for (const c of result.toolCalls) add.push({ id: nid++, role: "tool", content: "", tool_call_id: c.id })
    else add.push({ id: nid++, role: "user", content: "" })
    setRows((r) => [...r, ...add]); setResult(null)
  }

  const update = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const live = !!running

  return (
    <div className="flex min-h-dvh flex-col" onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run() } }}>
      <SiteHeader current="console" />
      <main className="flex flex-1 flex-col">
        <section className="frame w-full border-b border-ink">
          <div className={cn("pt-20 pb-10", PAD)}>
            <h1 data-reveal className="text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[52px]"><Words text="Console" /></h1>
            <p data-reveal="up" className="mt-4 max-w-[560px] text-[17px] leading-7 text-dim"><span>Build with Lemon. The API speaks the OpenAI chat format, so any OpenAI SDK works: point it at the base URL below.</span></p>
            <div data-reveal="up" className="mt-6 flex flex-wrap items-center gap-3">
              <code className="bg-panel px-3 py-2 font-mono text-[14px] shadow-[0_0_0_1px_var(--ink)]">{PUBLIC_BASE}</code>
              <CopyButton text={PUBLIC_BASE} />
            </div>
          </div>
        </section>

        <section className="frame w-full border-b border-ink">
          <div className={cn("py-8", PAD)}><KeyPanel base={base} apiKey={apiKey} setKey={setKey} refresh={runs} /></div>
        </section>

        <section className="frame grid w-full flex-1 border-b border-ink lg:grid-cols-[280px_minmax(0,1fr)_minmax(0,1fr)]">
          {/* settings */}
          <aside className={cn("flex flex-col gap-6 border-b border-line py-8 lg:border-r lg:border-b-0 lg:px-6", PAD, "lg:px-6")}>
            <div>
              <Label>Model</Label>
              <select className={cn(field, "h-11")} value={model} onChange={(e) => setModel(e.target.value)}>
                {models.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <Label hint={<code className="font-mono text-[12px]">reasoning_effort</code>}>Reasoning effort</Label>
              <div className="grid grid-cols-3 shadow-[0_0_0_1px_var(--ink)]">
                {(["low", "medium", "high"] as Effort[]).map((e) => (
                  <button key={e} onClick={() => setEffort(e)} aria-pressed={effort === e}
                    className={cn("flex h-11 items-center justify-center gap-1.5 text-[14px] capitalize transition-colors", effort === e ? "bg-ink font-medium text-paper" : "text-dim hover:bg-secondary hover:text-ink")}>
                    <EffortMark level={e} scale={1.25} key={effort === e ? e + "on" : e} build={effort === e} className={effort === e ? "now" : undefined} />{e}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label hint={<span className="font-mono text-[13px] text-ink">{temperature.toFixed(1)}</span>}>Temperature</Label>
              <input type="range" min={0} max={2} step={0.1} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} className="w-full accent-[#15130e]" />
            </div>
            <div>
              <Label hint="optional">Max tokens</Label>
              <input className={cn(field, "h-11")} inputMode="numeric" placeholder="Model default" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value.replace(/\D/g, ""))} />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-[14px] select-none">
              <input type="checkbox" checked={stream} onChange={(e) => setStream(e.target.checked)} className="size-4 accent-[#15130e]" /> Stream the response
            </label>
            <div>
              <label className="flex cursor-pointer items-center gap-2.5 text-[14px] select-none">
                <input type="checkbox" checked={useTools} onChange={(e) => setUseTools(e.target.checked)} className="size-4 accent-[#15130e]" /> Tools
              </label>
              {useTools && (
                <textarea spellCheck={false} value={tools} onChange={(e) => setTools(e.target.value)} rows={10}
                  className={cn(field, "mt-3 py-2 font-mono text-[12px] leading-5", !toolsParsed.ok && "shadow-[0_0_0_2px_#c2412d]")} />
              )}
              {useTools && !toolsParsed.ok && <p className="mt-1 text-[13px] text-[#c2412d]">Not valid JSON.</p>}
            </div>
            <div className="mt-auto">
              <Label>Base URL</Label>
              <input className={cn(field, "h-10 font-mono text-[12px]")} value={base} onChange={(e) => setBase(e.target.value.trim().replace(/\/+$/, ""))} />
              {base !== PUBLIC_BASE && <button className="mt-1.5 text-[12px] text-dim hover:text-ink" onClick={() => setBase(PUBLIC_BASE)}>Reset to {PUBLIC_BASE}</button>}
            </div>
          </aside>

          {/* request */}
          <div className="flex min-w-0 flex-col gap-5 border-b border-line px-6 py-8 lg:border-r lg:border-b-0">
            <div>
              <Label>System</Label>
              <textarea rows={2} className={cn(field, "resize-y py-2.5 leading-6")} placeholder="Optional instructions for the model" value={system} onChange={(e) => setSystem(e.target.value)} />
            </div>
            <ol className="flex flex-col gap-4">
              {rows.map((r) => (
                <li key={r.id} className="chat-row">
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    {r.role === "tool"
                      ? <span className="text-dim">Tool result <code className="font-mono text-[12px]">{r.tool_call_id}</code></span>
                      : <button className="font-medium capitalize hover:underline" title="Switch role" onClick={() => update(r.id, { role: r.role === "user" ? "assistant" : "user", tool_calls: undefined })}>{r.role}</button>}
                    {rows.length > 1 && <button aria-label="Remove message" className="icon-btn text-dim hover:text-ink" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><X className="size-4" /></button>}
                  </div>
                  {r.tool_calls?.map((c) => (
                    <pre key={c.id} className="mb-2 overflow-x-auto bg-secondary px-3 py-2 font-mono text-[12px]">{c.function.name}({c.function.arguments})</pre>
                  ))}
                  <textarea rows={r.role === "user" ? 4 : 3} value={r.content} onChange={(e) => update(r.id, { content: e.target.value })}
                    placeholder={r.role === "user" ? "Write a message" : r.role === "tool" ? "What the tool returned, e.g. {\"temp_c\": 18}" : "Assistant reply"}
                    className={cn(field, "resize-y py-2.5 leading-6", r.role === "tool" && "font-mono text-[13px]")} />
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-line !h-10" onClick={() => setRows((r) => [...r, { id: nid++, role: r.at(-1)?.role === "user" ? "assistant" : "user", content: "" }])}><Plus className="size-4" /> Add message</button>
              <button className={cn("ml-auto", running ? "btn-line" : "btn-ink")} disabled={!running && !canRun} onClick={run}>
                {running ? <><Square className="size-3.5 fill-current" /> Stop</> : <>Run <kbd className="font-mono text-[12px] opacity-60">⌘↵</kbd></>}
              </button>
            </div>
            {!apiKey && <p className="text-[14px] text-dim">Create or paste an API key above to run requests.</p>}
          </div>

          {/* response */}
          <div ref={out} className="flex min-w-0 flex-col">
            <Tabs value={tab} onChange={setTab} items={[["response", "Response"], ["raw", "Raw"], ["code", "Code"]]} />
            <div className="flex min-h-[420px] flex-1 flex-col px-6 py-6">
              {tab === "response" && (
                <>
                  {error && <p data-reveal="wipe" data-shown className="bg-[#c2412d] px-4 py-3 text-[14px] text-paper">{error}</p>}
                  {!error && !result && !live && <p className="m-auto text-center text-[15px] text-dim">Run a request to see Lemon's answer here.</p>}
                  {!error && live && !result?.reasoning && !result?.content && <p className="pulse text-[15px] text-dim">Waiting for the first token…</p>}
                  {result?.reasoning && (
                    <div className="mb-4">
                      <button className="text-[14px] text-dim hover:text-ink" onClick={() => setShowThought((v) => !v)}>
                        {live && !result.content ? "Thinking…" : "Thought"} · {result.reasoning.length.toLocaleString()} chars {showThought ? "▾" : "▸"}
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
                    <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[13px] text-dim">
                      <span>finish <span className="text-ink">{result.finish ?? "—"}</span></span>
                      {result.usage && <span><span className="text-ink">{result.usage.prompt_tokens}</span> in · <span className="text-ink">{result.usage.completion_tokens}</span> out{result.usage.completion_tokens_details?.reasoning_tokens ? ` (${result.usage.completion_tokens_details.reasoning_tokens} reasoning)` : ""}</span>}
                      <span><span className="text-ink">{(result.ms / 1000).toFixed(2)}s</span>{result.firstMs != null && stream ? ` · first token ${(result.firstMs / 1000).toFixed(2)}s` : ""}</span>
                      <button className="ml-auto font-medium text-ink hover:underline" onClick={keep}>{result.toolCalls.length ? "Answer the tool call" : "Add to conversation"} →</button>
                    </div>
                  )}
                </>
              )}
              {tab === "raw" && (
                result?.raw.length
                  ? <pre className="max-h-[560px] overflow-auto font-mono text-[12px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">{result.raw.join(stream ? "\n\n" : "")}</pre>
                  : <p className="m-auto text-[15px] text-dim">The raw response body shows here after a run.</p>
              )}
              {tab === "code" && (
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex items-center gap-4 text-[14px]">
                    {(["python", "node", "curl"] as const).map((l) => (
                      <button key={l} onClick={() => setLang(l)} className={cn("nav-link", lang === l ? "font-medium text-ink" : "text-dim hover:text-ink")}>{l === "node" ? "Node" : l === "python" ? "Python" : "curl"}</button>
                    ))}
                    <CopyButton text={code[lang]} className="ml-auto" />
                  </div>
                  <pre className="overflow-x-auto bg-ink px-4 py-4 font-mono text-[12.5px] leading-[1.6] text-paper">{code[lang]}</pre>
                  <p className="text-[13px] text-dim">
                    {lang === "python" ? <>pip install openai · </> : lang === "node" ? <>npm install openai · </> : null}
                    Set <code className="font-mono">LEMON_API_KEY</code> to your key. Reasoning comes back as <code className="font-mono">reasoning_content</code>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
