import * as THREE from 'three';
import { createFoodParts, createIngredientDisplay, createKitchenProp } from './FoodModels.js';
import { bakeGroup, shade as shadeColor } from './RenderUtils.js';
import { counterPickVolume } from './CounterRuns.js';
import { cloneKitModel, findPilotPart, tintPilotMaterials } from './PilotModels.js';
import { blobShadow } from './RoomParts.js';
import {
  paint, put, rbox, box, lathe, ball, nugget, cyl, capsule, torus, rod, tube, slab, frame, puck, extrudeUp, jitter,
} from './KitchenParts.js';

// Counters don't cast: 70+ casters doubled the shadow pass; characters + big diner props carry the depth cue.
const STATION_SHADOWS = false;
const TAU = Math.PI * 2;
const BOARD_BLUE = '#2f86b8';
// r25/r26 Burger grill: charcoal-slate bed and ember strips.
const GRILL_BED = '#72849a', GRILL_IRON = '#4e5c6a', GRILL_EMBER_LIFT = .012, GRILL_STRIP_WIDEN = 1.25;
const GRILL_STRIP_BASE = '#3a2a20', GRILL_STRIP_GLOW = '#c8986f';
let grillStrip = null;
const GRILL_STEEL = '#6a7884', GRILL_GRATE = '#5d6b7a';
// r26 Burger bin: the front plate's face, top-back and front-bottom (y, z) in kit units, and the emblem on it
// (width in kit units, height as a share of the face, and a shift toward the face's top edge as a share of it).
const BIN_EMBLEM_LIT = '#ffffff';
const BIN_FACE = [[.40, .37], [.13, .51]], BIN_EMBLEM = { w: .42, h: .68, up: .04 }, BIN_RIM_Y = 1.11;
// r25 Sushi: knife blades, rice-cooker body and charcoal nori (night has its own blade and nori values).
const KNIFE_DAY = '#c6f0f8', KNIFE_NIGHT = '#bce6e8', COOKER_BODY = '#7db4dc', COOKER_BODY_NIGHT = '#99cdff', COOKER_RICE_GLOW = '#f6f9ff', COOKER_RICE_GLOW_I = 1, COOKER_RICE = '#fbfcff';
let cookerRice = null;
const NORI_DAY = ['#2a3530', '#35433d', '#485b52', '#596e65'], NORI_NIGHT = ['#252c3d', '#303a52', '#414f71', '#536182'];

const recycleTexs = {}, brightEnamel = new WeakMap();
// Sushi Showdown prep knife: a long pale-blue blade lying beside the board on a
// slant, so it still reads as a knife (about 14 x 3 px) at play size.
let paleBlade = null, paleBladeNight = null;
// r26 measured day Sushi (card 5): linear gains on the salmon and tamago displays' saturated colours (own material
// copies; white stripes, rice and the shared food materials stay) and on the bin shell.
const SALMON_DAY_GAIN = new THREE.Color(1.15, 1.2, .2), TAMAGO_DAY_GAIN = new THREE.Color(1.16, 1.44, 2.4), BIN_TEAL_DAY_GAIN = new THREE.Color(2.3, 2.05, 1.15);
const BUN_TRAY_GAIN = new THREE.Color(1.18, .86, 4.1);
// r28: the rice self-light falls off as min(k, 1)^3 with the room's light level (r27: ^1.5).
const RICE_GLOW_CURVE = 3;
function liftSaturated(root, gain) {
  root.traverse(o => {
    const c = o.isMesh && o.material?.color, hsl = c && c.getHSL({}, THREE.SRGBColorSpace);
    if (hsl && hsl.s > .35 && hsl.l > .2 && hsl.l < .85) { o.material = o.material.clone(); o.material.color.multiply(gain); }
  });
}

function paleKnife(side, D, cz, night = false) {
  // r25: blade albedo matched per stage lighting (ref day ~(195,236,243), night ~(183,226,229)).
  paleBlade ??= new THREE.MeshBasicMaterial({ color: KNIFE_DAY, toneMapped: false });
  paleBladeNight ??= new THREE.MeshBasicMaterial({ color: KNIFE_NIGHT, toneMapped: false });
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.62), night ? paleBladeNight : paleBlade);
  blade.position.set(0, 0.008, -0.08);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.034, 0.2), new THREE.MeshLambertMaterial({ color: '#2b2f3c' }));
  handle.position.set(0, 0.017, 0.33);
  g.add(blade, handle);
  // On the board's aisle-side rim (+z), above the low Sushi lip and inside the counter edge, on a slant: the
  // blade runs across the camera's view, as the reference's does, and nothing on the board hides it.
  g.position.set(-side * 0.04, D + 0.045, cz + 0.3);
  g.rotation.y = Math.PI / 2 + side * 0.38;
  g.userData.keep = true;
  return g;
}
// bold: heavier strokes that stay white at 20 px (measured Showdown bins). 'plate' (r25 Burger): a light green
// label plate carrying a triangle of three chasing arrows, which still reads as the symbol at 20 px.
function getRecycleTexture(bold = false) {
  if (recycleTexs[bold]) return recycleTexs[bold];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  if (bold === 'plate') {
    ctx.fillStyle = '#5ccf7e';
    ctx.beginPath(); ctx.roundRect(6, 6, 116, 116, 20); ctx.fill();
    const P = [[64, 16], [112, 102], [16, 102]];
    ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 22; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 3], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const s = [ax + dx * .16, ay + dy * .16], e = [ax + dx * .66, ay + dy * .66];
      ctx.beginPath(); ctx.moveTo(...s); ctx.lineTo(...e); ctx.stroke();
      // arrowhead pointing along the edge, toward the next corner
      const tip = [ax + dx * .86, ay + dy * .86], nx = -uy, ny = ux;
      ctx.beginPath(); ctx.moveTo(...tip); ctx.lineTo(e[0] - ux * 4 + nx * 17, e[1] - uy * 4 + ny * 17); ctx.lineTo(e[0] - ux * 4 - nx * 17, e[1] - uy * 4 - ny * 17); ctx.closePath(); ctx.fill();
    }
    const tex = recycleTexs[bold] = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = bold ? 27 : 12;
  ctx.lineCap = 'round';
  // Three chasing arrows around a triangle
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / 3 + 0.35;
    const a1 = a0 + (2 * Math.PI) / 3 - 0.7;
    ctx.beginPath();
    ctx.arc(64, 68, 38, a0, a1);
    ctx.stroke();
    const hx = 64 + Math.cos(a1) * 38;
    const hy = 68 + Math.sin(a1) * 38;
    const t = a1 + Math.PI / 2;
    ctx.beginPath();
    const k = bold ? 1.75 : 1;
    ctx.moveTo(hx + Math.cos(t) * 14 * k, hy + Math.sin(t) * 14 * k);
    ctx.lineTo(hx + Math.cos(t + 2.3) * 13 * k, hy + Math.sin(t + 2.3) * 13 * k);
    ctx.lineTo(hx + Math.cos(t - 2.3) * 13 * k, hy + Math.sin(t - 2.3) * 13 * k);
    ctx.closePath();
    ctx.fill();
  }
  const tex = recycleTexs[bold] = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStd(color, roughness = 0.55, metalness = 0.08, emissive = 0x000000) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive });
}

const labelTexCache = new Map();
// Create a crisp mini canvas texture label for ingredient crates (zero external font fetches!)
function makeCrateLabelTexture(label, accentColor, printOnly=false) {
  const key = `${label}_${accentColor}_${printOnly}`;
  if (labelTexCache.has(key)) return labelTexCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  if(!printOnly){
  ctx.fillStyle = '#e9dfce';
  ctx.beginPath();
  ctx.roundRect(6, 9, 244, 78, 9);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accentColor;
  ctx.stroke();
  }

  ctx.fillStyle = '#2d2420';
  ctx.font = printOnly?'800 48px system-ui, -apple-system, sans-serif':'700 39px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if(printOnly){ctx.lineWidth=6;ctx.strokeStyle='#53463d';ctx.strokeText(label.toUpperCase(),128,50,247);ctx.fillStyle='#fff3d7'}
  ctx.fillText(label.toUpperCase(), 128, 50,247);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  labelTexCache.set(key, tex);
  return tex;
}

// ==================== REBUILT STATIONS ====================
// Each builder models its station facing +z (toward the cooks' aisle) inside
// `body`, which createStationObject then turns to face the real aisle. Heights
// are measured from `deck`, the top of the counter under the station.

/** Unlit overlay that SceneManager fades in while a station is working. */
function glowLayer(geometry, color, additive = true) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  mesh.userData.noBake = true;
  return mesh;
}

/** Which way a station's working face should turn so it looks into the aisle. */
function aisleYaw(st, theme) {
  if ((theme.mapKey === 'sd_sushi' || theme.mapKey === 'sd_burger') && st.frontTowardAisle) {
    return ({'+X': Math.PI/2, '-X': -Math.PI/2, '+Z': 0, '-Z': Math.PI})[st.frontTowardAisle] ?? 0;
  }
  if (!theme.compactService) return 0;
  // Service kitchens are 8 tiles wide; versus lays two of them 9 tiles apart.
  const column = st.x % 9;
  if (st.y === 0) return 0;
  if (column === 0) return Math.PI / 2;
  if (column === 7) return -Math.PI / 2;
  return Math.PI;
}

function chefKnife() {
  const knife = new THREE.Group();
  const lean = new THREE.Group();
  const blade = new THREE.Shape();
  // Footprint outline: straight spine on the inside, curved belly outside, tip away from the cook.
  blade.moveTo(0, 0);
  blade.lineTo(0, 0.27);
  blade.quadraticCurveTo(0.012, 0.33, 0.04, 0.325);
  blade.quadraticCurveTo(0.105, 0.23, 0.11, 0);
  blade.lineTo(0, 0);
  lean.add(put(extrudeUp(blade, 0.014, paint('#e9f0f6', 0.22, 0.25), { bevel: 0.004 }), -0.055, 0, 0));
  lean.add(put(box(0.012, 0.004, 0.25, '#ffffff', 0.2), 0.035, 0.0145, -0.14));
  lean.add(put(rbox(0.07, 0.03, 0.035, '#9aa5b1', 0.01, 0.3, 1), -0.02, 0.008, 0.012));
  lean.add(put(rbox(0.058, 0.04, 0.18, '#2c1f1a', 0.016, 0.6, 2), -0.022, 0.01, 0.115));
  for (const z of [0.07, 0.115, 0.16]) lean.add(put(cyl(0.008, 0.008, 0.044, '#d9b66a', 6, 0.4), -0.022, 0.01, z));
  lean.rotation.z = -0.22;
  lean.position.y = 0.012;
  knife.add(lean);
  return knife;
}

/** Seats a Blender kit model on the deck. Returns null when the kit is unavailable. */
function kitModel(name, parent, y) {
  const model = cloneKitModel(name);
  if (!model) return null;
  model.position.set(0, y, 0);
  parent.add(model);
  return model;
}

/** A moving part of a kit model; kept out of the static merge. */
function kitPivot(model, prefix) {
  const part = findPilotPart(model, prefix);
  if (part) part.userData.keep = true;
  return part;
}

function buildGrill({ body, deck: D, itemAnchor, theme }) {
  const grillKit = kitModel('grill', body, D);
  if (grillKit) {
    // Burger Showdown: a darker iron bed and housing trim, so the lit bars stand out at 40 px.
    if (theme?.mapKey === 'sd_burger') {
      tintPilotMaterials(grillKit, { iron: GRILL_IRON, 'hot-bronze': '#d2460c', coal: '#010101', bed: GRILL_BED, steel: GRILL_STEEL, grate: GRILL_GRATE });
      // r26: the 1.65x ember widening is undone. The strips stay in the station bake (lit, emissive), lifted a little
      // and 1.25x their kit width, so the desktop bar area (r24 413 px) nears the reference's 548. One material and one
      // target (the desktop reference, the clearer one) on every screen. Their bake bucket draws after the screen grade
      // (see createStationObject); the r25/r26 through-grade copy, whose strength followed the grade under the grills and
      // so differed between phone and desktop, is gone (r26 device rule).
      grillKit.traverse(o => {
        if (!o.isMesh || !o.name.startsWith('grill_Glow')) return;
        o.position.y += GRILL_EMBER_LIFT; o.scale.z *= GRILL_STRIP_WIDEN;
        // The reference's own ember colour: a dark lit base under an emissive below the tone curve's shoulder.
        grillStrip ??= Object.assign(o.material.clone(), { emissiveIntensity: 1 });
        if (!grillStrip.userData.r26) { grillStrip.userData.r26 = true; grillStrip.color.set(GRILL_STRIP_BASE); grillStrip.emissive.set(GRILL_STRIP_GLOW); }
        o.material = grillStrip;
      });
      // A pale enamel tray under the grill, proud of the housing on every side (the housing itself is untouched).
      const tray = slab(1.06, 1.0, 0.04, 0.08, '#f6f7fa', { bevel: 0.012 });
      // Drawn after the station's soft contact shadow, which would otherwise grey its front edge.
      tray.material = new THREE.MeshBasicMaterial({ color: '#eef0f5', toneMapped: false, transparent: true });
      tray.renderOrder = 4;
      tray.userData.noBake = true; // an unlit enamel strip, outside the station bake
      body.add(put(tray, 0, D - 0.016, 0));
    }
    const glowMesh = glowLayer(new THREE.PlaneGeometry(0.72, 0.6), '#ff7a1a');
    put(glowMesh, 0, D + 0.332, 0, -Math.PI / 2, 0, 0);
    body.add(glowMesh);
    itemAnchor.position.set(0, D + 0.352, 0);
    body.add(itemAnchor);
    return { glowMesh };
  }
  body.add(put(slab(0.95, 0.91, 0.04, 0.08, '#f1e6dc', { bevel: 0.012 }), 0, D - 0.014, 0));
  for (const x of [-0.33, 0.33]) for (const z of [-0.31, 0.31]) body.add(put(rbox(0.13, 0.06, 0.13, '#14161a', 0.025, 0.5, 1), x, D + 0.05, z));
  body.add(put(rbox(0.9, 0.2, 0.84, '#1f232a', 0.075, 0.38, 3), 0, D + 0.165, 0));
  body.add(put(frame(0.9, 0.84, 0.055, 0.07, 0.075, '#3a424d', { bevel: 0.016, roughness: 0.4 }), 0, D + 0.24, 0));
  body.add(put(slab(0.76, 0.7, 0.012, 0.02, '#0e0908', { bevel: 0 }), 0, D + 0.25, 0));

  // Always-warm ember bed: wide glowing channels between a few heavy bars,
  // so the stripes still read when the whole grill is forty pixels wide.
  const ember = paint('#f07a16', 0.7, 0, '#ff7a00', 1.1);
  const hot = paint('#ffd84a', 0.7, 0, '#ffb000', 1.1);
  const bars = 5, pitch = 0.14;
  for (let i = 0; i < bars - 1; i++) {
    const z = (i - (bars - 2) / 2) * pitch;
    body.add(put(rbox(0.7, 0.03, 0.036, ember, 0.008, 0.7, 1), 0, D + 0.272, z));
    for (let j = 0; j < 6; j++) {
      const coal = nugget(0.019, j % 2 ? hot : ember, 0.8);
      coal.scale.y = 0.6;
      body.add(put(coal, -0.29 + j * 0.116 + 0.05 * (jitter(i * 7 + j) - 0.5), D + 0.288, z + 0.014 * (jitter(i + j * 3) - 0.5), j, i, 0));
    }
  }
  for (let i = 0; i < bars; i++) {
    body.add(put(rbox(0.74, 0.05, 0.082, '#262b33', 0.02, 0.36, 1), 0, D + 0.29, (i - (bars - 1) / 2) * pitch));
  }
  for (const x of [-0.24, 0.24]) body.add(put(rbox(0.04, 0.022, 0.68, '#2b3139', 0.008, 0.4, 1), x, D + 0.275, 0));

  // Aisle face: two dials and a grab rail.
  for (const x of [-0.2, 0.2]) {
    body.add(put(cyl(0.058, 0.064, 0.05, '#101216', 14, 0.4), x, D + 0.15, 0.44, Math.PI / 2, 0, 0));
    body.add(put(box(0.016, 0.07, 0.014, '#ff5a3c', 0.4), x, D + 0.155, 0.467));
  }
  body.add(rod([-0.33, D + 0.262, 0.455], [0.33, D + 0.262, 0.455], 0.02, '#b6c0cb', 0.3, 8));
  for (const x of [-0.3, 0.3]) body.add(put(rbox(0.04, 0.04, 0.06, '#8d98a5', 0.012, 0.35, 1), x, D + 0.262, 0.43));

  const glowMesh = glowLayer(new THREE.PlaneGeometry(0.74, 0.68), '#ff7a1a');
  put(glowMesh, 0, D + 0.3, 0, -Math.PI / 2, 0, 0);
  body.add(glowMesh);
  itemAnchor.position.set(0, D + 0.313, 0);
  body.add(itemAnchor);
  return { glowMesh };
}

function buildFryer({ body, deck: D, itemAnchor, theme }) {
  const kit = kitModel('fryer', body, D);
  if (kit) {
    // Burger Showdown: a paler basket against the oil.
    if (theme?.mapKey === 'sd_burger') tintPilotMaterials(kit, { steel: '#b7dbe2', 'edge-steel': '#f2f8f8' });
    // The basket hangs clear of the oil at rest. SceneManager moves it a fixed few
    // centimetres; the outer group stretches that into a real dunk and lift.
    const travel = 2.4, basket = kitPivot(kit, 'fryer_Basket'), rest = basket.position.y;
    const lift = new THREE.Group();
    lift.scale.y = travel;
    lift.userData.keep = true;
    kit.add(lift);
    lift.add(basket);
    basket.scale.y = 1 / travel;
    basket.position.y = rest / travel;
    const glowMesh = glowLayer(new THREE.PlaneGeometry(0.66, 0.58), '#ffe07a');
    put(glowMesh, 0, D + 0.372, -0.03, -Math.PI / 2, 0, 0);
    body.add(glowMesh);
    itemAnchor.position.set(0, 0.03, 0);
    basket.add(itemAnchor);
    return { glowMesh, basket };
  }
  const z0 = -0.04;
  body.add(put(slab(0.88, 0.82, 0.06, 0.09, '#1a5c93', { bevel: 0.014 }), 0, D - 0.014, z0));
  body.add(put(rbox(0.84, 0.3, 0.78, '#2f8fd6', 0.075, 0.42, 3), 0, D + 0.185, z0));
  body.add(put(frame(0.88, 0.82, 0.05, 0.09, 0.09, paint('#7cc4f2', 0.3, 0.1), { bevel: 0.016 }), 0, D + 0.315, z0));
  body.add(put(slab(0.72, 0.66, 0.02, 0.03, '#f2b32c', { bevel: 0, roughness: 0.25 }), 0, D + 0.332, z0));
  for (let i = 0; i < 7; i++) {
    body.add(put(puck(0.022 + 0.014 * jitter(i), 0.004, '#ffdf6e', 0.25, 10), (jitter(i + 3) - 0.5) * 0.6, D + 0.3515, z0 + (jitter(i + 8) - 0.5) * 0.54));
  }
  // Control block on the wall side.
  body.add(put(rbox(0.6, 0.2, 0.1, '#f6f2ea', 0.03, 0.4, 2), 0, D + 0.455, z0 - 0.37));
  body.add(put(cyl(0.05, 0.056, 0.035, '#15171b', 14, 0.4), -0.14, D + 0.57, z0 - 0.37));
  body.add(put(box(0.012, 0.01, 0.06, '#f6f2ea', 0.4), -0.14, D + 0.59, z0 - 0.37));
  body.add(put(ball(0.026, '#ff4b3a', 0.3, 8, 6), 0.15, D + 0.56, z0 - 0.37));
  body.add(put(ball(0.026, '#3fe34f', 0.3, 8, 6), 0.05, D + 0.56, z0 - 0.37));

  // SceneManager moves the basket by a fixed few centimetres; the outer group
  // stretches that travel so the dunk and the lift read from the game camera.
  const travel = 1.35;
  const lift = new THREE.Group();
  lift.scale.y = travel;
  lift.userData.keep = true;
  const basket = new THREE.Group();
  basket.scale.y = 1 / travel;
  basket.position.y = (D + 0.372) / travel;
  lift.add(basket);
  body.add(lift);

  const bw = 0.62, bd = 0.54, bh = 0.25;
  const wire = paint('#aebfcd', 0.35, 0.3);
  const hoop = '#4a3731';
  basket.add(put(frame(bw + 0.05, bd + 0.05, 0.04, 0.06, 0.04, hoop, { bevel: 0.012, roughness: 0.5 }), 0, bh - 0.02, z0));
  basket.add(put(frame(bw, bd, 0.016, 0.04, 0.016, wire, { bevel: 0.004 }), 0, bh * 0.45, z0));
  basket.add(put(frame(bw, bd, 0.016, 0.04, 0.016, wire, { bevel: 0.004 }), 0, 0, z0));
  const step = 0.086;
  for (let x = -bw / 2 + step; x < bw / 2 - 0.02; x += step) {
    basket.add(put(box(0.016, 0.014, bd, wire), x, 0.008, z0));
    for (const z of [-bd / 2 + 0.008, bd / 2 - 0.008]) basket.add(put(box(0.016, bh, 0.014, wire), x, bh / 2, z0 + z));
  }
  for (let z = -bd / 2 + step; z < bd / 2 - 0.02; z += step) {
    basket.add(put(box(bw, 0.014, 0.016, wire), 0, 0.008, z0 + z));
    for (const x of [-bw / 2 + 0.008, bw / 2 - 0.008]) basket.add(put(box(0.014, bh, 0.016, wire), x, bh / 2, z0 + z));
  }
  // Long handle reaching into the aisle, with a hook that rests on the wall side.
  basket.add(rod([-0.05, bh, z0 + bd / 2], [0, bh + 0.07, 0.31], 0.014, wire, 0.35, 6));
  basket.add(rod([0.05, bh, z0 + bd / 2], [0, bh + 0.07, 0.31], 0.014, wire, 0.35, 6));
  basket.add(put(capsule(0.045, 0.17, '#1d1716', 0.5, 4, 10), 0, bh + 0.078, 0.39, Math.PI / 2 - 0.06, 0, 0));
  basket.add(put(rbox(0.22, 0.03, 0.07, hoop, 0.012, 0.5, 1), 0, bh + 0.012, z0 - bd / 2 - 0.035));

  const glowMesh = glowLayer(new THREE.PlaneGeometry(0.72, 0.66), '#ffe07a');
  put(glowMesh, 0, D + 0.357, z0, -Math.PI / 2, 0, 0);
  body.add(glowMesh);
  itemAnchor.position.set(0, 0.016, z0);
  basket.add(itemAnchor);
  return { glowMesh, basket };
}

// Burger Showdown drip shelf: width, depth and centre in the cabinet's frame
// (+z faces the aisle). Its far edge tucks under the dispensing head.
const SODA_SHELF = { w: .62, d: .74, x: -.16, z: .48 };
function buildSodaMachine({ body, deck: D, itemAnchor, fit, theme }) {
  const kit = kitModel('soda', body, D);
  if (kit) {
    if (theme?.mapKey === 'sd_burger') {
      // Showdown diner: a solid drip shelf that juts out over the aisle edge,
      // with nothing standing on it (no grate, no spare cup).
      const drop = [];
      kit.traverse(o => { if (/^soda_(Tray|Grate|Cup)/.test(o.name)) drop.push(o); });
      for (const o of drop) o.parent?.remove(o);
      body.add(put(slab(SODA_SHELF.w, SODA_SHELF.d, .05, .05, '#4d3f52', { bevel: .012 }), SODA_SHELF.x, D - .004, SODA_SHELF.z));
    }
    const glowMesh = glowLayer(new THREE.CylinderGeometry(0.016, 0.02, 0.48, 7), '#b5651d', false);
    put(glowMesh, 0.2, D + 0.32, 0.225);
    body.add(glowMesh);
    itemAnchor.position.set(0.2, D + 0.058, 0.25);
    body.add(itemAnchor);
    return { glowMesh };
  }
  const zb = -0.17;
  body.add(put(rbox(0.86, 0.14, 0.56, '#2b8a94', 0.05, 0.45, 2), 0, D + 0.055, zb));
  body.add(put(rbox(0.9, 0.075, 0.6, '#e2343c', 0.032, 0.4, 2), 0, D + 0.155, zb));
  body.add(put(rbox(0.76, 0.4, 0.48, '#514c5c', 0.05, 0.4, 2), 0, D + 0.385, zb));
  body.add(put(rbox(0.54, 0.3, 0.04, '#2b2733', 0.02, 0.35, 1), 0, D + 0.375, zb + 0.235));
  body.add(put(rbox(0.46, 0.05, 0.045, '#8ff0e4', 0.012, 0.3, 1), 0, D + 0.47, zb + 0.24));
  for (const x of [-0.31, 0.31]) body.add(put(rbox(0.05, 0.36, 0.05, '#e2343c', 0.02, 0.4, 1), x, D + 0.385, zb + 0.225));
  // Dispensing head overhanging the tray, then the rounded cream crown.
  body.add(put(rbox(0.9, 0.09, 0.66, '#e2343c', 0.035, 0.4, 2), 0, D + 0.625, zb + 0.05));
  body.add(put(rbox(0.7, 0.13, 0.4, '#fff6e6', 0.06, 0.4, 3), 0, D + 0.725, zb - 0.04));
  // Bottle-cap badge on the crown, facing the overhead camera.
  const badge = new THREE.Group();
  badge.add(puck(0.15, 0.016, '#e2343c', 0.35, 20));
  badge.add(put(puck(0.095, 0.01, '#fff6e6', 0.35, 18), 0, 0.013, 0));
  badge.add(put(puck(0.05, 0.01, '#e2343c', 0.35, 14), 0, 0.02, 0));
  badge.scale.set(0.8 / fit.sx, 1, 0.8 / fit.sz);
  body.add(put(badge, 0, D + 0.79, zb - 0.04));
  const taps = ['#ffd23a', '#fffaf2', '#3da9f5'];
  taps.forEach((color, i) => {
    const x = (i - 1) * 0.2;
    body.add(put(rbox(0.09, 0.075, 0.04, color, 0.014, 0.35, 1), x, D + 0.625, zb + 0.39));
    body.add(put(cyl(0.03, 0.022, 0.08, paint('#cfd8e0', 0.25, 0.3), 10), x, D + 0.545, zb + 0.36));
  });
  // Drip tray with a slotted grate.
  body.add(put(slab(0.64, 0.38, 0.045, 0.06, '#3b2f3f', { bevel: 0.012 }), 0, D - 0.008, 0.28));
  body.add(put(slab(0.54, 0.28, 0.008, 0.03, '#241c27', { bevel: 0 }), 0, D + 0.034, 0.28));
  for (let i = 0; i < 5; i++) body.add(put(box(0.5, 0.008, 0.022, '#7c6c82', 0.4), 0, D + 0.043, 0.18 + i * 0.05));
  const spare = createKitchenProp('paper_cup');
  // Keep the cup round inside the stretched cabinet.
  spare.scale.set(1.05 / fit.sx, 1.05 / fit.sy, 1.05 / fit.sz);
  body.add(put(spare, -0.2, D + 0.045, 0.26));

  const glowMesh = glowLayer(new THREE.CylinderGeometry(0.014, 0.018, 0.2, 7), '#b5651d', false);
  put(glowMesh, 0.17, D + 0.42, zb + 0.36);
  body.add(glowMesh);
  itemAnchor.position.set(0.17, D + 0.045, zb + 0.37);
  body.add(itemAnchor);
  return { glowMesh };
}

function buildTeaBrewer({ body, deck: D, itemAnchor, theme }) {
  const kettle = kitModel('kettle', body, D);
  if (kettle) {
    if (theme.mapKey==='sd_sushi') {
      // Widen the enamel belly and its fitted trim, not the burner footprint.
      for (const name of ['Body','Band','Lid']) {
        const part=findPilotPart(kettle,'kettle_'+name);
        if(part){part.scale.x*=1.13;part.scale.z*=1.13;}
      }
      tintPilotMaterials(kettle,{kettle:'#24cbd7','kettle-band':'#94e8e7','kettle-dark':'#247989'});
      // A taller pot, as tall as the reference's (the root and burner footprint stay put).
      kettle.scale.y*=1.18;
      // Bright cyan enamel, as in the reference: the same hue lit from within a little.
      kettle.traverse(part=>{
        if(!part.isMesh||!['kettle','kettle-dark'].includes(part.material.name))return;
        if(!brightEnamel.has(part.material)){const m=part.material.clone();m.emissive.set(part.material.color);m.emissiveIntensity=part.material.name==='kettle'?1.3:1.0;m.color.multiplyScalar(.15);m.toneMapped=false;brightEnamel.set(part.material,m);}
        part.material=brightEnamel.get(part.material);
      });
    }
    const spare = createKitchenProp('tea_cup');
    // Sushi Showdown: a bigger cup of green tea beside the pot.
    const bigCup = theme.mapKey === 'sd_sushi';
    spare.scale.setScalar(bigCup ? 1.12 : 0.72);
    body.add(put(spare, bigCup ? -0.4 : -0.35, D - 0.004, bigCup ? 0.4 : 0.36));
    const glowMesh = glowLayer(new THREE.CylinderGeometry(0.014, 0.018, 0.36, 7), '#9bd24a', false);
    put(glowMesh, 0, D + 0.27, 0.362);
    body.add(glowMesh);
    itemAnchor.position.set(0, D + 0.045, 0.372);
    body.add(itemAnchor);
    return { glowMesh };
  }
  const teal = '#19c3d3';
  const iron = '#2a2320';
  // Kettle and burner are modelled around their own centre and then enlarged together.
  const pot = new THREE.Group();
  pot.position.set(0, D, -0.1);
  pot.scale.setScalar(1.18);
  body.add(pot);
  pot.add(put(lathe([[0, 0], [0.27, 0], [0.3, 0.03], [0.3, 0.075], [0.26, 0.105], [0, 0.105]], '#2a2f36', 24, 0.5), 0, -0.012, 0));
  pot.add(put(torus(0.2, 0.032, paint('#b83a08', 0.7, 0, '#ff5600', 0.9), undefined, TAU, 24, 6), 0, 0.095, 0));
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.5;
    pot.add(put(rbox(0.16, 0.035, 0.045, '#14171c', 0.012, 0.5, 1), Math.cos(a) * 0.2, 0.118, Math.sin(a) * 0.2, 0, -a, 0));
  }
  pot.add(lathe([[0, 0.13], [0.15, 0.13], [0.25, 0.17], [0.292, 0.26], [0.28, 0.36], [0.2, 0.432], [0.125, 0.456], [0, 0.46]], teal, 26, 0.3));
  pot.add(lathe([[0.29, 0.235], [0.3, 0.245], [0.3, 0.3], [0.289, 0.31]], '#8ff0f2', 26, 0.3));
  pot.add(lathe([[0, 0.452], [0.13, 0.452], [0.137, 0.468], [0.095, 0.5], [0, 0.512]], '#0d8fa3', 22, 0.3));
  pot.add(put(ball(0.04, iron, 0.4, 10, 8), 0, 0.54, 0));
  // The bail handle arches from the spout side to the back so it reads side-on from the camera.
  pot.add(tube([[0, 0.4, -0.21], [0, 0.57, -0.225], [0, 0.68, 0], [0, 0.57, 0.225], [0, 0.4, 0.21]], 0.026, iron, 0.45, 18, 7));
  for (const z of [-0.21, 0.21]) pot.add(put(ball(0.038, iron, 0.4, 8, 6), 0, 0.4, z));
  // Spout over the cup stand on the aisle side.
  pot.add(tube([[0, 0.25, 0.24], [0, 0.31, 0.34], [0, 0.41, 0.4]], 0.044, teal, 0.3, 10, 8));
  pot.add(put(torus(0.044, 0.013, '#0d8fa3', 0.3, TAU, 12, 5), 0, 0.415, 0.403, 0.55, 0, 0));

  body.add(put(slab(0.4, 0.25, 0.036, 0.05, '#5a3a26', { bevel: 0.01, roughness: 0.7 }), 0, D - 0.008, 0.372));
  body.add(put(frame(0.4, 0.25, 0.014, 0.05, 0.022, '#7a5033', { bevel: 0.005, roughness: 0.7 }), 0, D + 0.024, 0.372));
  const spare = createKitchenProp('tea_cup');
  spare.scale.setScalar(0.72);
  body.add(put(spare, -0.35, D - 0.004, 0.36));

  const glowMesh = glowLayer(new THREE.CylinderGeometry(0.014, 0.018, 0.25, 7), '#9bd24a', false);
  put(glowMesh, 0, D + 0.365, 0.375);
  body.add(glowMesh);
  itemAnchor.position.set(0, D + 0.028, 0.372);
  body.add(itemAnchor);
  return { glowMesh };
}

function buildRiceCooker({ body, deck: D, itemAnchor, theme }) {
  const kit = kitModel('cooker', body, D);
  if (kit) {
    if (theme.mapKey==='sd_sushi') {
      // r25: as in the reference, a white rice top inside a heavy black rim over a slate-blue body.
      tintPilotMaterials(kit,{'pot-blue':theme.setting==='night_market'?COOKER_BODY_NIGHT:COOKER_BODY,'pot-band':'#15181f',steel:'#22262e',rice:COOKER_RICE});
      // The rice reads near-white in the reference under both lights: a cool self-light of its own.
      kit.traverse(o=>{if(o.isMesh&&o.material?.name==='rice'){o.material=cookerRice??=o.material.clone();cookerRice.emissive.set(COOKER_RICE_GLOW);cookerRice.emissiveIntensity=COOKER_RICE_GLOW_I;}});
    }
    // Hinged lid: SceneManager swings it shut while the rice cooks.
    const lid = kitPivot(kit, 'cooker_Lid'), riceDisplay = kitPivot(kit, 'cooker_Rice');
    lid.rotation.x = -0.96;
    lid.visible = false;
    bakeGroup(lid);
    const riceBake = bakeGroup(riceDisplay);
    // r26 Sushi: the rice is a post-grade set (SceneManager._setupPostGrade): lit, tone-mapped and opaque, with a
    // soft white self-light so it reads near-white in the reference under both lights without clipping.
    // r27/r28: its self-light follows the room's light level as min(k, 1)^RICE_GLOW_CURVE (SceneManager), so a darker time of day dims it
    // about as much as the lit rice around it, and it never rises above its full-light value.
    if (theme.mapKey === 'sd_sushi') for (const m of riceBake) { m.userData.postGrade = true; if (m.material.emissive) m.material.userData.glowCurve = RICE_GLOW_CURVE; }
    const glowMesh = glowLayer(new THREE.SphereGeometry(0.1, 12, 8), '#ffae1a', false);
    put(glowMesh, 0, D + 0.27, 0.5);
    body.add(glowMesh);
    itemAnchor.position.set(0, D + 0.47, 0);
    body.add(itemAnchor);
    return { glowMesh, lid, riceDisplay };
  }
  const navy = '#2a5aa6';
  const black = '#161922';
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + Math.PI / 2;
    body.add(put(cyl(0.06, 0.048, 0.09, black, 10, 0.5), Math.cos(a) * 0.27, D + 0.03, Math.sin(a) * 0.27));
  }
  body.add(put(lathe([[0, 0.05], [0.22, 0.05], [0.33, 0.09], [0.405, 0.18], [0.425, 0.28], [0.41, 0.37], [0.388, 0.42],
    [0.35, 0.42], [0.345, 0.36], [0.36, 0.24], [0.32, 0.13], [0, 0.11]], navy, 28, 0.38), 0, D, 0));
  body.add(put(lathe([[0.418, 0.2], [0.436, 0.212], [0.436, 0.31], [0.42, 0.322]], '#4c8ad6', 28, 0.34), 0, D, 0));
  body.add(put(torus(0.388, 0.06, black, 0.36, TAU, 28, 9), 0, D + 0.43, 0));
  for (const x of [-1, 1]) {
    body.add(put(rbox(0.1, 0.06, 0.2, black, 0.024, 0.45, 1), x * 0.45, D + 0.335, 0));
  }
  // Status button on a dark plate.
  body.add(put(rbox(0.19, 0.16, 0.05, black, 0.022, 0.45, 1), 0, D + 0.205, 0.412, -0.16, 0, 0));
  body.add(put(cyl(0.066, 0.066, 0.05, paint('#5bf06a', 0.3, 0, '#22d438', 1.2), 14), 0, D + 0.205, 0.449, Math.PI / 2 - 0.16, 0, 0));

  const riceDisplay = new THREE.Group();
  riceDisplay.add(createKitchenProp('rice_bed'));
  riceDisplay.position.set(0, D + 0.375, 0);
  riceDisplay.userData.keep = true;
  bakeGroup(riceDisplay);
  body.add(riceDisplay);

  // Hinged lid: SceneManager swings it shut while the rice cooks.
  const lid = new THREE.Group();
  lid.position.set(0, D + 0.45, -0.385);
  lid.add(put(lathe([[0, 0], [0.405, 0], [0.418, 0.03], [0.37, 0.085], [0.21, 0.128], [0, 0.138]], '#2f5f9a', 26, 0.36), 0, 0, 0.385));
  lid.add(put(torus(0.405, 0.022, black, 0.4, TAU, 26, 6), 0, 0.012, 0.385));
  lid.add(put(cyl(0.06, 0.075, 0.05, black, 12, 0.4), 0, 0.158, 0.385));
  lid.add(put(ball(0.022, '#aeb9c6', 0.3, 8, 6), 0.17, 0.11, 0.3));
  lid.rotation.x = -0.96;
  lid.visible = false;
  lid.userData.keep = true;
  bakeGroup(lid);
  body.add(lid);

  const glowMesh = glowLayer(new THREE.SphereGeometry(0.085, 12, 8), '#ffae1a', false);
  put(glowMesh, 0, D + 0.205, 0.452);
  body.add(glowMesh);
  itemAnchor.position.set(0, D + 0.375, 0);
  body.add(itemAnchor);
  return { glowMesh, lid, riceDisplay };
}

function buildChoppingBoard({ body, deck: D, itemAnchor, theme, yaw }) {
  const kit = kitModel('chop', body, D);
  if (kit) {
    // Keep the knife on the side nearest the cook.
    const side = yaw < 0 ? -1 : 1, knife = kitPivot(kit, 'chop_Knife');
    knife.position.x = side * 0.29;
    if (side < 0) knife.scale.x = -1;
    itemAnchor.position.set(-side * 0.1, D + 0.197, 0);
    body.add(itemAnchor);
    return { knife };
  }
  const sushi = theme.id === 'sushi_bar';
  const tones = sushi ? ['#e3b06b', '#d39a52', '#ebbd7c'] : ['#f0cb93', '#e2b574', '#efc486'];
  body.add(put(slab(0.99, 0.9, 0.05, 0.11, '#1d618f', { bevel: 0.014 }), 0, D - 0.014, 0));
  body.add(put(frame(0.99, 0.9, 0.034, 0.11, 0.045, '#4fa9dc', { bevel: 0.012 }), 0, D + 0.032, 0));
  for (const x of [-0.31, 0.31]) body.add(put(rbox(0.08, 0.04, 0.76, sushi ? '#6b3d1f' : '#a8743f', 0.012, 0.7, 1), x, D + 0.03, 0));
  // Three separate planks: different thickness and tone, with a real gap between them.
  const heights = [0.06, 0.07, 0.056];
  for (let i = 0; i < 3; i++) {
    body.add(put(rbox(0.84 - (i === 1 ? 0 : 0.03), heights[i], 0.232, tones[i], 0.024, 0.72, 2),
      i === 1 ? 0 : 0.01 * (i - 1), D + 0.05 + heights[i] / 2, (i - 1) * 0.25));
  }
  const top = D + 0.05 + 0.07;
  body.add(put(puck(0.036, 0.006, sushi ? '#5a3319' : '#9a6a38', 0.7, 12), -0.38, top - 0.004, 0));

  // Keep the knife on the side nearest the cook.
  const side = yaw < 0 ? -1 : 1;
  const knife = chefKnife();
  knife.scale.setScalar(1.12);
  if (side < 0) knife.scale.x = -1.12;
  knife.position.set(side * 0.29, top, 0.07);
  knife.userData.keep = true;
  body.add(knife);
  itemAnchor.position.set(-side * 0.1, top, 0);
  body.add(itemAnchor);
  return { knife };
}

function buildPrepBoard({ root, body, deck: D, theme, st, yaw, fit }) {
  const sushi = theme.id === 'sushi_bar';
  const withKnife = sushi && ['raw_salmon', 'raw_tuna'].includes(st.item);
  const side = yaw < 0 ? -1 : 1;
  const w = withKnife ? 0.72 : 0.84;
  const d = 0.84;
  const cx = withKnife ? -side * 0.06 : 0;
  const cz = st.label ? -0.05 : 0;
  const slot = sushi ? [] : [{ w: 0.26, d: 0.075, r: 0.036, x: 0, z: 0.275 }];
  const board = new THREE.Group();
  const tray = kitModel('board', board, D);
  if (tray) {
    // Sushi Showdown: flat, low lips on the prep boards.
    tray.scale.set(w / 0.86, theme.mapKey === 'sd_sushi' ? 0.55 : 1, d / 0.86);
  } else {
    board.add(put(slab(w, d, .038, .115, '#203b59', { bevel: .008, holes: slot }), 0, D-.006, 0));
    board.add(put(slab(w-.06, d-.06, .009, .095, '#487a9b', { bevel: .003, holes: slot }), 0, D+.027, 0));
    board.add(put(frame(w, d, .024, .115, .028, '#183759', { bevel: .008 }), 0, D+.032, 0));
  }
  board.position.set(cx, 0, cz);
  body.add(board);

  // Burger Showdown: the patty source shows one flat pink patty lying low in
  // its tray, not a stack with paper.
  const flatPatty = theme.mapKey === 'sd_burger' && st.item === 'raw_patty';
  const display = flatPatty ? new THREE.Group() : createIngredientDisplay(st.item, theme.id);
  if (flatPatty) display.add(put(puck(0.3, 0.026, '#ff7f93', 0.6, 40, 0.45), 0, 0, 0.07));
  display.position.set(cx, D + .035, cz + (sushi ? 0 : -0.07));
  if (tray) display.scale.setScalar(sushi?1.14:1.04);
  // r25 Sushi: the nori sheets read charcoal, not dark green (own material copies; the shared food materials stay).
  if (theme.mapKey === 'sd_sushi' && st.item === 'nori') {
    const tones = theme.setting === 'night_market' ? NORI_NIGHT : NORI_DAY;
    // the three stacked sheets and the pressed weave lines, darkest to lightest
    const map = { '17301f': tones[0], '1f4630': tones[1], '2b5a3c': tones[2], '3f7450': tones[3] };
    display.traverse(o => { const to = o.isMesh && map[o.material?.color?.getHexString()]; if (to) { o.material = o.material.clone(); o.material.color.set(to); } });
  }
  if (theme.mapKey === 'sd_sushi' && theme.setting !== 'night_market' && st.item === 'raw_salmon') {
    liftSaturated(display, SALMON_DAY_GAIN);
    // r28: a matte cut (roughness >= .65): the sheen lifted the flesh's blue toward the white fat.
    display.traverse(o => { if (o.isMesh && o.material?.roughness !== undefined) { o.material = o.material.clone(); o.material.roughness = Math.max(.65, o.material.roughness); } });
  }
  // r27 Burger: the bun-station tray's crust (own material copy; the crumb and the shared bun material stay) takes the
  // reference's rosier colour (one shared world box, card 1 target).
  if (theme.mapKey === 'sd_burger' && st.item === 'bun') display.traverse(o => { if (o.isMesh && o.material?.color?.getHexString() === 'dd8f37') { o.material = o.material.clone(); o.material.color.multiply(BUN_TRAY_GAIN); } });
  body.add(display);

  if (withKnife && theme.mapKey === 'sd_sushi') body.add(paleKnife(side, D, cz, theme.setting === 'night_market'));
  else if (withKnife) {
    const knife = cloneKitModel('knife') ?? chefKnife();
    knife.scale.setScalar(1.05);
    if (side < 0) knife.scale.x = -1.05;
    knife.position.set(side * 0.39, D + 0.004, cz + 0.08);
    // Mirrored for the right-hand rail, so it is merged on its own rather than with the board.
    knife.userData.keep = true;
    bakeGroup(knife);
    body.add(knife);
  }

  if (st.label) {
    const tex = makeCrateLabelTexture(st.label, theme.accent,true);
    const imprint = new THREE.Mesh(
      new THREE.PlaneGeometry(.52, .164),
      new THREE.MeshBasicMaterial({ map: tex,alphaTest:.4 })
    );
    // Keep the station name at the near edge with no separate signboard.
    imprint.position.set(cx*fit.sx,D+.048,(cz+.42)*fit.sz+.057);
    imprint.rotation.x=-.75;
    root.add(imprint);
  }
  return {};
}

function buildTrash({ body, deck: D, theme }) {
  const sushi = theme.id === 'sushi_bar';
  const shell = sushi ? '#1fb3a6' : '#17935d';
  const light = shadeColor(shell, 0.1);
  const kit = kitModel('bin', body, D);
  if (kit) {
    const dayTeal = theme.mapKey === 'sd_sushi' && theme.setting !== 'night_market' ? s => '#' + new THREE.Color(s).multiply(BIN_TEAL_DAY_GAIN).getHexString() : s => s;
    tintPilotMaterials(kit, { bin: dayTeal(shell), 'bin-light': dayTeal(shadeColor(shell, 0.14)) });
    const measured = theme.mapKey==='sd_burger'||theme.mapKey==='sd_sushi';
    if (measured) {
      const pocket=findPilotPart(kit,'bin_Pocket');
      if(pocket){pocket.scale.y*=1.28;pocket.position.y-=.04;pocket.position.z+=.035;}
      const rim=findPilotPart(kit,'bin_Rim');
      if(rim)rim.scale.y*=theme.mapKey==='sd_burger'?BIN_RIM_Y:1.11;
      // Sushi: a slimmer bin, so the pocket below steps out from it.
      if(theme.mapKey==='sd_sushi'){kit.scale.x*=.86;if(pocket)pocket.scale.x/=.86;}
    }
    const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({
      map: getRecycleTexture(), transparent: true, depthWrite: false }));
    put(icon, 0, D + 0.193, 0.418, -Math.PI / 2 + 0.62, 0, 0);
    // Measured Showdown rooms: a larger white emblem standing on the face of the
    // enlarged pocket (the pocket otherwise hides the stock one).
    if (measured) { icon.material.map = getRecycleTexture(true); icon.material.toneMapped = false; icon.scale.setScalar(sushi ? 1.95 : 1.7); icon.position.set(0, D + (sushi ? 0.25 : 0.17), sushi ? 0.47 : 0.56); icon.rotation.set(sushi ? -0.95 : -0.5, 0, 0); icon.renderOrder = 3; }
    // r26 Burger: the emblem is a depth-tested decal on the bin's own face. The front plate is re-seated for it so its
    // face runs from just in front of the rim's front band down onto the pocket's top front edge (it was mostly
    // buried in the enlarged pocket); the emblem lies on that face, 0.005 out along its normal with a polygon offset,
    // inside the face's outline, and draws before the chefs' glass domes. People in front of the bin hide it.
    if (measured && !sushi) {
      const plate = findPilotPart(kit, 'bin_Plate');
      if (plate) {
        const [top, front] = BIN_FACE, dy = top[0] - front[0], dz = front[1] - top[1], len = Math.hypot(dy, dz), tilt = Math.atan2(dy, dz);
        const n = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)), mid = new THREE.Vector3(0, (top[0] + front[0]) / 2, (top[1] + front[1]) / 2);
        plate.rotation.set(tilt, 0, 0); plate.scale.z = len / .32; plate.position.copy(mid).addScaledVector(n, -.025);
        // r28: a lit decal (it was unlit white): it takes the room's light and its time of day like the bin it sits on,
        // so the phone reference's afternoon round reads it cream (max lum ~190) while the desktop round 1 reads white.
        icon.material.dispose(); icon.material = new THREE.MeshLambertMaterial({ map: getRecycleTexture('plate'), color: BIN_EMBLEM_LIT, transparent: true });
        icon.material.depthTest = true; icon.material.depthWrite = false;
        icon.material.polygonOffset = true; icon.material.polygonOffsetFactor = -1; icon.material.polygonOffsetUnits = -1;
        icon.geometry.dispose(); icon.geometry = new THREE.PlaneGeometry(BIN_EMBLEM.w, len * BIN_EMBLEM.h);
        icon.position.copy(mid).addScaledVector(n, .005).add(new THREE.Vector3(0, dy, -dz).multiplyScalar(BIN_EMBLEM.up)); icon.rotation.set(tilt - Math.PI / 2, 0, 0); icon.scale.setScalar(1);
        icon.renderOrder = 2; icon.userData.noBake = true;
        kit.add(icon);
      }
    }
    if (!icon.parent) body.add(icon);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.12), new THREE.MeshBasicMaterial({
      map: makeCrateLabelTexture('TRASH', sushi ? '#147c6c' : '#0f766e') }));
    put(tag, 0, D + 0.372, -0.35, -Math.PI / 2 + 0.06, 0, 0);
    body.add(tag);
    return {};
  }
  const zb = -0.08;
  body.add(put(rbox(0.86, 0.62, 0.76, shell, 0.09, 0.45, 3), 0, D - 0.02, zb));
  body.add(put(frame(0.92, 0.82, 0.075, 0.13, 0.12, light, { bevel: 0.022 }), 0, D + 0.26, zb));
  body.add(put(slab(0.7, 0.6, 0.012, 0.05, '#14262e', { bevel: 0 }), 0, D + 0.284, zb));
  // Front pocket carrying the recycling plate.
  body.add(put(rbox(0.56, 0.42, 0.22, shadeColor(shell, -0.04), 0.07, 0.45, 2), 0, D - 0.13, 0.385));
  const plate = rbox(0.5, 0.036, 0.3, light, 0.016, 0.45, 1);
  body.add(put(plate, 0, D + 0.17, 0.395, 0.62, 0, 0));
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.27), new THREE.MeshBasicMaterial({
    map: getRecycleTexture(), transparent: true, depthWrite: false }));
  put(icon, 0, D + 0.191, 0.41, -Math.PI / 2 + 0.62, 0, 0);
  body.add(icon);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.12), new THREE.MeshBasicMaterial({
    map: makeCrateLabelTexture('TRASH', sushi ? '#147c6c' : '#0f766e') }));
  put(tag, 0, D + 0.341, zb - 0.345, -Math.PI / 2 + 0.06, 0, 0);
  body.add(tag);
  return {};
}

function buildServeWindow({ body, deck: D, itemAnchor, theme, reserve=false }) {
  if(!reserve && (theme.mapKey==='sd_burger' || theme.mapKey==='sd_sushi')){
    // One continuous service sill; the four logical slots have no appliance.
    itemAnchor.position.set(0,D+.035,0);body.add(itemAnchor);return {};
  }
  const border = theme.id === 'sushi_bar' ? '#d94c39' : '#ffc928';
  const kit = kitModel('pad', body, D);
  if (kit) {
    tintPilotMaterials(kit, { 'pad-rim': border });
    if(reserve){
      // A reserve tray, not a service bell. Remove its hardware before baking.
      for (const name of ['pad_BellTip','pad_BellBase','pad_Bell']) {
        const bell=kit.getObjectByName(name);
        bell?.parent?.remove(bell);
      }
      const plate=kit.getObjectByName('pad_Plate');
      if(plate){plate.scale.x*=1.09;plate.scale.z*=1.09;}
      // Sushi's two reserve trays sit in neighbouring cells along the side
      // counter (the station's local x once it turns to the aisle): narrower
      // trays leave a strip of counter between the rims, as two separate trays.
      const apart=theme.mapKey==='sd_sushi'?.64:1;
      kit.scale.x*=apart;
      body.add(put(frame(.735*apart,.735,.012,.066,.015,'#efe1c9',{bevel:.003}),0,D+.102,0));
    }
    itemAnchor.position.set(0, D + 0.1, 0);
    body.add(itemAnchor);
    return {};
  }
  body.add(put(slab(0.84, 0.84, 0.064, 0.15, border, { bevel: 0.018 }), 0, D - 0.014, 0));
  body.add(put(slab(0.69, 0.69, 0.024, 0.11, '#fffaf0', { bevel: 0.008, roughness: 0.3 }), 0, D + 0.044, 0));
  // Service bell on the corner of the pad.
  body.add(put(puck(0.075, 0.022, '#3a2f2a', 0.5, 14), 0.335, D + 0.05, 0.335));
  body.add(put(lathe([[0, 0], [0.066, 0], [0.066, 0.012], [0.058, 0.04], [0.036, 0.062], [0, 0.07]], paint('#ffcf3f', 0.25, 0.55), 14), 0.335, D + 0.07, 0.335));
  body.add(put(ball(0.016, '#3a2f2a', 0.4, 8, 6), 0.335, D + 0.146, 0.335));
  itemAnchor.position.set(0, D + 0.068, 0);
  body.add(itemAnchor);
  return {};
}

function buildExtinguisherStand({ body, deck: D }) {
  body.add(put(slab(0.64, 0.64, 0.055, 0.14, '#2a2f36', { bevel: 0.014 }), 0, D - 0.014, 0));
  body.add(put(frame(0.64, 0.64, 0.012, 0.14, 0.05, '#ffc928', { bevel: 0.004 }), 0, D + 0.036, 0));
  body.add(put(torus(0.175, 0.032, '#e2343c', 0.4, TAU, 20, 6), 0, D + 0.045, 0));
  body.add(put(rbox(0.07, 0.42, 0.06, '#e2343c', 0.02, 0.4, 1), 0, D + 0.24, -0.2));
  body.add(put(torus(0.14, 0.02, '#2a2f36', 0.4, Math.PI, 14, 5), 0, D + 0.36, -0.03, 0, Math.PI, 0));
  const tank = createFoodParts('extinguisher');
  tank.scale.setScalar(1.3);
  body.add(put(tank, 0, D + 0.04, 0));
  return {};
}

const REBUILT = {
  grill: buildGrill,
  fryer: buildFryer,
  soda_machine: buildSodaMachine,
  tea_brewer: buildTeaBrewer,
  rice_cooker: buildRiceCooker,
  chopping_board: buildChoppingBoard,
  crate: buildPrepBoard,
  trash: buildTrash,
  serve_window: buildServeWindow,
  extinguisher_stand: buildExtinguisherStand,
};
// These keep one fixed pose: boards and bins face the camera like the pads do.
const FIXED_FACING = new Set(['chopping_board', 'crate', 'trash', 'serve_window', 'extinguisher_stand']);

// The direct-transform boards carry a permanent ingredient, never a chopping knife animation.
const BOARD_CONTENTS = {
  patty_source: 'raw_patty', bun_station: 'bun', salad_station: 'lettuce', salad_transform: 'lettuce',
  salmon_board: 'raw_salmon', nori_board: 'nori', omelette_board: 'omelette_rice',
};
const SHOWDOWN_FIT = {
  gen_soda:'soda_machine', soda_dispenser:'soda_machine', tea_pot:'tea_brewer',
  ...Object.fromEntries(Object.keys(BOARD_CONTENTS).map(k=>[k,'crate'])),
};
const MACHINE_DRINK = {gen_milkshake:'milkshake',gen_rootbeer:'root_beer',gen_coffee:'coffee',
  gen_drink:'soft_drink',gen_aguafresca:'agua_fresca',waffle_iron:'plain_waffle',choc_heater:'hot_chocolate'};
function showdownBuilder(args) {
  const { body,deck:D,itemAnchor,st,theme } = args, t=st.type;
  if (BOARD_CONTENTS[t]) {
    if(t!=='omelette_board')return buildPrepBoard({...args,st:{...st,item:BOARD_CONTENTS[t],label:null}});
    const omTray=kitModel('board',body,D);
    if(!omTray)body.add(put(slab(.82,.80,.04,.07,'#35678c'),0,D,0));
    else if(theme.mapKey==='sd_sushi')omTray.scale.y*=.55;
    const rolled=createFoodParts('omelette_block',theme.id);rolled.scale.setScalar(1.80);
    if(theme.mapKey==='sd_sushi'&&theme.setting!=='night_market')liftSaturated(rolled,TAMAGO_DAY_GAIN);
    body.add(put(rolled,0,D+(theme.mapKey==='sd_sushi'?.04:.055),0));
    if(theme.mapKey==='sd_sushi'){
      // A knife lies beside the omelette, as on the salmon board.
      body.add(paleKnife(args.yaw<0?-1:1,D,0,theme.setting==='night_market'));
    }
    return {};
  }
  if(t==='gen_soda'||t==='soda_dispenser')return buildSodaMachine(args);
  if(t==='tea_pot')return buildTeaBrewer(args);
  if(MACHINE_DRINK[t]) {
    const machine=kitModel(t,body,D);
    if(!machine) {
      // Offline GLB fallback: a matching sample of the station's output on a drip stand.
      body.add(put(rbox(.78,.13,.64,'#3a5354',.06),0,D+.07,0));
      const sample=createFoodParts(MACHINE_DRINK[t],theme.id);
      sample.scale.setScalar(1.55);body.add(put(sample,0,D+.14,-.10));
    }
    const iron=t==='waffle_iron';
    itemAnchor.position.set(0,D+(iron?.278:.184),iron?.02:.39);
    body.add(itemAnchor);
    const glowMesh=iron?glowLayer(new THREE.PlaneGeometry(.59,.44),'#ffa14b'):
      glowLayer(new THREE.CylinderGeometry(.018,.021,.16,8),'#edbd7a',false);
    put(glowMesh,0,D+(iron?.274:.30),iron?.014:.31,iron?-Math.PI/2:0);body.add(glowMesh);return {glowMesh};
  }
  if(t==='hotplate'){
    if(theme.mapKey==='sd_burger'||theme.mapKey==='sd_sushi'){
      return buildServeWindow({body,deck:D,itemAnchor,theme,reserve:true});
    }
    body.add(put(rbox(.82,.078,.69,'#415559',.038),0,D+.042,0),
      put(cyl(.27,.29,.04,'#283436',24),0,D+.096,0));
    for(const r of [.12,.19,.248])body.add(put(torus(r,.011,'#bf8456',.38),0,D+.12,0));
    body.add(put(ball(.027,'#b2d684'),.33,D+.087,.19));
    itemAnchor.position.set(0,D+.132,0);body.add(itemAnchor);return {};
  }
  // Mise-en-place trays in the lodge: a spiral of cream and candy shaker,
  // a maple carafe with handle, or an open crock heaped with marshmallows.
  body.add(put(slab(.81,.70,.062,.075,'#74513b'),0,D,0),put(slab(.76,.65,.026,.055,'#c79867'),0,D+.058,0));
  const y=D+.086;
  if(t==='syrup_station'){
    const carafe=lathe([[0,0],[.14,0],[.164,.05],[.18,.22],[.145,.31],[.09,.34],[.084,.41],[.095,.43],[0,.43]],'#a66033',22,.27);
    body.add(put(carafe,-.04,y,0),put(cyl(.107,.092,.055,'#c29b60'),-.04,y+.455,0),
      put(torus(.116,.031,'#895d3f'),.126,y+.24,0,Math.PI/2),
      put(rbox(.20,.12,.027,'#f1d097',.012),-.04,y+.22,.157));
  }else if(t==='marshmallow_station'){
    body.add(put(lathe([[0,0],[.195,0],[.245,.04],[.25,.19],[.265,.20],[.25,.22],[.226,.21],[.222,.17]],'#759a8d'),0,y,0));
    for(let i=0;i<10;i++){
      const r=i<7?.151:.068,a=i*2.56;
      body.add(put(rbox(.118,.108,.116,i%3?'#fff3df':'#f6d6c7',.035),
        Math.cos(a)*r,y+(i<7?.215:.299),Math.sin(a)*r,.15*i,.42*i));
    }
  }else{
    body.add(put(lathe([[0,0],[.13,0],[.172,.14],[.15,.16],[0,.16]],'#d08879'),-.16,y,.02));
    for(const [i,r] of [.15,.121,.084,.044].entries())body.add(put(ball(r,'#fff4df'),-.16+i*.009,y+.159+i*.054,.02));
    body.add(put(cyl(.102,.094,.27,'#edc395',18),.177,y+.14,0),put(cyl(.109,.110,.056,'#92acaa'),.177,y+.30,0));
    for(let i=0;i<12;i++){
      const a=i*2.399;body.add(put(rbox(.018,.044,.013,['#e75f78','#6b8cb0','#8cae66'][i%3],.006),
        .177+.10*Math.sin(a),y+.057+.061*(i%3),.105*Math.cos(a),0,a,.5));
    }
  }
  return {};
}

// How much each model is enlarged. s: [along the counter, height, depth].
// front: how far the unscaled model reaches toward the aisle; edge: where that
// side may end up (0.5 is the tile edge, so 0.58 leans 8 cm over the aisle).
// food: size of an item resting on the station.
// Service kitchens have a wide deck behind every station, so the appliances
// grow outward across it and may spill over the empty counter on either side.
const SERVICE_FIT = {
  grill: { s: [1.12, 1.15, 1.62], front: 0.475, edge: 0.54, food: 1.35 },
  fryer: { s: [1.2, 1.18, 1.5], front: 0.494, edge: 0.58, food: 1.3 },
  soda_machine: { s: [1.1, 1.1, 1.45], front: 0.47, edge: 0.52, food: 1.15 },
  rice_cooker: { s: [1.5, 1.5, 1.5], front: 0.432, edge: 0.55, food: 1.5 },
  tea_brewer: { s: [1.3, 1.3, 1.3], front: 0.497, edge: 0.58, food: 1.3 },
  crate: { s: [1.3, 1.25, 1.3] },
  chopping_board: { s: [1.2, 1.2, 1.24], food: 1.25 },
  trash: { s: [1.14, 1.14, 1.14] },
  serve_window: { s: [1.14, 1, 1.14], food: 1.12 },
  extinguisher_stand: { s: [1.45, 1.45, 1.45] },
};
// The Blender kit models are built chunkier, so they need less stretching.
const KIT_SERVICE_FIT = {
  ...SERVICE_FIT,
  grill: { s: [1.08, 1.25, 1.45], front: 0.47, edge: 0.54, food: 1.18 },
  fryer: { s: [1.12, 1.25, 1.35], front: 0.44, edge: 0.56, food: 1.3 },
  soda_machine: { s: [1.1, 1.15, 1.3], front: 0.5, edge: 0.52, food: 1.15 },
  rice_cooker: { s: [1.38, 1.38, 1.38], front: 0.47, edge: 0.55, food: 1.5 },
  tea_brewer: { s: [1.3, 1.3, 1.3], front: 0.497, edge: 0.58, food: 1.3 },
  serve_window: { s: [1.14, 1.25, 1.14], food: 1.12 },
};
// Everywhere else a station has only its own tile.
const TILE_FIT = {
  grill: { s: [1.04, 1.08, 1.04], food: 1.1 },
  fryer: { s: [1.02, 1.05, 1.02], food: 1.05 },
  soda_machine: { s: [1.04, 1.04, 1.04] },
  rice_cooker: { s: [1.12, 1.12, 1.12], food: 1.12 },
  tea_brewer: { s: [1, 1, 1] },
  crate: { s: [1.14, 1.14, 1.14] },
  chopping_board: { s: [1.08, 1.08, 1.08], food: 1.08 },
  trash: { s: [1, 1, 1] },
  serve_window: { s: [1.12, 1, 1.12], food: 1.1 },
  extinguisher_stand: { s: [1.3, 1.3, 1.3] },
};

export function createStationObject(st, restaurantTheme) {
  const root = new THREE.Group();
  const support = (restaurantTheme.mapKey==='sd_burger'||restaurantTheme.mapKey==='sd_sushi') && st.supportXYZ;
  root.position.set(support ? support[0] : st.x+.5, 0, support ? support[2] : st.y+.5);
  root.userData = { stationId: st.id, stationType: st.type };
  if (support) root.userData.measuredSupport = support;

  // === VERSUS DIVIDER ===
  if (st.type === 'divider') {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.95, 0.98),
      makeStd('#353945', 0.45, 0.25)
    );
    post.position.y = 0.475;
    post.castShadow = true;
    post.receiveShadow = true;
    root.add(post);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.14, 0.99),
      makeStd(st.y % 2 === 0 ? '#ffd147' : '#ffffff', 0.35, 0.1)
    );
    stripe.position.y = 0.96;
    root.add(stripe);
    bakeGroup(root, { castShadow: STATION_SHADOWS, receiveShadow: false });
    return { root, itemAnchor: null, knife: null, glowMesh: null, fireGroup: null };
  }

  // === DECORATIVE MAP PILLAR / PLANTER OBSTACLE ===
  if (st.type === 'pillar') {
    const style = st.style || 'stone';
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.72, 0.86),
      makeStd(
        style === 'bamboo' ? '#3d5a45'
          : style === 'terracotta' ? '#c85a32'
          : style === 'marble' ? '#e6ece8'
          : style === 'diner' ? '#c83b32'
          : style === 'lantern' ? '#8d2b24'
          : style === 'pastel' ? '#e0679b'
          : style === 'barrel' ? '#6b3221'
          : style === 'gelato' ? '#0097a7'
          : '#7d4130',
        0.55,
        0.08
      )
    );
    plinth.position.y = 0.36;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.10, 0.94),
      makeStd(restaurantTheme.counterTop, 0.35, 0.1)
    );
    cap.position.y = 0.77;
    cap.castShadow = true;
    root.add(cap);

    if (style === 'bamboo') {
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.20, 0.18, 0.36, 8),
        makeStd('#fff3d4', 0.3, 0.05, '#8c5a18')
      );
      lantern.position.y = 1.04;
      lantern.castShadow = true;
      root.add(lantern);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.18, 4),
        makeStd('#264653', 0.5)
      );
      roof.position.y = 1.30;
      roof.rotation.y = Math.PI / 4;
      root.add(roof);
    } else if (style === 'lantern') {
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        makeStd('#e53935', 0.35, 0.05, '#7a1210')
      );
      globe.scale.set(1, 1.25, 1);
      globe.position.y = 1.12;
      globe.castShadow = true;
      root.add(globe);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 10), makeStd('#ffd147', 0.3, 0.4));
      capTop.position.y = 1.42;
      root.add(capTop);
    } else if (style === 'terracotta') {
      const cactus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.52, 10),
        makeStd('#43a047', 0.7)
      );
      cactus.position.y = 1.08;
      cactus.castShadow = true;
      root.add(cactus);
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 0.24, 8),
        makeStd('#4caf50', 0.7)
      );
      arm.position.set(0.18, 1.12, 0);
      arm.rotation.z = -0.5;
      root.add(arm);
    } else if (style === 'barrel') {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.26, 0.48, 12),
        makeStd('#8d4925', 0.72)
      );
      barrel.position.y = 1.06;
      barrel.castShadow = true;
      root.add(barrel);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.06, 12), makeStd('#37474f', 0.35, 0.65));
      band.position.y = 1.06;
      root.add(band);
    } else if (style === 'pastel' || style === 'gelato') {
      const swirl = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.44, 12),
        makeStd(style === 'pastel' ? '#f48fb1' : '#80deea', 0.35)
      );
      swirl.position.y = 1.04;
      swirl.castShadow = true;
      root.add(swirl);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), makeStd('#e53935', 0.3));
      cherry.position.y = 1.30;
      root.add(cherry);
    } else {
      const shrub = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.30, 0),
        makeStd(style === 'marble' ? '#4db6ac' : '#52b755', 0.65)
      );
      shrub.position.y = 1.06;
      shrub.castShadow = true;
      root.add(shrub);
    }
    bakeGroup(root, { castShadow: STATION_SHADOWS, receiveShadow: false });
    return { root, itemAnchor: null, knife: null, glowMesh: null, fireGroup: null };
  }

  root.add(counterPickVolume());

  const itemAnchor = new THREE.Group();
  itemAnchor.position.set(0, 0.88, 0);
  itemAnchor.userData.keep = true;
  root.add(itemAnchor);

  let knife = null;
  let glowMesh = null;
  let basket = null;
  let lid = null;
  let riceDisplay = null;

  // === STATION-SPECIFIC 3D CRAFT ===
  const sd = restaurantTheme.mapKey && (SHOWDOWN_FIT[st.type] || MACHINE_DRINK[st.type] ||
    ['hotplate','topping_station','syrup_station','marshmallow_station'].includes(st.type));
  const build = sd ? showdownBuilder : REBUILT[st.type];
  if (build) {
    const sushiStall = restaurantTheme.id === 'sushi_bar' && restaurantTheme.compactService;
    // The station course of the sushi plank deck stands proud of the plain worktop.
    const deck = sushiStall && !support ? 0.94 : 0.892;
    const service = Boolean(restaurantTheme.compactService);
    const kitReady = Boolean(cloneKitModel('pad'));
    const { s: [sx, sy, sz], front = 0.5, edge = 0.5, food = 1 } =
      (service ? (kitReady ? KIT_SERVICE_FIT : SERVICE_FIT) : TILE_FIT)[SHOWDOWN_FIT[st.type] || st.type]
      ?? {s:[1.30,1.26,1.29],front:.39,edge:.49,food:1.08};
    const yaw = aisleYaw(st, restaurantTheme);
    const body = new THREE.Group();
    if (support) {
      // The bin opens to the aisle, with its recycling badge on the outer face.
      body.rotation.y = yaw + (st.type==='trash' ? Math.PI : 0);
    } else if (st.type === 'rice_cooker') {
      // A round pot only needs a quarter turn to show its button to the cook and the camera.
      body.rotation.y = Math.abs(yaw) === Math.PI ? 0 : yaw / 2;
    } else if (sd && (MACHINE_DRINK[st.type] || /^(topping|syrup|marshmallow)_station$/.test(st.type))) {
      // Pitch the working face toward both the aisle and the camera. In strict
      // profile the espresso gauge, urn taps and the iron's two grids disappear.
      body.rotation.y = Math.abs(yaw) === Math.PI ? 0 : yaw * .53;
    } else if (!FIXED_FACING.has(SHOWDOWN_FIT[st.type] || st.type)) {
      body.rotation.y = yaw;
    }
    // Grow from the deck up, then slide the enlarged model away from the cooks
    // so its working face stays at the aisle edge.
    const slide = !support && service && !FIXED_FACING.has(SHOWDOWN_FIT[st.type] || st.type) ? edge - front * sz : 0;
    body.scale.set(sx, sy, sz);
    body.position.set(Math.sin(yaw) * slide, deck * (1 - sy), Math.cos(yaw) * slide);
    root.add(body);
    ({ knife = null, glowMesh = null, basket = null, lid = null, riceDisplay = null } =
      build({ root, body, deck, itemAnchor, theme: restaurantTheme, st, yaw, fit: { sx, sy, sz } }));
    // Whatever rests on the station keeps its own proportions.
    if (itemAnchor.parent !== root) itemAnchor.scale.set(food / sx, food / sy, food / sz);
    if (service && kitReady && !(support && st.type==='serve_window')) {
      // Soft shadow where the appliance meets the worktop.
      const contact = blobShadow(1.02 * sx + .26, 1.02 * sz + .26, .5, '#1b1020');
      contact.position.set(body.position.x, deck + .012, body.position.z);
      root.add(contact);
    }
    if (basket) bakeGroup(basket);
  } else if (st.type === 'waffle_iron') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.12, 16), makeStd('#c93855', 0.3, 0.35));
    base.position.y = 0.94;
    base.castShadow = true;
    root.add(base);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 16), makeStd('#2c3038', 0.5, 0.6));
    plate.position.y = 1.01;
    root.add(plate);

    glowMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.31, 16),
      new THREE.MeshBasicMaterial({ color: 0xff9800, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 1.035;
    root.add(glowMesh);
    itemAnchor.position.y = 1.04;
  } else if (st.type === 'pizza_oven') {
    // Terracotta domed brick oven!
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeStd('#b54b32', 0.78, 0.04)
    );
    dome.position.y = 0.88;
    dome.castShadow = true;
    root.add(dome);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.22), makeStd('#241816', 0.9));
    arch.position.set(0, 1.01, 0.30);
    root.add(arch);

    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.25 })
    );
    glowMesh.position.set(0, 0.99, 0.39);
    root.add(glowMesh);
    itemAnchor.position.y = 1.32;
  } else if (st.type === 'soup_pot') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.34, 16), makeStd('#b87333', 0.32, 0.55));
    pot.position.y = 1.05;
    pot.castShadow = true;
    root.add(pot);
    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.04, 14),
      makeStd('#f5b82e', 0.25, 0.1, '#7a4b00')
    );
    glowMesh.position.y = 1.22;
    root.add(glowMesh);
    itemAnchor.position.y = 1.26;
  } else if (st.type === 'pastry_oven') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.78), makeStd('#f48fb1', 0.35, 0.18));
    box.position.y = 1.14;
    box.castShadow = true;
    root.add(box);
    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.26, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0.3 })
    );
    glowMesh.position.set(0, 1.12, 0.38);
    root.add(glowMesh);
    itemAnchor.position.y = 1.42;
  } else if (st.type === 'smoker_grill') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 14), makeStd('#26292e', 0.45, 0.65));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.y = 1.10;
    barrel.castShadow = true;
    root.add(barrel);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), makeStd('#37474f', 0.35, 0.7));
    stack.position.set(0.28, 1.40, -0.14);
    root.add(stack);
    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.10, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff5722, transparent: true, opacity: 0.2 })
    );
    glowMesh.position.set(0, 1.06, 0.31);
    root.add(glowMesh);
    itemAnchor.position.y = 1.44;
  } else if (st.type === 'bamboo_steamer') {
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.18, 16), makeStd('#d8a86b', 0.75, 0.04));
    tier1.position.y = 0.97;
    tier1.castShadow = true;
    root.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.18, 16), makeStd('#e2b87e', 0.75, 0.04));
    tier2.position.y = 1.16;
    tier2.castShadow = true;
    root.add(tier2);
    glowMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 1.26;
    root.add(glowMesh);
    itemAnchor.position.y = 1.28;
  } else if (st.type === 'gelato_churner') {
    const tub = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.72), makeStd('#e0f7fa', 0.22, 0.35));
    tub.position.y = 1.05;
    tub.castShadow = true;
    root.add(tub);
    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.05, 14),
      new THREE.MeshBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.45 })
    );
    glowMesh.position.y = 1.24;
    root.add(glowMesh);
    itemAnchor.position.y = 1.27;
  } else if (
    st.type === 'espresso_machine' ||
    st.type === 'italian_soda_tap' ||
    st.type === 'agua_fresca_tap' ||
    st.type === 'ramune_tap' ||
    st.type === 'boba_bar' ||
    st.type === 'lemonade_tap' ||
    st.type === 'jasmine_brewer' ||
    st.type === 'shake_blender'
  ) {
    const bodyCol = st.type === 'espresso_machine' ? '#c97b3e'
      : st.type === 'italian_soda_tap' ? '#f06a38'
      : st.type === 'agua_fresca_tap' ? '#43a047'
      : st.type === 'ramune_tap' ? '#0288d1'
      : st.type === 'boba_bar' ? '#8d5a34'
      : st.type === 'lemonade_tap' ? '#eab308'
      : st.type === 'jasmine_brewer' ? '#a62626'
      : st.type === 'shake_blender' ? '#ec407a'
      : '#d93832';
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.44), makeStd(bodyCol, 0.3, 0.35));
    machine.position.set(0, 1.16, -0.14);
    machine.castShadow = true;
    root.add(machine);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 10), makeStd('#cfd8dc', 0.2, 0.8));
    nozzle.position.set(0, 1.24, 0.12);
    root.add(nozzle);

    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: '#7ee0ff', transparent: true, opacity: 0.0 })
    );
    glowMesh.position.set(0, 1.08, 0.12);
    root.add(glowMesh);

    const drinkLabel = makeCrateLabelTexture(st.label || 'DRINK', bodyCol);
    const drinkPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.22),
      new THREE.MeshBasicMaterial({ map: drinkLabel })
    );
    drinkPlaque.position.set(0, 1.38, 0.12);
    drinkPlaque.rotation.x = -0.3;
    root.add(drinkPlaque);

    itemAnchor.position.set(0, 0.89, 0.16);
  }

  // Animated 3D Fire Flames (hidden unless station.onFire === true!)
  // The flames start where the food sits, not at a fixed height: the chunky kit appliances are
  // tall enough to swallow a fire that starts at the worktop.
  const fireGroup = new THREE.Group();
  fireGroup.position.set(0, 1.0, 0);
  if (itemAnchor.parent) {
    root.updateMatrixWorld(true);
    const seat = root.worldToLocal(itemAnchor.getWorldPosition(new THREE.Vector3()));
    fireGroup.position.set(seat.x, Math.max(1.0, seat.y - 0.04), seat.z);
  }
  fireGroup.visible = false;
  // Teardrop tongues: a red-orange body, an orange and a yellow core, and two side licks.
  const tongue = (r, h, color, x, z, lean) => {
    const flame = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [r * 0.62, h * 0.03], [r, h * 0.2], [r * 0.94, h * 0.38],
      [r * 0.62, h * 0.6], [r * 0.3, h * 0.8], [r * 0.1, h * 0.94], [0, h]].map(([a, b]) => new THREE.Vector2(a, b)), 9),
    new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }));
    flame.position.set(x, 0, z);
    flame.rotation.z = lean;
    return flame;
  };
  // Tall enough to stand clear of the warning badge the HUD pins over a burning station.
  fireGroup.add(tongue(0.36, 1.55, 0xff4a1c, 0, 0, 0), tongue(0.25, 1.12, 0xff9a1f, 0.05, 0.09, -0.07),
    tongue(0.15, 0.74, 0xffe45c, 0.02, 0.17, 0.05), tongue(0.19, 0.98, 0xff6a1e, -0.3, -0.03, 0.26),
    tongue(0.18, 0.86, 0xff7d1e, 0.31, 0.02, -0.3));
  root.add(fireGroup);

  // Collapse all static dressing into as few draw calls as possible (animated parts stay live)
  itemAnchor.userData.keep = true;
  fireGroup.userData.keep = true;
  if (knife) {
    knife.userData.keep = true;
    bakeGroup(knife);
  }
  if (glowMesh) glowMesh.userData.noBake = true;
  const baked = bakeGroup(root, { castShadow: STATION_SHADOWS, receiveShadow: false });
  // r26 Burger grill: the ember strips' own bake bucket (one emissive colour) is a post-grade set (SceneManager._setupPostGrade):
  // a light source keeps the same colour on every screen instead of taking the screen-space grade's local wash.
  if (restaurantTheme.mapKey === 'sd_burger' && st.type === 'grill') for (const m of baked) if (m.material.emissive?.getHexString() === GRILL_STRIP_GLOW.slice(1)) m.userData.postGrade = true;

  return {
    root,
    itemAnchor: st.type === 'crate' ? null : itemAnchor,
    knife,
    glowMesh,
    fireGroup,
    basket,
    basketRestY: basket?.position.y,
    knifeRestY: knife?.position.y,
    lid,
    riceDisplay,
    currentItemId: null,
  };
}
