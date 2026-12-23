import { useEffect, useState } from "react"
import { ArrowUpRight, BarChart3, BookOpen, ChevronDown, FlaskConical, KeyRound, ScrollText } from "lucide-react"

import { Logo } from "@/components/brand"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { defaultBase, PUBLIC_BASE, store, useStore } from "@/lib/console"
import { cn } from "@/lib/utils"
import Docs from "./docs"
import Keys from "./keys"
import Logs from "./logs"
import Playground, { type Seed } from "./playground"
import { Dot } from "./ui"
import Usage from "./usage"

/* The developer console: an app shell with a sidebar, an environment and key switcher, and five sections. */

const SECTIONS = [
  { id: "playground", name: "Playground", icon: FlaskConical },
  { id: "keys", name: "API keys", icon: KeyRound },
  { id: "usage", name: "Usage", icon: BarChart3 },
  { id: "logs", name: "Logs", icon: ScrollText },
  { id: "docs", name: "Docs", icon: BookOpen },
] as const
type Section = (typeof SECTIONS)[number]["id"]

const fromHash = (): Section => {
  const h = location.hash.slice(1).split("/")[0]
  return (SECTIONS.some((s) => s.id === h) ? h : "playground") as Section
}
const host = (b: string) => { try { return new URL(b).host } catch { return b } }
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname) ? `${location.origin}/v1` : null

/** Is the API answering? Polled every 30 s from /models' sibling health check. */
function useOnline(base: string) {
  const [up, setUp] = useState<boolean | null>(null)
  useEffect(() => {
    let off = false
    const check = () => fetch(base.replace(/\/v1\/?$/, "") + "/api/health", { cache: "no-store" })
      .then((r) => r.json()).then((j) => !off && setUp(!!j.online)).catch(() => !off && setUp(false))
    setUp(null); check()
    const t = setInterval(check, 30_000)
    return () => { off = true; clearInterval(t) }
  }, [base])
  return up
}

export default function Console() {
  const [section, setSection] = useState<Section>(fromHash)
  const [base, setBaseRaw] = useState(defaultBase)
  const [seed, setSeed] = useState<Seed | null>(null)
  const { keys: allKeys, active, logs } = useStore()
  const keys = allKeys.filter((k) => k.base === base)
  const key = keys.find((k) => k.id === active) ?? keys[0] ?? null
  const online = useOnline(base)

  useEffect(() => {
    const on = () => setSection(fromHash())
    addEventListener("hashchange", on)
    return () => removeEventListener("hashchange", on)
  }, [])
  useEffect(() => { document.title = `${SECTIONS.find((s) => s.id === section)!.name} · Lemon Console` }, [section])

  const go = (s: string) => { location.hash = s }
  const setBase = (b: string) => { setBaseRaw(b); localStorage.setItem("lemon.console.base", b) }
  const envs = [{ name: "Production", base: PUBLIC_BASE }, ...(LOCAL ? [{ name: "This server", base: LOCAL }] : [])]
  const env = envs.find((e) => e.base === base)?.name ?? "Custom"

  return (
    <div className="flex min-h-dvh flex-col md:grid md:h-dvh md:grid-cols-[220px_minmax(0,1fr)] md:grid-rows-[52px_minmax(0,1fr)]">
      {/* sidebar */}
      <aside className="flex flex-col border-ink bg-panel md:row-span-2 md:border-r">
        <div className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line px-5">
          <Logo className="!text-[19px]" />
          <span className="bg-ink px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-paper uppercase">Console</span>
        </div>
        <nav aria-label="Console" className="flex gap-1 overflow-x-auto px-3 py-2 md:flex-col md:gap-0.5 md:py-4">
          {SECTIONS.map(({ id, name, icon: Icon }) => (
            <a key={id} href={`#${id}`} aria-current={section === id ? "page" : undefined}
              className={cn("relative flex h-9 shrink-0 items-center gap-2.5 px-3 text-[14px] no-underline transition-colors",
                section === id ? "bg-ink font-medium text-paper" : "text-dim hover:bg-secondary hover:text-ink")}>
              <Icon className="size-4" />{name}
              {id === "logs" && logs.length > 0 && <span className={cn("ml-auto font-mono text-[11px]", section === id ? "text-paper/60" : "text-dim")}>{logs.length}</span>}
            </a>
          ))}
        </nav>
        <div className="mt-auto hidden flex-col gap-1 border-t border-line px-3 py-3 text-[13px] md:flex">
          <a href="status.html" className="flex h-8 items-center gap-2.5 px-3 text-dim no-underline hover:text-ink">
            <Dot tone={online == null ? "idle" : online ? "ok" : "bad"} pulse={!!online} />
            {online == null ? "Checking…" : online ? "API operational" : "API unreachable"}
          </a>
          <a href="chat.html" className="flex h-8 items-center gap-2.5 px-3 text-dim no-underline hover:text-ink">Chat <ArrowUpRight className="size-3.5" /></a>
          <a href="./" className="flex h-8 items-center gap-2.5 px-3 text-dim no-underline hover:text-ink">lemon.bot.nu <ArrowUpRight className="size-3.5" /></a>
        </div>
      </aside>

      {/* top bar */}
      <header className="flex h-[52px] shrink-0 items-center gap-3 border-y border-ink bg-background px-4 md:border-t-0 md:px-6">
        <span className="hidden text-[14px] text-dim sm:inline">Console</span>
        <span className="hidden text-line sm:inline">/</span>
        <span className="text-[14px] font-medium">{SECTIONS.find((s) => s.id === section)!.name}</span>

        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger className="picker flex h-8 items-center gap-2 px-2.5 text-[13px] shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1px_var(--ink)]">
              <Dot tone={online == null ? "idle" : online ? "ok" : "bad"} />
              <span className="font-medium">{env}</span><span className="hidden font-mono text-[12px] text-dim lg:inline">{host(base)}</span>
              <ChevronDown className="size-3.5 text-dim" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="lemon-menu w-72 p-1">
              <DropdownMenuLabel className="text-[11px] tracking-[0.04em] text-dim uppercase">Environment</DropdownMenuLabel>
              {envs.map((e) => (
                <DropdownMenuItem key={e.base} onSelect={() => setBase(e.base)} className="flex flex-col items-start gap-0">
                  <span className="text-[13px] font-medium">{e.name}{e.base === base && " ✓"}</span>
                  <span className="font-mono text-[11px] text-dim">{e.base}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => { const b = prompt("Base URL, ending in /v1", base); if (b) setBase(b.trim().replace(/\/+$/, "")) }} className="text-[13px]">Custom base URL…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger className="picker flex h-8 max-w-[220px] items-center gap-2 px-2.5 text-[13px] shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1px_var(--ink)]">
              <KeyRound className="size-3.5 shrink-0 text-dim" />
              <span className={cn("truncate", key ? "font-medium" : "text-dim")}>{key ? key.name : "No key"}</span>
              <ChevronDown className="size-3.5 shrink-0 text-dim" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="lemon-menu w-64 p-1">
              <DropdownMenuLabel className="text-[11px] tracking-[0.04em] text-dim uppercase">API key for requests</DropdownMenuLabel>
              {keys.map((k) => (
                <DropdownMenuItem key={k.id} onSelect={() => store.setActive(k.id)} className="flex items-center justify-between gap-3">
                  <span className="truncate text-[13px]">{k.name}{k.id === key?.id && " ✓"}</span><code className="font-mono text-[11px] text-dim">{k.prefix}</code>
                </DropdownMenuItem>
              ))}
              {!keys.length && <p className="px-2 py-1.5 text-[13px] text-dim">No keys for {host(base)} yet.</p>}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => go("keys")} className="text-[13px]">Manage keys…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main key={section} className="console-in flex min-h-0 flex-1 flex-col">
        {section === "playground" && <Playground base={base} apiKey={key} seed={seed} go={go} />}
        {section === "keys" && <Keys base={base} keys={keys} active={key?.id ?? null} />}
        {section === "usage" && <Usage base={base} keys={keys} />}
        {section === "logs" && <Logs logs={logs} open={(body) => { setSeed({ body, n: Date.now() }); go("playground") }} />}
        {section === "docs" && <Docs />}
      </main>
    </div>
  )
}
