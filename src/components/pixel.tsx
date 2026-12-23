import { cn } from "@/lib/utils"

/* Pixel sprites drawn from code: each sprite is a grid of palette keys, rendered as crisp SVG squares. */

const PAL: Record<string, string> = {
  k: "#15130e", // ink outline
  L: "#ffd43b", // lit segment
  D: "#f2b705", // lit segment shade
  u: "#ece5cf", // unlit segment
  U: "#ddd4b8", // unlit shade
  w: "#fffbea", // pith (segment walls)
  O: "#e09a0c", // rind
  g: "#2f7d4f", // leaf
  G: "#4fa36e", // leaf light
  p: "#fffdf6", // paper
}

type Grid = string[][]
const blank = (w: number, h: number): Grid => Array.from({ length: h }, () => Array(w).fill("."))

function outline(g: Grid): Grid {
  const out = g.map((r) => [...r])
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < g[0].length; x++) {
      if (g[y][x] !== ".") continue
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const c = g[y + dy]?.[x + dx]; return c && c !== "." && c !== "k" })) out[y][x] = "k"
    }
  return out
}

/**
 * The Lemon mark: a half slice, cut face up, with three segments.
 * `lit` (0-3) lights segments from the left, which doubles as the reasoning-effort meter.
 */
export function sliceGrid(lit = 3, size: "xs" | "m" | "s" | "l" = "s"): Grid {
  // m: wordmark size (thin rind, one-pixel walls); s: icons; l: hero
  const R = size === "xs" ? 4.4 : size === "m" ? 6.4 : size === "s" ? 7.4 : 15.4
  const W = Math.ceil(R * 2) + 3, H = Math.ceil(R) + 3
  const cx = (W - 1) / 2, cy = 1
  const g = blank(W, H)
  const rind = size === "xs" ? 1.05 : size === "m" ? 1.05 : size === "s" ? 1.3 : 2.2, pith = size === "xs" ? 1.05 : size === "m" ? 1.05 : size === "s" ? 2.3 : 3.6
  for (let y = cy; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy)
      if (d > R) continue
      if (d > R - rind) { g[y][x] = "O"; continue }
      if (d > R - pith) { g[y][x] = "w"; continue }
      // which of the three wedges (left to right) this pixel sits in
      const a = Math.atan2(dy, -dx) // 0 at the left edge, PI at the right
      const seg = Math.min(2, Math.floor(a / (Math.PI / 3)))
      const wall = [Math.PI / 3, (2 * Math.PI) / 3].some((t) => Math.abs(Math.sin(a - t)) * d < (size === "l" ? 0.75 : size === "xs" ? 0.5 : 0.55))
      if (wall || (y === cy && size === "l")) { g[y][x] = "w"; continue }
      const shade = size !== "m" && size !== "xs" && d > (R - pith) * 0.72
      g[y][x] = seg < lit ? (shade ? "D" : "L") : shade ? "U" : "u"
    }
  return outline(g)
}

/* tiny 9x9 icons */
const ICONS: Record<string, string[]> = {
  chat: [
    ".kkkkkkk.",
    "kpppppppk",
    "kpkkpkkpk",
    "kpppppppk",
    "kpkkkkppk",
    "kpppppppk",
    ".kkpkkkk.",
    "..kpk....",
    "...k.....",
  ],
  code: [
    ".........",
    "..k...k..",
    ".k....k..",
    "k....k..k",
    "k....k..k",
    ".k..k..k.",
    "..k.k.k..",
    ".........",
    ".........",
  ],
  tool: [
    "kkkkkkkkk",
    "kpkpkpkpk",
    "kkkkkkkkk",
    "kpppppppk",
    "kpLLLLLpk",
    "kpppppppk",
    "kpkpkpkpk",
    "kpkpkpkpk",
    "kkkkkkkkk",
  ],
  think: [
    "..kkkkk..",
    ".kLLLLLk.",
    "kLLwLLLLk",
    "kLwLLLLDk",
    "kLLLLLLDk",
    ".kLLLLDk.",
    "..kDDDk..",
    "..kkkkk..",
    "...kkk...",
  ],
  leaf: [
    "......kk.",
    "....kkGk.",
    "...kGGgk.",
    "..kGGggk.",
    ".kGGggk..",
    ".kGggk...",
    ".kgkk....",
    "k.k......",
    "k........",
  ],
}

export const icon = (name: keyof typeof ICONS): Grid => ICONS[name].map((r) => r.split(""))

/** fill: draw every pixel in one colour (e.g. "currentColor") for a flat silhouette. */
/** build: rows rise into place from the bottom up when the sprite (or a [data-reveal] parent) is shown. */
export function Sprite({ grid, scale = 4, className, title, fill, build }: { grid: Grid; scale?: number; className?: string; title?: string; fill?: string; build?: boolean }) {
  const h = grid.length, w = grid[0].length
  const rects: React.ReactElement[] = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < w) {
      const c = row[x]
      if (c === ".") { x++; continue }
      let run = 1
      while (x + run < w && row[x + run] !== "." && (fill || row[x + run] === c)) run++
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={fill ?? PAL[c] ?? c} style={build ? ({ "--r": h - y } as React.CSSProperties) : undefined} />)
      x += run
    }
  })
  return (
    <svg className={cn("sprite", build && "build", className)} viewBox={`0 0 ${w} ${h}`} width={w * scale} height={h * scale} shapeRendering="crispEdges"
         role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects}
    </svg>
  )
}

/** A field of square tiles in shades of one hue, like a mosaic of pixels. Deterministic, so it never flickers. */
export function Tiles({ shades, cols = 16, rows = 10, seed = 1, className, children }: {
  shades: string[]; cols?: number; rows?: number; seed?: number; className?: string; children?: React.ReactNode
}) {
  let s = seed * 9301 + 49297
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  return (
    <div className={cn("relative overflow-hidden", className)} data-reveal="tiles">
      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }} aria-hidden>
        {Array.from({ length: cols * rows }, (_, i) => {
          const r = rnd()
          return <span key={i} className="tile" style={{ background: shades[r < 0.55 ? 0 : r < 0.8 ? 1 : r < 0.94 ? 2 : 3] ?? shades[0], "--d": (i % cols) + Math.floor(i / cols) } as React.CSSProperties} />
        })}
      </div>
      <div className="relative">{children}</div>
    </div>
  )
}
