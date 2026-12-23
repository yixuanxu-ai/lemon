// The Lemon planet: a procedural lemon (two halves so it can open), orbit rings with tick marks,
// a small moon, a starfield, and a key light that circles the planet to show its phases.
import * as THREE from "three"

export type Pose = {
  x: number; y: number; s: number          // position in fractions of the view, scale
  rx: number; ry: number; rz: number       // planet rotation
  phase: number                            // key-light angle around the planet (0 = lit from the front)
  split: number                            // 0 closed .. 1 open
  rings: number                            // ring/moon opacity
  starDrift: number                        // starfield rotation
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const xf = x - xi, yf = y - yi, zf = z - zi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf)
  const l = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz)
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
           l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w)
}

function shape(v: THREE.Vector3) {
  const n = v.clone().normalize()
  const ay = Math.abs(n.y)
  let r = 1 - 0.1 * n.y * n.y
  r *= 1 - 0.62 * Math.pow(smooth(0.86, 1, ay), 1.4)
  const tip = Math.sign(n.y) * 0.26 * Math.pow(smooth(0.9, 1, ay), 2)
  const bump = (noise3(n.x * 9, n.y * 9, n.z * 9) - 0.5) * 0.018 + (noise3(n.x * 3, n.y * 3, n.z * 3) - 0.5) * 0.03
  const k = 1 + bump * (1 - smooth(0.9, 1, ay)) * smooth(0, 0.1, ay)
  return new THREE.Vector3(n.x * r * k, n.y * 1.3 + tip, n.z * r * k)
}

function halfGeometry(top: boolean) {
  const g = new THREE.SphereGeometry(1, 160, 80, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const s = Math.abs(v.y) < 1e-4 ? new THREE.Vector3(v.x, 0, v.z).normalize() : shape(v)
    p.setXYZ(i, s.x, s.y, s.z)
  }
  g.computeVertexNormals()
  return g
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement("canvas")
  c.width = w; c.height = h
  draw(c.getContext("2d")!, w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function poreTexture() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#808080"; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.35})`
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 2.2 + 0.6, 0, 7); g.fill()
    }
  }, false)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(5, 3)
  return t
}

function sliceTexture() {
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2, R = w / 2
    g.fillStyle = "#f2c21b"; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill()
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(c, c, R * 0.93, 0, 7); g.fill()
    const seg = 10
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2 + 0.035, a1 = ((i + 1) / seg) * Math.PI * 2 - 0.035
      const grd = g.createRadialGradient(c, c, R * 0.1, c, c, R * 0.84)
      grd.addColorStop(0, "#fff3b0"); grd.addColorStop(0.55, "#fde46a"); grd.addColorStop(1, "#f7cf2c")
      g.fillStyle = grd
      g.beginPath()
      g.moveTo(c + Math.cos((a0 + a1) / 2) * R * 0.1, c + Math.sin((a0 + a1) / 2) * R * 0.1)
      g.arc(c, c, R * 0.84, a0, a1); g.closePath(); g.fill()
      for (let k = 0; k < 140; k++) {
        const a = a0 + Math.random() * (a1 - a0), rr = R * (0.18 + Math.random() * 0.64)
        g.fillStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.28})`
        g.beginPath(); g.ellipse(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 2 + Math.random() * 6, 1.5 + Math.random() * 3, a, 0, 7); g.fill()
      }
    }
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(c, c, R * 0.09, 0, 7); g.fill()
  })
}

function dotTexture() {
  return canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,0.55)"); grd.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = grd; g.fillRect(0, 0, w, w)
  })
}

function leaf() {
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.bezierCurveTo(0.32, 0.12, 0.42, 0.62, 0, 1.05); s.bezierCurveTo(-0.42, 0.62, -0.32, 0.12, 0, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 24 })
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), x = pos.getX(i)
    pos.setZ(i, pos.getZ(i) + 0.18 * y * y - 0.25 * x * x)
  }
  g.computeVertexNormals()
  const grp = new THREE.Group()
  grp.add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x3f8a47, roughness: 0.5, clearcoat: 0.5, side: THREE.DoubleSide })))
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x5b4a1c, roughness: 0.8 }))
  stem.position.y = -0.08
  grp.add(stem)
  return grp
}

// an orbit: thin ellipse plus small tick marks, like an instrument dial
function orbit(radius: number, ticks: number, opacity: number) {
  const grp = new THREE.Group()
  const pts = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2).getPoints(256).map((p) => new THREE.Vector3(p.x, 0, p.y))
  const mat = new THREE.LineBasicMaterial({ color: 0xf5efe0, transparent: true, opacity, depthWrite: false })
  grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat))
  const tick: THREE.Vector3[] = []
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2, len = i % 6 === 0 ? 0.16 : 0.07
    tick.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius), new THREE.Vector3(Math.cos(a) * (radius + len), 0, Math.sin(a) * (radius + len)))
  }
  grp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tick), mat.clone()))
  return grp
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.0

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300)
  camera.position.set(0, 0, 11)

  // starfield (two layers for depth)
  const dot = dotTexture()
  const stars: THREE.Points[] = []
  for (const [count, rMin, rMax, size] of [[1800, 40, 90, 0.35], [500, 25, 40, 0.5]] as const) {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin)
      const s = Math.sqrt(1 - u * u)
      pos.set([s * Math.cos(th) * r, u * r, s * Math.sin(th) * r - 20], i * 3)
      const warm = Math.random()
      const c = new THREE.Color().setHSL(warm < 0.15 ? 0.13 : warm < 0.3 ? 0.6 : 0.1, warm < 0.3 ? 0.6 : 0.05, 0.75 + Math.random() * 0.25)
      col.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("color", new THREE.BufferAttribute(col, 3))
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, opacity: 0.9 }))
    stars.push(p); scene.add(p)
  }

  // lights: a dim fill so the night side isn't pure black, and a key "sun" that circles for phases
  scene.add(new THREE.AmbientLight(0x6a6f9a, 0.14))
  scene.add(new THREE.HemisphereLight(0x8c93c8, 0x0b0b18, 0.25))
  const sun = new THREE.DirectionalLight(0xfff4dc, 4.2)
  scene.add(sun, sun.target)

  const peel = new THREE.MeshPhysicalMaterial({ color: 0xf0b400, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4,
    sheen: 0.25, sheenColor: new THREE.Color(0xffd84a), bumpMap: poreTexture(), bumpScale: 0.9 })
  const flesh = new THREE.MeshPhysicalMaterial({ map: sliceTexture(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })

  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group()
  root.add(tilt); tilt.add(spin); scene.add(root)
  const mkHalf = (top: boolean) => {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(halfGeometry(top), peel))
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.995, 128), flesh)
    cap.name = "cap"
    cap.rotation.x = top ? Math.PI / 2 : -Math.PI / 2
    g.add(cap)
    return g
  }
  const topHalf = mkHalf(true), botHalf = mkHalf(false)
  const lf = leaf()
  lf.position.set(0.02, 1.52, 0); lf.rotation.set(0.25, 0.4, -0.75); lf.scale.setScalar(0.62)
  topHalf.add(lf)
  spin.add(topHalf, botHalf)

  // rings + moon live in the tilted frame, not the spinning one
  const rings = new THREE.Group()
  const r1 = orbit(2.3, 72, 0.32), r2 = orbit(3.05, 120, 0.16)
  r2.rotation.x = 0.08
  rings.add(r1, r2)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 48, 32), new THREE.MeshStandardMaterial({ color: 0xcfc9bb, roughness: 0.95 }))
  rings.add(moon)
  rings.rotation.x = 0.36
  tilt.add(rings)

  let w = 0, h = 0
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
  }
  resize()
  const view = () => {
    const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
    return { vw: vh * camera.aspect, vh }
  }

  function render(p: Pose, t: number) {
    const { vw, vh } = view()
    root.position.set(p.x * vw, p.y * vh + Math.sin(t * 0.9) * 0.05, 0)
    root.scale.setScalar(p.s)
    tilt.rotation.set(p.rx, 0, p.rz)
    spin.rotation.y = p.ry
    topHalf.position.y = p.split * 0.85
    botHalf.position.y = -p.split * 0.85
    const open = p.split > 0.015
    topHalf.getObjectByName("cap")!.visible = open
    botHalf.getObjectByName("cap")!.visible = open

    // sun circles the planet in the view plane-ish: 0 = front (full), PI = behind (new)
    const R = 12
    sun.position.set(root.position.x + Math.sin(p.phase) * R, root.position.y + 3, Math.cos(p.phase) * R)
    sun.target.position.copy(root.position)

    rings.traverse((o) => {
      const m = (o as THREE.Line).material as THREE.Material | undefined
      if (m && "opacity" in m) { m.transparent = true; m.opacity = (m.userData.base ??= m.opacity) * p.rings; m.visible = p.rings > 0.01 }
    })
    const ma = t * 0.35
    moon.position.set(Math.cos(ma) * 2.3, 0, Math.sin(ma) * 2.3)
    rings.rotation.y = t * 0.03

    stars[0].rotation.y = p.starDrift * 0.6 + t * 0.004
    stars[1].rotation.y = p.starDrift + t * 0.006
    renderer.render(scene, camera)
  }

  return { render, resize, dispose: () => renderer.dispose() }
}
