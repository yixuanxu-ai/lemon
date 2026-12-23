import { useEffect, useMemo, useRef, useState } from "react"

import type { Day, SavedKey } from "@/lib/console"
import { cn } from "@/lib/utils"
import { useKeyInfo } from "./keys"
import { Empty, Head, num, short, Tabs } from "./ui"

/* Usage: requests and tokens per day for the keys this browser holds, from the server's per-key daily counts. */

const BAR = "#c07f00"   // one series; 3.1:1 on the paper surface (validated)

type Point = { date: string; requests: number; input: number; output: number }

function lastDays(n: number): string[] {
  const out: string[] = [], d = new Date()
  for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - i)).toISOString().slice(0, 10))
  return out
}
const label = (iso: string, long = false) => new Date(iso + "T00:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC", ...(long ? { weekday: "short" } : {}) })

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width))
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return [ref, w] as const
}

/** Tokens per day as bars. Hover (or focus) a day for its numbers. */
function Chart({ data }: { data: Point[] }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const H = 220, top = 12, bottom = 24, left = 44
  const max = Math.max(1, ...data.map((d) => d.input + d.output))
  const step = Math.pow(10, Math.floor(Math.log10(max)))
  const nice = Math.ceil(max / step) * step
  const ticks = [0, nice / 2, nice]
  const plotW = Math.max(10, w - left), slot = plotW / data.length, bw = Math.max(2, slot - 2)
  const y = (v: number) => top + (H - top - bottom) * (1 - v / nice)
  const every = Math.ceil(data.length / Math.max(2, Math.floor(plotW / 64)))
  const h = hover != null ? data[hover] : null

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label={`Tokens per day over the last ${data.length} days`} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} strokeDasharray={t ? "2 3" : undefined} />
            <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-dim font-mono text-[11px]">{short(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const v = d.input + d.output, x = left + i * slot + 1, yy = y(v), hh = H - bottom - yy
          return (
            <g key={d.date}>
              {v > 0 && <path d={`M${x},${H - bottom} V${yy + Math.min(4, hh)} q0,-${Math.min(4, hh)} ${Math.min(4, bw / 2)},-${Math.min(4, hh)} H${x + bw - Math.min(4, bw / 2)} q${Math.min(4, bw / 2)},0 ${Math.min(4, bw / 2)},${Math.min(4, hh)} V${H - bottom} Z`}
                fill={BAR} opacity={hover == null || hover === i ? 1 : 0.45} style={{ transition: "opacity .15s" }} />}
              {i % every === 0 && <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="fill-dim text-[11px]">{label(d.date)}</text>}
              {/* hit target: the whole column, taller and wider than the bar */}
              <rect x={left + i * slot} y={top} width={slot} height={H - top - bottom} fill="transparent" tabIndex={0} aria-label={`${label(d.date, true)}: ${num(v)} tokens, ${d.requests} requests`}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="outline-none" />
            </g>
          )
        })}
      </svg>
      {h && (
        <div className="pointer-events-none absolute z-10 min-w-[170px] bg-ink px-3 py-2 text-[12px] text-paper shadow-lg"
          style={{ left: Math.min(Math.max(0, left + hover! * slot + slot / 2 - 85), w - 170), top: Math.max(0, y(h.input + h.output) - 92) }}>
          <div className="mb-1 font-medium">{label(h.date, true)}</div>
          <div className="flex justify-between gap-4"><span className="text-paper/60">Requests</span><span className="font-mono">{num(h.requests)}</span></div>
          <div className="flex justify-between gap-4"><span className="text-paper/60">Input tokens</span><span className="font-mono">{num(h.input)}</span></div>
          <div className="flex justify-between gap-4"><span className="text-paper/60">Output tokens</span><span className="font-mono">{num(h.output)}</span></div>
        </div>
      )}
    </div>
  )
}

export default function Usage({ base, keys }: { base: string; keys: SavedKey[] }) {
  const [range, setRange] = useState<"7" | "14" | "30">("14")
  const [view, setView] = useState<"chart" | "table">("chart")
  const info = useKeyInfo(base, keys)

  const { data, totals, perKey } = useMemo(() => {
    const days = lastDays(Number(range)), byDay = new Map<string, Point>(days.map((d) => [d, { date: d, requests: 0, input: 0, output: 0 }]))
    const perKey: { key: SavedKey; requests: number; input: number; output: number }[] = []
    for (const k of keys) {
      const i = info[k.id]
      if (typeof i !== "object") continue
      const row = { key: k, requests: 0, input: 0, output: 0 }
      for (const d of (i.daily ?? []) as Day[]) {
        const p = byDay.get(d.date)
        if (!p) continue
        p.requests += d.requests; p.input += d.prompt_tokens; p.output += d.completion_tokens
        row.requests += d.requests; row.input += d.prompt_tokens; row.output += d.completion_tokens
      }
      perKey.push(row)
    }
    const data = [...byDay.values()]
    const totals = data.reduce((a, d) => ({ requests: a.requests + d.requests, input: a.input + d.input, output: a.output + d.output }), { requests: 0, input: 0, output: 0 })
    return { data, totals, perKey: perKey.sort((a, b) => b.input + b.output - (a.input + a.output)) }
  }, [info, keys, range])

  const loading = keys.some((k) => !(k.id in info))

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Head title="Usage" sub="Requests and tokens per day (UTC) for the API keys in this browser.">
        <div className="flex shadow-[0_0_0_1px_var(--line)]">
          {(["7", "14", "30"] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)} aria-pressed={range === r}
              className={cn("h-8 px-3 text-[13px]", range === r ? "bg-ink font-medium text-paper" : "text-dim hover:text-ink")}>{r} days</button>
          ))}
        </div>
      </Head>

      {!keys.length ? <Empty title="No usage yet">Create an API key and make a request: usage shows up here.</Empty> : (
        <div className="flex flex-col gap-8 px-6 py-6 md:px-8">
          <dl className="grid grid-cols-2 gap-px bg-line shadow-[0_0_0_1px_var(--line)] lg:grid-cols-4">
            {([["Requests", totals.requests], ["Input tokens", totals.input], ["Output tokens", totals.output], ["Total tokens", totals.input + totals.output]] as const).map(([k, v]) => (
              <div key={k} className="bg-background px-5 py-4">
                <dt className="text-[12px] tracking-[0.02em] text-dim uppercase">{k}</dt>
                <dd className={cn("mt-1 text-[28px] font-semibold tracking-[-0.03em] tabular-nums", loading && "text-dim")}>{num(v)}</dd>
              </div>
            ))}
          </dl>

          <section>
            <div className="mb-3 flex items-center justify-between border-b border-line">
              <h2 className="text-[15px] font-semibold">Tokens per day</h2>
              <Tabs value={view} onChange={setView} items={[["chart", "Chart"], ["table", "Table"]]} className="w-[180px]" />
            </div>
            {view === "chart" ? <Chart data={data} /> : (
              <div className="max-h-[320px] overflow-y-auto">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-background text-[12px] text-dim uppercase"><tr><th className="py-2 text-left font-medium">Day</th><th className="text-right font-medium">Requests</th><th className="text-right font-medium">Input</th><th className="text-right font-medium">Output</th></tr></thead>
                  <tbody className="font-mono">{[...data].reverse().map((d) => (
                    <tr key={d.date} className="border-t border-line"><td className="py-1.5 font-sans">{label(d.date, true)}</td><td className="text-right">{num(d.requests)}</td><td className="text-right">{num(d.input)}</td><td className="text-right">{num(d.output)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 border-b border-line pb-2 text-[15px] font-semibold">By key</h2>
            <table className="w-full text-[14px]">
              <thead className="text-[12px] text-dim uppercase"><tr><th className="py-2 text-left font-medium">Key</th><th className="text-right font-medium">Requests</th><th className="text-right font-medium">Input</th><th className="text-right font-medium">Output</th></tr></thead>
              <tbody>{perKey.map((r) => (
                <tr key={r.key.id} className="border-t border-line">
                  <td className="py-2.5"><span className="font-medium">{r.key.name}</span> <code className="ml-2 font-mono text-[12px] text-dim">{r.key.prefix}</code></td>
                  <td className="text-right font-mono text-[13px]">{num(r.requests)}</td><td className="text-right font-mono text-[13px]">{num(r.input)}</td><td className="text-right font-mono text-[13px]">{num(r.output)}</td>
                </tr>
              ))}</tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  )
}
