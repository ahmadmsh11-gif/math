import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = +(new URLSearchParams(location.search).get('w') || 1080), H = Math.round(W * 16 / 9);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b1236');
scene.fog = new THREE.Fog('#1b1236', 16, 30);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.25;

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);

// ---------- lights ----------
scene.add(new THREE.HemisphereLight('#bfe8ff', '#3a2450', 0.35));
const key = new THREE.DirectionalLight('#fff1dc', 1.7); key.position.set(-3, 6, 7); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 6; key.shadow.camera.bottom = -2; key.shadow.bias = -0.0005;
scene.add(key);
const rimA = new THREE.PointLight('#ff8a3d', 14, 10); rimA.position.set(3.5, 4, -2); scene.add(rimA);
const rimB = new THREE.PointLight('#3de7ff', 14, 10); rimB.position.set(-3.5, 3.5, -2); scene.add(rimB);
const under = new THREE.PointLight('#b06cff', 2, 5); under.position.set(0, 1.2, 1.6); scene.add(under);

// ---------- materials ----------
const skin = new THREE.MeshPhysicalMaterial({ color: '#2fc9c4', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color('#9ffff0'), sheenRoughness: 0.5 });
const skinLight = skin.clone(); skinLight.color = new THREE.Color('#5fe0c8');
const vestMat = new THREE.MeshPhysicalMaterial({ color: '#f2741b', roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color('#ffb070') });
const vestDark = vestMat.clone(); vestDark.color = new THREE.Color('#d85c0c');
const eyeWhite = new THREE.MeshPhysicalMaterial({ color: '#fff4cf', roughness: 0.15, clearcoat: 1 });
const irisMat = new THREE.MeshPhysicalMaterial({ color: '#ffc21a', roughness: 0.2, clearcoat: 1, emissive: '#5a3a00', emissiveIntensity: 0.25 });
const pupilMat = new THREE.MeshPhysicalMaterial({ color: '#120d08', roughness: 0.1, clearcoat: 1 });
const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const mouthMat = new THREE.MeshStandardMaterial({ color: '#3b0f1e', roughness: 0.6, side: THREE.DoubleSide });
const teethMat = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.35, side: THREE.DoubleSide });
const browMat = new THREE.MeshPhysicalMaterial({ color: '#1fa7a8', roughness: 0.5, clearcoat: 0.3 });
const glowMat = new THREE.MeshStandardMaterial({ color: '#9fffe0', emissive: '#6dffd2', emissiveIntensity: 0.9, roughness: 0.3 });
const stalkMat = new THREE.MeshPhysicalMaterial({ color: '#58e3c6', roughness: 0.35, transmission: 0.0, clearcoat: 0.6, emissive: '#1b8f7d', emissiveIntensity: 0.25 });

// ---------- Mimo ----------
const mimo = new THREE.Group(); scene.add(mimo);
const S = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };

// body
const body = S(new THREE.SphereGeometry(0.7, 64, 48), skin); body.scale.set(1, 1.12, 0.92); body.position.set(0, 0.95, 0); mimo.add(body);
const belly = S(new THREE.SphereGeometry(0.5, 48, 32), skinLight); belly.scale.set(1, 1.1, 0.6); belly.position.set(0, 0.8, 0.34); mimo.add(belly);
// vest (open front shell + puffy rims)
const vest = new THREE.Group(); mimo.add(vest); vest.position.set(0, 1.12, 0);
const gap = 0.55;
const shell = S(new THREE.CylinderGeometry(0.71, 0.8, 0.82, 64, 1, true, gap, Math.PI * 2 - gap * 2), vestMat); vest.add(shell);
for (const [y, r] of [[0.41, 0.71], [-0.41, 0.8]]) {
  const rim = S(new THREE.TorusGeometry(r, 0.07, 16, 64, Math.PI * 2 - gap * 2), vestDark);
  rim.rotation.x = Math.PI / 2; rim.rotation.z = -Math.PI / 2 + gap; rim.position.y = y; vest.add(rim);
}
for (const s of [-1, 1]) { // front zipper edges
  const edge = S(new THREE.CapsuleGeometry(0.06, 0.72, 8, 16), vestDark);
  const a = gap * s; edge.position.set(Math.sin(a) * 0.76, 0, Math.cos(a) * 0.76); edge.rotation.z = -s * 0.08; vest.add(edge);
  for (let k = 0; k < 2; k++) { // puffy quilting bands
    const band = S(new THREE.TorusGeometry(0.755 + k * 0.02, 0.035, 12, 48, Math.PI * 0.62), vestMat);
    band.rotation.x = Math.PI / 2; band.position.y = 0.14 - k * 0.3;
    band.rotation.z = s > 0 ? -Math.PI / 2 + gap : Math.PI / 2 - gap - Math.PI * 0.62 + Math.PI; vest.add(band);
  }
}
// legs
for (const s of [-1, 1]) { const leg = S(new THREE.CapsuleGeometry(0.2, 0.3, 8, 16), skin); leg.position.set(0.3 * s, 0.25, 0.05); mimo.add(leg);
  const foot = S(new THREE.SphereGeometry(0.24, 24, 16), skin); foot.scale.set(1, 0.55, 1.35); foot.position.set(0.32 * s, 0.06, 0.15); mimo.add(foot); }
// tail
const tail = S(new THREE.ConeGeometry(0.16, 0.6, 24), skin); tail.position.set(0.45, 0.55, -0.55); tail.rotation.set(-1.1, 0, -0.6); mimo.add(tail);

// head
const head = new THREE.Group(); head.position.set(0, 2.2, 0); mimo.add(head);
const skull = S(new THREE.SphereGeometry(1, 96, 64), skin); skull.scale.set(1.06, 0.96, 0.94); head.add(skull);
// cheeks blush
const blushMat = new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.12, depthWrite: false });
for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), blushMat); b.position.set(0.62 * s, -0.28, 0.74); b.lookAt(b.position.clone().multiplyScalar(2)); head.add(b); }

const eyes = [];
for (const s of [-1, 1]) {
  const eg = new THREE.Group(); eg.position.set(0.37 * s, 0.02, 0.72); head.add(eg);
  const ball = S(new THREE.SphereGeometry(0.31, 48, 32), eyeWhite, false); eg.add(ball);
  const look = new THREE.Group(); eg.add(look);
  const iris = S(new THREE.SphereGeometry(0.25, 48, 32), irisMat, false); iris.scale.set(1, 1, 0.5); iris.position.z = 0.17; look.add(iris);
  const pupil = S(new THREE.SphereGeometry(0.15, 32, 24), pupilMat, false); pupil.scale.set(1, 1, 0.45); pupil.position.z = 0.255; look.add(pupil);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), shineMat); sh.position.set(-0.08, 0.0, 0.3); eg.add(sh);
  const sh2 = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), shineMat); sh2.position.set(0.06, -0.1, 0.3); eg.add(sh2);
  // eyelids (skin shells)
  const upPivot = new THREE.Group(); eg.add(upPivot);
  const up = S(new THREE.SphereGeometry(0.33, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), skin, false); upPivot.add(up);
  const loPivot = new THREE.Group(); eg.add(loPivot);
  const lo = S(new THREE.SphereGeometry(0.325, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin, false); loPivot.add(lo);
  // brow
  const brow = S(new THREE.CapsuleGeometry(0.075, 0.38, 8, 16), browMat, false); brow.rotation.z = Math.PI / 2;
  const browG = new THREE.Group(); browG.position.set(0.37 * s, 0.43, 0.86); browG.add(brow); head.add(browG);
  eyes.push({ s, eg, look, upPivot, loPivot, browG });
}

// mouth: smirk crescent + teeth
function grinShape(open, smirk) {
  const sh = new THREE.Shape(); const w = 0.42;
  sh.moveTo(-w, 0.06 - smirk * 0.04);
  sh.bezierCurveTo(-0.2, -0.02, 0.2, -0.02, w, 0.1 + smirk * 0.06);
  sh.bezierCurveTo(0.25, -0.12 - open, -0.25, -0.12 - open, -w, 0.06 - smirk * 0.04);
  return sh;
}
const mouthG = new THREE.Group(); mouthG.position.set(0, -0.42, 0.86); mouthG.rotation.x = -0.42; head.add(mouthG);
let mouth = new THREE.Mesh(new THREE.ShapeGeometry(grinShape(0.1, 1), 24), mouthMat); mouthG.add(mouth);
let teeth = new THREE.Mesh(new THREE.ShapeGeometry(grinShape(0.1, 1), 24), teethMat); mouthG.add(teeth);
function setMouth(open, smirk) {
  mouth.geometry.dispose(); mouth.geometry = new THREE.ShapeGeometry(grinShape(open, smirk), 24);
  const t = new THREE.Shape(); const w = 0.36;
  t.moveTo(-w, 0.045 - smirk * 0.035); t.bezierCurveTo(-0.2, -0.03, 0.2, -0.03, w, 0.085 + smirk * 0.05);
  t.bezierCurveTo(0.2, -0.03 - open * 0.45, -0.2, -0.03 - open * 0.45, -w, 0.045 - smirk * 0.035);
  teeth.geometry.dispose(); teeth.geometry = new THREE.ShapeGeometry(t, 24); teeth.position.z = 0.004;
}
// bend the mouth to the head surface by wrapping into a slight curve
mouthG.scale.set(1, 1, 1);

// antennae
const antennae = [];
for (const s of [-1, 1]) {
  const tube = S(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 1, 0)]), 24, 0.05, 12), stalkMat);
  head.add(tube);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), glowMat); head.add(tip);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#7dffd8', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(0.9, 0.9, 1); head.add(halo);
  antennae.push({ s, tube, tip, halo });
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
function setAntennae(swayX, swayZ) {
  for (const a of antennae) {
    const base = new THREE.Vector3(0.36 * a.s, 0.82, 0.05);
    const tipP = new THREE.Vector3(0.62 * a.s + swayX, 2.05, 0.15 + swayZ);
    const mid = new THREE.Vector3(0.42 * a.s + swayX * 0.4, 1.55, 0.1 + swayZ * 0.4);
    a.tube.geometry.dispose(); a.tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([base, new THREE.Vector3(0.38 * a.s, 1.15, 0.06), mid, tipP]), 32, 0.055, 12);
    a.tip.position.copy(tipP); a.halo.position.copy(tipP);
  }
}

// arms (shoulder -> hand capsules)
const arms = [];
for (const s of [-1, 1]) {
  const upper = S(new THREE.CapsuleGeometry(0.15, 1, 8, 16), skin); mimo.add(upper);
  const hand = S(new THREE.SphereGeometry(0.19, 32, 24), skin); hand.scale.set(1, 0.9, 0.85); mimo.add(hand);
  const fingers = [];
  for (let k = 0; k < 3; k++) { const f = S(new THREE.CapsuleGeometry(0.055, 0.12, 6, 12), skin); mimo.add(f); fingers.push(f); }
  arms.push({ s, upper, hand, fingers });
}
const up = new THREE.Vector3(0, 1, 0);
function setArms(t, rub) {
  for (const a of arms) {
    const sh = new THREE.Vector3(0.66 * a.s, 1.42, 0.05);
    const ph = t * 12 * rub; const r = rub ? 1 : 0;
    const hp = new THREE.Vector3(0.12 * a.s + Math.sin(ph) * 0.035 * a.s * r, 1.5 + Math.sin(ph + (a.s > 0 ? 0 : Math.PI)) * 0.07 * r, 0.86);
    const dir = hp.clone().sub(sh); const len = dir.length();
    a.upper.geometry.dispose(); a.upper.geometry = new THREE.CapsuleGeometry(0.15, Math.max(0.01, len - 0.25), 8, 16);
    a.upper.position.copy(sh.clone().add(hp).multiplyScalar(0.5)); a.upper.quaternion.setFromUnitVectors(up, dir.normalize());
    a.hand.position.copy(hp);
    a.fingers.forEach((f, k) => { f.position.set(hp.x - a.s * 0.1, hp.y + 0.12 - k * 0.1, hp.z + 0.05); f.rotation.z = Math.PI / 2; });
  }
}

// ---------- lab set ----------
const metal = new THREE.MeshPhysicalMaterial({ color: '#6c6a8f', roughness: 0.35, metalness: 0.6, clearcoat: 0.4 });
const metalDark = new THREE.MeshPhysicalMaterial({ color: '#3a3657', roughness: 0.5, metalness: 0.5 });
const neonO = new THREE.MeshStandardMaterial({ color: '#ffb36b', emissive: '#ff8a2a', emissiveIntensity: 1.6 });
const neonC = new THREE.MeshStandardMaterial({ color: '#9ff', emissive: '#2ee6ff', emissiveIntensity: 1.4 });
const neonP = new THREE.MeshStandardMaterial({ color: '#e0a0ff', emissive: '#c060ff', emissiveIntensity: 1.4 });

const fgObjs = [];
const TABLE_TOP = 1.45, TZ0 = 1.25, TZ1 = 2.85;
const table = S(new THREE.BoxGeometry(7, 0.18, TZ1 - TZ0), metal); table.position.set(0, TABLE_TOP - 0.09, (TZ0 + TZ1) / 2); scene.add(table); fgObjs.push(table);
const tableFront = S(new THREE.BoxGeometry(7, TABLE_TOP - 0.18, 0.1), metalDark); tableFront.position.set(0, (TABLE_TOP - 0.18) / 2, TZ1 - 0.05); scene.add(tableFront); fgObjs.push(tableFront);
const strip = new THREE.Mesh(new THREE.BoxGeometry(7, 0.04, 0.04), neonC); strip.position.set(0, TABLE_TOP - 0.2, TZ1 + 0.01); scene.add(strip); fgObjs.push(strip);
// hazard stripes on table front
{ const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#2a2640'; g.fillRect(0, 0, 1024, 64);
  for (let x = -64; x < 1100; x += 64) { g.fillStyle = '#ffcc33'; g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.22), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 })); hz.position.set(0, 0.35, TZ1 + 0.002); scene.add(hz); fgObjs.push(hz); }
// props on table: flasks
function flask(x, z, col, h) {
  const g = new THREE.Group(); g.position.set(x, TABLE_TOP, z); scene.add(g); fgObjs.push(g); g.userData.prop = true;
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.9, thickness: 0.2, transparent: true, opacity: 0.5 });
  const liquid = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 24), glass); bulb.position.y = 0.28; g.add(bulb);
  const liq = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), liquid); liq.position.y = 0.28; g.add(liq);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 24, 1, true), glass); neck.position.y = 0.55 + h / 2; g.add(neck);
  return g;
}
flask(-1.12, 2.5, '#ff3fa4', 0.35); flask(1.15, 2.4, '#7dff4a', 0.5); flask(-2.3, 2.3, '#3fb7ff', 0.25);
// bubbles from flask (animated)
const bubbles = []; const bubMat = new THREE.MeshPhysicalMaterial({ color: '#ffd1f0', roughness: 0, transmission: 0.6, transparent: true, opacity: 0.6, emissive: '#ff6fd0', emissiveIntensity: 0.4 });
for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + (i % 3) * 0.02, 16, 12), bubMat); scene.add(b); fgObjs.push(b); b.userData.prop = true; bubbles.push({ b, ph: i / 10 }); }

// back wall
const wallMat = new THREE.MeshStandardMaterial({ color: '#2d2350', roughness: 0.8, metalness: 0.2 });
const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), wallMat); wall.position.set(0, 5, -4.5); wall.receiveShadow = true; scene.add(wall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: '#3a3160', roughness: 0.6, metalness: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
function neonRect(x, y, w, h, mat, z = -4.4) {
  const p = new THREE.CurvePath(); const r = 0.35;
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const pts = shape.getSpacedPoints(200).map(v => new THREE.Vector3(v.x + x, v.y + y, z));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 300, 0.045, 8, true), mat); scene.add(m);
}
// starry porthole window
{ const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 256, 20, 256, 256, 256); gr.addColorStop(0, '#2a1d6b'); gr.addColorStop(1, '#07051a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, rnd() * 1.8 + 0.3, 0, 7); g.fill(); }
  g.fillStyle = '#ff9d5c'; g.beginPath(); g.arc(380, 150, 46, 0, 7); g.fill(); g.strokeStyle = '#ffd9a8'; g.lineWidth = 6; g.beginPath(); g.ellipse(380, 150, 80, 18, -0.3, 0, 7); g.stroke();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const win = new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.MeshBasicMaterial({ map: tx })); win.position.set(0, 4.3, -4.45); scene.add(win);
  const ring = S(new THREE.TorusGeometry(1.65, 0.14, 24, 96), metal); ring.position.copy(win.position); scene.add(ring);
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.035, 12, 96), neonO); ringGlow.position.copy(win.position); scene.add(ringGlow); }
neonRect(-3.6, 3.6, 2.4, 3.2, neonO); neonRect(3.6, 3.6, 2.4, 3.2, neonO); neonRect(0, 1.6, 5.5, 0.7, neonP);
// screens
function screen(x, y, w, h, kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const g = c.getContext('2d');
  g.fillStyle = '#05233a'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#4ff3ff'; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= 64; i++) { const X = i * 4, Y = c.height / 2 + Math.sin(i * (kind ? 0.5 : 0.9)) * c.height * 0.25 * Math.sin(i * 0.13 + kind); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
  for (let i = 0; i < 5; i++) { g.fillStyle = ['#ff5aa5', '#ffd24a', '#6dff8a', '#4ff3ff', '#c27bff'][i]; g.fillRect(14 + i * 46, c.height - 26, 30, 12); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); m.position.set(x, y, -4.38); scene.add(m);
  const frame = S(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.1), metalDark); frame.position.set(x, y, -4.44); scene.add(frame);
}
screen(-3.6, 3.6, 1.8, 1.2, 0); screen(3.6, 3.2, 1.8, 1.2, 2); screen(3.6, 4.7, 1.2, 0.6, 4);
// side machines
for (const s of [-1, 1]) { const m = S(new THREE.BoxGeometry(1.4, 2.6, 1.2), metalDark); m.position.set(5.2 * s, 1.3, -2.5); scene.add(m);
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), [neonO, neonC, neonP][i]); l.position.set(5.2 * s - 0.4 + i * 0.4, 2.2, -1.88); scene.add(l); } }

// ---------- post ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.5, 0.97));
composer.addPass(new OutputPass());

// ---------- animation ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const backOut = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const seg = (t, a, b) => clamp((t - a) / (b - a));

window.renderAt = function (t) {
  // vertical offset: hidden -> antennae peek -> eyes peek -> pop up
  let y = -4.0;
  y += 1.55 * ease(seg(t, 0.25, 0.9));          // antennae tips peek
  y += 1.95 * ease(seg(t, 1.05, 1.6));          // eyes peek over the edge
  y += 0.95 * backOut(seg(t, 2.55, 3.0));        // pop up
  const giggle = seg(t, 3.0, 3.15) * (t < 4.85 ? 1 : 0);
  y += giggle * Math.abs(Math.sin(t * 15)) * 0.06;
  mimo.position.set(0, y, 0);
  // squash & stretch on pop
  const pop = seg(t, 2.55, 3.0); const st = Math.sin(pop * Math.PI) * 0.08;
  mimo.scale.set(1 - st * 0.5, 1 + st, 1 - st * 0.5);

  // head look left/right while peeking
  const lookX = t < 1.6 ? 0 : t < 2.5 ? Math.sin((t - 1.6) / 0.9 * Math.PI * 2) * 0.35 : 0;
  head.rotation.y = lookX * 0.6 + (t > 3 ? Math.sin(t * 2.2) * 0.06 : 0);
  head.rotation.z = (t > 3.0 ? -0.08 + Math.sin(t * 15) * 0.025 * giggle : 0);
  head.rotation.x = t < 2.6 ? 0.08 : -0.05;

  // eyes: suspicious squint while peeking, evil narrow when grinning
  const evil = ease(seg(t, 2.7, 3.1));
  for (const e of eyes) {
    e.look.rotation.y = lookX * 1.1 + (t > 3 ? 0 : 0);
    e.look.rotation.x = t < 2.6 ? -0.05 : 0.02;
    const upClose = -0.5 + evil * 0.32;           // radians down from open
    e.upPivot.rotation.x = upClose; e.upPivot.rotation.z = e.s * (0.3 + evil * 0.15);
    e.loPivot.rotation.x = 0.8 - evil * 0.25; e.loPivot.rotation.z = -e.s * 0.1;
    // blink at 2.3s
    const bl = Math.max(0, 1 - Math.abs(t - 2.3) / 0.07);
    if (bl > 0) e.upPivot.rotation.x = upClose + bl * 1.0;
    e.browG.rotation.z = e.s * (0.3 + evil * 0.2);
    e.browG.position.y = 0.42 - evil * 0.05 + (t > 3 ? Math.sin(t * 15) * 0.008 * giggle : 0);
  }
  // mouth: hidden-ish flat line while peeking, grin after pop, giggle open/close
  const open = 0.02 + evil * (0.1 + 0.07 * Math.abs(Math.sin(t * 15)) * giggle);
  setMouth(open, 0.4 + evil * 0.8);
  mouthG.scale.set(0.75 + evil * 0.35, 1, 1);

  // arms: hidden until pop, then rub hands
  setArms(t, t > 3.05 ? 1 : 0);

  // antennae sway with springy lag on motion
  const vel = (1.55 * ease(seg(t + 0.05, 0.25, 0.9)) - 1.55 * ease(seg(t - 0.05, 0.25, 0.9))) + (0.95 * backOut(seg(t + 0.05, 2.55, 3.0)) - 0.95 * backOut(seg(t - 0.05, 2.55, 3.0)));
  setAntennae(Math.sin(t * 5.5) * 0.06 + lookX * 0.12 + (t > 3 ? Math.sin(t * 15) * 0.03 : 0), -vel * 0.6 + Math.cos(t * 4.3) * 0.04);
  for (const a of antennae) a.halo.material.opacity = 0.28 + Math.sin(t * 6 + a.s) * 0.12;

  // bubbles
  bubbles.forEach(({ b, ph }, i) => { const k = (t * 0.45 + ph) % 1; b.position.set(-1.12 + Math.sin(k * 9 + i) * 0.12, TABLE_TOP + 0.95 + k * 1.6, 2.5); b.scale.setScalar(1 - k * 0.5); });

  // camera: start close on table edge, gentle push and settle
  const ct = ease(seg(t, 0, 5));
  const dist = 10.5 - ct * 1.2;
  camera.position.set(Math.sin(t * 0.25) * 0.25, 2.75 + ease(seg(t, 2.6, 3.2)) * 0.15, TZ1 + dist - 2.85);
  camera.lookAt(0, 2.45 + ease(seg(t, 2.6, 3.2)) * 0.35, 0);
  composer.render();
  return true;
};
window.renderLayer = function (layer, t) {
  renderAt(t);
  mimo.visible = false; const props = scene.children.filter(o => o.userData.prop); props.forEach(o => o.visible = false);
  const all = scene.children.filter(o => !o.isLight);
  if (layer === 'bg') { fgObjs.forEach(o => o.visible = false); composer.render(); }
  else { const bgc = scene.background; scene.background = null; renderer.setClearColor(0x000000, 0);
    all.forEach(o => o.visible = fgObjs.includes(o) && !o.userData.prop); renderer.render(scene, camera);
    all.forEach(o => o.visible = true); scene.background = bgc; }
  fgObjs.forEach(o => o.visible = true); mimo.visible = true;
  // report where the table top edge projects on screen
  const v = new THREE.Vector3(0, TABLE_TOP, TZ1).project(camera); return (1 - v.y) / 2 * H;
};
window.ready = true;
