import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowUp, Check, ChevronDown, ChevronRight, Menu, SquarePen, Square, Trash2 } from "lucide-react"

import { Logo, Mark } from "@/components/brand"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DEFAULT_MODELS, EFFORTS, fetchModels, fetchOnline, streamChat, type Effort, type Model, type Msg } from "@/lib/api"
import { markdown } from "@/lib/markdown"
import { cn } from "@/lib/utils"

type Chat = { id: string; title: string; messages: Msg[] }
const KEY = "lemon.chats.v2"
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const load = (): Chat[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]") } catch { return [] } }

const SUGGESTIONS = [
  "Explain recursion like I'm five",
  "Write a JavaScript debounce function",
  "What's 17.5% of 2,340?",
  "Plan a lemonade stand budget",
]

function Sidebar({ chats, current, online, onNew, onOpen, onDelete }: {
  chats: Chat[]; current: string | null; online: boolean | null
  onNew: () => void; onOpen: (id: string) => void; onDelete: (id: string) => void
}) {
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex h-11 items-center px-2"><Logo /></div>
      <Button onClick={onNew} variant="ghost" className="h-10 justify-start gap-2 rounded-xl px-3 text-[14px]">
        <SquarePen /> New chat
      </Button>
      <div className="px-3 pt-3 text-[12px] font-medium text-muted-foreground">Chats</div>
      <ScrollArea className="-mx-1 min-h-0 flex-1 px-1">
        <ul className="grid gap-0.5">
          {chats.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No chats yet.</li>}
          {chats.map((c) => (
            <li key={c.id} className={cn("group flex items-center rounded-xl hover:bg-sidebar-accent", c.id === current && "bg-sidebar-accent")}>
              <button type="button" onClick={() => onOpen(c.id)} className={cn("min-w-0 flex-1 truncate px-3 py-2 text-left text-sm", c.id === current ? "text-foreground" : "text-muted-foreground")}>
                {c.title}
              </button>
              <Button variant="ghost" size="icon-sm" aria-label="Delete chat" onClick={() => onDelete(c.id)} className="mr-1 rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      </ScrollArea>
      <div className="flex items-center gap-2 border-t border-sidebar-border px-3 pt-3 pb-1">
        <span className={cn("size-2 rounded-full", online ? "bg-foreground" : "border border-muted-foreground")} />
        <span className="text-[12px] text-muted-foreground">{online ? "Lemon is online" : online === false ? "Lemon is offline" : "Connecting…"}</span>
      </div>
    </div>
  )
}

function Message({ m, models }: { m: Msg; models: Model[] }) {
  const [open, setOpen] = useState(false)
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-[22px] rounded-br-md bg-secondary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{m.content}</div>
      </div>
    )
  }
  void models
  const secs = m.thinkMs ? Math.max(1, Math.round(m.thinkMs / 1000)) : 0
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-border"><Mark className="size-4" /></div>
      <div className="min-w-0 flex-1 pt-0.5">
        {m.think && (
          <Collapsible open={open} onOpenChange={setOpen} className="mb-3">
            <CollapsibleTrigger className="group flex items-center gap-1 text-[14px] text-muted-foreground hover:text-foreground">
              <span className={cn(!m.content && !m.error && "animate-pulse")}>{m.content || m.error ? `Thought for ${secs || 1} second${secs === 1 ? "" : "s"}` : "Thinking…"}</span>
              <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-2 max-h-72 overflow-y-auto border-l-2 border-border pl-4 text-[14px] leading-relaxed whitespace-pre-wrap text-muted-foreground">{m.think}</div>
            </CollapsibleContent>
          </Collapsible>
        )}
        {m.error ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{m.error}</div>
        ) : m.content ? (
          <div className="prose-lemon text-[15px] leading-7 [overflow-wrap:anywhere]" dangerouslySetInnerHTML={{ __html: markdown(m.content) }} />
        ) : (
          <div className="flex gap-1.5 py-2" aria-label="Lemon is replying">
            {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-pulse rounded-full bg-foreground" style={{ animationDelay: `${i * 160}ms` }} />)}
          </div>
        )}
        {m.ms && !m.error ? <div className="mt-3 text-[12px] text-muted-foreground">{m.tokens ?? 0} tokens · {(m.ms / 1000).toFixed(1)}s · {m.effort ?? "medium"} effort</div> : null}
      </div>
    </div>
  )
}

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>(load)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [models, setModels] = useState<Model[]>(DEFAULT_MODELS)
  const [model, setModel] = useState("lemon-1")
  const [effort, setEffort] = useState<Effort>(() => (["low", "medium", "high"].includes(localStorage.getItem("lemon.effort") ?? "") ? localStorage.getItem("lemon.effort") as Effort : "medium"))
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState<AbortController | null>(null)
  const [online, setOnline] = useState<boolean | null>(null)
  const [sheet, setSheet] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)

  const current = useMemo(() => chats.find((c) => c.id === currentId) ?? null, [chats, currentId])
  const modelInfo = models.find((m) => m.id === model) ?? models[0]

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 60))) }, [chats])
  useEffect(() => { localStorage.setItem("lemon.effort", effort) }, [effort])
  const effortInfo = EFFORTS.find((e) => e.id === effort) ?? EFFORTS[1]
  useEffect(() => {
    fetchModels().then(setModels)
    const tick = () => fetchOnline().then(setOnline)
    tick()
    const id = setInterval(tick, 30000)
    return () => clearInterval(id)
  }, [])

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

  async function send(text: string) {
    text = text.trim()
    if (!text || busy) return
    setInput("")
    let id = currentId
    const history = (current?.messages ?? []).filter((m) => !m.error && (m.role === "user" || m.content)).map(({ role, content }) => ({ role, content }))
    const user: Msg = { role: "user", content: text }
    const reply: Msg = { role: "assistant", content: "", think: "", model, effort }
    if (!id) {
      id = uid()
      const chat: Chat = { id, title: text.slice(0, 48), messages: [user, reply] }
      setChats((cs) => [chat, ...cs])
      setCurrentId(id)
    } else {
      const cid = id
      setChats((cs) => {
        const c = cs.find((x) => x.id === cid)!
        return [{ ...c, messages: [...c.messages, user, reply] }, ...cs.filter((x) => x.id !== cid)]
      })
    }
    stick.current = true
    const ctrl = new AbortController()
    setBusy(ctrl)
    const cid = id
    let got = false
    try {
      await streamChat(model, effort, [...history, { role: "user", content: text }], (e) => {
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
      if ((err as Error).name !== "AbortError") patchLast(cid, (m) => ({ ...m, error: "Couldn't reach Lemon. Is the server running?" }))
    } finally {
      patchLast(cid, (m) => (m.content || m.error ? m : { ...m, error: ctrl.signal.aborted ? "Stopped." : got ? undefined : "No answer came back." }))
      setBusy(null)
      ta.current?.focus()
    }
  }

  const newChat = () => { if (!busy) { setCurrentId(null); setSheet(false); ta.current?.focus() } }
  const openChat = (id: string) => { if (!busy) { setCurrentId(id); setSheet(false) } }
  const deleteChat = (id: string) => {
    if (busy && id === currentId) return
    setChats((cs) => cs.filter((c) => c.id !== id))
    if (id === currentId) setCurrentId(null)
  }
  const sidebar = <Sidebar chats={chats} current={currentId} online={online} onNew={newChat} onOpen={openChat} onDelete={deleteChat} />

  return (
    <TooltipProvider>
      <div className="flex h-dvh bg-background">
        <aside className="hidden w-72 shrink-0 border-r border-sidebar-border bg-sidebar md:block">{sidebar}</aside>
        <Sheet open={sheet} onOpenChange={setSheet}>
          <SheetContent side="left" className="w-72 bg-sidebar p-0">
            <SheetTitle className="sr-only">Chats</SheetTitle>
            {sidebar}
          </SheetContent>
        </Sheet>

        <main className="relative flex min-w-0 flex-1 flex-col">
          <header className="relative flex h-14 shrink-0 items-center gap-2 px-3 md:px-5">
            <Button variant="ghost" size="icon" className="rounded-full md:hidden" aria-label="Show chats" onClick={() => setSheet(true)}><Menu /></Button>
            <span className="truncate text-[15px] font-medium">{modelInfo.name}</span>
            <Badge variant="secondary" className="ml-1 rounded-full text-[11px] font-normal">{effortInfo.name} effort</Badge>
          </header>

          <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120 }}
               className="relative min-h-0 flex-1 overflow-y-auto" aria-live="polite">
            {!current || current.messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center gap-8 px-5 pb-10 text-center">
                <div>
                  <h1 className="text-3xl font-medium tracking-[-0.035em] md:text-4xl">What can I help with?</h1>
                  <p className="mt-2 text-muted-foreground">Turn reasoning effort up for harder problems.</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <Button key={s} variant="outline" className="h-9 rounded-full px-4 text-[13px] font-normal text-muted-foreground hover:text-foreground" onClick={() => send(s)}>{s}</Button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto grid max-w-3xl gap-7 px-4 py-8 md:px-6"
                   onClick={(e) => {
                     const b = (e.target as HTMLElement).closest(".copy") as HTMLButtonElement | null
                     if (b) navigator.clipboard.writeText(b.nextElementSibling?.textContent ?? "").then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1400) })
                   }}>
                {current.messages.map((m, i) => <Message key={i} m={m} models={models} />)}
              </div>
            )}
          </div>

          <form className="relative mx-auto w-full max-w-3xl px-3 pb-2 md:px-6" onSubmit={(e) => { e.preventDefault(); if (busy) busy.abort(); else send(input) }}>
            <div className="rounded-[28px] border border-border bg-background p-2 shadow-[0_8px_30px_-12px_oklch(0_0_0/0.18)] transition-colors focus-within:border-foreground/25">
              <label htmlFor="msg" className="sr-only">Message Lemon</label>
              <Textarea id="msg" ref={ta} rows={1} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message Lemon…" autoFocus
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input) } }}
                className="max-h-56 min-h-11 resize-none border-0 bg-transparent px-3 pt-2.5 text-[15px] shadow-none focus-visible:ring-0 dark:bg-transparent" />
              <div className="flex items-center gap-2 px-1 pt-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-9 gap-1.5 rounded-full px-3 text-[14px]">
                      {modelInfo.name} <ChevronDown className="text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className="w-64 rounded-2xl p-1.5">
                    <DropdownMenuLabel className="text-[12px] font-medium text-muted-foreground">Model</DropdownMenuLabel>
                    {models.map((m) => (
                      <DropdownMenuItem key={m.id} onSelect={() => setModel(m.id)} className="gap-3 rounded-xl px-2.5 py-2">
                        <span className="flex-1"><span className="block text-sm font-medium">{m.name}</span><span className="block text-xs text-muted-foreground">{m.blurb}</span></span>
                        {m.id === model && <Check />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="h-9 gap-2 rounded-full px-3 text-[14px]" aria-label={`Reasoning effort: ${effortInfo.name}`}>
                      <span className="flex items-end gap-0.5" aria-hidden>
                        {[1, 2, 3].map((b) => <span key={b} className={cn("w-[3px] rounded-full", b <= EFFORTS.indexOf(effortInfo) + 1 ? "bg-foreground" : "bg-foreground/20")} style={{ height: 4 + b * 3 }} />)}
                      </span>
                      {effortInfo.name}
                      <ChevronDown className="text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className="w-64 rounded-2xl p-1.5">
                    <DropdownMenuLabel className="text-[12px] font-medium text-muted-foreground">Reasoning effort</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {EFFORTS.map((e) => (
                      <DropdownMenuItem key={e.id} onSelect={() => setEffort(e.id)} className="gap-3 rounded-xl px-2.5 py-2">
                        <span className="flex-1"><span className="block text-sm font-medium">{e.name}</span><span className="block text-xs text-muted-foreground">{e.blurb}</span></span>
                        {e.id === effort && <Check />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <span className="ml-auto hidden items-center gap-1 text-xs text-muted-foreground sm:flex"><Kbd>Enter</Kbd> to send</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button type="submit" size="icon" className="size-9 rounded-full" disabled={!busy && !input.trim()} aria-label={busy ? "Stop" : "Send"}>
                      {busy ? <Square className="fill-current" /> : <ArrowUp className="size-[18px]" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{busy ? "Stop" : "Send"}</TooltipContent>
                </Tooltip>
              </div>
            </div>
            <p className="py-2 text-center text-xs text-muted-foreground">Lemon can make mistakes. Check important facts.</p>
          </form>
        </main>
      </div>
    </TooltipProvider>
  )
}
