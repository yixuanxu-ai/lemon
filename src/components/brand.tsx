import { Sprite, slice } from "@/components/pixel"
import { cn } from "@/lib/utils"

const SLICE = slice()

/** Lemon symbol: a pixel lemon slice. */
export function Mark({ className, scale = 2 }: { className?: string; scale?: number }) {
  return <Sprite grid={SLICE} scale={scale} className={className} />
}

/** Wordmark: pixel slice + [ LEMON ]. */
export function Logo({ className, href = "./" }: { className?: string; href?: string }) {
  return (
    <a href={href} className={cn("inline-flex items-center gap-2.5 text-foreground no-underline", className)} aria-label="Lemon home">
      <Mark scale={2} className="-mt-1" />
      <span className="text-[20px] leading-none tracking-[2px]"><span className="text-dim">[</span> LEMON <span className="text-dim">]</span></span>
    </a>
  )
}
