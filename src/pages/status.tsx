import { useEffect, useState } from "react"

import { PAD, SiteFooter, SiteHeader } from "@/components/site"
import { fetchStatus, type Probe, type Status } from "@/lib/api"
import { Words } from "@/components/motion"
import { cn } from "@/lib/utils"

type State = "up" | "down" | "unknown"
const LABEL: Record<State, string> = { up: "Operational", down: "Down", unknown: "Unknown" }
const DOT: Record<State, string> = { up: "bg-leaf", down: "bg-[#c2412d]", unknown: "bg-line" }

function ago(ms: number) {
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`
}
function uptime(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`
}

/** One row: a service, its state now, and the last 90 one-minute checks as bars. */
function Row({ name, note, state, history, pick }: { name: string; note: string; state: State; history: Probe[]; pick?: (p: Probe) => boolean }) {
  const bars = Array.from({ length: 90 }, (_, i) => history[history.length - 90 + i])
  const ok = pick ? history.filter(pick).length : 0
  return (
    <li className={cn("border-t border-ink py-7", PAD)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-[18px] font-semibold tracking-[-0.02em]">{name}</span>
        <span className="flex items-center gap-2 text-[15px]"><span className={cn("size-2.5", DOT[state], state === "up" && "pulse")} />{LABEL[state]}</span>
      </div>
      <p className="mt-1 text-[14px] text-dim">{note}</p>
      {pick && (
        <>
          <div data-reveal="bars" className="mt-5 flex h-8 gap-[2px]" role="img" aria-label={`${ok} of ${history.length} recent checks passed`}>
            {bars.map((p, i) => (
              <span key={i} style={{ "--i": i } as React.CSSProperties} title={p ? `${new Date(p.at).toLocaleTimeString()}: ${pick(p) ? "up" : "down"}` : "no data"}
                className={cn("min-w-0 flex-1", !p ? "bg-line/60" : pick(p) ? "bg-leaf" : "bg-[#c2412d]")} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-dim">
            <span>90 min ago</span>
            <span>{history.length ? `${Math.round((ok / history.length) * 100)}% of checks passed` : "No checks yet"}</span>
            <span>Now</span>
          </div>
        </>
      )}
    </li>
  )
}

export default function StatusPage() {
  const [s, setS] = useState<Status | null | undefined>(undefined)
  const [at, setAt] = useState(Date.now())
  const [, tick] = useState(0)

  useEffect(() => {
    const load = () => fetchStatus().then((r) => { setS(r); setAt(Date.now()) })
    load()
    const a = setInterval(load, 30_000), b = setInterval(() => tick((n) => n + 1), 1000)
    return () => { clearInterval(a); clearInterval(b) }
  }, [])

  const api: State = s === undefined ? "unknown" : s ? "up" : "down"
  const backend: State = !s ? (s === null ? "down" : "unknown") : s.now.backend ? "up" : "down"
  const model: State = !s ? (s === null ? "down" : "unknown") : s.now.model ? "up" : "down"
  const all = api === "up" && backend === "up" && model === "up"
  const history = s?.history ?? []

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader current="status" />
      <main className="flex flex-1 flex-col">
        <section className="frame w-full border-b border-ink">
          <div className={cn("pt-20 pb-12", PAD)}>
            <h1 data-reveal className="text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[52px]"><Words text="Status" /></h1>
            <div key={s === undefined ? "w" : all ? "ok" : "bad"} data-reveal="wipe" className={cn("mt-8 flex items-center gap-3 px-5 py-4 text-[17px] font-medium",
              s === undefined ? "bg-secondary" : all ? "bg-leaf text-paper" : "bg-[#c2412d] text-paper")}>
              <span className={cn("size-3", s === undefined ? "bg-line" : "bg-paper")} />
              {s === undefined ? "Checking…" : all ? "All systems operational" : "Lemon is having problems right now"}
            </div>
            <p className="mt-3 text-[13px] text-dim">
              Updated {ago(Date.now() - at)} · refreshes every 30 seconds{s ? ` · server up ${uptime(s.uptimeS)}` : ""}
            </p>
          </div>
          <ul data-reveal="up">
            <Row name="Website" note="This site and chat interface." state="up" history={[]} />
            <Row name="API" note="Receives chat requests from the website." state={api} history={[]} />
            <Row name="Model server" note="Runs the models." state={backend} history={history} pick={(p) => p.backend} />
            <Row name="Models" note={!s ? "The models chat and the API can use." : s.now.model ? `Ready: ${s.models.join(", ")}. The model server responded in ${s.now.ms} ms.` : "No model is loaded on the model server, so chat can't answer right now."}
              state={model} history={history} pick={(p) => p.model} />
          </ul>
        </section>
        <div className="frame w-full flex-1" />
      </main>
      <SiteFooter />
    </div>
  )
}
