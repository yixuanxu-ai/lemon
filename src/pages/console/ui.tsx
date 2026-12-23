import { useState } from "react"
import { Check, Copy } from "lucide-react"

import { copyText } from "@/lib/clipboard"
import { cn } from "@/lib/utils"

/* Small pieces shared by the console's sections. */

export const field = "w-full bg-panel px-3 text-[14px] outline-none shadow-[0_0_0_1px_var(--line)] transition-shadow duration-200 hover:shadow-[0_0_0_1px_var(--ink)] focus:shadow-[0_0_0_2px_var(--ink)] placeholder:text-[#b3ad9c]"
export const RED = "#c2412d"

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className={cn("icon-btn inline-flex items-center gap-1.5 text-[13px] text-dim hover:text-ink", className)}
      onClick={(e) => { e.stopPropagation(); copyText(text).then((ok) => { if (ok) { setDone(true); setTimeout(() => setDone(false), 1400) } }) }}>
      <span key={String(done)} className="icon-swap inline-flex">{done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}</span>
      {label && (done ? "Copied" : label)}
    </button>
  )
}

export function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: React.ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-[12px] font-medium tracking-[0.02em] text-dim uppercase"><span>{children}</span>{hint && <span className="normal-case tracking-normal font-normal">{hint}</span>}</label>
}

export function Tabs<T extends string>({ value, items, onChange, className }: { value: T; items: [T, string][]; onChange: (v: T) => void; className?: string }) {
  const i = items.findIndex(([v]) => v === value)
  return (
    <div className={cn("relative flex", className)} role="tablist">
      {items.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}
          className={cn("h-10 px-4 text-[13px] font-medium transition-colors", v === value ? "text-ink" : "text-dim hover:text-ink")}>{l}</button>
      ))}
      <span aria-hidden className="tab-bar !h-[2px]" style={{ width: `${100 / items.length}%`, transform: `translateX(${i * 100}%)` }} />
    </div>
  )
}

/** A section's heading row: title, one line of help, actions on the right. */
export function Head({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-6 py-5 md:px-8">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.03em]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-dim">{sub}</p>}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="m-auto flex max-w-[380px] flex-col items-center gap-2 py-16 text-center">
      <p className="text-[15px] font-medium">{title}</p>
      {children && <div className="text-[14px] leading-6 text-dim">{children}</div>}
    </div>
  )
}

export function Dot({ tone, pulse }: { tone: "ok" | "bad" | "idle" | "warn"; pulse?: boolean }) {
  return <span className={cn("inline-block size-2 shrink-0", tone === "ok" ? "bg-leaf" : tone === "bad" ? "bg-[#c2412d]" : tone === "warn" ? "bg-rind" : "bg-line", pulse && "pulse")} />
}

export const when = (s: number | null | undefined) => {
  if (!s) return "Never"
  const d = Date.now() / 1000 - s
  if (d < 60) return "Just now"
  if (d < 3600) return `${Math.floor(d / 60)} min ago`
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`
  return new Date(s * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: d > 300 * 86400 ? "numeric" : undefined })
}
export const num = (n: number) => n.toLocaleString()
export const short = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n)
