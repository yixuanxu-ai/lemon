import { createLemon } from "./lemon3d.js";

const $ = (s, el = document) => el.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const seg = (x, a, b) => ease(clamp((x - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- small UI bits
const more = $(".more"), inside = $("#inside");
more.addEventListener("click", () => {
  const open = more.getAttribute("aria-expanded") !== "true";
  more.setAttribute("aria-expanded", String(open));
  inside.classList.toggle("open", open);
});
document.querySelectorAll(".toggle button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".toggle button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  $("#start").href = `chat.html?model=${b.dataset.model}`;
}));
const bc = $("#barcode");
for (let i = 0; i < 38; i++) { const s = document.createElement("i"); s.style.width = `${[1, 1, 2, 3, 1, 2][(i * 7 + 3) % 6]}px`; bc.appendChild(s); }

// ---- 3D lemon driven by scroll
const canvas = $("#stage");
let lemon;
try { lemon = createLemon(canvas); } catch (e) { canvas.remove(); console.warn("WebGL unavailable", e); }

const hero = $(".hero"), press = $(".press"), specs = $(".specs"), grab = $(".grab");
const steps = [...document.querySelectorAll(".step")], ticks = [...document.querySelectorAll(".gauge i")];
const mobile = () => innerWidth < 960;

function target(t) {
  const m = mobile();
  const spinY = reduce ? 0 : t * 0.35;
  const hp = clamp(scrollY / Math.max(1, hero.offsetHeight));
  const pr = press.getBoundingClientRect();
  const q = clamp(-pr.top / Math.max(1, pr.height - innerHeight));
  const sr = specs.getBoundingClientRect();
  const sp = clamp((innerHeight - sr.top) / (innerHeight * 0.9));
  const gr = grab.getBoundingClientRect();
  const gp = clamp((innerHeight - gr.top) / (innerHeight * 0.9));

  // hero
  const p = { x: m ? 0 : 0.24, y: m ? 0.24 : 0.03, s: m ? 0.72 : 1, rx: 0.3, ry: spinY, rz: -0.55, split: 0, burst: 0, shadow: 1 };
  // into the press
  const a = seg(hp, 0.2, 1);
  p.x = lerp(p.x, m ? 0 : 0.2, a); p.y = lerp(p.y, m ? 0.2 : 0, a); p.s = lerp(p.s, m ? 0.8 : 1.12, a);
  // the press: stand up, split, burst, spin, close
  p.rz = lerp(p.rz, 0, seg(q, 0, 0.2));
  p.rx = lerp(p.rx, 0.75, seg(q, 0, 0.2)) - 0.75 * seg(q, 0.78, 1) * 0.6;
  p.split = seg(q, 0.18, 0.42) - seg(q, 0.76, 0.96);
  p.burst = clamp((q - 0.24) / 0.34);
  p.ry += Math.PI * 2 * seg(q, 0.42, 0.8);
  p.shadow = 1 - 0.6 * p.split;
  // spec sheet: park on the left, smaller
  const b = seg(sp, 0, 1);
  p.x = lerp(p.x, m ? 0.3 : -0.3, b); p.y = lerp(p.y, m ? 0.36 : -0.27, b); p.s = lerp(p.s, m ? 0.4 : 0.55, b); p.rz = lerp(p.rz, 0.45, b);
  // last call: big and centred above the headline
  const c = seg(gp, 0, 1);
  p.x = lerp(p.x, m ? 0 : 0.31, c); p.y = lerp(p.y, m ? 0.3 : 0.12, c); p.s = lerp(p.s, m ? 0.55 : 0.85, c); p.rz = lerp(p.rz, -0.35, c);
  p.ry += c * (reduce ? 0 : t * 0.9);

  const idx = Math.min(steps.length - 1, Math.floor(q * steps.length * 0.999));
  steps.forEach((s, i) => s.classList.toggle("on", i === idx));
  ticks.forEach((s, i) => s.classList.toggle("on", i <= idx));
  return p;
}

if (lemon) {
  const cur = target(0);
  let last = performance.now();
  addEventListener("resize", () => lemon.resize());
  const frame = (now) => {
    const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const goal = target(t), k = 1 - Math.pow(0.0008, dt);
    for (const key in goal) cur[key] = key === "ry" ? goal[key] : lerp(cur[key], goal[key], k);
    lemon.render(cur, reduce ? 0 : t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
