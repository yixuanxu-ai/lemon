import { Sprite, sliceGrid } from "@/components/pixel"
import { cn } from "@/lib/utils"

const FULL = sliceGrid(3)
/** Drop empty rows and columns, so the sprite's box is exactly the drawing (for clean alignment with text). */
function trim(g: string[][]) {
  const rows = g.filter((r) => r.some((c) => c !== "."))
  const used = rows[0].map((_, x) => rows.some((r) => r[x] !== "."))
  const a = used.indexOf(true), z = used.lastIndexOf(true)
  return rows.map((r) => r.slice(a, z + 1))
}
// smaller than the "l": 7 pixels tall (14px at 2x) against the l's ~16px
const WORDMARK = trim(sliceGrid(3, "xs"))
const BY_EFFORT = [sliceGrid(1), sliceGrid(2), sliceGrid(3)]

/** Lemon mark: the three-segment slice, fully lit. */
export function Mark({ className, scale = 2 }: { className?: string; scale?: number }) {
  return <Sprite grid={FULL} scale={scale} className={className} />
}

/** The slice as an effort meter: low lights one segment, medium two, high three. */
export function EffortMark({ level, className, scale = 1.5, build }: { level: "low" | "medium" | "high"; className?: string; scale?: number; build?: boolean }) {
  return <Sprite grid={BY_EFFORT[level === "low" ? 0 : level === "medium" ? 1 : 2]} scale={scale} className={className} build={build} />
}

/** Wordmark: slice + "lemon" in tight Geist. */
/** variant "mono": the slice as a flat silhouette in the text colour (white on dark, black on light). */
export function Logo({ className, href = "./", variant = "color" }: { className?: string; href?: string; variant?: "color" | "mono" }) {
  return (
    <a href={href} className={cn("inline-flex items-baseline gap-[6px] text-foreground no-underline", className)} aria-label="Lemon home">
      {/* the slice's flat top lines up with the tops of the letters, its bottom sits on the baseline */}
      <Sprite grid={WORDMARK} scale={2} fill={variant === "mono" ? "currentColor" : undefined} className="shrink-0" />
      <span className="text-[22px] leading-none font-semibold tracking-[-0.045em]">lemon</span>
    </a>
  )
}

/** The mark alone as a flat silhouette, in the current text colour. */
export function MarkSilhouette({ className, scale = 2, size = "s" }: { className?: string; scale?: number; size?: "m" | "s" | "l" }) {
  return <Sprite grid={sliceGrid(3, size)} scale={scale} fill="currentColor" className={className} />
}

/** The wordmark as a picture (not a link), at any size. k=1 matches the header logo. mono: one flat colour, the text colour. */
export function Wordmark({ k = 1, mono = false, className, build }: { k?: number; mono?: boolean; className?: string; build?: boolean }) {
  return (
    <span role="img" aria-label="Lemon" className={cn("inline-flex items-baseline", className)} style={{ gap: 6 * k }}>
      <Sprite grid={WORDMARK} scale={2 * k} fill={mono ? "currentColor" : undefined} className="shrink-0" build={build} />
      <span className={cn("leading-none font-semibold tracking-[-0.045em]", build && "w")} style={{ fontSize: 22 * k }}><span style={{ "--i": 3 } as React.CSSProperties}>lemon</span></span>
    </span>
  )
}
