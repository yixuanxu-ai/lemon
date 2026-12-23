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
export function Logo({ className, href = "./" }: { className?: string; href?: string }) {
  return (
    <a href={href} className={cn("inline-flex items-baseline gap-[7px] text-foreground no-underline", className)} aria-label="Lemon home">
      {/* the slice's flat top lines up with the tops of the letters, its bottom sits on the baseline */}
      <Sprite grid={WORDMARK} scale={2} className="relative top-[3px] shrink-0" />
      <span className="text-[22px] leading-none font-semibold tracking-[-0.045em]">lemon</span>
    </a>
  )
}
