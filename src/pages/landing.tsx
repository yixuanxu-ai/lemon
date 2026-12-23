import { useEffect, useRef, useState } from "react"
import { ArrowRight, Brain, Code2, MessageSquare, Wrench } from "lucide-react"

import { Logo, PhaseIcon } from "@/components/brand"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { createScene, type Pose } from "@/lib/lemon-scene"

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const seg = (x: number, a: number, b: number) => ease(clamp((x - a) / (b - a)))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const PHASES = [
  { n: "I", name: "Waxing crescent", title: "Chat", lit: 0.22, light: 2.2, icon: MessageSquare,
    text: "Everyday questions, writing help and quick explanations. Lemon keeps answers short and says so when it doesn't know." },
  { n: "II", name: "First quarter", title: "Code", lit: 0.5, light: 1.55, icon: Code2,
    text: "Python, JavaScript and more, in real code blocks you can copy straight into your editor." },
  { n: "III", name: "Waxing gibbous", title: "Tools", lit: 0.78, light: 0.8, icon: Wrench,
    text: "For facts it shouldn't guess, Lemon calls a tool: a calculator, search, weather or the time." },
  { n: "IV", name: "Full", title: "Think", lit: 1, light: 0.05, icon: Brain,
    text: "Switch to Lemon 1 Think and it works the problem through first, then gives you the answer." },
]

const TELEMETRY = [
  ["Class", "Chat model"],
  ["Modes", "Flash · Think"],
  ["Memory", "< 1 GB"],
  ["Host", "1 × 2-core CPU"],
]

const SPECS = [
  ["Designation", "Lemon 1 (LMN-01)"],
  ["Modes", "Lemon 1 · Lemon 1 Think"],
  ["Skills", "Chat, code, tool calls, reasoning"],
  ["Tools", "Calculator, search, weather, time"],
  ["Memory", "Under 1 GB"],
  ["Hardware", "One 2-core CPU, no GPU"],
  ["Built by", "Yixuan"],
  ["Status", "In orbit"],
]

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {[["Phases", "#phases"], ["Core sample", "#core"], ["Specs", "#specs"]].map(([l, h]) => (
            <Button key={h} variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href={h}>{l}</a>
            </Button>
          ))}
        </nav>
        <Button asChild size="sm" className="rounded-full px-4">
          <a href="chat.html">Open chat</a>
        </Button>
      </div>
    </header>
  )
}

export default function Landing() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const phasesRef = useRef<HTMLElement>(null)
  const coreRef = useRef<HTMLElement>(null)
  const specsRef = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let scene: ReturnType<typeof createScene>
    try { scene = createScene(el) } catch { el.remove(); return }
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    const cur: Pose = { x: 0.25, y: 0, s: 1, rx: 0.3, ry: 0, rz: -0.5, phase: 1.0, split: 0, rings: 1, starDrift: 0 }
    let raf = 0, last = performance.now(), lastIdx = -1

    const target = (t: number): Pose => {
      const m = innerWidth < 768
      const prog = (node: HTMLElement | null, mode: "through" | "enter") => {
        if (!node) return 0
        const r = node.getBoundingClientRect()
        return mode === "through" ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : clamp((innerHeight - r.top) / innerHeight)
      }
      const hp = clamp(scrollY / innerHeight)
      const q = prog(phasesRef.current, "through")
      const cp = prog(coreRef.current, "enter")
      const sp = prog(specsRef.current, "enter")
      const spin = reduce ? 0 : t * 0.25

      const p: Pose = { x: m ? 0 : 0.24, y: m ? 0.22 : 0, s: m ? 0.62 : 1, rx: 0.32, ry: spin, rz: -0.45, phase: 1.05, split: 0, rings: 1, starDrift: scrollY * 0.0004 }
      // into the phases: centre-right, light starts behind the planet
      const a = seg(hp, 0.25, 1)
      p.x = lerp(p.x, m ? 0 : 0.22, a); p.s = lerp(p.s, m ? 0.7 : 1.08, a); p.rz = lerp(p.rz, -0.2, a)
      p.phase = lerp(p.phase, PHASES[0].light, a)
      // sweep the light through the four phases
      const f = q * (PHASES.length - 1)
      const i = Math.min(PHASES.length - 2, Math.floor(f))
      if (q > 0) p.phase = lerp(PHASES[i].light, PHASES[i + 1].light, ease(clamp(f - i)))
      const idx = Math.min(PHASES.length - 1, Math.round(f))
      if (idx !== lastIdx) { lastIdx = idx; setPhase(idx) }
      // core sample: fully lit, opens up, rings fade
      const c = seg(cp, 0.15, 0.85)
      p.split = c; p.rings = 1 - 0.85 * c; p.rx = lerp(p.rx, 0.75, c); p.rz = lerp(p.rz, 0, c)
      p.x = lerp(p.x, m ? 0 : 0.24, c); p.y = lerp(p.y, m ? 0.28 : 0.12, c); p.s = lerp(p.s, m ? 0.55 : 0.8, c)
      // specs: closes, parks to the left
      const s = seg(sp, 0, 0.9)
      p.split = lerp(p.split, 0, s); p.rings = lerp(p.rings, 1, s); p.rx = lerp(p.rx, 0.3, s); p.rz = lerp(p.rz, 0.35, s)
      p.x = lerp(p.x, m ? 0.3 : -0.27, s); p.y = lerp(p.y, m ? 0.34 : -0.05, s); p.s = lerp(p.s, m ? 0.35 : 0.7, s); p.phase = lerp(p.phase, 0.9, s)
      return p
    }

    const onResize = () => scene.resize()
    addEventListener("resize", onResize)
    const frame = (now: number) => {
      const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const goal = target(t), k = 1 - Math.pow(0.0006, dt)
      for (const key of Object.keys(goal) as (keyof Pose)[]) cur[key] = key === "ry" || key === "starDrift" ? goal[key] : lerp(cur[key], goal[key], k)
      scene.render(cur, reduce ? 0 : t)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); scene.dispose() }
  }, [])

  const active = PHASES[phase]

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      {/* deep space: faint nebula glow + observatory grid */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_50%_at_75%_35%,oklch(0.3_0.06_270/0.55),transparent_70%),radial-gradient(40%_35%_at_15%_85%,oklch(0.32_0.07_60/0.18),transparent_70%)]" />
      <div aria-hidden className="bg-grid pointer-events-none fixed inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
      <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-dvh w-full" />

      <Header />

      <main className="relative z-10">
        {/* hero */}
        <section className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col justify-between px-5 pt-[30vh] md:pt-24">
          <div className="max-w-xl">
            <Badge variant="outline" className="mb-6 gap-2 rounded-full border-border bg-background/40 px-3 py-1 font-mono text-[11px] tracking-[0.12em] uppercase backdrop-blur">
              <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" /><span className="relative inline-flex size-2 rounded-full bg-primary" /></span>
              LMN-01 · Now observable
            </Badge>
            <h1 className="text-6xl font-semibold tracking-[-0.045em] text-balance md:text-8xl">Lemon 1</h1>
            <p className="mt-4 text-2xl font-medium tracking-tight text-foreground/90 md:text-3xl">A small model in a steady orbit.</p>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground md:text-lg">
              Chat, code, tool calls and step-by-step reasoning, served from a single small server. Built by Yixuan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-11 rounded-full px-6 text-[15px]">
                <a href="chat.html?model=lemon-1">Start chatting <ArrowRight data-icon="inline-end" /></a>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6 text-[15px] backdrop-blur">
                <a href="chat.html?model=lemon-1-think">Try Think mode</a>
              </Button>
            </div>
          </div>

          <div className="mt-16 mb-6">
            <div className="label-mono mb-3 flex justify-between"><span>RA 12h 03m 41s · DEC +23° 17′</span><span className="hidden sm:inline">Telemetry</span></div>
            <dl className="grid grid-cols-2 border-y border-border md:grid-cols-4">
              {TELEMETRY.map(([k, v], i) => (
                <div key={k} className={`py-4 ${i % 2 ? "pl-4" : ""} md:pl-4 ${i ? "md:border-l md:border-border" : "md:pl-0"}`}>
                  <dt className="label-mono">{k}</dt>
                  <dd className="mt-1.5 font-mono text-sm">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* phases: sticky scroll, the light sweeps around the planet */}
        <section id="phases" ref={phasesRef} className="relative h-[420vh]">
          <div className="sticky top-14 mx-auto flex h-[calc(100dvh-3.5rem)] max-w-6xl items-end px-5 pb-10 md:items-center md:pb-0">
            <div className="w-full max-w-md">
              <div className="label-mono mb-6">Phases · {String(phase + 1).padStart(2, "0")} / 04</div>
              <Card key={active.n} className="animate-in fade-in slide-in-from-bottom-3 border-border/70 bg-card/70 backdrop-blur-xl duration-500">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <PhaseIcon lit={active.lit} />
                    <span className="label-mono">Phase {active.n} · {active.name}</span>
                  </div>
                  <CardTitle className="mt-4 flex items-center gap-2 text-3xl font-semibold tracking-tight">
                    <active.icon className="size-6 text-primary" /> {active.title}
                  </CardTitle>
                  <CardDescription className="text-base leading-relaxed">{active.text}</CardDescription>
                </CardHeader>
              </Card>
              <div className="mt-6 flex gap-2" aria-hidden>
                {PHASES.map((p, i) => (
                  <div key={p.n} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= phase ? "bg-primary" : "bg-border"}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* core sample: the planet opens */}
        <section id="core" ref={coreRef} className="mx-auto max-w-6xl px-5 pt-[62vh] pb-24 md:pt-[70vh]">
          <div className="label-mono mb-3">Core sample</div>
          <h2 className="max-w-2xl text-4xl font-semibold tracking-[-0.035em] text-balance md:text-6xl">Bright on the outside. Useful all the way through.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Ask", "“Explain recursion like I'm five.”"],
              ["Build", "“Write a debounce function in JavaScript.”"],
              ["Measure", "“What's 17.5% of 2,340?” → calculator"],
              ["Reason", "“Plan a lemonade stand budget, step by step.”"],
            ].map(([k, v], i) => (
              <Card key={k} className="border-border/70 bg-card/60 backdrop-blur-xl">
                <CardContent className="flex h-full flex-col gap-6 pt-1">
                  <span className="label-mono">{String(i + 1).padStart(2, "0")} · {k}</span>
                  <p className="text-[15px] leading-relaxed text-foreground/90">{v}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* specs */}
        <section id="specs" ref={specsRef} className="mx-auto grid max-w-6xl gap-10 px-5 py-28 md:grid-cols-2 md:py-40">
          <div className="hidden md:block" />
          <div>
            <div className="label-mono mb-3">Mission profile</div>
            <h2 className="text-4xl font-semibold tracking-[-0.035em] md:text-5xl">Small body. Clear signal.</h2>
            <p className="mt-4 max-w-md text-muted-foreground">Lemon 1 is built to be light. It runs on one small CPU server with no GPU, and every answer comes straight from it.</p>
            <Card className="mt-8 border-border/70 bg-card/70 py-0 backdrop-blur-xl">
              <dl>
                {SPECS.map(([k, v], i) => (
                  <div key={k}>
                    {i > 0 && <Separator />}
                    <div className="flex items-center justify-between gap-6 px-5 py-3.5">
                      <dt className="label-mono">{k}</dt>
                      <dd className="text-right text-sm">{v}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        </section>

        {/* call to action */}
        <section className="mx-auto max-w-6xl px-5 pb-28 text-center">
          <div className="label-mono mb-4">Clear skies tonight</div>
          <h2 className="text-5xl font-semibold tracking-[-0.045em] text-balance md:text-7xl">Ask Lemon anything.</h2>
          <Button asChild size="lg" className="mt-8 h-12 rounded-full px-7 text-base">
            <a href="chat.html">Open chat <ArrowRight data-icon="inline-end" /></a>
          </Button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6">
          <Logo />
          <span className="label-mono">LMN-01 · Built by Yixuan · 2026</span>
        </div>
      </footer>
    </div>
  )
}
