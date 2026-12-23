import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowUp, Check, ChevronDown, ChevronRight, Copy, Menu, PanelLeft, RotateCcw, Square, SquarePen, Trash2 } from "lucide-react"

import { EffortMark, Logo } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DEFAULT_MODELS, EFFORTS, fetchModels, fetchOnline, streamChat, type Effort, type Model, type Msg } from "@/lib/api"
import { markdown } from "@/lib/markdown"
import { cn } from "@/lib/utils"

type Chat = { id: string; title: string; messages: Msg[]; at?: number }
const KEY = "lemon.chats.v2"
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const load = (): Chat[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]") } catch { return [] } }
const savedEffort = (): Effort => {
  const v = localStorage.getItem("lemon.effort")
  return v === "low" || v === "medium" || v === "high" ? v : "medium"
}

function groupChats(chats: Chat[]) {
  const day = 86400000, now = Date.now()
  const groups: [string, Chat[]][] = [["Today", []], ["Previous 7 days", []], ["Older", []]]
  for (const c of chats) {
    const age = now - (c.at ?? now)
    groups[age < day ? 0 : age < 7 * day ? 1 : 2][1].push(c)
  }
  return groups.filter(([, cs]) => cs.length)
}

function Sidebar({ chats, current, onNew, onOpen, onDelete, onClose }: {
  chats: Chat[]; current: string | null
  onNew: () => void; onOpen: (id: string) => void; onDelete: (id: string) => void; onClose?: () => void
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-3">
        <Logo className="px-2" />
        {onClose && (
          <Button variant="ghost" size="icon-sm" className="rounded-lg text-muted-foreground" aria-label="Close sidebar" onClick={onClose}><PanelLeft /></Button>
        )}
      </div>
      <div className="px-2">
        <button type="button" onClick={onNew} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] hover:bg-sidebar-accent">
          <SquarePen className="size-4" /> New chat
        </button>
      </div>
      <ScrollArea className="mt-4 min-h-0 flex-1 px-2">
        {groupChats(chats).map(([label, cs]) => (
          <div key={label} className="mb-4">
            <div className="px-2.5 pb-1 text-[12px] text-muted-foreground">{label}</div>
            <ul>
              {cs.map((c) => (
                <li key={c.id} className={cn("group flex items-center rounded-lg hover:bg-sidebar-accent", c.id === current && "bg-sidebar-accent")}>
                  <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-[14px]">{c.title}</button>
                  <button type="button" aria-label="Delete chat" onClick={() => onDelete(c.id)}
                    className="mr-1.5 grid size-6 place-items-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100">
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </ScrollArea>
    </div>
  )
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label} onClick={onClick} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function Message({ m, last, busy, onRetry }: { m: Msg; last: boolean; busy: boolean; onRetry: () => void }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] bg-secondary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{m.content}</div>
      </div>
    )
  }
  const pending = !m.content && !m.error
  const secs = m.thinkMs ? Math.max(1, Math.round(m.thinkMs / 1000)) : 1
  return (
    <div className="group/msg">
      {m.think && (
        <Collapsible open={open} onOpenChange={setOpen} className="mb-3">
          <CollapsibleTrigger className="flex items-center gap-1 text-[14px] text-muted-foreground hover:text-foreground">
            <span className={cn(pending && "shimmer")}>{pending ? "Thinking" : `Thought for ${secs}s`}</span>
            <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-2 max-h-80 overflow-y-auto border-l border-border pl-4 text-[14px] leading-relaxed whitespace-pre-wrap text-muted-foreground">{m.think}</div>
          </CollapsibleContent>
        </Collapsible>
      )}
      {m.error ? (
        <p className="text-[15px] text-muted-foreground">{m.error}</p>
      ) : m.content ? (
        <div className="prose-lemon text-[15px] leading-7 [overflow-wrap:anywhere]" dangerouslySetInnerHTML={{ __html: markdown(m.content) }} />
      ) : !m.think ? (
        <span className="blink inline-block h-4 w-2.5 bg-ink" aria-label="Lemon is replying" />
      ) : null}
      {!pending && !(last && busy) && (
        <div className={cn("mt-1 -ml-2 flex gap-0.5 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100", last && "opacity-100")}>
          {m.content && (
            <IconAction label={copied ? "Copied" : "Copy"} onClick={() => navigator.clipboard.writeText(m.content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400) })}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </IconAction>
          )}
          {last && <IconAction label="Try again" onClick={onRetry}><RotateCcw className="size-4" /></IconAction>}
        </div>
      )}
    </div>
  )
}

function ModelPicker({ models, model, setModel, effort, setEffort }: {
  models: Model[]; model: string; setModel: (id: string) => void; effort: Effort; setEffort: (e: Effort) => void
}) {
  const info = models.find((m) => m.id === model) ?? models[0]
  const eff = EFFORTS.find((e) => e.id === effort) ?? EFFORTS[1]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[14px] hover:bg-accent data-[state=open]:bg-accent">
          <EffortMark level={effort} scale={1} />
          <span className="font-medium">{info.name}</span>
          <span className="text-muted-foreground">{eff.name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={6} className="w-60 rounded-xl p-1">
        <DropdownMenuLabel className="px-2 py-1.5 text-[12px] font-normal text-muted-foreground">Model</DropdownMenuLabel>
        {models.map((m) => (
          <DropdownMenuItem key={m.id} onSelect={() => setModel(m.id)} className="rounded-lg px-2 py-1.5 text-[14px]">
            <span className="flex flex-1 flex-col"><span>{m.name}</span><span className="text-[12px] text-muted-foreground">{m.blurb}</span></span>
            {m.id === model && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="rounded-lg px-2 py-1.5 text-[14px]">
            <span className="flex-1">Reasoning effort</span>
            <span className="flex items-center gap-2 text-muted-foreground"><EffortMark level={effort} scale={1} />{eff.name}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent sideOffset={6} className="w-56 rounded-xl p-1">
            <DropdownMenuRadioGroup value={effort} onValueChange={(v) => setEffort(v as Effort)}>
              {EFFORTS.map((e) => (
                <DropdownMenuRadioItem key={e.id} value={e.id} className="rounded-lg py-1.5 text-[14px]">
                  <EffortMark level={e.id} scale={1} className="mr-1" />
                  <span className="flex flex-col">
                    <span>{e.name}</span>
                    <span className="text-[12px] text-muted-foreground">{e.blurb}</span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>(load)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [models, setModels] = useState<Model[]>(DEFAULT_MODELS)
  const [model, setModel] = useState("lemon-1")
  const [effort, setEffort] = useState<Effort>(savedEffort)
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState<AbortController | null>(null)
  const [online, setOnline] = useState<boolean | null>(null)
  const [sheet, setSheet] = useState(false)
  const [side, setSide] = useState(true)
  const scroller = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)

  const current = useMemo(() => chats.find((c) => c.id === currentId) ?? null, [chats, currentId])

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 60))) }, [chats])
  useEffect(() => { localStorage.setItem("lemon.effort", effort) }, [effort])
  useEffect(() => {
    fetchModels().then(setModels)
    const tick = () => fetchOnline().then(setOnline)
    tick()
    const id = setInterval(tick, 30000)
    return () => clearInterval(id)
  }, [])

  // Arriving from the landing page's ask box: chat.html?effort=high&q=...
  const fromLanding = useRef(false)
  useEffect(() => {
    if (fromLanding.current) return
    fromLanding.current = true
    const p = new URLSearchParams(location.search)
    const e = p.get("effort")
    if (e === "low" || e === "medium" || e === "high") setEffort(e)
    const q = p.get("q")
    if (p.has("q") || p.has("effort")) history.replaceState(null, "", location.pathname)
    if (q) setPending(q)
  }, [])
  const [pending, setPending] = useState<string | null>(null)
  useEffect(() => {
    if (pending) { setPending(null); send(pending) }
  }, [pending]) // eslint-disable-line react-hooks/exhaustive-deps

  const stick = useRef(true)
  const toBottom = useCallback(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [])
  useEffect(toBottom, [current?.messages, toBottom])

  useEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = Math.min(el.scrollHeight, 220) + "px"
  }, [input])

  const patchLast = (id: string, f: (m: Msg) => Msg) =>
    setChats((cs) => cs.map((c) => (c.id === id ? { ...c, messages: [...c.messages.slice(0, -1), f(c.messages[c.messages.length - 1])] } : c)))

  async function run(cid: string, history: { role: Msg["role"]; content: string }[]) {
    stick.current = true
    const ctrl = new AbortController()
    setBusy(ctrl)
    let got = false
    try {
      await streamChat(model, effort, history, (e) => {
        if (e.text || e.think) got = true
        patchLast(cid, (m) => ({
          ...m,
          think: e.think ? (m.think ?? "") + e.think : m.think,
          content: e.text ? m.content + e.text : m.content,
          error: e.error ?? m.error,
          ms: e.done ? e.ms : m.ms,
          tokens: e.done ? e.tokens : m.tokens,
          thinkMs: e.done ? e.thinkMs : m.thinkMs,
        }))
      }, ctrl.signal)
    } catch (err) {
      if ((err as Error).name !== "AbortError") patchLast(cid, (m) => ({ ...m, error: "Couldn't reach Lemon. Check your connection and try again." }))
    } finally {
      patchLast(cid, (m) => (m.content || m.error ? m : { ...m, error: ctrl.signal.aborted ? "Stopped." : got ? undefined : "No answer came back. Try again." }))
      setBusy(null)
      ta.current?.focus()
    }
  }

  const clean = (ms: Msg[]) => ms.filter((m) => !m.error && (m.role === "user" || m.content)).map(({ role, content }) => ({ role, content }))

  function send(text: string) {
    text = text.trim()
    if (!text || busy) return
    setInput("")
    let id = currentId
    const history = clean(current?.messages ?? [])
    const user: Msg = { role: "user", content: text }
    const reply: Msg = { role: "assistant", content: "", think: "", model, effort }
    if (!id) {
      id = uid()
      const cid = id
      setChats((cs) => [{ id: cid, title: text.slice(0, 60), messages: [user, reply], at: Date.now() }, ...cs])
      setCurrentId(id)
    } else {
      const cid = id
      setChats((cs) => {
        const c = cs.find((x) => x.id === cid)!
        return [{ ...c, messages: [...c.messages, user, reply], at: Date.now() }, ...cs.filter((x) => x.id !== cid)]
      })
    }
    run(id, [...history, { role: "user", content: text }])
  }

  function retry() {
    if (!current || busy) return
    const msgs = current.messages.slice(0, -1)
    const cid = current.id
    setChats((cs) => cs.map((c) => (c.id === cid ? { ...c, messages: [...msgs, { role: "assistant", content: "", think: "", model, effort }] } : c)))
    run(cid, clean(msgs))
  }

  const newChat = () => { if (!busy) { setCurrentId(null); setSheet(false); ta.current?.focus() } }
  const openChat = (id: string) => { if (!busy) { setCurrentId(id); setSheet(false) } }
  const deleteChat = (id: string) => {
    if (busy && id === currentId) return
    setChats((cs) => cs.filter((c) => c.id !== id))
    if (id === currentId) setCurrentId(null)
  }
  const empty = !current || current.messages.length === 0

  const composer = (
    <form className="w-full" onSubmit={(e) => { e.preventDefault(); if (busy) busy.abort(); else send(input) }}>
      <div className="bg-panel p-2 shadow-[0_0_0_1px_var(--ink),5px_5px_0_0_var(--ink)]">
        <label htmlFor="msg" className="sr-only">Message Lemon</label>
        <Textarea id="msg" ref={ta} rows={1} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything" autoFocus
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input) } }}
          className="max-h-56 min-h-10 resize-none border-0 bg-transparent px-3 pt-2 text-[15px] shadow-none placeholder:text-dim focus-visible:ring-0 focus-visible:outline-none" />
        <div className="flex items-center gap-2 pt-1">
          <ModelPicker models={models} model={model} setModel={setModel} effort={effort} setEffort={setEffort} />
          <Button type="submit" size="icon" className="ml-auto mr-1 size-9 bg-lemon text-ink shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)] hover:bg-[#ffdc5c] disabled:bg-secondary disabled:text-dim disabled:shadow-[0_0_0_1px_var(--line)] disabled:opacity-100"
            disabled={!busy && !input.trim()} aria-label={busy ? "Stop" : "Send"}>
            {busy ? <Square className="size-3.5 fill-current" /> : <ArrowUp className="size-[18px]" />}
          </Button>
        </div>
      </div>
    </form>
  )

  return (
    <TooltipProvider>
      <div className="flex h-dvh bg-background">
        {side && (
          <aside className="hidden w-[260px] shrink-0 bg-sidebar md:block">
            <Sidebar chats={chats} current={currentId} onNew={newChat} onOpen={openChat} onDelete={deleteChat} onClose={() => setSide(false)} />
          </aside>
        )}
        <Sheet open={sheet} onOpenChange={setSheet}>
          <SheetContent side="left" className="w-[280px] bg-sidebar p-0">
            <SheetTitle className="sr-only">Chats</SheetTitle>
            <Sidebar chats={chats} current={currentId} onNew={newChat} onOpen={openChat} onDelete={deleteChat} />
          </SheetContent>
        </Sheet>

        <main className="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
          <div aria-hidden className={cn("chat-glow", !empty && "chat-glow--gone")}><span /><span /><span /></div>
          <header className="flex h-14 shrink-0 items-center gap-1 px-2">
            <Button variant="ghost" size="icon" className="rounded-lg text-muted-foreground md:hidden" aria-label="Show chats" onClick={() => setSheet(true)}><Menu /></Button>
            {!side && (
              <>
                <Button variant="ghost" size="icon" className="hidden rounded-lg text-muted-foreground md:inline-flex" aria-label="Open sidebar" onClick={() => setSide(true)}><PanelLeft /></Button>
                <Button variant="ghost" size="icon" className="hidden rounded-lg text-muted-foreground md:inline-flex" aria-label="New chat" onClick={newChat}><SquarePen /></Button>
              </>
            )}
            <span className="truncate px-2 text-[14px] text-muted-foreground">{current?.title}</span>
            <Button variant="ghost" size="icon" className="ml-auto rounded-lg text-muted-foreground md:hidden" aria-label="New chat" onClick={newChat}><SquarePen /></Button>
            {online === false && <span className="ml-auto hidden px-3 text-[13px] text-muted-foreground md:block">Lemon is offline</span>}
          </header>

          {empty ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-[12vh]">
              <h1 className="mb-8 text-center text-[34px] leading-none font-semibold tracking-[-0.04em] sm:text-[44px]">What can I <span className="bg-lemon px-1.5 [box-shadow:inset_0_-4px_0_0_var(--lemon-deep)]">help</span> with?</h1>
              <div className="w-full max-w-[740px]">{composer}</div>
            </div>
          ) : (
            <>
              <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120 }}
                   className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
                <div className="mx-auto grid max-w-[740px] gap-8 px-4 pt-4 pb-10"
                     onClick={(e) => {
                       const b = (e.target as HTMLElement).closest(".copy") as HTMLButtonElement | null
                       if (b) navigator.clipboard.writeText(b.nextElementSibling?.textContent ?? "").then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1400) })
                     }}>
                  {current.messages.map((m, i) => (
                    <Message key={i} m={m} last={i === current.messages.length - 1} busy={!!busy} onRetry={retry} />
                  ))}
                </div>
              </div>
              <div className="mx-auto w-full max-w-[772px] px-4">
                {composer}
                <p className="py-2.5 text-center text-[12px] text-dim">Lemon can make mistakes. Check important info.</p>
              </div>
            </>
          )}
        </main>
      </div>
    </TooltipProvider>
  )
}
