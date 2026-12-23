import { cn } from "@/lib/utils"

/* Pixel sprites drawn from code: each sprite is a grid of palette keys, rendered as crisp SVG squares. */

const PAL: Record<string, string> = {
  k: "#1a1206", // outline
  y: "#fce35a", // lemon
  Y: "#fff4a8", // lemon highlight
  o: "#d9ad22", // lemon shade
  O: "#a87d10", // deep shade / rind
  g: "#6ee07a", // leaf
  G: "#2f8a3a", // leaf shade
  w: "#ffffff",
  p: "#f87898", // blush
  c: "#fff9d8", // slice flesh light
}

type Grid = string[][]

const blank = (w: number, h: number): Grid => Array.from({ length: h }, () => Array(w).fill("."))

/** Add a 1px dark outline around every filled pixel. */
function outline(g: Grid): Grid {
  const h = g.length, w = g[0].length
  const out = g.map((r) => [...r])
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (g[y][x] !== ".") continue
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== "." && g[y + dy][x + dx] !== "k")
      if (n) out[y][x] = "k"
    }
  return out
}

/** A lemon body: an ellipse with a nub at each end, shaded from the top left. */
function lemonBody(w: number, h: number, top = 0): Grid {
  const g = blank(w, h)
  const cx = (w - 1) / 2, cy = top + (h - top - 1) / 2
  const rx = w / 2 - 2.2, ry = (h - top) / 2 - 1.2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry
      const d = dx * dx + dy * dy
      const nub = Math.abs(y - cy) < 1 && Math.abs(x - cx) <= rx + 1.2
      if (d <= 1 || nub) {
        const light = -dx * 0.55 - dy * 0.8
        g[y][x] = light > 0.55 ? "Y" : light < -0.55 ? "o" : "y"
      }
    }
  return g
}

/** The Lemon mascot. frame 0/1 swaps the legs for a walk cycle. */
export function mascot(frame = 0, face: "happy" | "think" = "happy"): Grid {
  const W = 18, H = 18
  const body = lemonBody(W, 15, 2)
  // leaf + stem
  ;[[9, 0, "G"], [10, 0, "g"], [11, 0, "g"], [9, 1, "G"], [10, 1, "g"], [11, 1, "g"], [12, 1, "g"], [9, 2, "O"]].forEach(([x, y, c]) => (body[y as number][x as number] = c as string))
  // eyes
  const ey = 7
  ;[[5, ey], [6, ey], [5, ey + 1], [6, ey + 1], [11, ey], [12, ey], [11, ey + 1], [12, ey + 1]].forEach(([x, y]) => (body[y][x] = "k"))
  body[ey][5] = "w"; body[ey][11] = "w"
  if (face === "think") { body[ey][6] = "w"; body[ey][12] = "w"; body[ey][5] = "k"; body[ey][11] = "k" }
  // blush + mouth
  body[ey + 2][3] = "p"; body[ey + 2][14] = "p"
  ;[[8, ey + 3], [9, ey + 3]].forEach(([x, y]) => (body[y][x] = "k"))
  const g = outline(body)
  const full = [...g, ...blank(W, H - g.length)]
  // legs
  const legs = frame === 0 ? [[6, 15], [6, 16], [11, 15], [11, 16], [12, 16]] : [[5, 15], [5, 16], [12, 15], [12, 16], [13, 16]]
  legs.forEach(([x, y]) => (full[y][x] = "k"))
  if (frame === 0) full[16][5] = "k"; else full[16][4] = "k"
  return full
}

/** A lemon slice (half disc, cut face up): outline, rind, flesh and clean 45° segments. */
export function slice(): Grid {
  const W = 17, H = 10, cx = 8, cy = 1, R = 7.4
  const g = blank(W, H)
  for (let y = cy; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= R) g[y][x] = d > R - 1.3 ? "O" : d > R - 2.3 ? "y" : "c"
    }
  for (let i = 0; i < 5; i++) {
    g[cy + i][cx] = "y"
    if (i > 0) { g[cy + i][cx - i] = "y"; g[cy + i][cx + i] = "y" }
  }
  for (let x = 0; x < W; x++) if (g[cy][x] === "c") g[cy][x] = "y"
  return outline(g)
}

/** A big plain lemon (no face) for the sky. */
export function bigLemon(): Grid {
  const g = lemonBody(34, 26, 0)
  return outline(g)
}

export function Sprite({ grid, scale = 4, className, title }: { grid: Grid; scale?: number; className?: string; title?: string }) {
  const h = grid.length, w = grid[0].length
  const rects: React.ReactElement[] = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < w) {
      const c = row[x]
      if (c === ".") { x++; continue }
      let run = 1
      while (x + run < w && row[x + run] === c) run++
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={PAL[c] ?? c} />)
      x += run
    }
  })
  return (
    <svg className={cn("sprite", className)} viewBox={`0 0 ${w} ${h}`} width={w * scale} height={h * scale} shapeRendering="crispEdges" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects}
    </svg>
  )
}

/** Two frames swapped on a stepped timer: a walking mascot. */
export function Walker({ scale = 4, face = "happy" as "happy" | "think", className }: { scale?: number; face?: "happy" | "think"; className?: string }) {
  return (
    <span className={cn("walk-frames relative inline-block", className)}>
      <Sprite grid={mascot(0, face)} scale={scale} className="frame-a" />
      <Sprite grid={mascot(1, face)} scale={scale} className="frame-b absolute inset-0" />
    </span>
  )
}
