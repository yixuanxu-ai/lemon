import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { EffortMark } from "@/components/brand"
import { markdown } from "@/lib/markdown"
import { cn } from "@/lib/utils"

export const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches

const JUICE_MS = 620

/**
 * Markdown that "juices in" while it streams: every new word lands as a lemon pixel block that resolves into ink.
 * Arrival times are kept per rendered-text offset, so a word keeps animating smoothly across re-renders
 * (each re-render rewraps it with a negative animation-delay equal to its age).
 */
export function StreamingProse({ text, live, className }: { text: string; live: boolean; className?: string }) {
  const el = useRef<HTMLDivElement>(null)
  const arrivals = useRef<[number, number][]>([])   // [rendered text offset, time it arrived]
  const seen = useRef(-1)
  const html = markdown(text)

  useLayoutEffect(() => {
    const root = el.current
    if (!root) return
    const total = root.textContent?.length ?? 0
    if (seen.current < 0) { seen.current = live ? 0 : total }   // a finished message opened later: no animation
    const now = performance.now()
    if (total > seen.current) { arrivals.current.push([seen.current, now]); seen.current = total }
    arrivals.current = arrivals.current.filter(([, t]) => now - t < JUICE_MS)
    const fresh = arrivals.current
    if (!fresh.length || reducedMotion()) return
    const cutoff = fresh[0][0]
    const ageAt = (off: number) => { let t = -1; for (const [o, at] of arrivals.current) if (o <= off) t = at; return t < 0 ? Infinity : now - t }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => ((n.parentElement?.closest("pre")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    const nodes: [Text, number][] = []
    let off = 0
    // offsets must count every text node (code included) to match textContent, so walk all and skip <pre> only for wrapping
    const all = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const startOf = new Map<Node, number>()
    for (let n = all.nextNode(); n; n = all.nextNode()) { startOf.set(n, off); off += n.nodeValue?.length ?? 0 }
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
      const s = startOf.get(n)!
      if (s + (n.nodeValue?.length ?? 0) > cutoff) nodes.push([n, s])
    }
    for (const [node, start] of nodes) {
      const parts = (node.nodeValue ?? "").split(/(\s+)/)
      const frag = document.createDocumentFragment()
      let o = start, changed = false
      for (const p of parts) {
        const age = /\S/.test(p) ? ageAt(o) : Infinity
        if (age < JUICE_MS) {
          const s = document.createElement("span")
          s.className = "juice"; s.style.animationDelay = `${-age}ms`; s.textContent = p
          frag.appendChild(s); changed = true
        } else frag.appendChild(document.createTextNode(p))
        o += p.length
      }
      if (changed) node.replaceWith(frag)
    }
  }, [html, live])

  return <div ref={el} className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

/** The slice squeezing: segments light 1, 2, 3 in turn. */
export function Squeeze({ className }: { className?: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reducedMotion()) return
    const id = setInterval(() => setN((x) => (x + 1) % 3), 240)
    return () => clearInterval(id)
  }, [])
  return <EffortMark level={(["low", "medium", "high"] as const)[n]} scale={1} className={className} />
}

const GLYPHS = "▖▗▘▙▚▛▜▝▞▟█▓▒░"

/** Text that decodes from pixel glyphs when it changes (not on first render). */
export function Scramble({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text)
  const first = useRef(true)
  useEffect(() => {
    if (first.current || reducedMotion()) { first.current = false; setShown(text); return }
    const t0 = performance.now(), dur = 520 + text.length * 14
    let raf = 0
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      const fixed = Math.floor(k * text.length)
      setShown(text.slice(0, fixed) + [...text.slice(fixed)].map((c) => (c === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join(""))
      if (k < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [text])
  return <span className={cn(className)} aria-label={text}><span aria-hidden>{shown}</span></span>
}

/** Words that rise out of a mask one after another when their [data-reveal] parent is shown. start offsets the stagger. */
export function Words({ text, start = 0, delay = 0 }: { text: string; start?: number; delay?: number }) {
  const parts = text.split(/(\s+)/)
  let i = start
  return (
    <>
      {parts.map((p, k) => /\s/.test(p) || !p ? p : (
        <span key={k} className="w"><span style={{ "--i": i++, "--d": `${delay}ms` } as React.CSSProperties}>{p}</span></span>
      ))}
    </>
  )
}

/** The lemon highlighter: the box and its darker underline wipe in after the words around it. */
export function Highlight({ children, i = 0, under = 6 }: { children: React.ReactNode; i?: number; under?: number }) {
  return <span className="hl" style={{ "--i": i, "--u": `${under}px` } as React.CSSProperties}><span className="w"><span style={{ "--i": i } as React.CSSProperties}>{children}</span></span></span>
}
