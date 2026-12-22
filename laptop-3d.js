import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { initDesktop, drawScreen } from "./desktop.js";

const $ = (id) => document.getElementById(id);
const card = $("pc3d"), stage = $("laptopStage"), canvas = $("laptopCanvas");

// Dimensions (une unité ≈ 5 cm)
const W = 6, D = 4.1, BASE_H = 0.2, TOP = BASE_H / 2, LID_T = 0.085, LID_D = 3.98, GAP = 0.026;
const HINGE_Z = -D / 2 + 0.06;
const CLOSED = Math.PI / 2, OPENED = -0.28;

const state = { open: false, power: false, desktop: false, components: false, auto: false, speed: 1, backlight: true };
const HOME = { yaw: -0.5, pitch: 0.5, zoom: 1 };
const view = { ...HOME };

let screenDirty = true;
const desktop = initDesktop({
  onChange: () => { screenDirty = true; },
  onSetting(name, value) {
    if (name === "backlight") state.backlight = value;
    if (name === "auto") setAuto(value);
    if (name === "speed") state.speed = value;
  }
});

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch {
  $("laptopLoading").textContent = "3D indisponible sur ce navigateur. Le bouton Bureau reste utilisable.";
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
const laptop = new THREE.Group();
scene.add(laptop);

/* ---------- Outils ---------- */
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  return t;
}

function roundedShape(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

// Plaque horizontale à coins arrondis et arêtes chanfreinées, centrée sur son origine
function slab(w, h, d, r, material, bevel = Math.min(0.018, h / 3), hole = 0) {
  const shape = roundedShape(w - bevel * 2, d - bevel * 2, Math.max(r - bevel, 0.005));
  if (hole) shape.holes.push(roundedShape(w - hole * 2, d - hole * 2, Math.max(r - hole, 0.02)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(h - bevel * 2) / 2);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function add(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

function flat(w, d, material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ---------- Matériaux PBR ---------- */
// Carte de normales : grain fin de l'aluminium sablé
const grain = canvasTexture(256, 256, (c, w, h) => {
  const img = c.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = 128 + (Math.random() - 0.5) * 34;
    img.data[i + 1] = 128 + (Math.random() - 0.5) * 34;
    img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}, false);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.repeat.set(3, 3);

const std = (o) => new THREE.MeshStandardMaterial(o);
const mat = {
  alu: std({ color: 0x7b7e85, metalness: 0.88, roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.25, 0.25) }),
  aluDark: std({ color: 0x55585f, metalness: 0.85, roughness: 0.4 }),
  well: std({ color: 0x141518, metalness: 0.4, roughness: 0.62 }),
  key: std({ color: 0x191a1e, metalness: 0.05, roughness: 0.58 }),
  pad: new THREE.MeshPhysicalMaterial({ color: 0x72757c, metalness: 0.55, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
  bezel: std({ color: 0x08090b, metalness: 0.1, roughness: 0.3 }),
  black: std({ color: 0x0b0c0e, metalness: 0.3, roughness: 0.55 }),
  pcb: std({ color: 0x1f5c45, metalness: 0.2, roughness: 0.6 }),
  chip: std({ color: 0x1b1d22, metalness: 0.5, roughness: 0.35 }),
  gold: std({ color: 0xc9a85c, metalness: 0.9, roughness: 0.35 }),
  copper: std({ color: 0xc47a4a, metalness: 0.95, roughness: 0.3 }),
  cell: std({ color: 0x3a3d46, metalness: 0.25, roughness: 0.55 })
};

/* ---------- Châssis (bac creux) ---------- */
const base = new THREE.Group();
laptop.add(base);
add(base, slab(W, 0.05, D, 0.26, mat.alu), 0, -TOP + 0.025, 0);
add(base, slab(W, 0.11, D, 0.26, mat.alu, 0.008, 0.09), 0, -TOP + 0.1, 0);
[[-2.5, -1.6], [2.5, -1.6], [-2.5, 1.6], [2.5, 1.6]].forEach(([x, z]) =>
  add(base, slab(0.55, 0.03, 0.22, 0.1, mat.black), x, -TOP - 0.012, z));
for (let i = -10; i <= 10; i++) add(base, slab(0.05, 0.006, 0.32, 0.02, mat.black), i * 0.14, -TOP - 0.001, -1.55);
// Ports sur les tranches
[[-1, -1.25, 0.3], [-1, -0.8, 0.3], [-1, -0.38, 0.12], [1, -1.2, 0.42], [1, -0.65, 0.3]].forEach(([side, z, len]) =>
  add(base, slab(0.016, 0.052, len, 0.007, mat.black, 0.004), side * (W / 2 + 0.001), 0, z));

/* ---------- Dessus : clavier, haut-parleurs, trackpad ---------- */
const deck = new THREE.Group();
base.add(deck);
const plate = add(deck, slab(W, 0.045, D, 0.26, mat.alu), 0, TOP - 0.0225, 0);

const KB_W = 4.56, U = KB_W / 14.5, KB_X = -KB_W / 2, KB_Z = -1.62, KEY_H = 0.022;
const letters = (s) => s.split(" ").map((l) => [l, 1]);
const rows = [
  [["esc", 1.5], ...letters("F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12"), ["⏻", 1]],
  [...letters("@ & é \" ' ( § è ! ç à ) -"), ["⌫", 1.5]],
  [["tab ⇥", 1.5], ...letters("A Z E R T Y U I O P ^ $"), ["↵", 1]],
  [["verr. maj", 1.75], ...letters("Q S D F G H J K L M ù `"), ["", 0.75]],
  [["⇧", 1.25], ...letters("< W X C V B N , ; : ="), ["⇧", 2.25]],
  [["fn", 1], ["ctrl", 1], ["alt", 1], ["cmd", 1.25], ["", 5], ["cmd", 1.25], ["alt", 1], ["←", 1], ["↑↓", 1], ["→", 1]]
];
const keyboard = new THREE.Group();
keyboard.name = "keyboard";
deck.add(keyboard);
const kbDepth = U * 5.6;
add(keyboard, slab(KB_W + 0.1, 0.006, kbDepth + 0.1, 0.07, mat.well, 0.001), 0, TOP + 0.002, KB_Z + kbDepth / 2);
const legends = [];
let z = KB_Z;
rows.forEach((row, r) => {
  const rowD = r === 0 ? U * 0.6 : U;
  let x = KB_X;
  row.forEach(([label, units]) => {
    const w = units * U, parts = label === "↑↓" ? ["↑", "↓"] : [label];
    parts.forEach((text, i) => {
      const d = rowD / parts.length;
      const cx = x + w / 2, cz = z + d * i + d / 2;
      add(keyboard, slab(w - 0.04, KEY_H, d - 0.035, 0.035, mat.key, 0.006), cx, TOP + KEY_H / 2, cz);
      legends.push({ text, x: cx, z: cz, small: r === 0 || parts.length > 1 || text.length > 2 });
    });
    x += w;
  });
  z += rowD;
});
const PX = 440;
const legendTex = canvasTexture(Math.round(KB_W * PX), Math.round(kbDepth * PX), (c) => {
  c.fillStyle = "#e8ebef"; c.textAlign = "center"; c.textBaseline = "middle";
  legends.forEach((k) => {
    c.font = `${k.small ? 38 : 58}px "DM Sans", Arial, sans-serif`;
    c.fillText(k.text, (k.x - KB_X) * PX, (k.z - KB_Z) * PX);
  });
});
const legendMat = new THREE.MeshBasicMaterial({ map: legendTex, transparent: true, depthWrite: false, toneMapped: false });
add(keyboard, flat(KB_W, kbDepth, legendMat), 0, TOP + KEY_H + 0.0015, KB_Z + kbDepth / 2);

const grille = canvasTexture(128, 640, (c, w, h) => {
  c.fillStyle = "#17181b";
  for (let y = 8; y < h; y += 16) for (let x = 8 + ((y / 16) % 2) * 8; x < w - 4; x += 16) {
    c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill();
  }
});
const grilleMat = new THREE.MeshBasicMaterial({ map: grille, transparent: true, depthWrite: false });
[-1, 1].forEach((s) => add(deck, flat(0.34, kbDepth, grilleMat), s * 2.66, TOP + 0.002, KB_Z + kbDepth / 2));

const trackpad = new THREE.Group();
deck.add(trackpad);
add(trackpad, slab(2.46, 0.004, 1.5, 0.1, mat.aluDark, 0.001), 0, TOP + 0.001, 0.98);
add(trackpad, slab(2.42, 0.006, 1.46, 0.085, mat.pad, 0.002), 0, TOP + 0.004, 0.98);
add(deck, slab(0.8, 0.004, 0.07, 0.03, mat.black, 0.001), 0, TOP + 0.001, D / 2 - 0.07);

/* ---------- Intérieur illustratif ---------- */
const inside = new THREE.Group();
inside.visible = false;
base.add(inside);
const floor = -TOP + 0.05;
const parts = {};
const part = (name) => { const g = new THREE.Group(); g.name = name; inside.add(g); parts[name] = g; return g; };
const own = (m) => m.clone();
const board = part("board");
add(board, slab(4.5, 0.02, 1.62, 0.08, own(mat.pcb)), 0, floor + 0.012, -0.95);
for (let i = 0; i < 46; i++) add(board, slab(0.07, 0.022, 0.05, 0.01, mat.chip), -2.05 + (i % 23) * 0.185, floor + 0.033, i < 23 ? -1.68 : -0.23);
const cpu = part("processor");
add(cpu, slab(0.66, 0.03, 0.66, 0.04, own(mat.gold)), 0, floor + 0.038, -1.0);
add(cpu, slab(0.46, 0.025, 0.46, 0.03, own(mat.chip)), 0, floor + 0.066, -1.0);
const ram = part("ram");
[-0.3, 0.3].forEach((dz) => add(ram, slab(0.3, 0.05, 0.45, 0.02, own(mat.chip)), 0.66, floor + 0.047, -1.0 + dz));
const ssd = part("ssd");
add(ssd, slab(0.5, 0.02, 1.0, 0.02, std({ color: 0x24407a, roughness: 0.5 })), 1.3, floor + 0.033, -0.92);
[-1.2, -0.85, -0.55].forEach((pz) => add(ssd, slab(0.34, 0.035, 0.24, 0.02, own(mat.chip)), 1.3, floor + 0.06, pz));
const cooling = part("cooling");
[-2.05, 2.15].forEach((x) => {
  add(cooling, new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.075, 40), own(mat.black)), x, floor + 0.06, -1.15);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2;
    const blade = add(cooling, slab(0.3, 0.014, 0.035, 0.005, mat.aluDark), x + Math.cos(a) * 0.27, floor + 0.105, -1.15 + Math.sin(a) * 0.27);
    blade.rotation.y = -a - 0.35;
  }
  add(cooling, new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 24), mat.aluDark), x, floor + 0.07, -1.15);
});
[-1.5, -1.38].forEach((pz, i) => {
  const path = new THREE.CatmullRomCurve3([[-1.75, pz], [-0.5, pz], [0, -1.0 - i * 0.14], [0.5, pz], [1.75, pz]].map(([x, zz]) => new THREE.Vector3(x, floor + 0.108, zz)));
  add(cooling, new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.026, 10), own(mat.copper)), 0, 0, 0);
});
const battery = part("battery");
[[-2.12, 1.15, 1.6], [-0.9, 1.15, 1.6], [0.32, 1.15, 1.6], [1.54, 1.15, 1.6], [2.5, 0.55, 1.6]].forEach(([x, w, d]) =>
  add(battery, slab(w, 0.085, d, 0.12, own(mat.cell)), x, floor + 0.045, 0.9));

/* ---------- Charnière et écran ---------- */
[-1.9, 1.9].forEach((x) => {
  const barrel = add(base, new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.9, 24), mat.aluDark), x, TOP + 0.012, HINGE_Z);
  barrel.rotation.z = Math.PI / 2;
});
const lid = new THREE.Group();
lid.position.set(0, TOP + LID_T / 2 + GAP, HINGE_Z);
lid.rotation.x = CLOSED;
laptop.add(lid);
const shell = slab(W, LID_T, LID_D, 0.24, mat.alu, 0.022);
shell.rotation.x = Math.PI / 2;
add(lid, shell, 0, LID_D / 2, 0);
const faceZ = LID_T / 2;
const bezel = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(W - 0.1, LID_D - 0.1, 0.19), 10), mat.bezel);
add(lid, bezel, 0, LID_D / 2, faceZ + 0.001);

const SCR_W = 5.7, SCR_H = 3.64;
const screenCanvas = document.createElement("canvas");
screenCanvas.width = 1440; screenCanvas.height = Math.round(1440 * SCR_H / SCR_W);
const screenTex = new THREE.CanvasTexture(screenCanvas);
screenTex.colorSpace = THREE.SRGBColorSpace;
screenTex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
const screenOff = new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.14, metalness: 0.1, clearcoat: 1, envMapIntensity: 0.35 });
const screenOn = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
const screen = add(lid, new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), screenOff), 0, LID_D / 2 + 0.03, faceZ + 0.003);
add(lid, new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), std({ color: 0x1d3448, roughness: 0.15, metalness: 0.6 })), 0, LID_D - 0.09, faceZ + 0.003);

/* ---------- Lumière, reflets, ombres ---------- */
if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
}
const sun = new THREE.DirectionalLight(0xfff4e8, 1.7);
sun.position.set(-3.5, 7, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 4;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.015;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -5 });
scene.add(sun);
const rim = new THREE.DirectionalLight(0xbcd0ff, 0.9);
rim.position.set(5, 3, -5);
scene.add(rim);
const floorY = -TOP - 0.03;
const contact = canvasTexture(256, 256, (c) => {
  c.filter = "blur(18px)"; c.fillStyle = "rgba(60,38,28,.5)";
  c.beginPath(); c.roundRect(34, 52, 188, 152, 22); c.fill();
});
add(scene, flat(W * 1.3, D * 1.45, new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })), 0, floorY - 0.002, 0);
const ground = add(scene, flat(30, 30, new THREE.ShadowMaterial({ color: 0x4a2f22, opacity: 0.16 })), 0, floorY, 0);
ground.receiveShadow = true;

/* ---------- Cadrage automatique ---------- */
let lidAngle = CLOSED, explode = 0, yaw = view.yaw, pitch = view.pitch, zoom = 1, distance = 12;
const center = new THREE.Vector3();
const framed = new THREE.Vector3();
const framing = { points: [] };

// Coins du portable dans sa position finale : la caméra recule assez pour tous les montrer
// Le dessus coulisse sur le côté (écran large) ou vers l'avant (écran étroit)
const deckOffset = () => (camera.aspect > 1.5 ? [W + 0.35, 0] : [0, D + 0.35]);

function corners() {
  const points = [];
  const angle = state.open ? OPENED : CLOSED;
  const [dx, dz] = state.components ? deckOffset() : [0, 0];
  for (const x of [-W / 2, W / 2]) {
    for (const zz of [-D / 2, D / 2]) {
      points.push(new THREE.Vector3(x, -TOP - 0.04, zz), new THREE.Vector3(x, TOP + KEY_H, zz));
      if (state.components) points.push(new THREE.Vector3(x + dx, TOP + KEY_H, zz + dz));
    }
    for (const y of [0, LID_D]) for (const t of [-faceZ, faceZ]) {
      points.push(new THREE.Vector3(x, y, t).applyEuler(new THREE.Euler(angle, 0, 0)).add(lid.position));
    }
  }
  return points;
}

function fit() {
  framing.points = corners();
  const box = new THREE.Box3().setFromPoints(framing.points);
  box.getCenter(center);
  const dir = new THREE.Vector3(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch));
  const forward = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (state.components ? 0.82 : 0.86);
  const tanH = tanV * camera.aspect;
  let need = 0;
  for (const p of framing.points) {
    const v = p.clone().sub(center);
    const along = v.dot(forward);
    need = Math.max(need, Math.abs(v.dot(right)) / tanH - along, Math.abs(v.dot(up)) / tanV - along);
  }
  return need;
}

/* ---------- Commandes ---------- */
function label(id, icon, text) {
  $(id).innerHTML = `<i class="fa-solid fa-${icon}" aria-hidden="true"></i><span>${text}</span>`;
}
function refresh() {
  label("openButton", "laptop", state.open ? "Fermer" : "Ouvrir");
  label("powerButton", "power-off", state.power ? "Éteindre" : "Allumer");
  label("desktopButton", state.desktop ? "cube" : "window-maximize", state.desktop ? "Vue 3D" : "Bureau");
  $("rotateButton").setAttribute("aria-pressed", String(state.auto));
  $("componentsButton").setAttribute("aria-pressed", String(state.components));
  $("laptopStatus").textContent = state.desktop ? "MODE BUREAU" : state.components ? "COMPOSANTS" : "MODE 3D";
  stage.classList.toggle("is-desktop", state.desktop);
  $("macDesktop").hidden = !state.desktop;
  $("laptopHint").hidden = state.desktop;
  $("componentAnnotations").hidden = !state.components || state.desktop;
  if (!state.components) hideCard();
  screen.material = state.power ? screenOn : screenOff;
  screenDirty = true;
}
function setAuto(on) { state.auto = on; desktop.setAuto(on); refresh(); }
function setComponents(on) {
  state.components = on;
  if (on) {
    state.desktop = false; state.open = true;
    view.pitch = 0.95; view.yaw = -0.12; view.zoom = 1;
  } else view.pitch = HOME.pitch;
  refresh();
}
function setDesktop(on) {
  if (on) { if (state.components) setComponents(false); state.open = state.power = true; }
  state.desktop = on;
  refresh();
  if (on) desktop.layout();
}

const actions = {
  rotateLeftButton() { view.yaw -= Math.PI / 4; },
  rotateRightButton() { view.yaw += Math.PI / 4; },
  rotateButton() { setAuto(!state.auto); },
  openButton() {
    state.open = !state.open;
    if (!state.open) { state.desktop = false; state.components = false; view.pitch = HOME.pitch; }
    refresh();
  },
  powerButton() {
    state.power = !state.power;
    if (state.power) state.open = true; else state.desktop = false;
    refresh();
  },
  desktopButton() { setDesktop(!state.desktop); },
  componentsButton() { setComponents(!state.components); },
  fullscreenButton() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (card.requestFullscreen) card.requestFullscreen().catch(() => card.classList.toggle("is-fullscreen"));
    else card.classList.toggle("is-fullscreen");
  },
  resetButton() {
    Object.assign(state, { open: false, power: false, desktop: false, components: false, auto: false });
    view.yaw = HOME.yaw + Math.round((view.yaw - HOME.yaw) / (Math.PI * 2)) * Math.PI * 2;
    view.pitch = HOME.pitch; view.zoom = 1;
    desktop.closeAll(); desktop.setAuto(false); refresh();
  }
};
Object.entries(actions).forEach(([id, fn]) => $(id).addEventListener("click", fn));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") card.classList.remove("is-fullscreen"); });

/* ---------- Souris et tactile ---------- */
const pointers = new Map();
let pinch = 0;
const clampZoom = (v) => THREE.MathUtils.clamp(v, 0.75, 1.5);
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
});
canvas.addEventListener("pointermove", (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch) view.zoom = clampZoom(view.zoom * pinch / d);
    pinch = d;
  } else {
    view.yaw -= (e.clientX - prev.clientX) * 0.01;
    view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - prev.clientY) * 0.007, 0.06, 1.5);
  }
});
["pointerup", "pointercancel"].forEach((type) => canvas.addEventListener(type, (e) => { pointers.delete(e.pointerId); pinch = 0; }));
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  view.zoom = clampZoom(view.zoom * Math.exp(e.deltaY * 0.001));
}, { passive: false });

/* ---------- Fiches et étiquettes des composants ---------- */
const info = {
  processor: ["Processeur", "Exécute les instructions du système et des applications."],
  ram: ["RAM", "Mémoire vive : données des programmes en cours. Elle est effacée à l'extinction."],
  ssd: ["SSD", "Stockage non volatile et rapide du système, des applications et des fichiers."],
  battery: ["Batterie", "Éléments lithium-polymère qui alimentent la machine hors secteur."],
  board: ["Carte mère", "Circuit imprimé qui relie le processeur, la mémoire, le stockage et les ports."],
  cooling: ["Refroidissement", "Les caloducs transportent la chaleur du processeur vers les ventilateurs."],
  screen: ["Écran", "Dalle qui affiche l'image, reliée à la carte mère par une nappe passant par la charnière."],
  keyboard: ["Clavier", "Disposition AZERTY française. Périphérique d'entrée relié à la carte mère."],
  trackpad: ["Trackpad", "Surface tactile en verre pour le pointeur et les gestes."]
};
const anchors = {
  processor: [base, 0, floor + 0.09, -1.0], ram: [base, 0.66, floor + 0.08, -0.7], ssd: [base, 1.3, floor + 0.08, -0.6],
  battery: [base, -0.9, floor + 0.1, 1.0], board: [base, -1.1, floor + 0.04, -0.45], cooling: [base, -2.05, floor + 0.12, -1.15],
  screen: [lid, 0, LID_D * 0.6, faceZ], keyboard: [deck, -1.5, TOP + KEY_H, -1.1], trackpad: [deck, 0.7, TOP, 1.0]
};
const meshesOf = { processor: cpu, ram, ssd, battery, board, cooling };
function hideCard() {
  $("componentCard").hidden = true;
  highlight(null);
  document.querySelectorAll("[data-component]").forEach((b) => b.classList.remove("is-active"));
}
function highlight(name) {
  Object.entries(meshesOf).forEach(([key, group]) => group.traverse((o) => {
    if (o.isMesh && o.material.emissive) o.material.emissive.setHex(key === name ? 0x5a2008 : 0x000000);
  }));
}
document.querySelectorAll("[data-component]").forEach((button) => button.addEventListener("click", () => {
  hideCard();
  const key = button.dataset.component;
  button.classList.add("is-active");
  highlight(key);
  $("componentCardTitle").textContent = info[key][0];
  $("componentCardText").textContent = `${info[key][1]} (Représentation illustrative.)`;
  $("componentCard").hidden = false;
}));
$("closeComponentCard").addEventListener("click", hideCard);

const svg = $("componentLeaders");
function placeLabels() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const items = Object.entries(anchors).map(([key, [parent, x, y, zz]]) => {
    const p = parent.localToWorld(new THREE.Vector3(x, y, zz)).project(camera);
    return { el: document.querySelector(`[data-component="${key}"]`), x: (p.x + 1) * w / 2, y: (1 - p.y) * h / 2 };
  });
  // Étiquettes rangées en deux colonnes, sans chevauchement
  items.sort((a, b) => a.x - b.x);
  let lines = "";
  [items.slice(0, 5), items.slice(5)].forEach((column, side) => {
    column.sort((a, b) => a.y - b.y);
    let last = 0;
    column.forEach((item, i) => {
      const half = item.el.offsetWidth / 2;
      const lx = side ? w - half - 8 : half + 8;
      const ly = Math.max(last + 34, THREE.MathUtils.clamp(item.y, 30, h - 40 - (column.length - 1 - i) * 34));
      last = ly;
      item.el.style.left = `${lx}px`;
      item.el.style.top = `${ly}px`;
      lines += `<line x1="${side ? lx - half : lx + half}" y1="${ly}" x2="${item.x}" y2="${item.y}"/><circle cx="${item.x}" cy="${item.y}" r="3"/>`;
    });
  });
  svg.innerHTML = lines;
}

/* ---------- Boucle de rendu ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

if (renderer) {
  new ResizeObserver(resize).observe(stage);
  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(stage);
  resize();
  distance = fit(); framed.copy(center);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timer = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(timer.getDelta(), 0.1);
    if (!visible || state.desktop) return;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 6 * state.speed);
    if (state.auto && !pointers.size) view.yaw += dt * 0.35 * state.speed;
    // Le capot attend que le dessus soit revenu avant de se fermer (aucune collision)
    const lidTarget = state.open || explode > 0.03 ? OPENED : CLOSED;
    lidAngle += (lidTarget - lidAngle) * k;
    lid.rotation.x = lidAngle;
    // Le dessus ne se soulève qu'une fois le capot ouvert, pour éviter toute collision
    const explodeTarget = state.components && lidAngle < 0.2 ? 1 : 0;
    explode += (explodeTarget - explode) * k;
    const [dx, dz] = deckOffset();
    deck.position.set(dx * explode, Math.sin(Math.PI * explode) * 0.7 - 0.15 * explode, dz * explode);
    inside.visible = explode > 0.02;
    yaw += (view.yaw - yaw) * k;
    pitch += (view.pitch - pitch) * k;
    zoom += (view.zoom - zoom) * k;
    const need = fit();
    distance += (need - distance) * k;
    framed.lerp(center, k);
    const d = distance * zoom;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d).add(framed);
    camera.lookAt(framed);
    legendMat.opacity = state.backlight ? 1 : 0.28;
    if (state.power && screenDirty) { drawScreen(screenCanvas, desktop.snapshot()); screenTex.needsUpdate = true; screenDirty = false; }
    laptop.updateMatrixWorld(true);
    renderer.render(scene, camera);
    if (state.components) placeLabels();
  });
  $("laptopLoading").hidden = true;
}

refresh();
