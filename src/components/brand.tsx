import { Sprite, sliceGrid } from "@/components/pixel"
import { cn } from "@/lib/utils"

const FULL = sliceGrid(3)
const WORDMARK = sliceGrid(3, "m")
const BY_EFFORT = [sliceGrid(1), sliceGrid(2), sliceGrid(3)]

/** Lemon mark: the three-segment slice, fully lit. */
export function Mark({ className, scale = 2 }: { className?: string; scale?: number }) {
  return <Sprite grid={FULL} scale={scale} className={className} />
}

/** The slice as an effort meter: low lights one segment, medium two, high three. */
export function EffortMark({ level, className, scale = 1.5 }: { level: "low" | "medium" | "high"; className?: string; scale?: number }) {
  return <Sprite grid={BY_EFFORT[level === "low" ? 0 : level === "medium" ? 1 : 2]} scale={scale} className={className} />
}

/** Wordmark: slice + "lemon" in tight Geist. */
/** variant "mono": the slice as a flat silhouette in the text colour (white on dark, black on light). */
export function Logo({ className, href = "./", variant = "color" }: { className?: string; href?: string; variant?: "color" | "mono" }) {
  return (
    <a href={href} className={cn("inline-flex items-baseline gap-[7px] text-foreground no-underline", className)} aria-label="Lemon home">
      {/* the slice's flat top lines up with the tops of the letters, its bottom sits on the baseline */}
      <Sprite grid={WORDMARK} scale={2} fill={variant === "mono" ? "currentColor" : undefined} className="relative top-[3px] shrink-0" />
      <span className="text-[22px] leading-none font-semibold tracking-[-0.045em]">lemon</span>
    </a>
  )
}

/** The mark alone as a flat silhouette, in the current text colour. */
export function MarkSilhouette({ className, scale = 2, size = "s" }: { className?: string; scale?: number; size?: "m" | "s" | "l" }) {
  return <Sprite grid={sliceGrid(3, size)} scale={scale} fill="currentColor" className={className} />
}

/** The wordmark as a picture (not a link), at any size. k=1 matches the header logo. mono: one flat colour, the text colour. */
export function Wordmark({ k = 1, mono = false, className }: { k?: number; mono?: boolean; className?: string }) {
  return (
    <span role="img" aria-label="Lemon" className={cn("inline-flex items-baseline", className)} style={{ gap: 7 * k }}>
      <Sprite grid={WORDMARK} scale={2 * k} fill={mono ? "currentColor" : undefined} className="relative shrink-0" />
      <span className="leading-none font-semibold tracking-[-0.045em]" style={{ fontSize: 22 * k, position: "relative", top: -3 * k }}>lemon</span>
    </span>
  )
}
