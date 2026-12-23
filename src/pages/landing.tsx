import { ArrowRight, ArrowUp, ChevronDown, Code2, Gauge, MessageSquare, Wrench } from "lucide-react"

import { Logo } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const CAPABILITIES = [
  { icon: MessageSquare, title: "Chat", text: "Everyday questions, writing help and clear explanations, in plain language." },
  { icon: Code2, title: "Code", text: "Python, JavaScript and more, in real code blocks you can copy into your editor." },
  { icon: Wrench, title: "Tools", text: "For facts it shouldn't guess, Lemon calls a tool: a calculator, search, weather or the time." },
  { icon: Gauge, title: "Reasoning effort", text: "Choose how long Lemon thinks before it answers, from instant to careful." },
]

const EFFORTS = [
  { name: "Low", bars: 1, text: "Answers right away. Best for quick questions and chat." },
  { name: "Medium", bars: 2, text: "Thinks briefly first. A good default for most things." },
  { name: "High", bars: 3, text: "Works the problem through and checks itself. Slower, more careful." },
]

const SPECS = [
  ["Model", "Lemon 1"],
  ["Skills", "Chat, code, tool calls"],
  ["Reasoning effort", "Low, medium, high"],
  ["Tools", "Calculator, search, weather, time"],
  ["Memory", "Under 1 GB"],
  ["Hardware", "One 2-core CPU, no GPU"],
  ["Built by", "Yixuan"],
]

function Header() {
  return (
    <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {[["Overview", "#overview"], ["Capabilities", "#capabilities"], ["Reasoning", "#reasoning"], ["Specs", "#specs"]].map(([l, h]) => (
            <Button key={h} variant="ghost" size="sm" asChild className="rounded-full px-3 text-[14px] text-muted-foreground hover:text-foreground">
              <a href={h}>{l}</a>
            </Button>
          ))}
        </nav>
        <Button asChild className="h-9 rounded-full px-4 text-[14px]">
          <a href="chat.html">Try Lemon</a>
        </Button>
      </div>
    </header>
  )
}

/** Static product shot: what a Lemon chat looks like. */
function Preview() {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_120%_at_0%_0%,oklch(0.94_0_0),oklch(0.86_0_0)_55%,oklch(0.78_0_0))] p-4 sm:p-10 md:p-16">
      <div className="mx-auto max-w-2xl rounded-[22px] border border-border bg-background p-5 shadow-[0_30px_80px_-30px_oklch(0_0_0/0.35)] sm:p-7">
        <div className="flex justify-end">
          <div className="max-w-[80%] rounded-[20px] rounded-br-md bg-secondary px-4 py-2.5 text-[15px]">What's 17.5% of 2,340, and is that more than 400?</div>
        </div>
        <div className="mt-5 text-[13px] text-muted-foreground">Thought for 2 seconds</div>
        <div className="mt-2 font-mono text-[12.5px] text-muted-foreground">calculator(“2340 * 0.175”) → 409.5</div>
        <p className="mt-3 text-[15px] leading-7">17.5% of 2,340 is <strong className="font-semibold">409.5</strong>, so yes, it's a little more than 400, by 9.5.</p>
        <div className="mt-6 flex items-center gap-2 rounded-full border border-border px-2 py-1.5 pl-4">
          <span className="flex-1 text-[14px] text-muted-foreground">Message Lemon…</span>
          <span className="hidden items-center gap-1 rounded-full border border-border px-3 py-1 text-[12px] sm:flex">Medium <ChevronDown className="size-3" /></span>
          <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"><ArrowUp className="size-4" /></span>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <Header />
      <main>
        <section id="overview" className="mx-auto max-w-7xl px-6 pt-20 pb-16 text-center md:pt-32">
          <p className="text-[14px] font-medium text-muted-foreground">Introducing Lemon 1</p>
          <h1 className="mx-auto mt-5 max-w-4xl text-5xl font-medium tracking-[-0.045em] text-balance md:text-7xl">A small assistant that thinks as long as you need.</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Lemon 1 chats, writes code and calls tools, with a reasoning effort you control. It runs on one small server.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild className="h-11 rounded-full px-6 text-[15px]">
              <a href="chat.html">Try Lemon <ArrowRight data-icon="inline-end" /></a>
            </Button>
            <Button asChild variant="outline" className="h-11 rounded-full px-6 text-[15px]">
              <a href="#capabilities">Learn more</a>
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-28">
          <Preview />
        </section>

        <section id="capabilities" className="mx-auto max-w-7xl px-6 py-20">
          <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="text-3xl font-medium tracking-[-0.035em] md:text-4xl">What Lemon can do</h2>
              <p className="mt-4 max-w-sm text-muted-foreground">Built for the everyday: quick answers, working code and the facts it should look up rather than guess.</p>
            </div>
            <div className="grid gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2">
              {CAPABILITIES.map((c) => (
                <div key={c.title} className="bg-background p-7">
                  <c.icon className="size-5" />
                  <h3 className="mt-8 text-lg font-medium tracking-tight">{c.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="reasoning" className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-7xl px-6 py-24 md:py-32">
            <p className="text-[14px] font-medium text-primary-foreground/60">Reasoning effort</p>
            <h2 className="mt-4 max-w-3xl text-4xl font-medium tracking-[-0.04em] text-balance md:text-6xl">Fast when it can be. Careful when it counts.</h2>
            <div className="mt-16 grid gap-4 md:grid-cols-3">
              {EFFORTS.map((e) => (
                <Card key={e.name} className="rounded-3xl border-white/12 bg-white/[0.04] text-primary-foreground ring-0">
                  <CardContent className="p-7">
                    <div className="flex items-end gap-1.5" aria-hidden>
                      {[1, 2, 3].map((b) => (
                        <span key={b} className={`w-2 rounded-full ${b <= e.bars ? "bg-primary-foreground" : "bg-primary-foreground/20"}`} style={{ height: 8 + b * 8 }} />
                      ))}
                    </div>
                    <h3 className="mt-10 text-2xl font-medium tracking-tight">{e.name}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-primary-foreground/65">{e.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="specs" className="mx-auto max-w-7xl px-6 py-24 md:py-32">
          <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="text-3xl font-medium tracking-[-0.035em] md:text-4xl">Specs</h2>
              <p className="mt-4 max-w-sm text-muted-foreground">Lemon 1 is built to be light. Every answer comes straight from one small CPU server.</p>
            </div>
            <dl>
              {SPECS.map(([k, v], i) => (
                <div key={k}>
                  {i > 0 && <Separator />}
                  <div className="flex items-center justify-between gap-6 py-5">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right">{v}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-32 text-center">
          <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-6xl">Ask Lemon anything.</h2>
          <Button asChild className="mt-9 h-11 rounded-full px-6 text-[15px]">
            <a href="chat.html">Try Lemon <ArrowRight data-icon="inline-end" /></a>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-4">
          <div><Logo /></div>
          {[
            ["Product", [["Try Lemon", "chat.html"], ["Capabilities", "#capabilities"]]],
            ["Model", [["Reasoning effort", "#reasoning"], ["Specs", "#specs"]]],
          ].map(([h, links]) => (
            <div key={h as string}>
              <div className="text-[14px] font-medium">{h as string}</div>
              <ul className="mt-4 grid gap-2.5">
                {(links as string[][]).map(([l, href]) => (
                  <li key={l}><a href={href} className="text-[14px] text-muted-foreground hover:text-foreground">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
          <div className="text-[14px] text-muted-foreground md:text-right">Lemon by Yixuan © 2026</div>
        </div>
      </footer>
    </div>
  )
}
