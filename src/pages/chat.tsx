import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { Check, Copy, Menu, PanelLeft, RotateCcw, Sparkles, SquarePen, Trash2 } from "lucide-react"

import { Logo } from "@/components/brand"
import { Composer } from "@/components/composer"
import { ConsentDialog } from "@/components/consent"
import { Highlight, reducedMotion, Scramble, Squeeze, StreamingProse, Words } from "@/components/motion"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DEFAULT_MODELS, fetchModels, fetchTitle, streamChat, type Effort, type Model, type Msg } from "@/lib/api"
import { copyText } from "@/lib/clipboard"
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
        <Logo className="px-1.5" />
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
                <li key={c.id} className={cn("chat-row group flex items-center rounded-lg transition-colors hover:bg-sidebar-accent", c.id === current && "bg-sidebar-accent")}>
                  <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-[14px]"><Scramble text={c.title} /></button>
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
      <div className="grid gap-2 border-t border-sidebar-border p-3">
        <a href="login.html?next=upgrade" className="btn-lemon !h-10 justify-center no-underline"><Sparkles className="size-4" /> Upgrade</a>
        <div className="bg-panel p-3 shadow-[0_0_0_1px_var(--ink)]">
          <p className="text-[14px] font-medium">Log in to keep your chats</p>
          <p className="mt-0.5 text-[13px] leading-snug text-dim">Right now they're saved on this device only.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href="login.html" className="btn-ink !h-9 justify-center !px-3 !text-[14px] no-underline">Log in</a>
            <a href="login.html#signup" className="btn-line !h-9 justify-center !px-3 !text-[14px] no-underline">Sign up</a>
          </div>
        </div>
      </div>
    </div>
  )
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label} onClick={onClick} className="icon-btn grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Thinking stays hidden: one line, "Thinking with medium effort for 4s", counting up while it thinks. */
function ThinkingLine({ m, pending }: { m: Msg; pending: boolean }) {
  const started = useRef(Date.now())
  const [, tick] = useState(0)
  useEffect(() => {
    if (!pending) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [pending])
  const secs = Math.max(1, Math.round((pending ? Date.now() - started.current : m.thinkMs ?? 0) / 1000))
  const effort = m.effort ?? "medium"
  return (
    <p role={pending ? "status" : undefined} className="mb-3 flex items-center gap-1.5 text-[14px] text-muted-foreground">
      {pending && <Squeeze className="mr-0.5" />}
      <span className={cn(pending && "sweep")}>{pending ? "Thinking" : "Thought"} with {effort} effort for <span className="tabular-nums">{secs}s</span></span>
    </p>
  )
}

function Message({ m, last, busy, fresh, onRetry }: { m: Msg; last: boolean; busy: boolean; fresh?: boolean; onRetry: () => void }) {
  const [copied, setCopied] = useState(false)
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className={cn("max-w-[75%] bg-secondary px-4 py-2.5", fresh && "bubble-in")}><span className="block text-[15px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{m.content}</span></div>
      </div>
    )
  }
  const pending = !m.content && !m.error
  return (
    <div className="group/msg">
      {m.think && <ThinkingLine m={m} pending={pending} />}
      {m.error ? (
        <p className="text-[15px] text-muted-foreground">{m.error}</p>
      ) : m.content ? (
        <StreamingProse text={m.content} live={last && busy} className="prose-lemon text-[15px] leading-7 [overflow-wrap:anywhere]" />
      ) : !m.think ? (
        <span role="status" aria-label="Lemon is replying" className="inline-flex"><Squeeze /></span>
      ) : null}
      {!pending && !(last && busy) && (
        <div className={cn("mt-1 -ml-2 flex gap-0.5 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100", last && "opacity-100")}>
          {m.content && (
            <IconAction label={copied ? "Copied" : "Copy"} onClick={() => copyText(m.content).then((ok) => { if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1400) } })}>
              {copied ? <Check key="y" className="icon-swap size-4" /> : <Copy key="n" className="icon-swap size-4" />}
            </IconAction>
          )}
          {last && <IconAction label="Try again" onClick={onRetry}><RotateCcw className="size-4" /></IconAction>}
        </div>
      )}
    </div>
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
  const [sheet, setSheet] = useState(false)
  const [side, setSide] = useState(true)
  const scroller = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)

  const current = useMemo(() => chats.find((c) => c.id === currentId) ?? null, [chats, currentId])

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 60))) }, [chats])
  useEffect(() => { localStorage.setItem("lemon.effort", effort) }, [effort])
  useEffect(() => {
    fetchModels().then((m) => { setModels(m); setModel((cur) => (m.some((x) => x.id === cur) ? cur : m[0]?.id ?? cur)) })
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

  function send(text: string, inTransition = false) {
    text = text.trim()
    if (!text || busy) return
    setInput("")
    let id = currentId
    const history = clean(current?.messages ?? [])
    const user: Msg = { role: "user", content: text }
    const reply: Msg = { role: "assistant", content: "", think: "", model, effort }
    if (!id) {
      const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition
      // first message: the composer glides from the centre to the bottom instead of jumping
      if (vt && !inTransition && !reducedMotion()) {
        vt.call(document, () => flushSync(() => send(text, true)))
        return
      }
      id = uid()
      const cid = id
      const fallback = text.replace(/\s+/g, " ").slice(0, 60)
      setChats((cs) => [{ id: cid, title: fallback, messages: [user, reply], at: Date.now() }, ...cs])
      setCurrentId(id)
      // Lemon names the chat from the first message; until then (or if it can't) the first words stand in.
      fetchTitle(text).then((t) => { if (t) setChats((cs) => cs.map((c) => (c.id === cid && c.title === fallback ? { ...c, title: t } : c))) })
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
    <Composer value={input} onChange={setInput} onSubmit={() => send(input)} onStop={() => busy?.abort()} busy={!!busy}
      models={models} model={model} setModel={setModel} effort={effort} setEffort={setEffort} taRef={ta} autoFocus />
  )

  return (
    <TooltipProvider>
      <ConsentDialog />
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
            <span className="truncate px-2 text-[14px] text-muted-foreground">{current && <Scramble key={current.id} text={current.title} />}</span>
            <Button variant="ghost" size="icon" className="ml-auto rounded-lg text-muted-foreground md:hidden" aria-label="New chat" onClick={newChat}><SquarePen /></Button>
          </header>

          {empty ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-[12vh]">
              <h1 data-reveal className="mb-8 text-center text-[34px] leading-none font-semibold tracking-[-0.04em] sm:text-[44px]"><Words text="What can I" /> <Highlight i={3} under={4}>help</Highlight> <Words text="with?" start={4} /></h1>
              <div className="w-full max-w-[740px] [view-transition-name:composer]">{composer}</div>
            </div>
          ) : (
            <>
              <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120 }}
                   className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
                <div className="mx-auto grid max-w-[740px] gap-8 px-4 pt-4 pb-10"
                     onClick={(e) => {
                       const b = (e.target as HTMLElement).closest(".copy") as HTMLButtonElement | null
                       if (b) copyText(b.nextElementSibling?.textContent ?? "").then((ok) => { b.textContent = ok ? "Copied" : "Couldn't copy"; setTimeout(() => (b.textContent = "Copy"), 1400) })
                     }}>
                  {current.messages.map((m, i) => (
                    <Message key={i} m={m} last={i === current.messages.length - 1} busy={!!busy} fresh={!!busy && i === current.messages.length - 2} onRetry={retry} />
                  ))}
                </div>
              </div>
              <div className="mx-auto w-full max-w-[772px] px-4">
                <div className="[view-transition-name:composer]">{composer}</div>
                <p className="py-2.5 text-center text-[12px] text-dim">Lemon can make mistakes. Check important info.</p>
              </div>
            </>
          )}
        </main>
      </div>
    </TooltipProvider>
  )
}
