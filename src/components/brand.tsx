import { cn } from "@/lib/utils"

/** Lemon mark: a ring with a dot. Uses currentColor, so it follows the text colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <a href="./" className={cn("inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight", className)} aria-label="Lemon home">
      <Mark />
      Lemon
    </a>
  )
}
