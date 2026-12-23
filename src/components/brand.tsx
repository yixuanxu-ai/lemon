import { Sprite, sliceGrid } from "@/components/pixel"
import { cn } from "@/lib/utils"

const FULL = sliceGrid(3)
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
    <a href={href} className={cn("inline-flex items-center gap-2 text-foreground no-underline", className)} aria-label="Lemon home">
      <Mark scale={2} className="-mt-1.5" />
      <span className="text-[21px] leading-none font-semibold tracking-[-0.045em]">lemon</span>
    </a>
  )
}
