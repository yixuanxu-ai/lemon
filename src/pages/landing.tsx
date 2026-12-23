import { useEffect, useState } from "react"
import { Menu } from "lucide-react"

import "@/landing.css"
import { Logo, Mark } from "@/components/brand"
import { Sprite, Walker, bigLemon, mascot } from "@/components/pixel"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

const BIG_LEMON = bigLemon()
const THINKER = mascot(0, "think")

const NAV = [["The model", "#model"], ["Reasoning", "#reasoning"], ["Skills", "#skills"], ["How it works", "#how"]]

/* ---------- hero: an example conversation that plays on a loop (clearly labelled as an example) ---------- */

const SCRIPT = [
  { k: "ask", t: "what's 17.5% of 2,340, and is that over 400?" },
  { k: "think", t: "17.5% means 0.175 × 2340. use the calculator to be exact." },
  { k: "tool", t: "calculator(2340 * 0.175) → 409.5" },
  { k: "say", t: "17.5% of 2,340 is 409.5, so yes: it's over 400, by 9.5." },
] as const

function Screen() {
  const [step, setStep] = useState(0)
  const [chars, setChars] = useState(0)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setStep(SCRIPT.length); return }
    const line = SCRIPT[step]
    if (!line) { const t = setTimeout(() => { setStep(0); setChars(0) }, 3800); return () => clearTimeout(t) }
    if (chars < line.t.length) { const t = setTimeout(() => setChars((c) => c + 1), line.k === "ask" ? 38 : 22); return () => clearTimeout(t) }
    const t = setTimeout(() => { setStep((s) => s + 1); setChars(0) }, 700)
    return () => clearTimeout(t)
  }, [step, chars])

  const shown = (i: number) => (i < step ? SCRIPT[i].t : i === step ? SCRIPT[i].t.slice(0, chars) : "")
  const thinking = step === 1
  const filled = step === 0 ? 0 : step === 1 ? Math.round((chars / SCRIPT[1].t.length) * 12) : 20
  return (
    <div className="screen relative w-full max-w-[500px] p-6 pt-7">
      <span className="label chip" style={{ ["--c" as string]: "var(--rose)" }}>Example · Lemon 1</span>
      <div className="min-h-[300px] text-[15px] leading-relaxed">
        <p className="text-leaf">&gt; {shown(0)}{step === 0 && <span className="blink">_</span>}</p>
        {step >= 1 && (
          <div className="mt-4 text-dim">
            <div className="flex items-center gap-2 text-[13px] tracking-[1px]">
              <Sprite grid={THINKER} scale={2} />
              {thinking ? <span className="blink">THINKING...</span> : <span>THOUGHT FOR 2S</span>}
            </div>
            <p className="mt-2 border-l-4 border-line pl-3 text-[14px]">{shown(1)}</p>
          </div>
        )}
        {step >= 2 && <p className="mt-4 font-mono text-[13px] text-sky">{shown(2)}</p>}
        {step >= 3 && <p className="mt-4 text-[17px] text-white">{shown(3)}{step === 3 && <span className="blink">_</span>}</p>}
      </div>
      <div className="mt-5 flex gap-1">{Array.from({ length: 20 }, (_, i) => <span key={i} className={cn("bar-cell flex-1", i < filled && "on")} />)}</div>
      <div className="mt-2 flex justify-between text-[12px] tracking-[1px] text-dim">
        <span>effort: medium</span>
        <span>{step >= SCRIPT.length ? "done" : thinking ? "reasoning..." : "answering..."}</span>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section className="world">
      {[[12, 18], [28, 9], [47, 22], [63, 12], [82, 20], [91, 7]].map(([l, t], i) => (
        <span key={i} className="twinkle" style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${i * 0.37}s` }} />
      ))}
      <span className="cloud" style={{ top: 70, animationDuration: "70s", animationDelay: "-20s" }} />
      <span className="cloud" style={{ top: 150, animationDuration: "95s", animationDelay: "-60s", opacity: 0.7, scale: "0.7" }} />
      <Sprite grid={BIG_LEMON} scale={5} className="sun" />
      <div className="hills back" />
      <div className="hills" />
      <div className="ground" />
      <span className="stroll" style={{ animationDuration: "38s", animationDelay: "-6s" }}><Walker scale={4} /></span>
      <span className="stroll rev" style={{ animationDuration: "52s", animationDelay: "-30s" }}><Walker scale={3} /></span>
      <span className="idle" style={{ left: "6%" }}><Sprite grid={THINKER} scale={4} /></span>

      <div className="relative mx-auto grid max-w-[1160px] grid-cols-[minmax(0,1fr)] items-center gap-14 px-6 pt-16 pb-[220px] lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div>
          <h1 className="text-[64px] leading-[0.95] [text-shadow:4px_4px_0_#000] sm:text-[88px] lg:text-[100px]">
            Lemon 1<br />thinks<br /><span className="text-lemon">first.</span>
          </h1>
          <p className="mt-7 max-w-[470px] text-[18px] leading-[1.55] [text-shadow:2px_2px_0_#000]">
            Ask in plain words. <span className="text-lemon">Lemon 1</span> answers right away or thinks it through first, and you choose how hard.
            It writes code and reaches for tools when guessing won't do.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="chat.html" className="btn-px">Start chatting</a>
            <a href="#reasoning" className="btn-px ghost">How it thinks</a>
          </div>
        </div>
        <Screen />
      </div>
    </section>
  )
}

/* ---------- sections ---------- */

const STATS = [
  ["REASONING", "on", true],
  ["MODEL", "Lemon 1"],
  ["EFFORT", "low · med · high"],
  ["TOOLS", "4 built in"],
  ["INPUT", "text"],
  ["MADE BY", "Yixuan"],
] as const

const EFFORTS = [
  { name: "Low", c: "var(--leaf)", bars: 4, text: "Answers right away. For chat and quick questions." },
  { name: "Medium", c: "var(--lemon)", bars: 10, text: "Thinks briefly, then answers. The default." },
  { name: "High", c: "var(--tang)", bars: 20, text: "Thinks it all the way through and checks its work." },
]

const SKILLS = [
  { name: "chat", c: "var(--lemon)", text: "Plain-language answers, writing help, explanations that don't waffle.", chip: "core" },
  { name: "code", c: "var(--sky)", text: "Python, JavaScript and friends, in code blocks you can copy straight out.", chip: "core" },
  { name: "tools", c: "var(--leaf)", text: "Calculator, search, weather and the time, for answers it shouldn't guess.", chip: "core" },
  { name: "think", c: "var(--tang)", text: "Step-by-step reasoning on math and logic, as long as you let it.", chip: "effort" },
  { name: "remember", c: "var(--rose)", text: "Keeps the whole conversation in mind, so follow-ups just work.", chip: "chat" },
  { name: "write long", c: "#c4b5fd", text: "Long answers when you need them: guides, plans, full functions.", chip: "chat" },
]

const STEPS = [
  { n: "01", c: "var(--lemon)", title: "You ask", text: "Type it the way you'd say it. Pick an effort, or leave it on medium." },
  { n: "02", c: "var(--tang)", title: "Lemon thinks", text: "On medium and high it reasons first. You can open its thinking and read along." },
  { n: "03", c: "var(--leaf)", title: "Tools if needed", text: "Exact math or live facts? It calls a tool and uses the result." },
  { n: "04", c: "var(--sky)", title: "It answers", text: "A clear reply, with code you can copy. Ask a follow-up any time." },
]

function Header() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <nav className="sticky top-0 z-30 bg-black shadow-[0_4px_0_0_var(--line)]">
        <div className="mx-auto flex h-[60px] max-w-[1160px] items-center gap-6 px-6">
          <Logo />
          <div className="ml-auto hidden items-center gap-6 text-[15px] md:flex">
            {NAV.map(([l, h]) => <a key={h} href={h} className="hop inline-block text-dim no-underline hover:text-white">{l}</a>)}
            <a href="chat.html" className="btn-px small">Try Lemon</a>
          </div>
          <button type="button" className="ml-auto grid size-10 place-items-center md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
        </div>
      </nav>
      <a href="chat.html" className="group relative z-20 block bg-lemon py-2.5 text-[14px] tracking-[1px] text-black no-underline">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center gap-3 px-6">
          <b className="bg-black px-2 py-0.5 font-normal text-lemon">NEW</b>
          <span>Lemon 1 is out, and it thinks before it talks</span>
          <span className="ml-auto group-hover:underline">try reasoning effort →</span>
        </div>
      </a>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-72 border-l-4 border-line bg-black p-6">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <nav className="mt-8 grid gap-2 text-[20px]">
            {NAV.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="py-2 no-underline">{l}</a>)}
            <a href="chat.html" className="btn-px mt-4 justify-center">Try Lemon</a>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  )
}

export default function Landing() {
  return (
    <div className="min-h-dvh bg-black">
      <Header />
      <main>
        <Hero />
        <div className="rind" aria-hidden />

        {/* stats */}
        <div className="mx-auto grid max-w-[1160px] grid-cols-2 gap-x-6 gap-y-7 px-6 py-10 sm:grid-cols-3 lg:grid-cols-6">
          {STATS.map(([k, v, bar]) => (
            <div key={k}>
              <div className="text-[12px] tracking-[2px] text-dim">{k}</div>
              <div className="mt-2 flex items-center gap-2 text-[19px]">
                {bar && <span className="flex gap-0.5">{Array.from({ length: 6 }, (_, i) => <span key={i} className="h-3.5 w-2 bg-leaf" />)}</span>}
                {v}
              </div>
            </div>
          ))}
        </div>

        {/* the model */}
        <section id="model" className="mx-auto max-w-[1160px] scroll-mt-20 px-6 py-24">
          <span className="sticker">The model</span>
          <h2 className="text-[40px] leading-none sm:text-[56px]">One model, three speeds.</h2>
          <p className="mt-4 mb-12 max-w-[640px] text-[18px] leading-[1.5] text-[#b9b4a8]">
            Lemon 1 handles chat, code and tools. Reasoning effort decides how long it thinks before it answers, from not at all to properly.
          </p>
          <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
            <article className="notch m-1 bg-panel">
              <div className="flex h-16 items-center justify-between bg-[linear-gradient(90deg,var(--panel)_35%,#2a2408)] px-6">
                <span className="text-[30px]">Lemon 1</span>
                <span className="flex items-end gap-2">
                  <Sprite grid={mascot(0)} scale={2} /><Sprite grid={mascot(1, "think")} scale={2} /><Sprite grid={mascot(0)} scale={2} />
                </span>
              </div>
              <div className="p-6">
                <div className="flex items-center gap-3 text-[17px]">Chat · code · tools <span className="chip" style={{ ["--c" as string]: "var(--leaf)" }}>Released</span></div>
                <div className="mt-6 grid place-items-center bg-black py-10">
                  <div className="notch flex items-center gap-3 bg-panel px-5 py-3 text-[16px]">
                    <span>Lemon 1</span><span className="text-dim">Medium</span><span className="text-dim">▾</span>
                  </div>
                  <p className="mt-4 text-[12px] tracking-[1px] text-dim">the model menu in Lemon chat</p>
                </div>
                <ul className="mt-6 grid gap-2.5 text-[15px] text-[#cfcabf]">
                  {["Answers in plain language, without the waffle", "Writes and explains code you can paste straight in", "Calls tools for exact math and live facts", "Free to try in Lemon chat"].map((t) => (
                    <li key={t} className="flex gap-3"><span className="mt-[7px] size-2 shrink-0 bg-lemon" />{t}</li>
                  ))}
                </ul>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a href="chat.html" className="btn-px">Try it now</a>
                  <a href="#how" className="btn-px ghost">How it works</a>
                </div>
              </div>
            </article>

            <article id="reasoning" className="notch m-1 scroll-mt-24 bg-panel" style={{ ["--c" as string]: "#3a3520" }}>
              <div className="flex h-16 items-center bg-[linear-gradient(90deg,var(--panel)_35%,#2b1d08)] px-6 text-[30px]">Reasoning effort</div>
              <div className="grid gap-5 p-6">
                {EFFORTS.map((e) => (
                  <div key={e.name}>
                    <div className="flex items-center justify-between text-[18px]">
                      <span style={{ color: e.c }}>{e.name}</span>
                      <span className="text-[12px] tracking-[1px] text-dim">{e.bars === 4 ? "no thinking" : e.bars === 10 ? "a little thinking" : "lots of thinking"}</span>
                    </div>
                    <div className="mt-2 flex gap-1">
                      {Array.from({ length: 20 }, (_, i) => <span key={i} className="h-3 flex-1" style={{ background: i < e.bars ? e.c : "#23211d" }} />)}
                    </div>
                    <p className="mt-2 text-[15px] text-[#b9b4a8]">{e.text}</p>
                  </div>
                ))}
                <p className="border-t-4 border-dashed border-line pt-4 text-[14px] text-dim">Change it any time from the model menu. It applies to your next message.</p>
              </div>
            </article>
          </div>
        </section>

        {/* skills */}
        <section id="skills" className="mx-auto max-w-[1160px] scroll-mt-20 px-6 pb-24">
          <p className="mb-6 text-[14px] tracking-[3px]"><span className="text-lemon">SKILLS</span> <span className="tracking-normal text-dim">· what Lemon 1 is good at</span></p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SKILLS.map((s) => (
              <div key={s.name} className="notch m-1 flex flex-col bg-panel p-6">
                <div className="text-[26px]" style={{ color: s.c }}>{s.name}</div>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-[#cfcabf]">{s.text}</p>
                <span className="mt-4 self-start text-[12px] tracking-[2px] text-dim uppercase">{s.chip}</span>
              </div>
            ))}
          </div>
        </section>

        {/* how it works */}
        <section id="how" className="scroll-mt-20 bg-[#0e0c14] py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <span className="sticker" style={{ ["--c" as string]: "var(--leaf)" }}>How it works</span>
            <h2 className="text-[40px] leading-none sm:text-[56px]">Ask, think, answer.</h2>
            <p className="mt-4 mb-12 max-w-[640px] text-[18px] leading-[1.5] text-[#b9b4a8]">No setup and no prompts to learn. Type a question and Lemon takes it from there.</p>
            <ol className="grid gap-6 md:grid-cols-4">
              {STEPS.map((s) => (
                <li key={s.n} className="notch m-1 bg-black p-6">
                  <div className="text-[40px] leading-none" style={{ color: s.c }}>{s.n}</div>
                  <div className="mt-4 text-[22px]">{s.title}</div>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#b9b4a8]">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden bg-[linear-gradient(#000_0_58%,#0c1022_58%_68%,#121a34_68%_77%,#182747_77%_86%,#1f3a5a_86%_100%)] pt-28 pb-44 text-center">
          <h2 className="text-[44px] leading-none sm:text-[64px]">Go on, ask it<br /><span className="text-lemon">something.</span></h2>
          <a href="chat.html" className="btn-px mt-10">Start chatting</a>
          <div className="ground !h-[64px]" />
          <span className="stroll !bottom-[56px]" style={{ animationDuration: "30s" }}><Walker scale={3} /></span>
        </section>
      </main>

      <footer className="border-t-4 border-line bg-black">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center gap-6 px-6 py-10 text-[15px]">
          <Logo />
          <div className="flex gap-6 text-dim">
            <a href="chat.html" className="no-underline hover:text-white">Chat</a>
            <a href="#model" className="no-underline hover:text-white">Model</a>
            <a href="#reasoning" className="no-underline hover:text-white">Reasoning</a>
          </div>
          <span className="ml-auto flex items-center gap-2 text-dim"><Mark scale={1} /> © 2026 Lemon, by Yixuan</span>
        </div>
      </footer>
    </div>
  )
}
