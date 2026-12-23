import { useEffect, useState } from "react"
import { ArrowRight, ArrowUp } from "lucide-react"

import "@/landing.css"
import { EffortMark, Logo } from "@/components/brand"
import { Sprite, Tiles, sliceGrid } from "@/components/pixel"
import { cn } from "@/lib/utils"

type Effort = "low" | "medium" | "high"
const LEVELS: Effort[] = ["low", "medium", "high"]
const BIG = [sliceGrid(0, "l"), sliceGrid(1, "l"), sliceGrid(2, "l"), sliceGrid(3, "l")]

/* One grid for the whole page: same outer edges (.frame + .pad) and the same two-column split everywhere. */
const PAD = "px-6 md:px-12"
const SPLIT = "md:grid-cols-2"
const H2 = "text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[52px]"

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-background/95 backdrop-blur">
      <div className={cn("frame flex h-16 items-center gap-8", PAD)}>
        <Logo />
        <nav aria-label="Sections" className="hidden items-center gap-7 text-[15px] md:flex">
          {[["Effort", "#effort"], ["Skills", "#skills"], ["Facts", "#facts"]].map(([l, h]) => (
            <a key={h} href={h} className="text-dim no-underline hover:text-ink">{l}</a>
          ))}
        </nav>
        <a href="chat.html" className="btn-ink ml-auto !h-10 no-underline">Open chat</a>
      </div>
    </header>
  )
}

function Hero() {
  const [effort, setEffort] = useState<Effort>("medium")
  const [lit, setLit] = useState(2)
  const [q, setQ] = useState("")
  const target = LEVELS.indexOf(effort) + 1
  // segments fill one at a time
  useEffect(() => {
    if (lit === target) return
    const t = setTimeout(() => setLit((l) => l + (l < target ? 1 : -1)), 140)
    return () => clearTimeout(t)
  }, [lit, target])

  const go = (e: React.FormEvent) => {
    e.preventDefault()
    const p = new URLSearchParams({ effort })
    if (q.trim()) p.set("q", q.trim())
    location.href = `chat.html?${p}`
  }

  return (
    <section className={cn("frame grid border-b border-ink", SPLIT)}>
      <div className={cn("py-20 md:py-28", PAD)}>
        <h1 className="text-[52px] leading-[0.98] font-semibold tracking-[-0.05em] text-balance sm:text-[68px] xl:text-[80px]">
          Squeeze out a <span className="bg-lemon px-2 [box-shadow:inset_0_-6px_0_0_var(--lemon-deep)]">better</span> answer.
        </h1>
        <p className="mt-6 max-w-[480px] text-[18px] leading-[1.55] text-dim">
          Lemon 1 chats, writes code and calls tools. You choose how hard it thinks.
        </p>
        <form onSubmit={go} className="mt-10 max-w-[480px] bg-panel shadow-[0_0_0_1px_var(--ink),6px_6px_0_0_var(--ink)]">
          <label htmlFor="ask" className="sr-only">Ask Lemon</label>
          <div className="flex items-center gap-2 p-2 pl-4">
            <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask Lemon anything…" className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-dim" />
            <button type="submit" aria-label="Ask" className="grid size-11 shrink-0 place-items-center bg-lemon shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)] hover:bg-[#ffdc5c]"><ArrowUp className="size-5" /></button>
          </div>
          <div className="seg mx-2 mb-2" role="group" aria-label="Reasoning effort">
            {LEVELS.map((l) => (
              <button key={l} type="button" aria-pressed={effort === l} onClick={() => setEffort(l)} className="capitalize">{l}</button>
            ))}
          </div>
        </form>
      </div>
      <div className="grid place-items-center border-t border-ink px-6 py-16 md:border-t-0 md:border-l">
        <Sprite grid={BIG[lit]} scale={11} className="h-auto w-full max-w-[380px]" title={`Lemon slice, ${lit} of 3 segments lit`} />
      </div>
    </section>
  )
}

const EFFORTS = [
  { l: "low" as Effort, name: "Low", text: "Replies straight away. For conversation and quick questions." },
  { l: "medium" as Effort, name: "Medium", text: "Thinks briefly, then answers. The default." },
  { l: "high" as Effort, name: "High", text: "Works the problem through and checks itself." },
]

const ROWS = [
  {
    tag: "Chat", title: "Talks like a person.",
    text: "Plain answers and real explanations. Follow-ups just work.",
    shades: ["#ffe27a", "#ffd43b", "#ffeaa0", "#f2b705"], seed: 3,
    card: (
      <div className="grid gap-3 text-[14px]">
        <div className="ml-auto max-w-[80%] bg-secondary px-3 py-2">Explain recursion like I'm five</div>
        <div className="max-w-[90%] px-3 py-2 shadow-[0_0_0_1px_var(--line)]">It's when something is made of a smaller copy of itself, like a doll that holds a smaller doll.</div>
      </div>
    ),
  },
  {
    tag: "Code", title: "Writes code you can paste.",
    text: "Python, JavaScript and more, with a copy button on every block.",
    shades: ["#cfe6d3", "#b6d9bd", "#e1f0e3", "#4fa36e"], seed: 7,
    card: (
      <pre className="overflow-x-auto bg-ink p-4 font-mono text-[12.5px] leading-relaxed text-[#f1ecdc]">{`def is_even(n):
    return n % 2 == 0`}</pre>
    ),
  },
  {
    tag: "Tools", title: "Looks it up, not makes it up.",
    text: "A calculator, search, weather and the time, for answers it shouldn't guess.",
    shades: ["#e3ded0", "#d4cdb9", "#ece8dc", "#a39b85"], seed: 11,
    card: (
      <div className="grid gap-2 font-mono text-[12.5px]">
        <div className="bg-ink px-3 py-2 text-lemon">calculator("2340 * 0.175")</div>
        <div className="px-3 py-2 shadow-[0_0_0_1px_var(--line)]">→ 409.5</div>
      </div>
    ),
  },
]

const FACTS: [string, string, boolean?][] = [
  ["Reasoning effort", "Low · Medium · High"],
  ["Visible thinking", "Yes"],
  ["Tools", "4"],
  ["Calculator, search", "Included", true],
  ["Weather, time", "Included", true],
  ["Input / output", "Text"],
]

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <Header />
      <main>
        <Hero />

        <section id="effort" className="frame scroll-mt-16 border-b border-ink">
          <h2 className={cn(H2, PAD, "pt-20 pb-12")}>Three levels of effort.</h2>
          <div className="grid border-t border-ink md:grid-cols-3">
            {EFFORTS.map((e, i) => (
              <div key={e.l} className={cn("py-10", PAD, i > 0 && "border-t border-line md:border-t-0 md:border-l")}>
                <EffortMark level={e.l} scale={4} />
                <h3 className="mt-6 text-[24px] font-semibold tracking-[-0.03em]">{e.name}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-dim">{e.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="skills" className="frame scroll-mt-16 border-b border-ink">
          <h2 className={cn(H2, PAD, "pt-20 pb-12")}>What it does.</h2>
          {ROWS.map((r, i) => (
            <div key={r.tag} className={cn("grid border-t border-ink", SPLIT)}>
              <div className={cn("flex flex-col justify-center py-12", PAD, i % 2 === 1 && "md:order-2 md:border-l md:border-ink")}>
                <span className="cap">{r.tag}</span>
                <h3 className="mt-4 text-[30px] leading-[1.1] font-semibold tracking-[-0.035em]">{r.title}</h3>
                <p className="mt-3 max-w-[420px] text-[17px] leading-relaxed text-dim">{r.text}</p>
              </div>
              <Tiles shades={r.shades} seed={r.seed} cols={14} rows={8} className={cn(i % 2 === 0 && "md:border-l md:border-ink")}>
                <div className="grid min-h-[300px] place-items-center p-8">
                  <div className="w-full max-w-[360px] bg-background p-5 shadow-[0_0_0_1px_var(--ink),6px_6px_0_0_var(--ink)]">{r.card}</div>
                </div>
              </Tiles>
            </div>
          ))}
        </section>

        <section id="facts" className={cn("frame grid scroll-mt-16 border-b border-ink", SPLIT)}>
          <div className={cn("pt-20 md:py-28", PAD)}>
            <h2 className={H2}>Read the label.</h2>
            <a href="chat.html" className="btn-lemon mt-8 no-underline">Try Lemon 1 <ArrowRight className="size-4" /></a>
          </div>
          <div className={cn("py-14 md:py-28", PAD)}>
          <div className="w-full max-w-[440px] border-2 border-ink bg-panel p-4">
            <div className="text-[36px] leading-none font-extrabold tracking-[-0.04em]">Reasoning Facts</div>
            <div className="rule-heavy mt-2 flex items-end justify-between pt-1">
              <span className="text-[15px] font-bold">Model</span>
              <span className="text-[26px] leading-none font-extrabold tracking-[-0.03em]">Lemon 1</span>
            </div>
            <div className="rule-mid mt-1" />
            {FACTS.map(([k, v, sub]) => (
              <div key={k} className={cn("rule-thin flex justify-between py-1 text-[15px]", sub && "pl-5")}>
                <span className={sub ? "" : "font-bold"}>{k}</span><span>{v}</span>
              </div>
            ))}
            <div className="rule-heavy mt-1 flex justify-between pt-2 text-[13px]"><span>Developer</span><span>Yixuan</span></div>
          </div>
          </div>
        </section>

        <section className="bg-lemon">
          <div className={cn("frame flex flex-col items-start gap-8 py-20 md:flex-row md:items-end md:justify-between", PAD)}>
            <h2 className="text-[48px] leading-[0.95] font-semibold tracking-[-0.05em] md:text-[72px]">Go on.<br />Squeeze it.</h2>
            <a href="chat.html" className="btn-ink no-underline">Open chat <ArrowRight className="size-4" /></a>
          </div>
        </section>
      </main>

      <footer className="bg-ink text-paper">
        <div className={cn("frame flex flex-wrap items-center justify-between gap-4 border-white/10 py-8 text-[14px]", PAD)}>
          <Logo className="!text-paper" />
          <span className="text-paper/50">© 2026 Lemon · by Yixuan</span>
        </div>
      </footer>
    </div>
  )
}
