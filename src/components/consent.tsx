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
    <div className="veil-in fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-[2px]">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-body"
        className="pix-in grid w-full max-w-[760px] overflow-hidden bg-panel shadow-[0_0_0_1px_var(--ink),8px_8px_0_0_var(--ink)] outline-none md:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col p-7 md:p-9">
          <p className="cap">Before you start</p>
          <h2 id="consent-title" className="mt-3 text-[28px] leading-[1.1] font-semibold tracking-[-0.035em]">We use chats to make Lemon better</h2>
          <div id="consent-body" className="mt-4 grid gap-3 text-[15px] leading-relaxed text-dim">
            <p>As a guest, the messages you send and Lemon's replies are saved and may be used to train and improve future models.</p>
            <p>We don't save your IP address or anything else that identifies you. Please don't share private or sensitive information.</p>
          </div>
          <label className="mt-6 flex cursor-pointer items-start gap-3 text-[15px] select-none">
            <input type="checkbox" checked={deny} onChange={(e) => setDeny(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#15130e]" />
            <span>Don't save my chats or use them for training</span>
          </label>
          <button type="button" onClick={done} disabled={left > 0}
            className={cn("btn-ink mt-7 !h-12 w-full justify-center disabled:cursor-not-allowed disabled:bg-secondary disabled:text-dim")}>
            {left > 0 ? `Continue in ${left}` : "Continue"}
          </button>
        </div>
        <div aria-hidden className="consent-glow relative order-first h-28 md:order-none md:h-auto"><span /><span /><span /></div>
      </div>
    </div>
  )
}
