import { useEffect, useState } from "react"
import { ArrowRight, ArrowUp, Menu } from "lucide-react"

import "@/landing.css"
import { EffortMark, Logo, Mark } from "@/components/brand"
import { Sprite, Tiles, icon, sliceGrid } from "@/components/pixel"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

type Effort = "low" | "medium" | "high"
const LEVELS: Effort[] = ["low", "medium", "high"]
const BIG = [sliceGrid(0, "l"), sliceGrid(1, "l"), sliceGrid(2, "l"), sliceGrid(3, "l")]

const NAV = [["Effort", "#effort"], ["Skills", "#skills"], ["Facts", "#facts"]]

/* ---------- header ---------- */

function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-background/95 backdrop-blur">
      <div className="frame flex h-16 items-center gap-8 px-6">
        <Logo />
        <nav aria-label="Sections" className="hidden items-center gap-7 text-[15px] md:flex">
          {NAV.map(([l, h]) => <a key={h} href={h} className="text-dim no-underline hover:text-ink">{l}</a>)}
        </nav>
        <span className="cap ml-auto hidden lg:inline">Lemon 1 · available now</span>
        <a href="chat.html" className="btn-ink ml-auto !h-10 no-underline lg:ml-0">Open chat <ArrowRight className="size-4" /></a>
        <button type="button" className="grid size-10 place-items-center md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-72 bg-background p-6">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <nav className="mt-8 grid text-[20px]">
            {NAV.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="border-b border-line py-3 no-underline">{l}</a>)}
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  )
}

/* ---------- hero: ask box + the slice, whose lit segments follow the chosen effort ---------- */

const EFFORT_COPY: Record<Effort, string> = { low: "no thinking", medium: "a little thinking", high: "deep thinking" }

function Hero() {
  const [effort, setEffort] = useState<Effort>("medium")
  const [lit, setLit] = useState(2)
  const [q, setQ] = useState("")
  const target = LEVELS.indexOf(effort) + 1
  // segments fill one at a time, like squeezing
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
    <section className="frame grid border-b border-ink lg:grid-cols-[7fr_5fr]">
      <div className="px-6 pt-16 pb-14 md:px-12 md:pt-24 lg:border-r lg:border-line">
        <p className="cap">Lemon 1 · a reasoning model by Yixuan</p>
        <h1 className="mt-6 text-[52px] leading-[0.98] font-semibold tracking-[-0.05em] text-balance sm:text-[72px] xl:text-[88px]">
          Squeeze out a <span className="relative inline-block bg-lemon px-2 [box-shadow:inset_0_-6px_0_0_var(--lemon-deep)]">better</span> answer.
        </h1>
        <p className="mt-7 max-w-[520px] text-[19px] leading-[1.5] text-dim">
          Lemon 1 chats, writes code and calls tools. Choose how hard it thinks before it answers: a quick reply, or the whole problem worked through.
        </p>

        <form onSubmit={go} className="mt-10 max-w-[560px] bg-panel shadow-[0_0_0_1px_var(--ink),6px_6px_0_0_var(--ink)]">
          <label htmlFor="ask" className="sr-only">Ask Lemon</label>
          <div className="flex items-center gap-2 p-2 pl-4">
            <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask Lemon anything…" className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-dim" />
            <button type="submit" aria-label="Ask" className="grid size-11 shrink-0 place-items-center bg-lemon shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)] hover:bg-[#ffdc5c]"><ArrowUp className="size-5" /></button>
          </div>
          <div className="seg mx-2 mb-2" role="group" aria-label="Reasoning effort">
            {LEVELS.map((l) => (
              <button key={l} type="button" aria-pressed={effort === l} onClick={() => setEffort(l)} className="capitalize">
                <EffortMark level={l} scale={1} /> {l}
              </button>
            ))}
          </div>
        </form>
        <p className="cap mt-4">Opens Lemon chat with your question and effort</p>
      </div>

      <div className="slice-stage relative flex flex-col justify-between overflow-hidden border-t border-line bg-[linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] bg-[size:32px_32px] px-6 py-10 md:px-10 lg:border-t-0">
        <div className="flex items-start justify-between">
          <span className="cap bg-background px-1">Effort meter</span>
          <span className="cap bg-background px-1">{lit}/3 segments</span>
        </div>
        <div className="my-10 grid place-items-center">
          <Sprite grid={BIG[lit]} scale={11} className="h-auto w-full max-w-[400px]" title={`Lemon slice, ${lit} of 3 segments lit`} />
        </div>
        <div className="grid grid-cols-3 border border-ink bg-panel">
          {LEVELS.map((l, i) => (
            <button key={l} type="button" onClick={() => setEffort(l)} className={cn("px-3 py-3 text-left", i > 0 && "border-l border-ink", effort === l && "bg-lemon")}>
              <span className="block text-[15px] font-medium capitalize">{l}</span>
              <span className="cap block !text-[10.5px] !text-ink/60">{EFFORT_COPY[l]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- sections ---------- */

const TICKER = ["Chat", "Code", "Tool use", "Reasoning effort", "Calculator", "Search", "Weather", "Time", "Long answers", "Follow-ups"]

const EFFORTS = [
  { l: "low" as Effort, name: "Low", meta: "Thinks: none", text: "Replies straight away. Best for conversation, quick facts and small rewrites." },
  { l: "medium" as Effort, name: "Medium", meta: "Thinks: briefly", text: "A short think, then the answer. The default, and right for most questions." },
  { l: "high" as Effort, name: "High", meta: "Thinks: deeply", text: "Works the problem through and checks itself. For math, logic and tricky code." },
]

const ROWS = [
  {
    n: "01", tag: "Chat", ic: "chat", title: "Talks like a person, not a pamphlet.",
    text: "Plain answers, real explanations and writing help. It keeps the whole conversation in mind, so follow-ups just work.",
    shades: ["#ffe27a", "#ffd43b", "#ffeaa0", "#f2b705"], seed: 3,
    card: (
      <div className="grid gap-3 text-[14px]">
        <div className="ml-auto max-w-[80%] bg-secondary px-3 py-2">Explain recursion like I'm five</div>
        <div className="max-w-[90%] bg-panel px-3 py-2 shadow-[0_0_0_1px_var(--line)]">It's when something is made of a smaller copy of itself, like a doll that holds a smaller doll, until the tiniest one, where you stop.</div>
      </div>
    ),
  },
  {
    n: "02", tag: "Code", ic: "code", title: "Writes code you can paste straight in.",
    text: "Python, JavaScript and more, in clean code blocks with a copy button. Ask it to explain or fix what it wrote.",
    shades: ["#cfe6d3", "#b6d9bd", "#e1f0e3", "#4fa36e"], seed: 7,
    card: (
      <pre className="overflow-x-auto bg-ink p-4 font-mono text-[12.5px] leading-relaxed text-[#f1ecdc] shadow-[inset_3px_0_0_0_var(--lemon)]">{`def debounce(fn, wait):
    timer = None
    def run(*args):
        nonlocal timer
        if timer: timer.cancel()
        timer = Timer(wait, fn, args)
        timer.start()
    return run`}</pre>
    ),
  },
  {
    n: "03", tag: "Tools", ic: "tool", title: "Looks it up instead of making it up.",
    text: "For exact math and live facts, Lemon calls a tool and uses the result: a calculator, search, weather and the time.",
    shades: ["#e3ded0", "#d4cdb9", "#ece8dc", "#a39b85"], seed: 11,
    card: (
      <div className="grid gap-2 text-[14px]">
        <div className="cap !text-ink/70">tool call</div>
        <div className="bg-ink px-3 py-2 font-mono text-[12.5px] text-lemon">calculator("2340 * 0.175")</div>
        <div className="bg-panel px-3 py-2 font-mono text-[12.5px] shadow-[0_0_0_1px_var(--line)]">→ 409.5</div>
        <div className="pt-1">17.5% of 2,340 is <b className="font-semibold">409.5</b>.</div>
      </div>
    ),
  },
] as const

const FACTS: [string, string, boolean?][] = [
  ["Reasoning effort", "Low · Medium · High"],
  ["Thinking you can read", "Yes"],
  ["Tool use", "Yes"],
  ["Calculator", "Included", true],
  ["Search", "Included", true],
  ["Weather", "Included", true],
  ["Time", "Included", true],
  ["Input", "Text"],
  ["Output", "Text"],
]

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <Header />
      <main>
        <Hero />

        {/* ticker */}
        <div className="marquee border-b border-ink bg-ink py-3 text-paper" aria-hidden>
          <div>{[...TICKER, ...TICKER].map((t, i) => <span key={i} className="cap inline-flex items-center gap-3 !text-paper"><Mark scale={1} /> {t}</span>)}</div>
        </div>

        {/* effort */}
        <section id="effort" className="frame scroll-mt-16 border-b border-ink">
          <div className="grid gap-6 px-6 pt-20 pb-12 md:grid-cols-[5fr_7fr] md:px-12">
            <div>
              <p className="cap">Reasoning effort</p>
              <h2 className="mt-4 text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[56px]">Three squeezes.</h2>
            </div>
            <p className="self-end text-[18px] leading-[1.55] text-dim md:max-w-[560px]">
              Every message has an effort level. More effort means Lemon thinks longer before it answers. You can open its thinking and read along.
            </p>
          </div>
          <div className="grid border-t border-ink md:grid-cols-3">
            {EFFORTS.map((e, i) => (
              <div key={e.l} className={cn("px-6 py-10 md:px-12", i > 0 && "border-t border-line md:border-t-0 md:border-l")}>
                <EffortMark level={e.l} scale={5} />
                <div className="mt-8 flex items-baseline justify-between">
                  <h3 className="text-[28px] font-semibold tracking-[-0.03em]">{e.name}</h3>
                  <span className="cap">{e.meta}</span>
                </div>
                <p className="mt-3 text-[16px] leading-relaxed text-dim">{e.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* skills: alternating rows */}
        <section id="skills" className="frame scroll-mt-16 border-b border-ink">
          <div className="flex items-end justify-between px-6 pt-20 pb-10 md:px-12">
            <div>
              <p className="cap">Skills</p>
              <h2 className="mt-4 text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[56px]">What's in the glass.</h2>
            </div>
            <Sprite grid={icon("leaf")} scale={5} className="float hidden md:block" />
          </div>
          {ROWS.map((r, i) => (
            <div key={r.n} className="grid border-t border-ink md:grid-cols-2">
              <div className={cn("flex flex-col justify-center px-6 py-12 md:px-12", i % 2 === 1 && "md:order-2 md:border-l md:border-ink")}>
                <div className="flex items-center gap-3">
                  <Sprite grid={icon(r.ic)} scale={3} />
                  <span className="cap">{r.n} / {r.tag}</span>
                </div>
                <h3 className="mt-6 text-[30px] leading-[1.08] font-semibold tracking-[-0.035em] md:text-[38px]">{r.title}</h3>
                <p className="mt-4 max-w-[460px] text-[17px] leading-relaxed text-dim">{r.text}</p>
              </div>
              <Tiles shades={[...r.shades]} seed={r.seed} cols={14} rows={9} className={cn("min-h-[340px]", i % 2 === 0 && "md:border-l md:border-ink")}>
                <div className="grid min-h-[340px] place-items-center p-8">
                  <div className="w-full max-w-[380px] bg-background p-5 shadow-[0_0_0_1px_var(--ink),6px_6px_0_0_var(--ink)]">{r.card}</div>
                </div>
              </Tiles>
            </div>
          ))}
        </section>

        {/* facts label */}
        <section id="facts" className="frame grid scroll-mt-16 gap-12 border-b border-ink px-6 py-20 md:grid-cols-[5fr_6fr] md:px-12 md:py-28">
          <div>
            <p className="cap">Model card</p>
            <h2 className="mt-4 text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[56px]">Read the label.</h2>
            <p className="mt-5 max-w-[440px] text-[18px] leading-[1.55] text-dim">Everything Lemon 1 does, in one panel. No fine print.</p>
            <a href="chat.html" className="btn-lemon mt-8 no-underline">Try Lemon 1 <ArrowRight className="size-4" /></a>
          </div>
          <div className="w-full max-w-[460px] justify-self-center border-2 border-ink bg-panel p-4 md:justify-self-end">
            <div className="text-[40px] leading-none font-extrabold tracking-[-0.04em]">Reasoning Facts</div>
            <div className="rule-thin mt-2 pt-1 text-[15px]">Serving size <b className="font-semibold">1 message</b></div>
            <div className="rule-heavy mt-1 flex items-end justify-between pt-1">
              <span className="text-[15px] font-bold">Model</span>
              <span className="text-[30px] leading-none font-extrabold tracking-[-0.03em]">Lemon 1</span>
            </div>
            <div className="rule-mid mt-1" />
            {FACTS.map(([k, v, sub]) => (
              <div key={k} className={cn("rule-thin flex justify-between py-1 text-[15px]", sub && "pl-5")}>
                <span className={sub ? "" : "font-bold"}>{k}</span><span>{v}</span>
              </div>
            ))}
            <div className="rule-heavy mt-1 pt-2 text-[12.5px] leading-snug">
              <div className="flex justify-between"><span>Developer</span><span>Yixuan</span></div>
              <p className="mt-2 text-ink/70">* Lemon can make mistakes. Check important info.</p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-b border-ink bg-lemon">
          <div className="frame flex flex-col items-start gap-8 border-ink/20 px-6 py-20 md:flex-row md:items-end md:justify-between md:px-12">
            <h2 className="text-[48px] leading-[0.95] font-semibold tracking-[-0.05em] md:text-[80px]">Go on.<br />Squeeze it.</h2>
            <div className="flex items-center gap-6">
              <div className="hidden gap-3 sm:flex">{LEVELS.map((l) => <EffortMark key={l} level={l} scale={3} />)}</div>
              <a href="chat.html" className="btn-ink no-underline">Open Lemon chat <ArrowRight className="size-4" /></a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink text-paper">
        <div className="frame grid gap-10 border-white/10 px-6 py-14 md:grid-cols-[2fr_1fr_1fr] md:px-12">
          <div>
            <a href="#" className="inline-flex items-center gap-2.5 text-paper no-underline" aria-label="Lemon home">
              <Mark scale={3} className="-mt-2" />
              <span className="text-[34px] leading-none font-semibold tracking-[-0.045em]">lemon</span>
            </a>
            <p className="mt-4 max-w-[300px] text-[14px] text-paper/60">A reasoning model for chat, code and tools.</p>
          </div>
          <div>
            <div className="cap !text-paper/50">Product</div>
            <ul className="mt-4 grid gap-2 text-[15px]">
              <li><a href="chat.html" className="text-paper/80 no-underline hover:text-lemon">Lemon chat</a></li>
              <li><a href="#effort" className="text-paper/80 no-underline hover:text-lemon">Reasoning effort</a></li>
            </ul>
          </div>
          <div>
            <div className="cap !text-paper/50">Model</div>
            <ul className="mt-4 grid gap-2 text-[15px]">
              <li><a href="#skills" className="text-paper/80 no-underline hover:text-lemon">Skills</a></li>
              <li><a href="#facts" className="text-paper/80 no-underline hover:text-lemon">Model card</a></li>
            </ul>
          </div>
          <div className="cap !text-paper/40 md:col-span-3">© 2026 Lemon · by Yixuan</div>
        </div>
      </footer>
    </div>
  )
}
