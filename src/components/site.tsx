import "@/landing.css"
import { Logo } from "@/components/brand"
import { cn } from "@/lib/utils"

/* Shared site chrome for the landing page and the blog: one frame, one padding, one header and footer. */
export const PAD = "px-6 md:px-12"

const NAV: [string, string][] = [["Effort", "./#effort"], ["Skills", "./#skills"], ["Facts", "./#facts"], ["Blog", "blog.html"], ["Console", "console.html"], ["Status", "status.html"]]

export function SiteHeader({ current }: { current?: "blog" | "console" | "status" }) {
  const on = (l: string) => l.toLowerCase() === current
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-background/95 backdrop-blur">
      <div className={cn("frame flex h-16 items-center gap-8", PAD)}>
        <Logo />
        <nav aria-label="Site" className="hidden items-center gap-7 text-[15px] md:flex">
          {NAV.map(([l, h]) => (
            <a key={l} href={h} aria-current={on(l) ? "page" : undefined}
               className={cn("nav-link no-underline hover:text-ink", on(l) ? "text-ink" : "text-dim")}>{l}</a>
          ))}
        </nav>
        <a href="chat.html" className="btn-ink ml-auto !h-10 no-underline">Open chat</a>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-paper">
      <div className={cn("frame flex flex-wrap items-center justify-between gap-4 border-white/10 py-8 text-[14px]", PAD)}>
        <Logo variant="mono" className="!text-paper" />
        <span className="flex items-center gap-6 text-paper/50">
          <a href="blog.html" className="nav-link no-underline hover:text-paper">Blog</a>
          <a href="console.html" className="nav-link no-underline hover:text-paper">Console</a>
          <a href="status.html" className="nav-link no-underline hover:text-paper">Status</a>
          <span>© 2026 Lemon · by Yixuan</span>
        </span>
      </div>
    </footer>
  )
}
