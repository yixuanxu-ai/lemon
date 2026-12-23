import { useState } from "react"
import { ExternalLink, Trash2, X } from "lucide-react"

import { StreamingProse } from "@/components/motion"
import { snippets, store, type LogEntry } from "@/lib/console"
import { cn } from "@/lib/utils"
import { CopyButton, Dot, Empty, Head, RED, Tabs } from "./ui"

/* Logs: every request run from this console (kept in this browser, newest 100). Open one to see it in full or rerun it. */

const time = (ms: number) => new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })
const firstUser = (e: LogEntry) => {
  const m = (e.request.messages as { role: string; content: string | null }[] | undefined)?.filter((x) => x.role === "user").at(-1)
  return (m?.content ?? "").replace(/\s+/g, " ").slice(0, 140)
}

export default function Logs({ logs, open }: { logs: LogEntry[]; open: (body: Record<string, unknown>) => void }) {
  const [sel, setSel] = useState<string | null>(logs[0]?.id ?? null)
  const [tab, setTab] = useState<"response" | "request">("response")
  const e = logs.find((l) => l.id === sel) ?? null

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Head title="Logs" sub="Requests run from this console, newest first. Stored in this browser only.">
        {logs.length > 0 && <button className="inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink" onClick={() => { if (confirm("Clear all logs?")) { store.clearLogs(); setSel(null) } }}><Trash2 className="size-3.5" /> Clear</button>}
      </Head>
      {!logs.length ? <Empty title="No requests yet">Run something in the Playground and it shows up here.</Empty> : (
        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-h-0 overflow-y-auto border-r border-line">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 z-10 bg-background text-[11px] tracking-[0.02em] text-dim uppercase shadow-[0_1px_0_var(--line)]">
                <tr><th className="px-4 py-2 text-left font-medium">Time</th><th className="pr-4 text-left font-medium">Status</th><th className="text-left font-medium">Input</th><th className="px-4 text-right font-medium">Tokens</th><th className="pr-4 text-right font-medium">Latency</th></tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} onClick={() => setSel(l.id)} aria-selected={l.id === sel}
                    className={cn("cursor-pointer border-b border-line transition-colors", l.id === sel ? "bg-secondary" : "hover:bg-secondary/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-dim">{time(l.at)}</td>
                    <td className="pr-4 whitespace-nowrap"><span className="flex items-center gap-1.5"><Dot tone={l.status === "ok" ? "ok" : l.status === "error" ? "bad" : "idle"} />{l.status === "ok" ? l.finish ?? "ok" : l.status}</span></td>
                    <td className="max-w-0 w-full truncate pr-2">{firstUser(l) || <span className="text-dim">—</span>}</td>
                    <td className="px-4 text-right font-mono whitespace-nowrap">{l.usage?.total_tokens ?? "—"}</td>
                    <td className="pr-4 text-right font-mono whitespace-nowrap">{l.ms ? `${(l.ms / 1000).toFixed(1)}s` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {e ? (
            <div className="flex min-h-0 flex-col">
              <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[12px] text-dim">{e.model} · {e.effort} · {e.stream ? "stream" : "no stream"} · {e.keyName}</p>
                  <p className="text-[13px]">{time(e.at)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <button className="inline-flex items-center gap-1.5 text-[13px] font-medium hover:underline" onClick={() => open(e.request)}><ExternalLink className="size-3.5" /> Open in Playground</button>
                  <button aria-label="Close" className="icon-btn text-dim hover:text-ink lg:hidden" onClick={() => setSel(null)}><X className="size-4" /></button>
                </div>
              </div>
              <div className="flex items-center border-b border-line pr-4">
                <Tabs value={tab} onChange={setTab} items={[["response", "Response"], ["request", "Request"]]} className="w-[220px]" />
                <CopyButton className="ml-auto" label={tab === "request" ? "Copy as curl" : "Copy"} text={tab === "request" ? snippets(e.request).curl : e.content} />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                {tab === "request"
                  ? <pre className="font-mono text-[12px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(e.request, null, 2)}</pre>
                  : (
                    <div className="flex flex-col gap-4 text-[14px]">
                      {e.error && <p className="px-3 py-2 text-paper" style={{ background: RED }}>{e.error}</p>}
                      {e.reasoning && (
                        <details>
                          <summary className="cursor-pointer text-[13px] text-dim hover:text-ink">Reasoning · {e.reasoning.length.toLocaleString()} chars</summary>
                          <p className="mt-2 border-l-2 border-line pl-3 text-[13px] leading-6 whitespace-pre-wrap text-dim">{e.reasoning}</p>
                        </details>
                      )}
                      {e.content && <StreamingProse key={e.id} text={e.content} live={false} className="prose-lemon text-[15px] leading-7 [overflow-wrap:anywhere]" />}
                      {e.toolCalls.map((c) => <code key={c.id} className="block bg-secondary px-3 py-2 font-mono text-[12.5px] break-all">{c.function.name}({c.function.arguments})</code>)}
                      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line pt-3 font-mono text-[12px] sm:grid-cols-4">
                        <div><dt className="text-dim">finish</dt><dd>{e.finish ?? "—"}</dd></div>
                        <div><dt className="text-dim">tokens in/out</dt><dd>{e.usage ? `${e.usage.prompt_tokens} / ${e.usage.completion_tokens}` : "—"}</dd></div>
                        <div><dt className="text-dim">latency</dt><dd>{e.ms ? `${(e.ms / 1000).toFixed(2)}s` : "—"}</dd></div>
                        <div><dt className="text-dim">first token</dt><dd>{e.firstMs != null ? `${(e.firstMs / 1000).toFixed(2)}s` : "—"}</dd></div>
                      </dl>
                    </div>
                  )}
              </div>
            </div>
          ) : <Empty title="Select a request">Pick a row to see the full request and response.</Empty>}
        </div>
      )}
    </div>
  )
}
