import { useId } from "react"

import { cn } from "@/lib/utils"

/** Lemon symbol: a lemon slice (half disc) with the rind and segments cut out. Uses currentColor. */
export function Mark({ className }: { className?: string }) {
  const id = "lm" + useId().replace(/[^a-zA-Z0-9]/g, "")
  return (
    <svg viewBox="0 -3.5 24 24" className={cn("size-5", className)} aria-hidden="true">
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#fff" />
        <g stroke="#000" strokeWidth="1.5" strokeLinecap="round" fill="none">
          <path d="M4.6 7A7.4 7.4 0 0 0 19.4 7" />
          <path d="M12 7L6.77 12.23M12 7V14.4M12 7L17.23 12.23" />
        </g>
      </mask>
      <path d="M2 7A10 10 0 0 0 22 7Z" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  )
}

/** Wordmark: symbol + lowercase "lemon", tight tracking. */
export function Logo({ className, href = "./" }: { className?: string; href?: string }) {
  return (
    <a href={href} className={cn("inline-flex items-center gap-[6px] text-foreground", className)} aria-label="Lemon home">
      <Mark className="size-[22px]" />
      <span className="text-[19px] leading-none font-semibold tracking-[-0.055em]">lemon</span>
    </a>
  )
}
