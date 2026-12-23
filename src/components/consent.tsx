import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

const KEY = "lemon.consent"
const WAIT = 3

/** Every visit as a guest: says chats are collected, offers an opt-out, and holds Continue for 3 seconds so it gets read. */
export function ConsentDialog() {
  // shown on every page load; the last choice is remembered and pre-filled
  const [open, setOpen] = useState(true)
  const [deny, setDeny] = useState(() => localStorage.getItem(KEY) === "deny")
  const [left, setLeft] = useState(WAIT)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    box.current?.focus()
    const id = setInterval(() => setLeft((n) => (n <= 1 ? (clearInterval(id), 0) : n - 1)), 1000)
    return () => clearInterval(id)
  }, [open])

  if (!open) return null
  const done = () => { localStorage.setItem(KEY, deny ? "deny" : "allow"); setOpen(false) }

  return (
    <div className="veil fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-[2px]">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-body"
        className="consent-card grid w-full max-w-[760px] overflow-hidden bg-panel shadow-[0_0_0_1px_var(--ink),8px_8px_0_0_var(--ink)] outline-none md:grid-cols-[1.15fr_1fr]">
        <div className="lines flex flex-col p-7 md:p-9">
          <p className="cap" style={{ "--i": 0 } as React.CSSProperties}>Before you start</p>
          <h2 id="consent-title" style={{ "--i": 1 } as React.CSSProperties} className="mt-3 text-[28px] leading-[1.1] font-semibold tracking-[-0.035em]">We use chats to make Lemon better</h2>
          <div id="consent-body" style={{ "--i": 2 } as React.CSSProperties} className="mt-4 grid gap-3 text-[15px] leading-relaxed text-dim">
            <p>As a guest, the messages you send and Lemon's replies are saved and may be used to train and improve future models.</p>
            <p>We don't save your IP address or anything else that identifies you. Please don't share private or sensitive information.</p>
          </div>
          <label style={{ "--i": 3 } as React.CSSProperties} className="mt-6 flex cursor-pointer items-start gap-3 text-[15px] select-none">
            <input type="checkbox" checked={deny} onChange={(e) => setDeny(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#15130e]" />
            <span>Don't save my chats or use them for training</span>
          </label>
          <button type="button" onClick={done} disabled={left > 0} style={{ "--i": 4 } as React.CSSProperties}
            className={cn("continue mt-7 flex h-12 w-full items-center justify-center text-[15px] font-medium transition-colors duration-300",
              left > 0 ? "cursor-not-allowed bg-secondary text-ink/70" : "ready btn-ink")}>
            {left > 0 && <span className="fill" aria-hidden />}
            {left > 0 ? `Continue in ${left}` : "Continue"}
          </button>
        </div>
        <div aria-hidden className="consent-glow relative order-first h-28 md:order-none md:h-auto"><span /><span /><span /></div>
      </div>
    </div>
  )
}
