import * as THREE from 'three';
import { ITEMS } from '@shared/recipes.js';
import {
  paint, put, rbox, box, lathe, ball, nugget, cyl, capsule, torus, rod, tube, slab, frame, puck,
  sculpt, jitter, extrudeUp, mergeByMaterial,
} from './KitchenParts.js';

const TAU = Math.PI * 2;

const matCache = new Map();
function mat(color, roughness = 0.52, metalness = 0.05, emissive = 0x000000) {
  const key = `${color}_${roughness}_${metalness}_${emissive}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
    }));
  }
  return matCache.get(key);
}

// ==================== TABLEWARE ====================

/** Round plate with a foot, a raised lip and a coloured rim line. Returns the height of the well. */
function plate(group, r = 0.25, accent = '#d5dde8', y = 0) {
  const k = r / 0.25;
  group.add(put(lathe([[0, 0], [r * 0.5, 0], [r * 0.56, 0.010 * k], [r * 0.6, 0.012 * k], [r * 0.95, 0.040 * k],
    [r, 0.047 * k], [r, 0.056 * k], [r * 0.96, 0.060 * k], [r * 0.9, 0.052 * k], [r * 0.6, 0.026 * k], [0, 0.024 * k]],
  '#fffdf6', 28, 0.28), 0, y, 0));
  group.add(put(torus(r * 0.935, 0.0085 * k, accent, 0.35, TAU, 28, 5), 0, y + 0.057 * k, 0));
  return y + 0.025 * k;
}

function addPlate(group, radius = 0.25) {
  plate(group, radius);
}

/** Deep bowl with a foot ring and a rolled lip. Returns the fill height. */
function bowl(group, r, h, color, { rim = null, y = 0 } = {}) {
  group.add(put(lathe([[0, 0], [r * 0.42, 0], [r * 0.48, 0.012], [r * 0.5, 0.028], [r * 0.78, h * 0.5], [r * 0.96, h * 0.86],
    [r, h], [r * 0.985, h + 0.012], [r * 0.93, h + 0.008], [r * 0.88, h * 0.82], [r * 0.62, h * 0.42], [0, h * 0.36]],
  color, 26, 0.35), 0, y, 0));
  if (rim) group.add(put(torus(r * 0.962, 0.012, rim, 0.35, TAU, 26, 5), 0, y + h + 0.006, 0));
  return y + h * 0.62;
}

/** Wooden sushi serving board on two feet. Returns the top height. */
function geta(group, w = 0.5, d = 0.3) {
  group.add(put(slab(w, d, 0.03, 0.022, '#cf9352', { bevel: 0.008, roughness: 0.7 }), 0, 0.03, 0));
  group.add(put(box(w * 0.96, 0.004, 0.012, '#a56d3a', 0.7), 0, 0.0605, -d * 0.18));
  group.add(put(box(w * 0.96, 0.004, 0.012, '#a56d3a', 0.7), 0, 0.0605, d * 0.2));
  for (const x of [-w * 0.3, w * 0.3]) group.add(put(rbox(0.055, 0.034, d * 0.92, '#93602f', 0.008, 0.7, 1), x, 0.017, 0));
  return 0.06;
}

/** Small rectangular dish with a raised rim. Returns the top of the well. */
function dish(group, w, d, color = '#fffdf6', rimColor = '#d5dde8') {
  group.add(put(slab(w, d, 0.02, 0.05, color, { bevel: 0.006, roughness: 0.3 }), 0, 0, 0));
  group.add(put(frame(w, d, 0.016, 0.05, 0.022, rimColor, { bevel: 0.005, roughness: 0.3 }), 0, 0.016, 0));
  return 0.02;
}

// ==================== BURGER PARTS ====================

const BUN = '#dd8f37';
const CRUMB = '#fbe7b6';
const PATTY = '#5a2e1b';
const CHEESE = '#ffc21f';
const LEAF = '#69cb38';
const LEAF_DARK = '#3f9f2a';
const TOMATO = '#e8352b';
// A full, high crown: the bun is the tallest thing on the plate.
const DOME = [[1, 0.024], [0.99, 0.06], [0.91, 0.108], [0.73, 0.146], [0.46, 0.171], [0.2, 0.181], [0, 0.185]];

function domeHeight(t) {
  for (let i = 1; i < DOME.length; i++) {
    const [r0, y0] = DOME[i - 1], [r1, y1] = DOME[i];
    if (t >= r1) return y0 + (y1 - y0) * (r0 - t) / (r0 - r1 || 1);
  }
  return DOME[DOME.length - 1][1];
}

function bunBottom(group, y, r = 0.185, x = 0, z = 0) {
  group.add(put(lathe([[0, 0], [r * 0.86, 0], [r * 0.99, 0.022], [r * 1.02, 0.046], [r * 0.99, 0.064], [r * 0.93, 0.076], [0, 0.076]], BUN, 24, 0.62), x, y, z));
  group.add(put(puck(r * 0.9, 0.009, CRUMB, 0.75, 24), x, y + 0.071, z));
  return y + 0.079;
}

/** Domed crown with sesame seeds. Built in its own group so it can lean. */
function bunTop(r = 0.19) {
  const crown = new THREE.Group();
  crown.add(lathe([[0, 0], [r * 0.9, 0], ...DOME.map(([t, h]) => [t * r, h])], BUN, 26, 0.55));
  crown.add(put(puck(r * 0.88, 0.006, CRUMB, 0.75, 24), 0, -0.004, 0));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399 + 0.4, t = 0.2 + 0.62 * Math.sqrt((i + 0.5) / 11);
    const seed = nugget(0.012, '#fff4d2', 0.6);
    seed.scale.set(0.72, 0.42, 1.5);
    put(seed, Math.cos(a) * t * r, domeHeight(t) + 0.004, Math.sin(a) * t * r, 0, -a + 0.6, 0);
    crown.add(seed);
  }
  return crown;
}

function patty(group, y, { raw = false, burnt = false, r = 0.205, h = 0.104, x = 0, z = 0 } = {}) {
  const side = burnt ? '#1c1716' : raw ? '#c2334f' : PATTY;
  const top = burnt ? '#2a2322' : raw ? '#f77f96' : '#7a4226';
  // A thick hand-pressed puck whose side bulges between two rounded shoulders.
  const body = lathe([[0, 0], [r * 0.84, 0], [r * 0.96, h * 0.16], [r * 1.02, h * 0.45], [r * 1.0, h * 0.72], [r * 0.9, h * 0.94], [r * 0.82, h], [0, h]], side, 30, 0.8);
  // Pressed, slightly uneven edge so the patty never reads as a clean cylinder.
  sculpt(body, (p) => {
    const a = Math.atan2(p.z, p.x), k = 1 + 0.04 * Math.sin(a * 10) + 0.022 * Math.sin(a * 23 + 1);
    p.x *= k; p.z *= k;
  });
  group.add(put(body, x, y, z));
  const cap = lathe([[0, h], [r * 0.84, h], [r * 0.76, h + 0.009], [0, h + 0.012]], top, 26, 0.8);
  group.add(put(cap, x, y, z));
  if (raw) {
    // Soft pressed ridges across the raw mince.
    for (let i = -1; i <= 1; i++) {
      const off = i * r * 0.42, len = 2 * Math.sqrt(Math.max(0, (r * 0.74) ** 2 - off ** 2));
      group.add(put(rbox(len, 0.012, 0.03, '#f9a2b4', 0.006, 0.7, 1), x + off * 0.5, y + h + 0.009, z + off, 0, 0.5, 0));
    }
  } else {
    // Sear lines across the top.
    for (let i = -2; i <= 2; i++) {
      const off = i * r * 0.36, len = 2 * Math.sqrt(Math.max(0, (r * 0.8) ** 2 - off ** 2));
      group.add(put(rbox(len, 0.012, 0.026, burnt ? '#ff6a1a' : '#2b1408', 0.006, 0.8, 1), x + off * 0.5, y + h + 0.012, z + off, 0, 0.5, 0));
    }
  }
  return y + h + 0.012;
}

function cheeseSlice(group, y, { size = 0.37, droop = 0.05, yaw = 0.55, color = CHEESE, x = 0, z = 0 } = {}) {
  // A thick slice with rounded corners and a soft top edge, drooping towards its corners.
  const thick = 0.024, half = size / 2, round = size * 0.17;
  const slice = new THREE.Mesh(new THREE.BoxGeometry(size, thick, size, 12, 2, 12), paint(color, 0.45));
  sculpt(slice, (p) => {
    const cx = Math.abs(p.x) - (half - round), cz = Math.abs(p.z) - (half - round);
    if (cx > 0 && cz > 0) {
      const k = Math.min(1, round / Math.hypot(cx, cz));
      p.x = Math.sign(p.x) * (half - round + cx * k);
      p.z = Math.sign(p.z) * (half - round + cz * k);
    }
    const edge = Math.max(Math.abs(p.x), Math.abs(p.z)) / half;
    if (p.y > 0 && edge > 0.9) p.y -= thick * 0.3 * (edge - 0.9) / 0.1;
    const d = Math.max(0, Math.hypot(p.x, p.z) - size * 0.42) / (size * 0.287);
    p.y -= droop * d * d;
  });
  slice.geometry.computeVertexNormals();
  group.add(put(slice, x, y + thick / 2, z, 0, yaw, 0));
  return y + thick - 0.004;
}

function leafFrill(group, y, r = 0.205, color = LEAF, lobes = 9, phase = 0) {
  const frill = torus(r * 0.84, 0.044, color, 0.7, TAU, 40, 6);
  sculpt(frill, (p) => {
    const a = Math.atan2(p.z, p.x), out = Math.hypot(p.x, p.z) > r * 0.84 ? 1 : 0.25;
    const k = 1 + 0.1 * Math.sin(a * lobes + phase) + 0.04 * Math.sin(a * lobes * 2.3);
    p.x *= k; p.z *= k;
    p.y = p.y * 0.42 + 0.016 * out * Math.sin(a * lobes + phase + 1.2);
  });
  group.add(put(frill, 0, y + 0.02, 0));
  group.add(put(puck(r * 0.8, 0.014, LEAF_DARK, 0.7, 20), 0, y + 0.008, 0));
  return y + 0.03;
}

function tomatoLayer(group, y, r = 0.208) {
  group.add(put(puck(r, 0.026, TOMATO, 0.4, 24), 0, y, 0));
  group.add(put(puck(r * 0.8, 0.005, '#ff6a55', 0.4, 20), 0, y + 0.024, 0));
  return y + 0.028;
}

function burger(group, { patty: withPatty = false, cheese = false, lettuce = false, tomato = false }) {
  let y = plate(group, 0.25, '#e5484d');
  y = bunBottom(group, y);
  if (withPatty) y = patty(group, y - 0.004) - 0.006;
  if (cheese) y = cheeseSlice(group, y);
  if (lettuce) y = leafFrill(group, y - 0.006);
  if (tomato) y = tomatoLayer(group, y - 0.004);
  // Lean the crown back so the fillings face the camera.
  const crown = bunTop();
  group.add(put(crown, 0, y + 0.004, -0.022, -0.13, 0, 0));
}

// Compatibility wrapper for the other restaurants' sandwiches.
function addBurgerStack(group, { patty: withPatty = false, cheese = false, lettuce = false, tomato = false }) {
  burger(group, { patty: withPatty, cheese, lettuce, tomato });
}

/** Two halves: a cut face lying flat with the seeded crown leaning on it. */
function bunHalves(group, y = 0) {
  bunBottom(group, y, 0.185, 0.07, -0.05);
  group.add(put(bunTop(), -0.06, y + 0.012, 0.045, 0.1, 0, 0.16));
}

function sticks(group, { n = 12, color, alt, len = 0.17, t = 0.042, spreadX = 0.12, spreadZ = 0.08, y = 0, seed = 1 }) {
  for (let i = 0; i < n; i++) {
    // Thick-cut chips heaped four to a layer, so the pile has a peak.
    const layer = Math.floor(i / 4);
    const stick = rbox(len * (0.78 + 0.4 * jitter(i + seed * 2)), t, t, i % 3 ? color : alt, t * 0.3, 0.6, 2);
    const shrink = 1 - layer * 0.28;
    put(stick, (jitter(seed + i * 3.1) - 0.5) * 2 * spreadX * shrink, y + t / 2 + layer * t * 0.88,
      (jitter(seed + i * 5.7) - 0.5) * 2 * spreadZ * shrink, 0, jitter(seed + i) * Math.PI, (jitter(i * 7 + seed) - 0.5) * 0.35 * layer);
    group.add(stick);
  }
}

function friesCarton(group) {
  // Tapered scoop: wide mouth, narrow foot, white stripes down both broad faces.
  const shell = cyl(0.165, 0.11, 0.22, '#e2343c', 4, 0.5);
  shell.geometry.rotateY(Math.PI / 4);
  shell.scale.set(1.25, 1, 0.72);
  group.add(put(shell, 0, 0.11, 0));
  const lean = Math.atan((0.165 - 0.11) * Math.SQRT1_2 * 0.72 / 0.22);
  for (const face of [-1, 1]) for (const x of [-0.066, 0, 0.066]) {
    group.add(put(box(0.034, 0.21, 0.008, '#fffaf2', 0.5), x, 0.11, face * 0.0725, face * lean, 0, 0));
  }
  // Raised back flap of the scoop.
  group.add(put(rbox(0.27, 0.08, 0.016, '#e2343c', 0.007, 0.5, 1), 0, 0.245, -0.078, 0.12, 0, 0));
  for (let i = 0; i < 12; i++) {
    const row = i % 2, col = Math.floor(i / 2) - 2.5;
    const len = 0.19 + 0.07 * jitter(i + 11);
    const fry = rbox(0.04, len, 0.04, i % 4 === 1 ? '#f4b21f' : '#ffd43a', 0.013, 0.5, 2);
    put(fry, col * 0.046 + (row ? 0.012 : -0.01), 0.16 + len * 0.42 - row * 0.012, row ? 0.03 : -0.032,
      (row ? 0.16 : -0.1) + 0.1 * (jitter(i) - 0.5), 0.5 * jitter(i + 5), -col * 0.085);
    group.add(fry);
  }
}

function sodaCup(group, { lid = true, x = 0, z = 0 } = {}) {
  const h = 0.27, rb = 0.082, rt = 0.116, stripes = 12;
  for (let i = 0; i < stripes; i++) {
    group.add(put(lathe([[0, 0], [rb, 0], [rt, h]], i % 2 ? '#fffaf2' : '#e2343c', 2, 0.4, i * TAU / stripes, TAU / stripes), x, 0, z));
  }
  group.add(put(torus(rt + 0.002, 0.012, '#fffaf2', 0.4, TAU, 20, 5), x, h, z));
  if (!lid) {
    group.add(put(puck(rt - 0.008, 0.004, '#2a2f38', 0.6, 18), x, h - 0.03, z));
    return;
  }
  group.add(put(lathe([[0, h], [rt + 0.012, h], [rt + 0.012, h + 0.018], [rt * 0.86, h + 0.03], [rt * 0.7, h + 0.05], [0, h + 0.054]],
    '#eef4fb', 20, 0.3), x, 0, z));
  group.add(rod([x + 0.02, h + 0.03, z], [x + 0.065, h + 0.21, z - 0.03], 0.016, '#e2343c', 0.4, 7));
  group.add(put(ball(0.017, '#e2343c', 0.4, 8, 6), x + 0.065, h + 0.21, z - 0.03));
}

function lettuceHead(group, y = 0) {
  leafFrill(group, y, 0.2, LEAF_DARK, 7, 0);
  leafFrill(group, y + 0.045, 0.165, LEAF, 8, 1.4);
  leafFrill(group, y + 0.09, 0.122, '#93dc55', 6, 2.6);
  const heart = ball(0.085, '#c8ec78', 0.6, 12, 8);
  heart.scale.set(1, 0.8, 1);
  group.add(put(heart, 0, y + 0.135, 0));
}

function tomatoFruit(group, x = 0, z = 0, s = 1, yaw = 0) {
  const fruit = new THREE.Group();
  const body = lathe([[0, 0], [0.07, 0.005], [0.125, 0.04], [0.15, 0.1], [0.14, 0.17], [0.1, 0.215], [0.05, 0.225], [0, 0.212]], '#ea3a2c', 22, 0.28);
  sculpt(body, (p) => {
    const a = Math.atan2(p.z, p.x), k = 1 + 0.045 * Math.cos(a * 5) * (p.y / 0.22);
    p.x *= k; p.z *= k;
  });
  fruit.add(body);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    const sepal = nugget(0.045, '#3f8a34', 0.6);
    sepal.scale.set(0.34, 0.14, 1);
    fruit.add(put(sepal, 0.035 * Math.sin(a), 0.222, 0.035 * Math.cos(a), 0, a, 0));
  }
  fruit.add(put(cyl(0.01, 0.015, 0.05, '#356f2d', 6), 0, 0.245, 0, 0, 0, -0.3));
  fruit.scale.setScalar(s);
  group.add(put(fruit, x, 0, z, 0, yaw, 0));
}

function tomatoSlice(group, x, y, z, tilt, yaw, r = 0.1) {
  const slice = new THREE.Group();
  slice.add(puck(r, 0.026, '#d92c24', 0.4, 20));
  slice.add(put(puck(r * 0.82, 0.004, '#ff6f5c', 0.4, 18), 0, 0.025, 0));
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    const pocket = nugget(0.02, '#ffc79a', 0.5);
    pocket.scale.set(0.8, 0.25, 1.3);
    slice.add(put(pocket, 0.5 * r * Math.sin(a), 0.028, 0.5 * r * Math.cos(a), 0, a, 0));
  }
  group.add(put(slice, x, y, z, tilt, yaw, 0));
}

function charLump(group, y, r = 0.15) {
  const lump = nugget(r, '#1f1b1b', 0.95, 1);
  sculpt(lump, (p) => {
    const k = 0.82 + 0.36 * jitter(Math.round(p.x * 61) + Math.round(p.y * 37) * 3 + Math.round(p.z * 53) * 7);
    p.multiplyScalar(k);
    p.y *= 0.62;
  });
  group.add(put(lump, 0, y + r * 0.5, 0));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.5;
    const ember = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), paint('#ff7a1f', 0.6, 0, '#ff5a10', 1.4));
    group.add(put(ember, Math.cos(a) * r * 0.55, y + r * 0.62, Math.sin(a) * r * 0.55));
  }
  const ash = nugget(r * 0.42, '#4a4444', 0.95);
  ash.scale.set(1, 0.5, 1);
  group.add(put(ash, r * 0.2, y + r * 0.86, -r * 0.1));
}

function extinguisher(group) {
  group.add(lathe([[0, 0], [0.07, 0], [0.095, 0.02], [0.1, 0.05], [0.1, 0.27], [0.09, 0.31], [0.06, 0.34],
    [0.035, 0.358], [0.035, 0.385], [0, 0.385]], '#e0362c', 20, 0.33));
  group.add(lathe([[0.1, 0.118], [0.1035, 0.124], [0.1035, 0.216], [0.1, 0.222]], '#fff1d6', 20, 0.6));
  group.add(lathe([[0.1, 0.03], [0.103, 0.034], [0.103, 0.052], [0.1, 0.056]], '#2a2f36', 20, 0.5));
  group.add(put(cyl(0.032, 0.042, 0.05, '#2a2f36', 12, 0.4), 0, 0.41, 0));
  group.add(put(cyl(0.024, 0.024, 0.018, '#f6f6f2', 12, 0.4), 0, 0.41, 0.04, Math.PI / 2, 0, 0));
  group.add(put(rbox(0.17, 0.024, 0.044, '#1d2126', 0.01, 0.4, 1), -0.035, 0.462, 0, 0, 0, -0.16));
  group.add(put(rbox(0.12, 0.02, 0.038, '#1d2126', 0.009, 0.4, 1), -0.02, 0.432, 0));
  group.add(tube([[0.03, 0.415, 0], [0.105, 0.425, 0], [0.14, 0.34, 0], [0.13, 0.2, 0]], 0.016, '#1d2126', 0.5, 12, 6));
  group.add(put(cyl(0.02, 0.032, 0.07, '#1d2126', 10, 0.5), 0.129, 0.168, 0));
}

// ==================== SUSHI PARTS ====================

const RICE = '#fffdf7';
const NORI = '#1c3a2b';
const SALMON = '#ff7636';
const SALMON_FAT = '#ffc7a0';
const TUNA = '#b3123a';
const AVO_SKIN = '#33592d';
const AVO_FLESH = '#cfe37a';
const CUKE = '#2f7f3c';

function riceHeap(group, y, r, h, color = RICE, x = 0, z = 0, grainColor = '#ece4d2') {
  const heap = lathe([[0, 0], [r, 0], [r * 1.0, h * 0.2], [r * 0.92, h * 0.52], [r * 0.7, h * 0.82], [r * 0.38, h * 0.96], [0, h]], color, 20, 0.85);
  sculpt(heap, (p) => {
    const a = Math.atan2(p.z, p.x), k = 1 + 0.05 * Math.sin(a * 7 + p.y * 30) + 0.03 * Math.sin(a * 13);
    p.x *= k; p.z *= k;
    p.y *= 1 + 0.06 * Math.sin(a * 5 + 1);
  });
  group.add(put(heap, x, y, z));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, t = 0.2 + 0.6 * Math.sqrt(i / 9);
    const grain = nugget(r * 0.085, grainColor, 0.8);
    grain.scale.set(0.7, 0.5, 1.6);
    group.add(put(grain, x + Math.cos(a) * t * r, y + h * (1 - 0.72 * t * t) + 0.002, z + Math.sin(a) * t * r, 0, a * 1.7, 0));
  }
  return y + h;
}

function noriSheets(group, y = 0, n = 3, w = 0.34, d = 0.27) {
  for (let i = 0; i < n; i++) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, 0.009, d, 6, 1, 5), paint(['#17301f', '#1f4630', '#2b5a3c'][i % 3], 0.5));
    if (i === n - 1) sculpt(sheet, (p) => {
      const c = Math.max(0, p.x / (w / 2)) * Math.max(0, -p.z / (d / 2));
      p.y += 0.05 * c ** 3;
    });
    group.add(put(sheet, 0.012 * i - 0.01, y + 0.006 + i * 0.011, 0.008 * i, 0, 0.11 * i - 0.1, 0));
  }
  // Pressed weave lines on the top sheet.
  const top = y + 0.006 + (n - 1) * 0.011 + 0.0052;
  for (const off of [-0.07, 0.02]) {
    group.add(put(box(w * 0.86, 0.002, 0.012, '#3f7450', 0.5), 0.012 * (n - 1) - 0.02, top, off + 0.03, 0, 0.11 * (n - 1) - 0.1, 0));
  }
  return y + n * 0.011 + 0.004;
}

function pearShape(s = 1) {
  const pear = new THREE.Shape();
  pear.moveTo(0, 0.2 * s);
  pear.bezierCurveTo(0.075 * s, 0.2 * s, 0.085 * s, 0.07 * s, 0.125 * s, -0.03 * s);
  pear.bezierCurveTo(0.175 * s, -0.2 * s, -0.175 * s, -0.2 * s, -0.125 * s, -0.03 * s);
  pear.bezierCurveTo(-0.085 * s, 0.07 * s, -0.075 * s, 0.2 * s, 0, 0.2 * s);
  return pear;
}

function avocadoHalf(group, { x = 0, z = 0, yaw = 0, pit = true, s = 1 } = {}) {
  const half = new THREE.Group();
  half.add(extrudeUp(pearShape(), 0.07, AVO_SKIN, { bevel: 0.03, roughness: 0.7, curveSegments: 8 }));
  half.add(put(extrudeUp(pearShape(0.87), 0.014, '#a9cf5c', { bevel: 0.006, roughness: 0.45, curveSegments: 8 }), 0, 0.064, 0));
  half.add(put(extrudeUp(pearShape(0.66), 0.01, '#e6ee9a', { bevel: 0.004, roughness: 0.45, curveSegments: 8 }), 0, 0.074, 0.012));
  if (pit) {
    const stone = ball(0.062, '#8a5730', 0.5, 12, 8);
    stone.scale.y = 0.75;
    half.add(put(stone, 0, 0.088, 0.06));
  } else {
    half.add(put(puck(0.052, 0.004, '#b9d86a', 0.5, 14), 0, 0.083, 0.06));
  }
  half.scale.setScalar(s);
  group.add(put(half, x, 0, z, 0, yaw, 0));
}

function avocadoWhole(group, x, z, yaw, s = 1) {
  const fruit = lathe([[0, 0], [0.06, 0.006], [0.115, 0.05], [0.125, 0.11], [0.1, 0.18], [0.065, 0.25], [0.04, 0.285], [0, 0.295]], AVO_SKIN, 16, 0.75);
  fruit.scale.setScalar(s);
  // Lying on its side.
  group.add(put(fruit, x, 0.118 * s, z, Math.PI / 2, 0, yaw));
}

function avocadoFan(group, y, n = 5, x0 = 0, z0 = 0, s = 1) {
  for (let i = 0; i < n; i++) {
    const slice = new THREE.Group();
    slice.add(extrudeUp(pearShape(0.62), 0.008, AVO_SKIN, { bevel: 0.003, roughness: 0.6, curveSegments: 6 }));
    slice.add(put(extrudeUp(pearShape(0.56), 0.022, i % 2 ? AVO_FLESH : '#b9d968', { bevel: 0.006, roughness: 0.45, curveSegments: 6 }), 0, 0.007, 0));
    slice.add(put(extrudeUp(pearShape(0.36), 0.006, '#edf2a4', { bevel: 0.002, roughness: 0.45, curveSegments: 6 }), 0, 0.028, 0.005));
    slice.scale.setScalar(s);
    group.add(put(slice, x0 + (i - (n - 1) / 2) * 0.07 * s, y + 0.035 * s, z0, 0, (i - (n - 1) / 2) * -0.13, 0.62));
  }
}

function cucumberWhole(group, x, y, z, yaw, len = 0.3, r = 0.05) {
  const whole = new THREE.Group();
  const body = capsule(r, len, CUKE, 0.4, 5, 12);
  sculpt(body, (p) => {
    const a = Math.atan2(p.z, p.x), k = 1 + 0.07 * Math.sin(a * 7);
    p.x *= k; p.z *= k;
    p.x += 0.02 * Math.sin(p.y * 7);
  });
  whole.add(put(body, 0, r, 0, 0, 0, Math.PI / 2));
  for (const side of [-1, 1]) {
    whole.add(put(tube([[-len * 0.45, r + 0.047, side * 0.016], [0, r + 0.052, side * 0.02], [len * 0.45, r + 0.047, side * 0.016]],
      0.006, '#7fc763', 0.4, 6, 4), 0, 0, 0));
  }
  group.add(put(whole, x, y, z, 0, yaw, 0));
}

function cucumberSlice(group, x, y, z, tilt, yaw, r = 0.075) {
  const slice = new THREE.Group();
  slice.add(puck(r, 0.03, CUKE, 0.45, 18));
  slice.add(put(puck(r * 0.86, 0.005, '#d7efa6', 0.45, 16), 0, 0.028, 0));
  slice.add(put(torus(r * 0.42, 0.011, '#b4dc7c', 0.45, TAU, 12, 4), 0, 0.031, 0));
  group.add(put(slice, x, y, z, tilt, yaw, 0));
}

// Knife-cut fish: every block and slice is a parallelogram in plan with both ends sliced on the
// same slant, the cut faces raked back, the long edges bevelled, and the fat lines running
// parallel to the knife. Parts are laid out in block space (x along the cut, y up from the
// board, z toward the camera) and then warped together so the layers stay registered.
function fishCut(parts, { len, shear = 0.55, rake = 0.45, taper = 0.24, narrow = 0.16, h = 0.15 }) {
  const block = new THREE.Group();
  for (const [w, hh, d, color, r, x, y, z = 0, rough = 0.4, seg = 3] of parts) {
    const m = rbox(w, hh, d, color, r, rough, seg);
    m.geometry.translate(x, y, z);
    sculpt(m, (p) => {
      const u = Math.min(1, Math.max(0, p.x / len + 0.5));
      p.y *= 1 - taper * u;
      p.z *= 1 - narrow * u;
      p.x += shear * p.z + rake * (p.y - h * 0.5);
    });
    block.add(m);
  }
  return block;
}

const TUNA_H = 0.16;
// The muscle and its membranes share a curved surface. Each membrane fans
// out on the crown, then hooks back towards the belly on the cut side.
function loin(group, y, s, yaw, salmon) {
  const g = new THREE.Group(), n = 40, L = salmon ? .412 : .363, H = salmon ? .155 : TUNA_H*.88;
  const point = (u, a, lift=0) => {
    // A membrane can run past the knife-cut end. Trim it to the
    // end-cap before evaluating the elliptical bevel.
    u=Math.max(0,Math.min(1,u));
    const ca=Math.cos(a), sa=Math.sin(a);
    // Tight bevel on the cut end, longer blend on the tail. A quarter
    // ellipse meets the muscle surface tangentially, not at a hard ring.
    const edge=Math.max(0,1-u/.095,1-(1-u)/.135);
    const round=.74+.26*Math.sqrt(1-edge*edge);
    const swell=Math.sin(Math.PI*u), height=H*(1-(salmon?.74:.67)*u+.21*swell);
    const breadth=(salmon?.133:.110)*(1-(salmon?.86:.72)*u+.36*swell);
    // Belly fans outward and thins to a blade; the dark muscle is taller
    // on the opposite side. The centreline itself hooks towards the tail.
    const z=breadth*round*ca*(salmon?(ca>0?1.18:.83):1-.16*sa);
    const h=height*(.5+.5*round*Math.sign(sa)*Math.abs(sa)**.73)*(1-(salmon?.45:.19)*ca);
    const knife=salmon?.31*z:.28*z;
    // Back-rake the knife: the exposed face can be seen from the high
    // play camera rather than only from the side of the tray.
    return [L*(u-.5)+knife+(salmon?.21:1.05)*(h-H/2), h+sa*lift,
      z+ca*lift+(salmon?.152:.090)*u*u-(salmon?.071:.048)*swell-.026];
  };
  const stops=[0,.007,.022,.054,.095,.18,.31,.48,.66,.8,.865,.92,.97,.992,1];
  const pos=[], idx=[];
  for(const u of stops) for(let j=0;j<n;j++) pos.push(...point(u,j*TAU/n));
  for(let i=0;i<stops.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,a+n,b,b,a+n,b+n);
  }
  for(const end of [0,stops.length-1]){
    const c=pos.length/3,ring=end*n,p=point(stops[end],0),q=point(stops[end],Math.PI);
    pos.push(...p.map((v,i)=>(v+q[i])/2));
    for(let j=0;j<n;j++){const a=ring+j,b=ring+(j+1)%n;idx.push(c,end?b:a,end?a:b)}
  }
  function surface(coords,indices,color,rough){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));geo.setIndex(indices);geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo,paint(color,rough)));
  }
  surface(pos,idx,salmon?SALMON:TUNA,.33);
  if(!salmon){
    // Fresh knife face: a separate fan gives the cut a flat normal
    // instead of interpolating the outer muscle's highlight over its end.
    const rim=Array.from({length:n},(_,j)=>point(0,j*TAU/n));
    const center=rim.reduce((v,p)=>v.map((q,i)=>q+p[i]/n),[0,0,0]);
    const cut=[...center,...rim.flat()],tri=[];
    for(let j=0;j<n;j++)tri.push(0,j+1,(j+1)%n+1);
    for(let j=0;j<cut.length;j+=3)cut[j]-=.0015;
    surface(cut,tri,'#ee8a9a',.53);
  }
  if(salmon){
    // Peach belly under the orange dorsal muscle; follows the long edge of
    // the loin rather than reading as a straight stripe on a box.
    const belly=[],tris=[];
    stops.forEach((u,i)=>{
      const a=-.38+.14*Math.sin(Math.PI*2*u-.7);
      belly.push(...point(u,a-.11,.002),...point(u,a+.16,.002));
      if(i){const b=i*2;tris.push(b-2,b,b-1,b-1,b,b+1)}
    });
    surface(belly,tris,'#ffba86',.5);
  }
  for(const [mid,a0,a1,width] of salmon?[
    [.13,-.33,3.0,.067],[.39,-.30,2.87,.069],[.64,-.21,2.63,.059],[.81,.16,2.22,.036]
  ]:[[.30,.30,2.58,.024],[.64,.08,2.12,.020]]){
    const ribbon=[],core=[],tris=[];
    for(let j=0;j<=n;j++){
      const t=j/n,a=a0+(a1-a0)*t,
        curve=mid+.26*Math.sqrt((t-.47)**2+.006)-.111*Math.sin(Math.PI*t)+.067*t+.018*Math.sin(5*t+mid*5),
        half=width*(.04+.96*Math.sin(Math.PI*t)**.72);
      ribbon.push(...point(Math.max(0,curve-half),a,.0016),...point(Math.max(0,curve+half),a,.0016));
      core.push(...point(Math.max(0,curve-half*.55),a,.0022),...point(Math.max(0,curve+half*.38),a,.0022));
      if(j){const b=2*j;tris.push(b-2,b-1,b,b,b-1,b+1)}
    }
    surface(ribbon,tris,salmon?'#fba47b':'#b84f70',.44);
    surface(core,tris,salmon?'#fff0c7':'#d27b86',.39);
  }
  g.scale.setScalar(s);group.add(put(g,0,y,0,0,yaw,0));
}
function salmonBlock(group,y=0,s=1,yaw=0){loin(group,y,s,yaw,true)}
function tunaBlock(group,y=0,s=1,yaw=0){loin(group,y,s,yaw,false)}

function fishSlices(group, y, salmon) {
  for (let i = 0; i < 3; i++) {
    // Thick knife-cut slices fanned on the plate: each one a parallelogram showing its slanted end.
    const L = salmon ? 0.23 : 0.21, D = salmon ? 0.105 : 0.12, H = 0.054;
    const parts = [[L, H, D, salmon ? SALMON : TUNA, 0.02, 0, H / 2, 0, 0.35, 2]];
    if (salmon) for (let j = 0; j < 4; j++) parts.push([0.014, H + 0.004, D + 0.003, SALMON_FAT, 0.005, -0.078 + j * 0.052, H / 2, 0, 0.4, 1]);
    else parts.push([0.15, 0.006, 0.07, '#e2396a', 0.003, 0, H, 0, 0.25, 1]);
    const slice = fishCut(parts, { len: L, h: H, shear: 0.7, rake: 0.5, taper: 0.1, narrow: 0.06 });
    group.add(put(slice, (i - 1) * 0.025, y + 0.012 + (1 - Math.abs(i - 1)) * 0.012, (i - 1) * 0.09, -0.12 * (i - 1), 0.35, 0));
  }
}

function nigiri(group, x, y, z, yaw, salmon) {
  const piece = new THREE.Group();
  piece.add(put(rbox(0.205, 0.084, 0.105, RICE, 0.04, 0.85, 3), 0, 0.042, 0));
  const drape = (px) => -0.05 * (px / 0.125) ** 2;
  // A plain subdivided box: a rounded box has no vertices along its flats to bend.
  const fish = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.046, 0.122, 12, 1, 2), paint(salmon ? SALMON : TUNA, 0.6));
  // Knife-cut topping: the ends are sliced on the same slant as the fat lines.
  sculpt(fish, (p) => { p.y += drape(p.x); p.x += p.z * 0.3 + (p.y - 0.023) * 0.5; });
  piece.add(put(fish, 0, 0.108, 0));
  if (salmon) {
    for (let j = 0; j < 5; j++) {
      const px = -0.096 + j * 0.048;
      const fat = rbox(0.01, 0.0485, 0.1245, SALMON_FAT, 0.004, 0.4, 1);
      sculpt(fat, (p) => { p.y += drape(px + p.x + p.z * 0.3); p.x += p.z * 0.3; });
      piece.add(put(fat, px, 0.108, 0));
    }
  } else {
    const shine = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.075, 8, 1, 1), paint('#e2396a', 0.45));
    sculpt(shine, (p) => { p.y += drape(p.x); p.x += p.z * 0.3; });
    piece.add(put(shine, 0, 0.132, 0));
  }
  group.add(put(piece, x, y, z, 0, yaw, 0));
}

/** One roll piece shown cut-face up. */
function makiPiece(group, x, y, z, r, { wrap = NORI, face = RICE, core = ['#4caf50'], h = 0.09, inner = null, speck = null } = {}) {
  group.add(put(lathe([[0, 0], [r * 0.94, 0], [r, 0.008], [r, h - 0.006], [r * 0.95, h], [0, h]], wrap, 16, 0.6), x, y, z));
  group.add(put(puck(r * 0.87, 0.006, face, 0.85, 16), x, y + h - 0.002, z));
  if (inner) group.add(put(torus(r * 0.56, r * 0.07, inner, 0.6, TAU, 14, 4), x, y + h + 0.004, z));
  const cr = r * (inner ? 0.42 : 0.46);
  if (core.length === 1) group.add(put(puck(cr, 0.009, core[0], 0.45, 12), x, y + h + 0.001, z));
  else core.forEach((color, i) => {
    group.add(put(rbox(cr * 0.9, 0.012, cr * 1.7, color, 0.004, 0.45, 1), x + (i ? 0.47 : -0.47) * cr, y + h + 0.004, z));
  });
  if (speck) for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + x * 9;
    group.add(put(nugget(r * 0.11, speck, 0.5), x + Math.cos(a) * r * 0.99, y + h * (0.3 + 0.5 * jitter(i + x * 13)), z + Math.sin(a) * r * 0.99));
  }
}

function rollingMat(group, w = 0.46, d = 0.36) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    group.add(put(rbox(w, 0.016, d / n - 0.006, i % 2 ? '#d9b46a' : '#c9a055', 0.006, 0.7, 1), 0, 0.008, (i - (n - 1) / 2) * d / n));
  }
  for (const x of [-w * 0.32, w * 0.32]) group.add(put(box(0.012, 0.019, d, '#f7efd8', 0.7), x, 0.0095, 0));
  return 0.017;
}

function noriWithRice(group, topping) {
  const y = rollingMat(group);
  group.add(put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.009, 0.3), paint(NORI, 0.5)), 0, y + 0.0045, 0));
  const bed = rbox(0.37, 0.026, 0.215, RICE, 0.012, 0.85, 2);
  group.add(put(bed, 0, y + 0.022, 0.03));
  for (let i = 0; i < 8; i++) {
    const grain = nugget(0.012, '#ece4d2', 0.8);
    grain.scale.set(0.7, 0.5, 1.6);
    group.add(put(grain, (jitter(i) - 0.5) * 0.32, y + 0.036, 0.03 + (jitter(i + 9) - 0.5) * 0.17, 0, i, 0));
  }
  if (topping === 'avocado') {
    for (let i = 0; i < 5; i++) {
      group.add(put(rbox(0.058, 0.026, 0.07, i % 2 ? AVO_FLESH : '#b9d968', 0.012, 0.45, 2), -0.132 + i * 0.066, y + 0.046, 0.03, 0, 0, 0.35));
    }
  } else if (topping === 'salmon') {
    // A knife-cut strip: slanted ends and fat lines parallel to them.
    const strip = rbox(0.33, 0.03, 0.07, SALMON, 0.013, 0.35, 2);
    sculpt(strip, (p) => { p.x += p.z * 0.55; });
    group.add(put(strip, 0, y + 0.048, 0.03));
    for (let i = 0; i < 6; i++) {
      const fat = rbox(0.013, 0.034, 0.074, SALMON_FAT, 0.005, 0.4, 1);
      sculpt(fat, (p) => { p.x += p.z * 0.55; });
      group.add(put(fat, -0.135 + i * 0.054, y + 0.048, 0.03));
    }
  }
}

function teaCup(group, x = 0, z = 0, { tea = true, color = '#19b8c9' } = {}) {
  group.add(put(lathe([[0, 0], [0.052, 0], [0.06, 0.012], [0.062, 0.022], [0.098, 0.075], [0.112, 0.15], [0.115, 0.2],
    [0.108, 0.206], [0.1, 0.19], [0.09, 0.08], [0, 0.07]], color, 22, 0.3), x, 0, z));
  group.add(put(torus(0.112, 0.009, '#f4fbff', 0.3, TAU, 22, 5), x, 0.203, z));
  group.add(put(lathe([[0.086, 0.06], [0.089, 0.066], [0.105, 0.115], [0.102, 0.12]], '#0e8fa3', 22, 0.3), x, 0, z));
  if (tea) {
    group.add(put(puck(0.1, 0.006, '#86c63a', 0.25, 20), x, 0.176, z));
    group.add(put(puck(0.045, 0.004, '#c9ea78', 0.25, 12), x + 0.025, 0.1805, z - 0.02));
  }
}

function potato(group, x, y, z, yaw, s = 1) {
  const spud = ball(0.11, '#c99a5b', 0.8, 10, 7);
  sculpt(spud, (p) => { p.x *= 1.35; p.y *= 0.78; p.z *= 0.92 + 0.12 * Math.sin(p.x * 14); });
  spud.scale.setScalar(s);
  group.add(put(spud, x, y + 0.086 * s, z, 0, yaw, 0));
  for (let i = 0; i < 3; i++) {
    group.add(put(nugget(0.012 * s, '#8a6233', 0.8), x + (i - 1) * 0.06 * s * Math.cos(yaw), y + 0.168 * s - Math.abs(i - 1) * 0.012 * s,
      z - (i - 1) * 0.06 * s * Math.sin(yaw) + 0.02 * s));
  }
}

// ==================== DISHES ====================

/** Builds one of the rebuilt diner, sushi or shared items. Returns false for anything else. */
function showroomFood(key,g) {
  if(['omelette_rice','omelette_sushi','omelette_block'].includes(key)){
    const base=key==='omelette_block'?0:geta(g,.46,.31);
    for(const z of [-.077,.076]){
      const y=base+(key==='omelette_block'?0:.074);
      if(key!=='omelette_block')g.add(put(rbox(.31,.089,.136,'#fff5df',.039),0,base+.046,z));
      g.add(put(rbox(.34,.078,.149,'#edb648',.031),0,y+.04,z,0,.04));
      for(const x of [-.096,.094])g.add(put(rbox(.022,.004,.125,'#d69b48',.002),x,y+.08,z,0,.19));
      if(key==='omelette_sushi')g.add(put(rbox(.077,.143,.153,'#293f34',.016),.006,base+.091,z));
    }return true;
  }
  if(key==='salad_burger'){burger(g,{patty:true,lettuce:true});return true;}
  if(key==='salad'){
    const y=bowl(g,.196,.11,'#e0e7cf',{rim:'#84a79b'});
    for(let i=0;i<5;i++)leafFrill(g,y+i*.011,.145-i*.011,i%2?'#98be61':'#6e994b',7,i);
    tomatoSlice(g,.055,y+.071,.024,.14,.19,.056);return true;
  }
  if(key.startsWith('lodge:')){
    const kind=key.slice(6),y=plate(g,.251,'#769084')+.008;
    g.add(put(rbox(.329,.060,.297,'#c78a42',.026),0,y+.031,0));
    for(let i=-2;i<=2;i++){
      g.add(put(rbox(.015,.014,.281,'#e5b15e',.006),i*.070,y+.066,0),
        put(rbox(.308,.014,.015,'#e5b15e',.006),0,y+.066,i*.063));
    }
    if(kind==='waffle_cream')for(let i=0;i<4;i++)g.add(put(ball(.072-i*.013,'#fff5df'),.008*i,y+.098+i*.022,.008));
    if(kind==='maple_waffle'){
      g.add(put(tube([[-.12,y+.081,-.094],[-.028,y+.083,-.048],[.10,y+.082,-.072],[.072,y+.080,-.015],[-.105,y+.081,.068],[.08,y+.081,.11]],.012,'#93522e',.24)));
      g.add(put(rbox(.073,.025,.063,'#fae182',.008),.045,y+.099,-.023,0,.21));
    }
    return true;
  }
  if(key==='batter@waffle_iron'){const b=ball(.205,'#ead29c');b.scale.set(1,.12,.8);g.add(b);return true;}
  const drinks=['milkshake','root_beer','coffee','soft_drink','hot_chocolate','sprinkle_chocolate','marshmallow_chocolate','lounge_agua'];
  if(!drinks.includes(key))return false;
  const cocoa=key.endsWith('chocolate'),coffee=key==='coffee',ale=key==='root_beer',shake=key==='milkshake',juice=key==='lounge_agua';
  const mug=cocoa||coffee||ale,h=mug?.193:shake?.30:.247,r=mug?.122:.11;
  const color=cocoa?'#628e80':coffee?'#fff1d6':ale?'#bb8b54':shake?'#efadc5':juice?'#eea456':'#88bfc4';
  if(coffee)plate(g,.166,'#9caaa0');
  const y=coffee?.025:0;
  g.add(put(lathe([[0,0],[r*.65,0],[r*.79,.016],[r*.77,.043],[r*.98,h-.021],[r,h],[r*.92,h+.007],[r*.85,h-.012],[0,h-.015]],color,24,.30),0,y,0));
  g.add(put(cyl(r*.89,r*.89,.012,coffee?'#593d2d':cocoa?'#744730':ale?'#dfc79b':shake?'#eeadc2':juice?'#ec9d40':'#d9974e',22),0,y+h-.006,0));
  if(mug)g.add(put(torus(.066,.020,color,.31),.120,y+h*.58,0,Math.PI/2));
  if(cocoa){
    g.add(put(torus(r*.90,.008,'#f4e9d0'),0,y+h,0));
    if(key==='marshmallow_chocolate')for(const [x,z,a] of [[-.039,-.026,.5],[.032,-.016,-.4],[.002,.044,.28]])g.add(put(rbox(.049,.038,.043,'#fff2df',.013),x,h+.014,z,.14,a));
    if(key==='sprinkle_chocolate')for(let i=0;i<14;i++){
      const a=i*2.399,rad=.023+(i%3)*.025;g.add(put(rbox(.010,.011,.030,['#f4d77f','#dc6b85','#a2c9ad'][i%3],.004),rad*Math.sin(a),h+.004,rad*Math.cos(a),0,a));
    }
  }else if(ale){
    for(let i=0;i<9;i++){const a=i*2.40;g.add(put(ball(.036,'#faf1d7'),.072*Math.sin(a),h+.005,.072*Math.cos(a)));}
  }else if(shake){
    for(let i=0;i<4;i++)g.add(put(ball(.076-i*.013,'#fff8e8'),i*.007,h+i*.025,0));
    g.add(put(ball(.031,'#bd4d5c'),.024,h+.113,.006));
  }else if(!coffee){
    g.add(rod([-.025,h-.012,-.027],[-.082,h+.130,-.037],.011,juice?'#71934f':'#bd625b'));
    if(juice)g.add(put(cyl(.055,.055,.018,'#a6bf5b',14),.083,h+.01,0,Math.PI/2));
  }return true;
}

function buildFood(key, group) {
  if (showroomFood(key,group)) return true;
  switch (key) {
    // === BURGER DINER ===
    case 'bun': bunHalves(group); break;
    case 'raw_patty': patty(group, 0, { raw: true }); break;
    case 'cooked_patty': patty(group, 0); break;
    case 'charred_patty': {
      patty(group, 0, { burnt: true });
      const ash = nugget(0.06, '#4a4444', 0.95);
      ash.scale.set(1.2, 0.4, 1);
      group.add(put(ash, -0.06, 0.07, 0.05));
      break;
    }
    case 'cheese': {
      let y = 0;
      y = cheeseSlice(group, y, { size: 0.3, droop: 0.012, yaw: -0.2, color: '#f2a516' });
      y = cheeseSlice(group, y, { size: 0.3, droop: 0.02, yaw: 0.16, color: '#ffc21f', x: 0.012 });
      cheeseSlice(group, y, { size: 0.3, droop: 0.045, yaw: 0.5, color: '#ffd84a', x: -0.01, z: 0.012 });
      break;
    }
    case 'lettuce': lettuceHead(group); break;
    case 'chopped_lettuce': {
      const y = bowl(group, 0.2, 0.105, '#b46f3a', { rim: '#8a4f25' });
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, t = 0.85 * Math.sqrt(i / 16);
        const shred = nugget(0.05, [LEAF, '#93dc55', LEAF_DARK][i % 3], 0.7);
        shred.scale.set(1.25, 0.45, 0.8);
        group.add(put(shred, Math.cos(a) * t * 0.14, y + 0.045 * (1 - t * t) + 0.012, Math.sin(a) * t * 0.14, 0.4 * jitter(i), a, 0.5 * jitter(i + 4)));
      }
      break;
    }
    case 'tomato': tomatoFruit(group); break;
    case 'chopped_tomato': {
      const y = plate(group, 0.2, '#e5484d');
      tomatoSlice(group, -0.075, y + 0.012, 0.02, 0, 0.2);
      tomatoSlice(group, 0.01, y + 0.03, -0.01, 0, 1.1);
      tomatoSlice(group, 0.09, y + 0.048, 0.02, 0, 2.3);
      break;
    }
    case 'raw_fries': {
      group.add(put(slab(0.38, 0.28, 0.022, 0.05, '#dfe6ee', { bevel: 0.006, roughness: 0.35 }), 0, 0, 0));
      group.add(put(frame(0.38, 0.28, 0.03, 0.05, 0.022, '#b9c6d4', { bevel: 0.006, roughness: 0.35 }), 0, 0.018, 0));
      sticks(group, { n: 13, color: '#f7e6a6', alt: '#ecd486', y: 0.022, len: 0.16, spreadX: 0.09, spreadZ: 0.06, seed: 4 });
      break;
    }
    case 'raw_fries@fryer': sticks(group, { n: 14, color: '#f7e6a6', alt: '#ecd486', seed: 4 }); break;
    case 'crispy_fries@fryer': sticks(group, { n: 14, color: '#ffd43a', alt: '#f4b21f', seed: 6 }); break;
    case 'burnt@fryer': sticks(group, { n: 14, color: '#231d1b', alt: '#3d2a1e', seed: 6 }); break;
    case 'crispy_fries': friesCarton(group); break;
    case 'soda': sodaCup(group); break;
    case 'classic_burger': burger(group, { patty: true }); break;
    case 'cheeseburger': burger(group, { patty: true, cheese: true }); break;
    case 'burger_lettuce': burger(group, { patty: true, lettuce: true }); break;
    case 'burger_tomato': burger(group, { patty: true, tomato: true }); break;
    case 'cheese_lettuce_burger': burger(group, { patty: true, cheese: true, lettuce: true }); break;
    case 'cheese_tomato_burger': burger(group, { patty: true, cheese: true, tomato: true }); break;
    case 'deluxe_burger': burger(group, { patty: true, cheese: true, lettuce: true, tomato: true }); break;
    case 'bun_cheese': burger(group, { cheese: true }); break;
    case 'bun_lettuce': burger(group, { lettuce: true }); break;
    case 'bun_tomato': burger(group, { tomato: true }); break;
    case 'bun_veggie': burger(group, { lettuce: true, tomato: true }); break;
    case 'veggie_burger': burger(group, { cheese: true, lettuce: true, tomato: true }); break;

    // === SUSHI BAR ===
    case 'raw_rice': {
      // Square cedar measure heaped with dry grains.
      group.add(put(rbox(0.27, 0.13, 0.27, '#d6a25e', 0.012, 0.7, 1), 0, 0.065, 0));
      group.add(put(frame(0.29, 0.29, 0.03, 0.012, 0.03, '#b9803f', { bevel: 0.006, roughness: 0.7 }), 0, 0.118, 0));
      group.add(put(rbox(0.225, 0.02, 0.225, '#efe7d0', 0.008, 0.9, 1), 0, 0.132, 0));
      riceHeap(group, 0.138, 0.108, 0.105, '#f7f1e0');
      break;
    }
    case 'sushi_rice': {
      const y = bowl(group, 0.19, 0.115, '#2a5fb4', { rim: '#f4fbff' });
      riceHeap(group, y, 0.172, 0.175);
      break;
    }
    case 'sushi_rice@rice_cooker': {
      riceHeap(group, 0, 0.275, 0.17);
      // Wooden paddle standing in the cooked rice.
      group.add(put(rbox(0.1, 0.16, 0.022, '#d9a866', 0.01, 0.7, 1), 0.1, 0.2, -0.02, -0.3, 0.5, 0.35));
      group.add(put(rbox(0.04, 0.15, 0.02, '#c08d4d', 0.008, 0.7, 1), 0.155, 0.33, -0.065, -0.3, 0.5, 0.35));
      break;
    }
    case 'burnt@rice_cooker': {
      riceHeap(group, 0, 0.3, 0.06, '#231e1d', 0, 0, '#4a4040');
      charLump(group, 0.05, 0.12);
      break;
    }
    case 'nori': noriSheets(group); break;
    case 'avocado': avocadoHalf(group); break;
    case 'sliced_avocado': {
      const y = dish(group, 0.42, 0.3);
      avocadoFan(group, y - 0.012, 5);
      break;
    }
    case 'cucumber': {
      cucumberWhole(group, -0.01, 0, -0.03, 0.25);
      cucumberSlice(group, 0.13, 0.035, 0.07, -1.0, 0.25, 0.058);
      break;
    }
    case 'sliced_cucumber': {
      const y = dish(group, 0.44, 0.26);
      for (let i = 0; i < 5; i++) cucumberSlice(group, -0.14 + i * 0.07, y + 0.004 + i * 0.012, 0.01, 0, 0.3, 0.078);
      break;
    }
    case 'raw_salmon': salmonBlock(group, 0, 1, 0.45); break;
    case 'raw_tuna': tunaBlock(group, 0, 1, 0.45); break;
    case 'sliced_salmon': fishSlices(group, dish(group, 0.36, 0.36), true); break;
    case 'sliced_tuna': fishSlices(group, dish(group, 0.36, 0.36), false); break;
    case 'salmon_nigiri':
    case 'tuna_nigiri': {
      const y = geta(group);
      const salmon = key === 'salmon_nigiri';
      nigiri(group, -0.035, y, -0.07, 0.22, salmon);
      nigiri(group, 0.03, y, 0.07, 0.22, salmon);
      const wasabi = nugget(0.03, '#7bc043', 0.7, 1);
      wasabi.scale.y = 0.7;
      group.add(put(wasabi, 0.2, y + 0.018, -0.1));
      for (let i = 0; i < 3; i++) group.add(put(rbox(0.05, 0.008, 0.04, '#f8a9b8', 0.004, 0.5, 1), -0.2 + 0.006 * i, y + 0.006 + 0.008 * i, 0.105, 0, i * 0.9, 0.1));
      break;
    }
    case 'nori_rice': noriWithRice(group); break;
    case 'nori_rice_avo': noriWithRice(group, 'avocado'); break;
    case 'nori_rice_salmon': noriWithRice(group, 'salmon'); break;
    case 'kappa_maki': {
      const y = geta(group);
      for (let i = 0; i < 6; i++) {
        makiPiece(group, (i % 3 - 1) * 0.135 + (i > 2 ? 0.02 : -0.02), y, i > 2 ? 0.07 : -0.07, 0.058, { core: ['#57c04a'], h: 0.085 });
      }
      break;
    }
    case 'california_roll': {
      const y = geta(group);
      for (let i = 0; i < 4; i++) {
        makiPiece(group, (i - 1.5) * 0.118, y, i % 2 ? 0.045 : -0.045, 0.075,
          { wrap: '#fff6ea', inner: NORI, core: ['#7fcf4d', '#ff8a3d'], h: 0.09, speck: '#ff8a3d' });
      }
      break;
    }
    case 'dragon_roll': {
      const y = geta(group);
      // One long roll: rice body under shingled avocado and salmon scales.
      const bend = (x) => 0.035 * Math.sin(x * 9);
      const body = capsule(0.062, 0.3, '#fff6ea', 0.85, 5, 12);
      // The capsule is turned onto its side, so its length runs along -x.
      sculpt(body, (p) => { p.z -= bend(-p.y); });
      group.add(put(body, 0, y + 0.062, 0, 0, 0, Math.PI / 2));
      for (let i = 0; i < 7; i++) {
        const x = -0.168 + i * 0.056;
        const scale = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.15, 1, 1, 8), paint(i % 2 ? SALMON : '#a9d55c', 0.65));
        sculpt(scale, (p) => { p.y -= 0.062 * (p.z / 0.075) ** 2; });
        group.add(put(scale, x, y + 0.126, -bend(x), 0, 0, -0.22));
      }
      for (const [x, color] of [[-0.215, '#ff8a3d'], [0.215, '#ff8a3d']]) group.add(put(ball(0.03, color, 0.5, 8, 6), x, y + 0.06, -bend(x)));
      group.add(tube(Array.from({ length: 9 }, (_, i) => [-0.16 + i * 0.04, y + 0.142, -bend(-0.16 + i * 0.04) + (i % 2 ? 0.035 : -0.035)]),
        0.007, '#3a1c10', 0.4, 24, 4));
      break;
    }
    case 'matcha_tea': teaCup(group); break;

    // === SPECIAL ===
    case 'burnt': {
      const y = plate(group, 0.22, '#9aa3ad');
      charLump(group, y);
      break;
    }
    case 'extinguisher': extinguisher(group); break;
    default: return false;
  }
  return true;
}

/**
 * Oversized ingredient arrangement for the blue prep boards. Parts are left
 * unmerged so the station bake can fold them into its own meshes.
 */
export function createIngredientDisplay(itemId, restaurantId) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  switch (itemId) {
    case 'bun': bunHalves(inner); inner.scale.setScalar(1.62); break;
    case 'raw_patty': {
      // Two pressed patties with a sheet of paper between them.
      const first = patty(inner, 0, { raw: true });
      inner.add(put(rbox(0.36, 0.006, 0.36, '#fff7ef', 0.002, 0.7, 1), 0.01, first - 0.008, 0, 0, 0.5, 0));
      patty(inner, first - 0.004, { raw: true, x: 0.022, z: -0.014 });
      inner.scale.setScalar(1.42);
      break;
    }
    case 'lettuce': {
      lettuceHead(inner);
      inner.scale.setScalar(1.5);
      break;
    }
    case 'tomato':
      tomatoFruit(inner, -0.13, 0.07, 0.98, 0.3);
      tomatoFruit(inner, 0.13, 0.05, 0.92, 1.9);
      tomatoFruit(inner, 0.01, -0.13, 1.02, 3.2);
      break;
    case 'cheese': {
      let y = 0;
      for (let i = 0; i < 4; i++) {
        y = cheeseSlice(inner, y, { size: 0.3, droop: 0.008 + i * 0.012, yaw: -0.3 + i * 0.26,
          color: ['#f2a516', '#ffc21f', '#ffb31a', '#ffd84a'][i], x: (i - 1.5) * 0.018, z: (i - 1.5) * 0.012 });
      }
      inner.scale.setScalar(1.6);
      break;
    }
    case 'raw_fries':
      potato(inner, -0.13, 0, -0.1, 0.4, 1.15);
      potato(inner, 0.15, 0, -0.14, -0.7, 0.95);
      sticks(inner, { n: 14, color: '#f7e6a6', alt: '#ecd486', len: 0.24, t: 0.048, spreadX: 0.16, spreadZ: 0.07, seed: 4 });
      inner.children.slice(-14).forEach((stick) => { stick.position.z += 0.13; });
      break;
    // Turned about 30 degrees, so the slanted knife-cut end faces the camera.
    case 'raw_salmon': salmonBlock(inner, 0, 1.42, 0.6); break;
    case 'raw_tuna': {
      // A loin and its last cut portion, lying beside it rather than piled.
      const main=new THREE.Group();tunaBlock(main,0,1.02,.40);
      main.position.set(-.039,0,.170);inner.add(main);
      const upper = new THREE.Group();
      tunaBlock(upper, 0, 1.06, 0);
      upper.scale.set(.66,.92,.73);
      upper.rotation.y=.95;
      upper.position.set(.077,.004,-.216);
      inner.add(upper);
      break;
    }
    case 'nori': noriSheets(inner, 0, 5); inner.scale.setScalar(1.62); break;
    case 'avocado':
      avocadoHalf(inner, { x: -0.13, z: 0.04, yaw: 0.35, s: 1.25 });
      avocadoHalf(inner, { x: 0.15, z: 0.07, yaw: -0.5, pit: false, s: 1.15 });
      avocadoWhole(inner, 0.02, -0.17, 1.3, 1.1);
      break;
    case 'cucumber':
      cucumberWhole(inner, -0.02, 0, -0.14, 0.12, 0.42, 0.062);
      cucumberWhole(inner, 0.02, 0, 0.0, -0.1, 0.4, 0.06);
      for (let i = 0; i < 4; i++) cucumberSlice(inner, -0.17 + i * 0.105, 0.012 + i * 0.004, 0.17, 0, 0.3, 0.085);
      break;
    case 'raw_rice': {
      // Shallow cedar tub of dry rice with a wooden scoop.
      inner.add(lathe([[0, 0], [0.26, 0], [0.29, 0.02], [0.3, 0.12], [0.285, 0.13], [0.27, 0.12], [0.26, 0.06], [0, 0.05]], '#d6a25e', 26, 0.7));
      for (const h of [0.035, 0.095]) inner.add(put(torus(0.297, 0.012, '#b06a2c', 0.5, TAU, 26, 5), 0, h, 0));
      riceHeap(inner, 0.05, 0.255, 0.16, '#f6efdc');
      inner.add(put(rbox(0.12, 0.03, 0.09, '#b9803f', 0.012, 0.7, 1), 0.1, 0.185, 0.06, 0.3, 0.6, 0.2));
      inner.add(put(rbox(0.035, 0.026, 0.16, '#b9803f', 0.01, 0.7, 1), 0.17, 0.215, 0.165, 0.35, 0.6, 0));
      break;
    }
    default: {
      const sample = new THREE.Group();
      if (!buildFood(itemId, sample)) buildLegacyFood(itemId, sample);
      inner.add(sample);
      inner.scale.setScalar(1.3);
    }
  }
  group.userData.restaurantId = restaurantId;
  return group;
}

// ==================== OTHER RESTAURANTS ====================

function addPizza(group, { raw = false, sauce = false, cheese = false, pepperoni = false, mushroom = false, pepper = false }) {
  addPlate(group, 0.27);
  const crustColor = raw ? 0xf5e1be : 0xd9933c;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.22, 0.036, 18), mat(crustColor, 0.68));
  base.position.y = 0.05;
  base.castShadow = true;
  group.add(base);

  if (sauce) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 16), mat(0xd32f2f, 0.4));
    s.position.y = 0.07;
    group.add(s);
  }
  if (cheese) {
    const ch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.012, 16),
      mat(raw ? 0xfff8dc : 0xffd54f, 0.42)
    );
    ch.position.y = 0.078;
    group.add(ch);
  }
  if (pepperoni) {
    const pos = [[-0.08, -0.05], [0.08, -0.06], [0, 0.07], [-0.07, 0.08], [0.09, 0.05]];
    for (const [px, pz] of pos) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 10), mat(0xb71c1c, 0.5));
      p.position.set(px, 0.088, pz);
      group.add(p);
    }
  }
  if (mushroom) {
    const pos = [[-0.06, 0.02], [0.06, -0.02], [0.01, -0.09]];
    for (const [px, pz] of pos) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.04), mat(0xa1887f, 0.65));
      m.position.set(px, 0.092, pz);
      group.add(m);
    }
  }
  if (pepper) {
    const pos = [[-0.09, -0.06], [0.07, 0.07], [-0.01, 0.01]];
    for (const [px, pz] of pos) {
      const gp = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 10), mat(0x43a047, 0.5));
      gp.rotation.x = Math.PI / 2;
      gp.position.set(px, 0.094, pz);
      group.add(gp);
    }
  }
}

function addWaffle(group, { maple = false, berry = false, banana = false, choco = false, cream = false }) {
  addPlate(group, 0.25);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.055, 16), mat(0xe6a847, 0.6));
  w.position.y = 0.06;
  w.castShadow = true;
  group.add(w);

  if (maple) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.014, 12), mat(0xa85212, 0.2));
    m.position.y = 0.09;
    group.add(m);
    const butter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.08), mat(0xfff176, 0.35));
    butter.position.y = 0.105;
    group.add(butter);
  }
  if (choco) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), mat(0x4e2c18, 0.25));
    c.rotation.x = Math.PI / 2;
    c.position.y = 0.095;
    group.add(c);
  }
  if (berry) {
    for (const [bx, bz] of [[-0.09, 0.04], [0.09, -0.04], [-0.02, -0.09]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xe53935, 0.4));
      s.position.set(bx, 0.105, bz);
      group.add(s);
    }
  }
  if (banana) {
    for (const [bx, bz] of [[-0.08, -0.04], [0.08, 0.05], [0.01, 0.09]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 10), mat(0xffee58, 0.5));
      b.position.set(bx, 0.098, bz);
      group.add(b);
    }
  }
  if (cream) {
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 10), mat(0xffffff, 0.35));
    cr.position.y = 0.14;
    group.add(cr);
  }
}

function addTaco(group, { cheese = false, salsa = false, guac = false }) {
  addPlate(group, 0.25);
  // Folded corn tortilla shell (two tilted golden half-shells + bottom keel)
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.10), mat(0xe6b54c, 0.65));
  keel.position.y = 0.055;
  group.add(keel);

  for (const side of [-1, 1]) {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.025, 14, 1, false, 0, Math.PI),
      mat(0xf5c95d, 0.62)
    );
    shell.rotation.z = Math.PI / 2;
    shell.rotation.y = Math.PI / 2;
    shell.rotation.x = side * 0.32;
    shell.position.set(0, 0.08, side * 0.065);
    shell.castShadow = true;
    group.add(shell);
  }

  // Sizzled carnitas filling along the center ridge
  for (const ox of [-0.08, 0, 0.08]) {
    const meat = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), mat(0x85421f, 0.72));
    meat.position.set(ox, 0.125, 0);
    meat.castShadow = true;
    group.add(meat);
  }

  if (cheese) {
    for (const [ox, oz] of [[-0.07, 0.02], [0.01, -0.02], [0.08, 0.015]]) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.04), mat(0xffd54f, 0.45));
      ch.position.set(ox, 0.168, oz);
      ch.rotation.y = ox * 6;
      group.add(ch);
    }
  }
  if (salsa) {
    for (const [ox, oz] of [[-0.05, -0.015], [0.05, 0.02]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xd32f2f, 0.35));
      s.position.set(ox, 0.175, oz);
      group.add(s);
    }
  }
  if (guac) {
    for (const [ox, oz] of [[-0.08, 0.01], [0, -0.01], [0.08, 0.01]]) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), mat(0x8bc34a, 0.45));
      g.position.set(ox, 0.185, oz);
      group.add(g);
    }
  }
}

function buildLegacyFood(itemId, group) {
  switch (itemId) {
    // === WAFFLE BISTRO ===
    case 'plain_waffle':
      addWaffle(group, {});
      break;
    case 'maple_waffle':
      addWaffle(group, { maple: true });
      break;
    case 'waffle_berry':
      addWaffle(group, { berry: true });
      break;
    case 'waffle_cream':
      addWaffle(group, { cream: true });
      break;
    case 'waffle_banana':
      addWaffle(group, { banana: true });
      break;
    case 'waffle_choco':
      addWaffle(group, { choco: true });
      break;
    case 'waffle_berry_choco':
      addWaffle(group, { berry: true, choco: true });
      break;
    case 'berry_waffle':
      addWaffle(group, { berry: true, cream: true });
      break;
    case 'choco_banana_waffle':
      addWaffle(group, { banana: true, choco: true });
      break;
    case 'royal_waffle':
      addWaffle(group, { berry: true, choco: true, cream: true });
      break;
    case 'fruit_cup': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.15, 12), mat(0xffffff, 0.35));
      cup.position.y = 0.075;
      group.add(cup);
      for (const [fx, fz, fc] of [[-0.05, 0, 0xe53935], [0.05, 0.03, 0xffee58], [0, -0.05, 0xef5350]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat(fc, 0.4));
        b.position.set(fx, 0.16, fz);
        group.add(b);
      }
      break;
    }
    case 'caramel_latte': {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.21, 14), mat(0xfff8f0, 0.3));
      mug.position.y = 0.105;
      mug.castShadow = true;
      group.add(mug);
      const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 12), mat(0xb5743e, 0.25));
      coffee.position.y = 0.21;
      group.add(coffee);
      break;
    }

    // === PIZZERIA ===
    case 'dough':
      addPizza(group, { raw: true });
      break;
    case 'dough_sauce':
      addPizza(group, { raw: true, sauce: true });
      break;
    case 'raw_garlic_bread':
      addPizza(group, { raw: true, cheese: true });
      break;
    case 'raw_margherita':
      addPizza(group, { raw: true, sauce: true, cheese: true });
      break;
    case 'raw_pepperoni':
      addPizza(group, { raw: true, sauce: true, cheese: true, pepperoni: true });
      break;
    case 'raw_mush_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, mushroom: true });
      break;
    case 'raw_veggie_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, mushroom: true, pepper: true });
      break;
    case 'raw_supreme_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, pepperoni: true, mushroom: true });
      break;
    case 'garlic_bread':
      addPizza(group, { raw: false, cheese: true });
      break;
    case 'margherita_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true });
      break;
    case 'pepperoni_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, pepperoni: true });
      break;
    case 'veggie_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, mushroom: true, pepper: true });
      break;
    case 'supreme_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, pepperoni: true, mushroom: true });
      break;

    // === TACO CANTINA ===
    case 'tortilla': {
      addPlate(group, 0.22);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.018, 16), mat(0xf5d57a, 0.65));
      t.position.y = 0.048;
      t.castShadow = true;
      group.add(t);
      break;
    }
    case 'raw_carnitas':
    case 'cooked_carnitas': {
      const col = itemId === 'raw_carnitas' ? 0xd96b6b : 0x85421f;
      addPlate(group, 0.20);
      for (const [ox, oz] of [[-0.06, -0.03], [0.06, -0.02], [0, 0.06]]) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), mat(col, 0.68));
        chunk.position.set(ox, 0.085, oz);
        chunk.castShadow = true;
        group.add(chunk);
      }
      break;
    }
    case 'raw_chips': {
      for (let i = -1; i <= 1; i++) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.02, 3), mat(0xf6df9b, 0.62));
        chip.position.set(i * 0.07, 0.045 + Math.abs(i) * 0.01, i * 0.03);
        chip.rotation.y = i * 0.9;
        group.add(chip);
      }
      break;
    }
    case 'crispy_chips': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.12, 12), mat(0xd84315, 0.5));
      basket.position.y = 0.06;
      basket.castShadow = true;
      group.add(basket);
      for (let i = -2; i <= 2; i++) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.022, 3), mat(0xffca28, 0.5));
        chip.position.set(i * 0.042, 0.14 + (i % 2) * 0.018, (i % 2 === 0 ? 0.03 : -0.03));
        chip.rotation.x = 0.45;
        chip.rotation.z = i * 0.28;
        group.add(chip);
      }
      break;
    }
    case 'salsa_tomato': {
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(0xe53935, 0.35));
      t.position.set(-0.04, 0.11, 0);
      t.castShadow = true;
      group.add(t);
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), mat(0x43a047, 0.4));
      chili.position.set(0.09, 0.11, 0.02);
      chili.rotation.z = -0.45;
      group.add(chili);
      break;
    }
    case 'fresh_salsa': {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.10, 12), mat(0x3e2723, 0.6));
      bowl.position.y = 0.05;
      group.add(bowl);
      const dip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), mat(0xd32f2f, 0.32));
      dip.position.y = 0.105;
      group.add(dip);
      break;
    }
    case 'agua_fresca': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.25, 14), mat(0x8bc34a, 0.32));
      cup.position.y = 0.125;
      cup.castShadow = true;
      group.add(cup);
      const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), mat(0x558b2f, 0.4));
      lime.position.set(0.10, 0.25, 0);
      lime.rotation.z = Math.PI / 2;
      group.add(lime);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.15, 6), mat(0xff7043, 0.4));
      straw.position.set(-0.02, 0.32, 0);
      straw.rotation.z = 0.2;
      group.add(straw);
      break;
    }
    case 'street_taco':
      addTaco(group, {});
      break;
    case 'cheesy_taco':
      addTaco(group, { cheese: true });
      break;
    case 'taco_salsa':
      addTaco(group, { salsa: true });
      break;
    case 'taco_guac':
      addTaco(group, { guac: true });
      break;
    case 'cheesy_taco_salsa':
      addTaco(group, { cheese: true, salsa: true });
      break;
    case 'cheesy_taco_guac':
      addTaco(group, { cheese: true, guac: true });
      break;
    case 'fiesta_taco':
      addTaco(group, { salsa: true, guac: true });
      break;
    case 'supreme_taco':
      addTaco(group, { cheese: true, salsa: true, guac: true });
      break;
    case 'guac_chips': {
      addPlate(group, 0.25);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.09, 12), mat(0x3e2723, 0.6));
      bowl.position.y = 0.075;
      group.add(bowl);
      const guac = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x8bc34a, 0.45));
      guac.position.y = 0.115;
      group.add(guac);
      for (const angle of [0, 1.2, 2.4, 3.6, 4.8]) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.018, 3), mat(0xffca28, 0.5));
        chip.position.set(Math.cos(angle) * 0.16, 0.06, Math.sin(angle) * 0.16);
        chip.rotation.y = angle;
        chip.rotation.x = 0.35;
        group.add(chip);
      }
      break;
    }

    // === RAMEN HOUSE ===
    case 'shoyu_ramen':
    case 'egg_ramen':
    case 'chashu_ramen':
    case 'ramen_scallion':
    case 'ramen_egg_chashu':
    case 'ramen_egg_scallion':
    case 'ramen_chashu_scallion':
    case 'tonkotsu_deluxe': {
      const darkBowl = itemId === 'tonkotsu_deluxe';
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.13, 0.14, 16),
        mat(darkBowl ? 0x263238 : 0xc62828, 0.35)
      );
      bowl.position.y = 0.07;
      bowl.castShadow = true;
      group.add(bowl);
      const broth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16),
        mat(darkBowl ? 0xf5deb3 : 0xc77c2e, 0.25)
      );
      broth.position.y = 0.135;
      group.add(broth);
      const noods = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 14), mat(0xffd54f, 0.6));
      noods.rotation.x = Math.PI / 2;
      noods.position.y = 0.148;
      group.add(noods);
      if (itemId.includes('egg') || itemId === 'tonkotsu_deluxe') {
        const eggW = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 10), mat(0xffffff, 0.4));
        eggW.position.set(0.08, 0.155, -0.02);
        group.add(eggW);
        const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mat(0xff9800, 0.35));
        yolk.position.set(0.08, 0.168, -0.02);
        group.add(yolk);
      }
      if (itemId.includes('chashu') || itemId === 'tonkotsu_deluxe') {
        const pork = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.024, 10), mat(0x8f442a, 0.6));
        pork.position.set(-0.08, 0.156, 0.02);
        group.add(pork);
      }
      if (itemId.includes('scallion') || itemId === 'tonkotsu_deluxe') {
        for (const [ox, oz] of [[-0.02, -0.07], [0.02, 0.07], [0, 0]]) {
          const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 8), mat(0x43a047, 0.5));
          sc.position.set(ox, 0.165, oz);
          group.add(sc);
        }
      }
      break;
    }
    case 'raw_gyoza':
    case 'crispy_gyoza': {
      addPlate(group, 0.22);
      const col = itemId === 'raw_gyoza' ? 0xf5e6cc : 0xe6a247;
      for (const ox of [-0.07, 0.07]) {
        const g = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          mat(col, 0.55)
        );
        g.scale.set(1.2, 0.9, 0.65);
        g.position.set(ox, 0.04, 0);
        g.castShadow = true;
        group.add(g);
      }
      break;
    }
    case 'ramune_soda': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.20, 14), mat(0x29b6f6, 0.2));
      body.position.y = 0.10;
      body.castShadow = true;
      group.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.11, 12), mat(0x81d4fa, 0.18));
      neck.position.y = 0.25;
      group.add(neck);
      break;
    }

    // === DONUT BAKERY ===
    case 'donut_dough':
    case 'plain_donut':
    case 'glazed_donut':
    case 'choco_donut':
    case 'berry_donut':
    case 'donut_berry':
    case 'donut_sprinkle':
    case 'party_sprinkle_donut': {
      addPlate(group, 0.23);
      const baseCol = itemId === 'donut_dough' ? 0xf3d7a4 : 0xe09e48;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.052, 10, 18), mat(baseCol, 0.6));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.085;
      ring.castShadow = true;
      group.add(ring);
      if (itemId !== 'donut_dough' && itemId !== 'plain_donut') {
        const frostCol = itemId === 'choco_donut' || itemId === 'party_sprinkle_donut' ? 0x5c331c
          : itemId === 'berry_donut' || itemId === 'donut_berry' ? 0xf06292
          : 0xfff8ee;
        const frost = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.044, 8, 16), mat(frostCol, 0.28));
        frost.rotation.x = Math.PI / 2;
        frost.position.y = 0.106;
        group.add(frost);
      }
      if (itemId.includes('sprinkle')) {
        const cols = [0xffca28, 0xec407a, 0x29b6f6, 0x66bb6a];
        cols.forEach((c, i) => {
          const ang = (i / cols.length) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.018), mat(c, 0.35));
          sp.position.set(Math.cos(ang) * 0.11, 0.145, Math.sin(ang) * 0.11);
          sp.rotation.y = ang;
          group.add(sp);
        });
      }
      break;
    }
    case 'croissant_dough':
    case 'butter_croissant': {
      addPlate(group, 0.22);
      const c = new THREE.Mesh(
        new THREE.TorusGeometry(0.10, 0.05, 8, 12, Math.PI * 1.15),
        mat(itemId === 'croissant_dough' ? 0xf7e0ad : 0xe69e38, 0.55)
      );
      c.rotation.x = Math.PI / 2;
      c.position.y = 0.085;
      c.castShadow = true;
      group.add(c);
      break;
    }
    case 'boba_tea': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 14), mat(0xd4a373, 0.32));
      cup.position.y = 0.12;
      cup.castShadow = true;
      group.add(cup);
      const pearls = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.055, 12), mat(0x261812, 0.35));
      pearls.position.y = 0.032;
      group.add(pearls);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), mat(0x241c19, 0.4));
      straw.position.set(0.02, 0.29, 0);
      group.add(straw);
      break;
    }

    // === BBQ SMOKEHOUSE ===
    case 'raw_brisket':
    case 'smoked_brisket':
    case 'sauced_brisket': {
      addPlate(group, 0.24);
      const col = itemId === 'raw_brisket' ? 0xd45c5c : itemId === 'sauced_brisket' ? 0x822717 : 0x5c2414;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.18), mat(col, 0.58));
      slab.position.y = 0.075;
      slab.castShadow = true;
      group.add(slab);
      break;
    }
    case 'raw_ribs':
    case 'smoked_ribs':
    case 'bbq_ribs':
    case 'ribs_slaw':
    case 'ribs_cornbread':
    case 'pitmaster_platter': {
      addPlate(group, 0.27);
      const col = itemId === 'raw_ribs' ? 0xd96464 : itemId === 'smoked_ribs' ? 0x732e1a : 0x9c2b17;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.16), mat(col, 0.42));
      rack.position.set(itemId === 'pitmaster_platter' ? -0.04 : 0, 0.072, 0);
      rack.castShadow = true;
      group.add(rack);
      for (const ox of [-0.08, 0, 0.08]) {
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.21, 6), mat(0xfff3e0, 0.5));
        bone.rotation.x = Math.PI / 2;
        bone.position.set(ox + (itemId === 'pitmaster_platter' ? -0.04 : 0), 0.068, 0);
        group.add(bone);
      }
      if (itemId === 'ribs_cornbread' || itemId === 'pitmaster_platter') {
        const cb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.065, 0.10), mat(0xf5b82e, 0.6));
        cb.position.set(0.13, 0.07, -0.04);
        group.add(cb);
      }
      if (itemId === 'ribs_slaw' || itemId === 'pitmaster_platter') {
        const sl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0xa5d6a7, 0.65));
        sl.position.set(0.11, 0.075, 0.08);
        group.add(sl);
      }
      break;
    }
    case 'golden_cornbread': {
      addPlate(group, 0.22);
      const cb = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 0.18), mat(0xf5b82e, 0.62));
      cb.position.y = 0.08;
      cb.castShadow = true;
      group.add(cb);
      const butter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.06), mat(0xfff59d, 0.35));
      butter.position.y = 0.135;
      group.add(butter);
      break;
    }
    case 'brisket_bun':
    case 'pulled_bbq_sandwich':
      addBurgerStack(group, { patty: true, tomato: itemId === 'pulled_bbq_sandwich' });
      break;
    case 'sweet_lemonade': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 14), mat(0xfdd835, 0.3));
      cup.position.y = 0.12;
      cup.castShadow = true;
      group.add(cup);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 6), mat(0xffffff, 0.35));
      straw.position.set(0.02, 0.30, 0);
      group.add(straw);
      break;
    }

    // === DIM SUM TEAHOUSE ===
    case 'raw_pork_bao':
    case 'pork_bao':
    case 'raw_veggie_dumpling':
    case 'veggie_dumpling':
    case 'raw_har_gow':
    case 'shrimp_har_gow': {
      addPlate(group, 0.23);
      const col = itemId.includes('veggie') ? 0xa5d6a7 : itemId.includes('har_gow') ? 0xffe0d4 : 0xfffdf7;
      for (const [ox, oz] of [[-0.075, -0.04], [0.075, -0.04], [0, 0.075]]) {
        const bao = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mat(col, 0.55));
        bao.scale.set(1.05, 0.85, 1.05);
        bao.position.set(ox, 0.085, oz);
        bao.castShadow = true;
        group.add(bao);
      }
      break;
    }
    case 'raw_egg_tart':
    case 'egg_tart': {
      addPlate(group, 0.21);
      const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.07, 14), mat(0xe09e48, 0.6));
      crust.position.y = 0.065;
      crust.castShadow = true;
      group.add(crust);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), mat(0xffd54f, 0.25));
      fill.position.y = 0.10;
      group.add(fill);
      break;
    }
    case 'raw_spring_roll':
    case 'spring_rolls': {
      addPlate(group, 0.23);
      const col = itemId === 'raw_spring_roll' ? 0xe6deb8 : 0xe09a36;
      for (const oz of [-0.055, 0.055]) {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), mat(col, 0.55));
        roll.rotation.z = Math.PI / 2;
        roll.position.set(0, 0.075, oz);
        roll.castShadow = true;
        group.add(roll);
      }
      break;
    }
    case 'raw_imperial_dim_sum':
    case 'imperial_dim_sum': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.10, 16), mat(0xd4a36a, 0.72));
      basket.position.y = 0.05;
      basket.castShadow = true;
      group.add(basket);
      for (const [ox, oz, col] of [[-0.08, -0.05, 0xfffdf7], [0.08, -0.05, 0xffe0d4], [0, 0.08, 0xffd54f]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), mat(col, 0.45));
        b.position.set(ox, 0.125, oz);
        group.add(b);
      }
      break;
    }
    case 'jasmine_tea': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.19, 14), mat(0xa62626, 0.35));
      cup.position.y = 0.095;
      cup.castShadow = true;
      group.add(cup);
      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 12), mat(0xe6be5c, 0.25));
      tea.position.y = 0.19;
      group.add(tea);
      break;
    }

    // === GELATO & SUNDAE PARLOR ===
    case 'waffle_cone':
    case 'vanilla_cone':
    case 'sprinkle_cone': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 12), mat(0xd9984a, 0.65));
      cone.rotation.x = Math.PI;
      cone.position.y = 0.12;
      cone.castShadow = true;
      group.add(cone);
      if (itemId !== 'waffle_cone') {
        const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mat(0xfffdf2, 0.4));
        scoop.position.y = 0.27;
        scoop.castShadow = true;
        group.add(scoop);
      }
      if (itemId === 'sprinkle_cone') {
        for (const [ox, oz, col] of [[-0.06, 0.05, 0xec407a], [0.06, 0.04, 0x29b6f6], [0, -0.06, 0xffca28]]) {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.018), mat(col, 0.35));
          sp.position.set(ox, 0.35, oz);
          group.add(sp);
        }
      }
      break;
    }
    case 'berry_gelato_cup':
    case 'choco_fudge_sundae':
    case 'banana_gelato_cup':
    case 'choco_banana_sundae':
    case 'choco_berry_sundae':
    case 'berry_banana_sundae': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.14, 14), mat(0x00acc1, 0.35));
      cup.position.y = 0.07;
      cup.castShadow = true;
      group.add(cup);
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(0xfffdf2, 0.42));
      scoop.position.y = 0.18;
      group.add(scoop);
      if (itemId.includes('choco')) {
        const fudge = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x5d4037, 0.25));
        fudge.position.y = 0.205;
        group.add(fudge);
      }
      if (itemId.includes('berry')) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xe53935, 0.35));
        b.position.set(0.06, 0.25, 0.04);
        group.add(b);
      }
      if (itemId.includes('banana')) {
        const bn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), mat(0xffee58, 0.45));
        bn.position.set(-0.06, 0.24, 0.04);
        group.add(bn);
      }
      break;
    }
    case 'grand_banana_split': {
      const boat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.18), mat(0xffffff, 0.3));
      boat.position.y = 0.03;
      boat.castShadow = true;
      group.add(boat);
      const ban = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 8), mat(0xfdd835, 0.5));
      ban.rotation.z = Math.PI / 2;
      ban.position.set(0, 0.075, 0.05);
      group.add(ban);
      for (const [ox, col] of [[-0.09, 0xfffdf2], [0, 0xf48fb1], [0.09, 0x6d4c41]]) {
        const sc = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mat(col, 0.42));
        sc.position.set(ox, 0.12, -0.01);
        sc.castShadow = true;
        group.add(sc);
      }
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), mat(0xe53935, 0.3));
      cherry.position.set(0, 0.20, -0.01);
      group.add(cherry);
      break;
    }
    case 'berry_milkshake': {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.24, 14), mat(0xf48fb1, 0.3));
      glass.position.y = 0.12;
      glass.castShadow = true;
      group.add(glass);
      const whip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.10, 10), mat(0xffffff, 0.35));
      whip.position.y = 0.28;
      group.add(whip);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mat(0xe53935, 0.3));
      cherry.position.y = 0.34;
      group.add(cherry);
      break;
    }

    // === GENERIC FALLBACK FOR SECONDARY INGREDIENTS ===
    default: {
      const info = ITEMS[itemId];
      const col = info?.color || '#ffb74d';
      addPlate(group, 0.20);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(col, 0.5));
      m.scale.set(1.1, 0.72, 1.1);
      m.position.y = 0.11;
      m.castShadow = true;
      group.add(m);
      break;
    }
  }
  return group;
}

const templates = new Map();
const STATION_VARIANTS = new Set(['raw_fries@fryer', 'crispy_fries@fryer', 'burnt@fryer', 'sushi_rice@rice_cooker', 'burnt@rice_cooker']);

/** Raw, unmerged parts for one item. Stations bake these into their own meshes. */
function buildFoodParts(key, itemId) {
  const group = new THREE.Group();
  if (!buildFood(key, group)) buildLegacyFood(itemId, group);
  return group;
}

/** Some items look different while they sit in an appliance (loose fries in the basket, rice in the pot). */
function foodKey(itemId, restaurantId, stationType) {
  if(restaurantId==='sd_waffle' && ['plain_waffle','waffle_cream','maple_waffle'].includes(itemId))return 'lodge:'+itemId;
  if(restaurantId==='sd_waffle' && itemId==='batter' && stationType==='waffle_iron')return 'batter@waffle_iron';
  if(restaurantId==='sd_happy' && itemId==='agua_fresca')return 'lounge_agua';
  if (itemId === 'burnt' && stationType === 'grill' && restaurantId === 'burger_diner') return 'charred_patty';
  if (stationType && STATION_VARIANTS.has(itemId + '@' + stationType)) return itemId + '@' + stationType;
  return itemId;
}

const FOOD_SCALE = 1.32;
export function createFoodMesh(itemId, restaurantId, stationType) {
  if (!itemId) return new THREE.Group();
  const key = foodKey(itemId, restaurantId, stationType);
  // Each dish is modelled once, collapsed to one mesh per colour and then
  // cloned: clones share geometry and materials, so treat them as read-only.
  if (!templates.has(key)) templates.set(key, mergeByMaterial(buildFoodParts(key, itemId)));
  // Oversized for readability, like the stations. The wrapper keeps callers' own scaling intact.
  const item = new THREE.Group();
  const model = templates.get(key).clone(true);
  if (!STATION_VARIANTS.has(key)) model.scale.multiplyScalar(FOOD_SCALE);
  item.add(model);
  return item;
}

const PROPS = {
  paper_cup: (group) => sodaCup(group, { lid: false }),
  tea_cup: (group) => teaCup(group, 0, 0, { tea: false }),
  // A domed bed that crowns just above the cooker rim, so the rice reads at 1x.
  rice_bed: (group) => riceHeap(group, 0, 0.335, 0.125),
};

/** Unmerged kitchen dressing shared with the station models (spare cups, the rice in an idle cooker). */
export function createKitchenProp(id) {
  const group = new THREE.Group();
  PROPS[id]?.(group);
  return group;
}

/** Fresh, unmerged parts for one item, for callers that bake them into a larger model. */
export function createFoodParts(itemId, restaurantId, stationType) {
  return buildFoodParts(foodKey(itemId, restaurantId, stationType), itemId);
}
