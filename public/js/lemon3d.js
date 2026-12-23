// Procedural 3D lemon: two halves (so it can split), juicy cross-section caps, a leaf, juice drops and a soft shadow.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// cheap 3D value noise for the peel
function hash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// lemon profile: unit-sphere point -> lemon surface point
function shape(v) {
  const n = v.clone().normalize();
  const ay = Math.abs(n.y);
  let r = 1 - 0.1 * n.y * n.y;                       // slightly flattened ends
  r *= 1 - 0.62 * Math.pow(smooth(0.86, 1, ay), 1.4); // pinch toward the tips
  const tip = Math.sign(n.y) * 0.26 * Math.pow(smooth(0.9, 1, ay), 2);
  const bump = (noise3(n.x * 9, n.y * 9, n.z * 9) - 0.5) * 0.018 + (noise3(n.x * 3, n.y * 3, n.z * 3) - 0.5) * 0.03;
  const k = 1 + bump * (1 - smooth(0.9, 1, ay)) * smooth(0, 0.1, ay);   // no bumps at the cut, so halves meet cleanly
  return new THREE.Vector3(n.x * r * k, n.y * 1.3 + tip, n.z * r * k);
}

function halfGeometry(top) {
  const g = new THREE.SphereGeometry(1, 180, 90, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = Math.abs(v.y) < 1e-4 ? new THREE.Vector3(v.x, 0, v.z).normalize() : shape(v);   // keep the equator a clean circle
    p.setXYZ(i, s.x, s.y, s.z);
  }
  g.computeVertexNormals();
  return g;
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// peel pores as a bump map
function poreTexture() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 2.2 + 0.6;
      g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.35})`;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3);
  return t;
}

// juicy cross-section
function sliceTexture() {
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2, R = w / 2;
    g.fillStyle = "#f2c21b"; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();            // peel rim
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(c, c, R * 0.93, 0, 7); g.fill();      // pith
    const seg = 10;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2 + 0.035, a1 = ((i + 1) / seg) * Math.PI * 2 - 0.035;
      const grd = g.createRadialGradient(c, c, R * 0.1, c, c, R * 0.84);
      grd.addColorStop(0, "#fff3b0"); grd.addColorStop(0.55, "#fde46a"); grd.addColorStop(1, "#f7cf2c");
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(c + Math.cos((a0 + a1) / 2) * R * 0.1, c + Math.sin((a0 + a1) / 2) * R * 0.1);
      g.arc(c, c, R * 0.84, a0, a1); g.closePath(); g.fill();
      for (let k = 0; k < 140; k++) {                                                   // juice vesicles
        const a = a0 + Math.random() * (a1 - a0), rr = R * (0.18 + Math.random() * 0.64);
        g.fillStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.28})`;
        g.beginPath(); g.ellipse(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 2 + Math.random() * 6, 1.5 + Math.random() * 3, a, 0, 7); g.fill();
      }
    }
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(c, c, R * 0.09, 0, 7); g.fill();
    g.fillStyle = "#f3e3a6";
    for (let i = 0; i < 3; i++) {                                                       // seeds
      const a = Math.random() * 7, rr = R * 0.26;
      g.beginPath(); g.ellipse(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 9, 20, a, 0, 7); g.fill();
    }
  });
}

function shadowTexture() {
  return canvasTex(256, 256, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, "rgba(23,19,92,0.55)"); grd.addColorStop(0.5, "rgba(23,19,92,0.22)"); grd.addColorStop(1, "rgba(23,19,92,0)");
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

function leaf() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(0.32, 0.12, 0.42, 0.62, 0, 1.05); s.bezierCurveTo(-0.42, 0.62, -0.32, 0.12, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 24 });
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), x = pos.getX(i); pos.setZ(i, pos.getZ(i) + 0.18 * y * y - 0.25 * x * x); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x2f7d3a, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x5b4a1c, roughness: 0.8 }));
  stem.position.y = -0.08;
  const grp = new THREE.Group(); grp.add(m, stem);
  return grp;
}

export function createLemon(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  scene.add(new THREE.HemisphereLight(0xfff3c4, 0x6b4a00, 0.7));
  const key = new THREE.DirectionalLight(0xfffaf0, 2.1); key.position.set(4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff0a8, 1.6); rim.position.set(-5, 2, -4); scene.add(rim);

  const peel = new THREE.MeshPhysicalMaterial({ color: 0xf0b400, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.4,
    sheen: 0.25, sheenColor: new THREE.Color(0xffd84a), bumpMap: poreTexture(), bumpScale: 0.9 });
  const flesh = new THREE.MeshPhysicalMaterial({ map: sliceTexture(), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });

  const root = new THREE.Group();          // position / scale from scroll
  const spin = new THREE.Group();          // rotation
  root.add(spin); scene.add(root);

  const mkHalf = (top) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(halfGeometry(top), peel));
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.995, 128), flesh);
    cap.name = "cap";
    cap.rotation.x = top ? Math.PI / 2 : -Math.PI / 2;
    g.add(cap);
    return g;
  };
  const topHalf = mkHalf(true), botHalf = mkHalf(false);
  const lf = leaf(); lf.position.set(0.02, 1.52, 0); lf.rotation.set(0.25, 0.4, -0.75); lf.scale.setScalar(0.62);
  topHalf.add(lf);
  spin.add(topHalf, botHalf);

  // juice drops
  const N = 46;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xffe36b, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.92 }), N);
  const dirs = Array.from({ length: N }, () => new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.5, Math.random() - 0.5).normalize()
    .multiplyScalar(1.4 + Math.random() * 1.8));
  const sizes = Array.from({ length: N }, () => 0.025 + Math.random() * 0.06);
  spin.add(drops);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  scene.add(shadow);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  let w = 0, h = 0;

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();

  // world units visible at z=0, for positioning in screen terms
  const view = () => { const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z; return { vw: vh * camera.aspect, vh }; };

  /** pose: {x, y (fractions of view from centre), s (scale), rx, ry, rz, split (0..1), burst (0..1)} */
  function render(pose, t) {
    const { vw, vh } = view();
    root.position.set(pose.x * vw, pose.y * vh, 0);
    root.scale.setScalar(pose.s);
    spin.rotation.set(pose.rx, pose.ry, pose.rz);
    topHalf.position.y = pose.split * 0.9;
    botHalf.position.y = -pose.split * 0.9;
    topHalf.rotation.z = pose.split * 0.25; botHalf.rotation.z = -pose.split * 0.18;
    const open = pose.split > 0.015;                // caps only when apart, so the closed lemon has no seam line
    topHalf.getObjectByName("cap").visible = open; botHalf.getObjectByName("cap").visible = open;

    for (let i = 0; i < N; i++) {
      const b = pose.burst;
      pv.copy(dirs[i]).multiplyScalar(b);
      pv.y -= b * b * 1.2;
      const s = sizes[i] * (b > 0 && b < 1 ? Math.sin(b * Math.PI) * 1.6 : 0);
      q.setFromAxisAngle(sv.set(0, 1, 0), i);
      m4.compose(pv, q, sv.set(s, s * 1.25, s));
      drops.setMatrixAt(i, m4);
    }
    drops.instanceMatrix.needsUpdate = true;

    const floatY = Math.sin(t * 1.3) * 0.06;
    root.position.y += floatY * pose.s;
    shadow.position.set(root.position.x, root.position.y - 2.15 * pose.s - floatY * pose.s, -1.5);
    const sc = 3.4 * pose.s * (1 - floatY);
    shadow.scale.set(sc, sc * 0.22, 1);
    shadow.material.opacity = pose.shadow ?? 1;
    renderer.render(scene, camera);
  }

  return { render, resize };
}
