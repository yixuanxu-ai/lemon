import { cn } from "@/lib/utils"

/** Lemon mark: a small planet with an orbit ring. */
export function LemonMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden="true">
      <ellipse cx="16" cy="16" rx="14.5" ry="5" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.2" transform="rotate(-20 16 16)" />
      <ellipse cx="16" cy="16" rx="7.2" ry="8.6" fill="var(--primary)" transform="rotate(-20 16 16)" />
      <path d="M8.2 21.4 Q16 19.5 23.8 10.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" transform="rotate(0 16 16)" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <a href="./" className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)} aria-label="Lemon home">
      <LemonMark />
      <span className="text-[17px]">Lemon</span>
    </a>
  )
}

/** Moon-phase glyph. lit: 0 (new) .. 1 (full); waxing from the right. */
export function PhaseIcon({ lit, className }: { lit: number; className?: string }) {
  const r = 10
  // terminator ellipse x-radius: from +r (new) through 0 (half) to -r (full)
  const k = Math.cos(lit * Math.PI) * r
  const d = `M16 ${16 - r} A ${r} ${r} 0 0 1 16 ${16 + r} A ${Math.abs(k)} ${r} 0 0 ${k > 0 ? 0 : 1} 16 ${16 - r} Z`
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <circle cx="16" cy="16" r={r} fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeOpacity=".35" />
      <path d={d} fill="var(--primary)" />
    </svg>
  )
}
