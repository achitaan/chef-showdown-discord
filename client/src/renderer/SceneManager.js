import * as THREE from 'three';
import { RESTAURANTS } from '@shared/recipes.js';
import { getLevelById } from '@shared/levels.js';
import { createFoodMesh } from './FoodModels.js';
import { createStationObject } from './StationModels.js';
import { createCounterRuns, SERVICE_COUNTER_LIFT } from './CounterRuns.js';
import { skirtShadow, wellShadow } from './RoomParts.js';
import { createDinerEnvironment } from './DinerModels.js';
import { SHOWDOWN_ROOMS, createShowdownRoom } from './ShowdownRooms.js';
import { CAMPAIGN_ART, FESTIVAL_ART, levelLighting } from './RestaurantArt.js';
import { pilotModelsReady } from './PilotModels.js';
import {
  createChefModel,
  syncChefHeldMeshes,
  setChefAvatar,
  setChefSelf,
  setChefNameTag,
  updateChefNameTagPosition,
  updateChefHeadBillboard,
} from './ChefModels.js';
import { createCustomerModel, customerTicketHeight, poseCustomerArms, updateCustomerWalk } from './CustomerModels.js';
import { ParticleSystem } from './Particles.js';
import { patchWorldGradeTree, updateWorldGrade, worldGradeUniforms } from './WorldGrade.js';
// Burger Showdown buyers lean in a little over the pass and sway toward their
// leading side (radians at the hip; feet, roots and queue anchors unchanged).
const BURGER_LEAN = { pitch: .10, roll: .25 };
// Sushi day: only the fourth buyer stands up out of the lean and sways a fixed small roll (no mirroring),
// matching the reference's upright Q4 chest; anchors and feet stay where they are.
const SUSHI_DAY_Q4 = { pitch: 0, roll: .15, absolute: true };

// Keep ingredients visible on the worktop while showing the chefs' upper bodies.
const CAM_ELEVATION = THREE.MathUtils.degToRad(39);
// Horizontal screen-safe extent (NDC) for the playable kitchen; vertical limits come from HUD pixels
const FIT_X = 0.96;

const vignetteTextures = new Map();
// r27 world grade of the measured Burger diner (paintWorldGrade; fitted by r27-work/wgfit.py on card 1). Almost all
// of it is the two flanks; the rounded rim adds a few per cent in the far corners.
const BURGER_WORLD_GRADE = { rim: .9, r0: .655, r1: 1.6, p: 8, gam: 4, cy: .4, canopy: 0, t0: 0, t1: 1.1, lower: 0, b0: 0, b1: 1.05, side: 1, s0: .546, s1: .848 };
// Measured Showdown rooms draw their post-grade sets on this layer, in a second pass (see _setupPostGrade).
const POST_LAYER = 5;
// r28: the chef dome's radius in figure units (HumanParts HEAD_R), for the name-tag head boxes.
const HEAD_R_WORLD = .205;
// r27b owner decision (council r26 ruling 4): Sunset Grill's figure tilts are constants on every screen, the values the
// phone reference frame used (both clamps reached at 373x839): chefs lean .30 rad with a 1 + .30 x .37 plane scale,
// buyers .24.
const SUNSET_FIGURE_TILT = .30, SUNSET_BUYER_TILT = .24;
// The Sunset Grill frame its grade and those tilts were fitted to: the 373 x 839 phone reference.
const SUNSET_FRAME_ASPECT = 373 / 839;

// ---- Chef posing (rendering only; reads the snapshot, never writes it) --------------------------------------------
// Every blend below is an exponential approach driven by dt, so a pose settles in the same wall-clock time at 30 or
// 144 fps. The cyclic parts (stride, cut, breath) are phase accumulators advanced by dt and are never low-passed,
// so they keep their full amplitude. Nothing here allocates per frame.
const CHEF_TAU = Math.PI * 2;
const chefDamp = (v, t, up, down, dt) => v + (t - v) * (1 - Math.exp(-dt * (t > v ? up : down)));
const chefClamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
// Per-frame scratch shared by the two arm chains: stride sine, dash/gait/rest/work weights, the cut height (1 = knife up)
// and the breathing and spray sine.
const _CK = { sw: 0, d: 0, g: 0, br: 0, h: 1, rest: 0, ss: 0, bias: -1 };

function poseChefArm(o, m, i) {
  const K = _CK, arm = i ? o.armR : o.armL, el = o.animatedHands ? o.elbows[i] : null;
  const s = i ? 1 : -1;                         // rotation.z sign that swings the hand outward
  const g = K.g, d = K.d, rest = K.rest, h = K.h;
  // Free arm: a settled hang blended into an opposite-to-the-leg swing that folds at the elbow as the hand comes forward.
  const fwd = i ? K.sw : -K.sw;
  const idleX = i ? (K.bias < 0 ? .12 : -.29) - K.br * .05 : (K.bias < 0 ? -.39 : .12) + K.br * .05;
  let x = idleX + (-fwd * (.55 + .30 * d) - idleX) * g;
  let z = s * ((i ? .17 : .20) - (i ? .05 : .065) * rest);
  const flex = .30 + .25 * d;
  const idleE = -.26 + (((i === 0) === (K.bias < 0) ? -.60 : -.13) + .26) * rest;
  let ex = idleE + (-flex - Math.max(0, fwd) * flex - idleE) * g;
  let ey = (i ? -.39 : .29) * rest * (1 - g);
  let ez = i ? -.11 : .11;

  // Carrying: the forearm comes up level and the upper arm opens out to the side, wider with two dishes, so the
  // plates sit beside the chest and leave the head portrait and the other plate clear.
  const c = i ? m.c1 : m.c0;
  if (c > .001) {
    const both = i ? m.c0 : m.c1;
    x += (-.46 - .04 * both - x) * c;
    z += (s * (.30 + .22 * both) - z) * c;
    ex += (-.34 - ex) * c;
    ey += (0 - ey) * c;
    ez += (-s * (.12 + .10 * both) - ez) * c;
  }
  // Chopping: the right hand lifts the knife and drops it on the board; the left hand braces and nudges forward
  // with each cut.
  if (m.chop > .001) {
    const q = m.chop;
    if (i) { x += (-.80 - .10 * h - x) * q; z += (.04 - z) * q; ex += (-.42 - .78 * h - ex) * q; ez += (0 - ez) * q; }
    else { x += (-.70 - .04 * (1 - h) - x) * q; z += (-.14 - z) * q; ex += (-.60 - ex) * q; ez += (.12 - ez) * q; }
    ey += (0 - ey) * q;
  }
  // Putting out a fire: both arms forward, sweeping the extinguisher side to side.
  if (m.ext > .001) {
    const q = m.ext;
    x += (-.88 - x) * q; z += (s * (.14 + .09 * K.ss) - z) * q; ex += (-.46 - ex) * q; ey += (0 - ey) * q; ez += (0 - ez) * q;
  }
  arm.rotation.x = x; arm.rotation.z = z;
  if (el) { el.rotation.x = ex; el.rotation.y = ey; el.rotation.z = ez; }
}

function poseChef(o, c, dt) {
  const K = _CK;
  dt = dt > 0 ? Math.min(dt, .1) : 0;
  const m = o.motion || (o.motion = { ready: false, move: 0, dash: 0, rest: 0, chop: 0, ext: 0, c0: 0, c1: 0, breath: Math.random() * CHEF_TAU, cut: 0, sweep: 0 });
  const raw = Math.hypot(c.vx || 0, c.vy || 0), speed = raw < 1e3 ? raw : 0;   // NaN fails the compare and reads as still
  const working = Boolean(c.workingStationId), type = working ? c.workType : null;
  const hL = Boolean(c.hands?.[0]), hR = Boolean(c.hands?.[1]);
  const bias = o.hat === 'headband' ? 1 : -1;
  const tMove = !working && speed > .25 ? Math.min(1, (speed - .2) / .5) : 0;
  const tDash = c.dashTimer > 0 ? 1 : 0, tRest = !working && !(speed > .25) && !hL && !hR ? 1 : 0;
  const tChop = type === 'chop' ? 1 : 0, tExt = type === 'extinguish' ? 1 : 0;
  if (!m.ready) {
    m.ready = true; m.move = tMove; m.dash = tDash; m.rest = tRest; m.chop = tChop; m.ext = tExt; m.c0 = hL ? 1 : 0; m.c1 = hR ? 1 : 0;
  } else {
    m.move = chefDamp(m.move, tMove, 9, 7, dt); m.dash = chefDamp(m.dash, tDash, 16, 7, dt);
    m.rest = chefDamp(m.rest, tRest, 3.5, 12, dt);          // settles into the stance slowly, leaves it quickly
    m.chop = chefDamp(m.chop, tChop, 14, 9, dt); m.ext = chefDamp(m.ext, tExt, 9, 7, dt);
    m.c0 = chefDamp(m.c0, hL ? 1 : 0, 10, 7, dt); m.c1 = chefDamp(m.c1, hR ? 1 : 0, 10, 7, dt);
  }
  const g = m.move, d = m.dash, rest = m.rest, ch = m.chop, ex = m.ext;
  if (g > .01) o.animPhase = (o.animPhase + dt * (12.5 + 5 * d)) % CHEF_TAU;
  m.breath = (m.breath + dt * 2.8) % CHEF_TAU;
  m.cut = tChop || ch > .02 ? (m.cut + dt * 24) % CHEF_TAU : 0;
  m.sweep = (m.sweep + dt * 6.5) % CHEF_TAU;

  const sw = Math.sin(o.animPhase), A = .64 + .16 * d, cAny = Math.max(m.c0, m.c1);
  // The knife leaves the board gently and comes down fast: skew the phase so the drop takes about 40% of the cycle.
  const h = .5 + .5 * Math.cos(m.cut + .45 * (1 - Math.cos(m.cut)));
  K.sw = sw; K.d = d; K.g = g; K.rest = rest; K.h = h; K.bias = bias;
  K.br = Math.sin(m.breath); K.ss = Math.sin(m.sweep);

  // Body: weight shift at rest, a forward lean that grows with the dash, the hips dropping as the legs reach and
  // rising as they pass under (so the feet stay close to the floor), and a dip into each cut.
  // The lean pivots about the hips and the legs counter-rotate by it, so the feet keep their stride and stay on the floor.
  const b = o.bodyGroup, hipW = b.scale.y * .609;
  const lean = g * (.05 + .17 * d) * (1 - .4 * cAny) + ch * (.09 + .05 * (1 - h)) + ex * .07;
  b.position.x = rest * bias * .105 + g * sw * .016;
  b.position.y = (1 - g) * K.br * .015 + g * .65 * hipW * (Math.cos(A * sw) - 1) * (1 - .35 * cAny) + hipW * (1 - Math.cos(lean));
  b.position.z = -hipW * Math.sin(lean);
  b.rotation.x = lean;
  b.rotation.y = rest * bias * .36 - g * sw * .07 * (1 - .5 * cAny) - ch * .12 + ex * .10 * K.ss;
  b.rotation.z = rest * bias * .093 + g * sw * .035;
  o.head.rotation.z = g * sw * .05 + (1 - g) * Math.sin(m.breath * .5) * .03;

  // Legs: tall alternating strides, or the lead-foot stance at rest, or a shoulder-width stance at the board.
  const idleL = .015 + (bias > 0 ? -.485 : 0) * rest + ch * .09, idleR = .015 + (bias < 0 ? -.485 : 0) * rest - ch * .07;
  o.legL.rotation.x = idleL + (-sw * A - idleL) * g - lean;
  o.legR.rotation.x = idleR + (sw * A - idleR) * g - lean;
  o.legL.rotation.z = rest * (bias < 0 ? .072 : -.31) - ch * .07;
  o.legR.rotation.z = rest * (bias > 0 ? -.072 : .31) + ch * .07;
  if (o.animatedHands) {
    // The knee folds while its leg swings forward under the body (peaking just before it passes), then straightens
    // for the reach. Morph weights are clamped so the trouser fabric can never extrapolate.
    const u = Math.cos(o.animPhase + .35), amp = .62 + .16 * d;
    for (let i = 0; i < 2; i++) {
      const sf = Math.max(0, i ? -u : u);
      const idleK = .07 + ((i ? bias < 0 : bias > 0) ? .49 * rest : 0) + .08 * ch;
      const kneeBend = chefClamp(idleK + (.08 + amp * sf * Math.sqrt(sf) - idleK) * g, .04, .95);
      o.knees[i].rotation.x = kneeBend;
      const trouser = o.trousers[i], inf = trouser.morphTargetInfluences, dict = trouser.morphTargetDictionary, flexK = kneeBend / .4;
      inf[dict.HalfBend] = chefClamp(1 - Math.abs(1 - flexK), 0, 1);
      inf[dict.FullBend] = chefClamp(flexK - 1, 0, 1);
    }
  }
  poseChefArm(o, m, 0);
  poseChefArm(o, m, 1);
}

// A pool of light at the pass cuts into the upper shadows. The lower corners
// pick up the room's floor color independently of the overhead light.
function paintEveningGrade(ctx, grade) {
  const { smoothstep, lerp } = THREE.MathUtils;
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const edge = rgb(grade.edge), foot = rgb(grade.foot), roof = rgb(grade.roof);
  const { width, height } = ctx.canvas;
  const pixels = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const ceiling = 1 - smoothstep(v, .02, .47);
    const floor = smoothstep(v, .63, 1);
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const side = smoothstep(Math.abs(u - .5), grade.evening.market ? .21 : .24, .54);
      const pool = Math.hypot((u - grade.evening.passX) / .48, (v - grade.evening.passY) / .38);
      const shaded = smoothstep(pool, .25, 1.15);
      const crownAlpha = ceiling * grade.canopy * shaded;
      // r27b: Sunset Grill's 'work lights' band over the rails is a constant of its grade (it was portrait-only).
      const workLights = grade.evening.clearRails ? .86 * smoothstep(v, .31, .47) * (1 - smoothstep(v, .87, .96)) : 0;
      const edgeAlpha = side * grade.rim * (.75 + .25 * shaded) * (1 - workLights);
      const opacity = 1 - (1 - crownAlpha) * (1 - edgeAlpha) *
        (1 - floor * grade.lower * (grade.evening.market ? side : 1));
      const i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) {
        pixels.data[i + k] = lerp(lerp(edge[k], roof[k], ceiling * (1 - side)), foot[k], floor);
      }
      pixels.data[i + 3] = 255 * opacity;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

// r27 world grade for the measured Burger diner, fitted to the desktop reference (wgfit.py mirrors this formula).
// x, y run -1..1 across the frozen desktop frame (y down). A rounded-box rim, a roof band, a floor band and the
// two flanks are combined as independent layers; each layer's colour is weighted by its own alpha.
function paintWorldGrade(ctx, grade) {
  const { smoothstep } = THREE.MathUtils, g = grade.world;
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const edge = rgb(grade.edge), foot = rgb(grade.foot), roof = rgb(grade.roof);
  const { width, height } = ctx.canvas, pixels = ctx.createImageData(width, height);
  for (let j = 0; j < height; j++) {
    const y = ((j + .5) / height - .5) * 2;
    for (let i = 0; i < width; i++) {
      const x = ((i + .5) / width - .5) * 2;
      const d = Math.pow(Math.pow(Math.abs(x), g.p) + Math.pow(Math.abs(y - g.cy) / (1 - Math.sign(y - g.cy) * g.cy), g.p), 1 / g.p);
      const aR = g.rim * Math.pow(smoothstep(d, g.r0, g.r1), g.gam);
      const aT = g.canopy * smoothstep(-y, g.t0, g.t1);
      const aB = g.lower * smoothstep(y, g.b0, g.b1);
      const aS = g.side * smoothstep(Math.abs(x), g.s0, g.s1);
      const a = 1 - (1 - aR) * (1 - aT) * (1 - aB) * (1 - aS), sum = aR + aT + aB + aS, k = (j * width + i) * 4;
      for (let c = 0; c < 3; c++) pixels.data[k + c] = sum > 0 ? ((aR + aS) * edge[c] + aT * roof[c] + aB * foot[c]) / sum : edge[c];
      pixels.data[k + 3] = 255 * a;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

function createVignetteTexture(grade) {
  const { edge, roof, foot, rim, canopy, lower } = grade;
  const key = [edge, roof, foot, rim, canopy, lower, grade.side, grade.reach, grade.evening?.passX, grade.evening?.passY,grade.clear,grade.dayWindows,JSON.stringify(grade.world ?? null)].join('/');
  if (vignetteTextures.has(key)) return vignetteTextures.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (grade.world) paintWorldGrade(ctx, grade);
  else if (grade.evening) paintEveningGrade(ctx, grade);
  else paintDayGrade(ctx, grade);
  if(grade.dayWindows && !grade.world){
    // Do not lay the purple roof shadow over the actual daylight source.
    // The corners, pass and foreground keep their existing exposure.
    ctx.globalCompositeOperation='destination-out';
    ctx.save();ctx.translate(128,24);ctx.scale(1,.49);
    const sky=ctx.createRadialGradient(0,0,10,0,0,97);
    sky.addColorStop(0,'rgba(0,0,0,.89)');sky.addColorStop(.60,'rgba(0,0,0,.76)');sky.addColorStop(1,'transparent');
    ctx.fillStyle=sky;ctx.fillRect(-97,-97,194,194);ctx.restore();
    ctx.globalCompositeOperation='source-over';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  vignetteTextures.set(key, tex);
  return tex;

}

function paintDayGrade(ctx, { edge, roof, foot, rim, canopy, lower, side = 0, reach, clear }) {
  const alpha = (color, opacity) => color + Math.round(opacity * 255).toString(16).padStart(2, '0');
  const vertical = ctx.createLinearGradient(0, 0, 0, 256);
  vertical.addColorStop(0, alpha(roof, canopy));
  vertical.addColorStop(.18, alpha(roof, canopy * .46));
  vertical.addColorStop(.42, alpha(roof, 0));
  vertical.addColorStop(.65, alpha(foot, 0));
  vertical.addColorStop(.87, alpha(foot, lower * .5));
  vertical.addColorStop(1, alpha(foot, lower));
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 132, 51, 128, 132, reach ?? (rim >= .84 ? 133 : 167));
  g.addColorStop(0, alpha(edge, 0));
  // 'clear' keeps the middle of the picture untinted and puts the falloff further out.
  g.addColorStop(clear ? .4 : .27, alpha(edge, rim * (clear ? .02 : .09)));
  g.addColorStop(clear ? .7 : .61, alpha(edge, rim * (clear ? .4 : .46)));
  g.addColorStop(.87, alpha(edge, rim * .88));
  g.addColorStop(1, alpha(edge, rim));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  if (side) {
    // Extra falloff down both flanks of the room, clear of the kitchen in the middle.
    const flanks = ctx.createLinearGradient(0, 0, 256, 0);
    flanks.addColorStop(0, alpha(edge, side));
    flanks.addColorStop(.13, alpha(edge, side * .86));
    flanks.addColorStop(.23, alpha(edge, side * .5));
    flanks.addColorStop(.33, alpha(edge, 0));
    flanks.addColorStop(.67, alpha(edge, 0));
    flanks.addColorStop(.77, alpha(edge, side * .5));
    flanks.addColorStop(.87, alpha(edge, side * .86));
    flanks.addColorStop(1, alpha(edge, side));
    ctx.fillStyle = flanks;
    ctx.fillRect(0, 0, 256, 256);
  }
}

function createSignTexture(title, subtitle, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#241c19';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 112, 24);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = '#fff9ee';
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 50, 452);

  ctx.fillStyle = '#ffd147';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 256, 92, 444);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SceneManager {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b1126');

    this.camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.5, 90);
    this.scene.add(this.camera); // hosts the screen-space vignette
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Neutral tone mapping keeps the diner colours bright and saturated
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Bright, even diner lighting
    this.hemiLight = new THREE.HemisphereLight('#ffffff', '#b9c6e8', 1.55);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff8ec', 1.9);
    this.dirLight.position.set(6, 16, 10);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(768, 768);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 40;
    this.dirLight.shadow.bias = -0.0006;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.fillLight = new THREE.DirectionalLight('#dbeaff', 0.55);
    this.fillLight.position.set(-10, 9, 6);
    this.scene.add(this.fillLight);

    // A lamp over each serving pass puts a soft pool of light on the work surface.
    this.passLights = [new THREE.PointLight(), new THREE.PointLight()];
    for (const light of this.passLights) light.distance = 8;
    this.shopLight = new THREE.PointLight();

    this.figureAxis = new THREE.Vector3();
    this.vignette = this._createVignette();
    this.camera.add(this.vignette);
    // Level lights (all ordinary THREE lights): a wide warm lamp hanging over the kitchen and
    // two lantern lights beside a storefront. The room outside the lamp's cone stays dim.
    this.poolLight = new THREE.SpotLight('#ffffff', 0, 0, .5, 1, 2);
    this.lanternLights = [new THREE.PointLight('#ffffff', 0, 12, 2), new THREE.PointLight('#ffffff', 0, 12, 2)];

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.particles = new ParticleSystem(this.scene);

    // Runtime visual maps
    this.stationObjs = new Map();  // stationId -> StationObj
    this.chefObjs = new Map();     // chefId -> ChefObj
    this.customerObjs = new Map(); // customerId -> CustomerObj
    this.pickMeshes = [];          // meshes for raycasting

    // Hover ring + Action queue path indicator
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd147', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = 0.96;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    this.queueLineGroup = new THREE.Group();
    this.scene.add(this.queueLineGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-10, -10);
    this.hoveredTarget = null; // { type: 'station'|'customer', id, x, y }

    this.currentLayoutKey = null;
    this.latestState = null;
    this.localPlayerId = null;
    this.shakeTimer = 0;
    this.smokeAccum = 0;
    this.isPreviewMode = true;
    this.previewAngle = 0;

    this._bindEvents();

    // Dev-only handle for headless perf/visual checks (stripped from production builds)
    if (import.meta.env?.DEV && typeof window !== 'undefined') window.__csScene = this;
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const getPointerHit = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickMeshes, true);
      if (hits.length === 0) return null;
      let obj = hits[0].object;
      while (obj && !obj.userData?.stationId && !obj.userData?.customerId) {
        obj = obj.parent;
      }
      // From a low camera the next cabinet's pick box can cover the centre
      // of a reserve plate. Keep the central portion of each measured support
      // selectable; the rest of each appliance still uses its model ray hit.
      if (this.measuredPickRoots && !obj?.userData.customerId) {
        const {origin, direction} = this.raycaster.ray;
        let best = .32 ** 2;
        for (const root of this.measuredPickRoots) {
          const [x,y,z] = root.userData.measuredSupport;
          const t = (y-origin.y)/direction.y;
          if (t <= 0) continue;
          const d2 = (origin.x+t*direction.x-x)**2 + (origin.z+t*direction.z-z)**2;
          if (d2 < best) { best = d2; obj = root; }
        }
      }
      if (!obj) return null;
      if (obj.userData.customerId) {
        return { type: 'customer', id: obj.userData.customerId, root: obj };
      }
      if (obj.userData.stationId && obj.userData.stationType !== 'divider' && obj.userData.stationType !== 'pillar') {
        return { type: 'station', id: obj.userData.stationId, root: obj };
      }
      return null;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isPreviewMode) {
        this.hoverRing.visible = false;
        this.hoveredTarget = null;
        return;
      }
      const hit = getPointerHit(e.clientX, e.clientY);
      this.hoveredTarget = hit;
      if (hit) {
        this.canvas.style.cursor = 'pointer';
        this.hoverRing.visible = true;
        this.hoverRing.position.set(hit.root.position.x, hit.type === 'customer' ? .05 : .94 + this.counterLift, hit.root.position.z);
        this.cb.onHoverTarget?.(hit);
      } else {
        this.canvas.style.cursor = 'default';
        this.hoverRing.visible = false;
        this.cb.onHoverTarget?.(null);
      }
    });

    const getFloorHit = (clientX, clientY) => {
      if (!this.floorMesh) return null;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObject(this.floorMesh, false);
      if (hits.length === 0) return null;
      const pt = hits[0].point;
      return { type: 'floor', x: Math.floor(pt.x), y: Math.floor(pt.z) };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.isPreviewMode) return;
      if (e.button === 2) {
        this.cb.onRightClick?.();
        return;
      }
      if (e.button !== 0) return;
      const hit = getPointerHit(e.clientX, e.clientY);
      if (hit) {
        this.cb.onClickTarget?.(hit, e.shiftKey);
      } else {
        const floorHit = getFloorHit(e.clientX, e.clientY);
        if (floorHit) this.cb.onClickTarget?.(floorHit, e.shiftKey);
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (!this.isPreviewMode) e.preventDefault();
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._sizeVignette();
    if (this.latestState) {
      this._positionCamera(this.latestState);
    }
  }

  triggerShake(duration = 0.25) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  setPreviewRestaurant(restaurantId, layout, previewChefs = [], levelId = null, localPlayerId = undefined, mapKey = layout.mapKey) {
    // Older lobby callers pass the stage's perimeter but not the snapshot key.
    // These four station ids never appear in campaign layouts. An explicit null
    // always means the original campaign route; actual snapshots never infer.
    if(mapKey===undefined && levelId==null){
      const distinctive={patty_source:'sd_burger',omelette_board:'sd_sushi',gen_milkshake:'sd_happy',choc_heater:'sd_waffle'};
      mapKey=distinctive[layout.stations.find(s=>Object.hasOwn(distinctive,s.type))?.type];
    }
    this.isPreviewMode = true;
    this.hoverRing.visible = false;
    if (localPlayerId !== undefined) this.localPlayerId = localPlayerId;
    const fakeState = {
      restaurantId,
      levelId, mapKey: mapKey ?? null,
      isVersus: false,
      width: layout.width,
      height: layout.height,
      phase: 'preview',
      stations: layout.stations,
      chefs: previewChefs,
      teams: { coop: { customers: [] } },
    };
    const previewId = mapKey ? layout.stageId ?? layout.stations.map(s=>s.type).join(',') : '';
    this._rebuildWorld(restaurantId, false, layout.stations, levelId, layout, mapKey, previewId);
    this.latestState = fakeState;
    this._syncChefs(previewChefs, 0.016);
    this._positionCamera(fakeState);
  }

  _rebuildWorld(restaurantId, isVersus, stationsList, levelId = null, dims = null, mapKey = null, stageId = '') {
    const layoutKey = `${mapKey ? mapKey + ':' + stageId : restaurantId}_${levelId || 'default'}_${isVersus ? 'vs' : 'coop'}_${dims?.width}_${dims?.height}`;
    const usePilotModels = pilotModelsReady();
    if (this.currentLayoutKey === layoutKey && this.usingPilotModels === usePilotModels
        && stationsList && this.stationObjs.size === stationsList.length) {
      return;
    }
    this.currentLayoutKey = layoutKey;
    this.usingPilotModels = usePilotModels;

    // Clear previous world objects
    this.disposeRoom?.();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.stationObjs.clear();
    this.chefObjs.clear();
    this.customerObjs.clear();
    this.pickMeshes = [];
    this.measuredPickRoots = null;
    this.particles.clear();

    const room = SHOWDOWN_ROOMS[mapKey];
    if (room) restaurantId = room.restaurant;
    this.figureRestaurant = restaurantId;
    const nightService = mapKey === 'sd_sushi' && stageId === 'vs_sushi';
    const level = room ? getLevelById(nightService ? 121 : room.ref) : levelId ? getLevelById(levelId) : null;
    const theme = { ...(RESTAURANTS[restaurantId] || RESTAURANTS.burger_diner),
      setting: level?.setting, compactService: level?.layout.compactService,
      openAisle: level?.layout.compactService || level?.layout.perimeterOnly };
    if (room) Object.assign(theme, { compactService: true, openAisle: true, setting: nightService ? 'night_market' : undefined,
      mapKey, ...(room.counter && {id: mapKey, counterBase: room.counter[0], counterTop: room.counter[1]}) });
    const brightDiner = restaurantId === 'burger_diner';
    const bamboo = restaurantId === 'sushi_bar';
    const art = FESTIVAL_ART[theme.setting] ?? CAMPAIGN_ART[restaurantId];
    const grade = levelLighting(restaurantId, level);
    this.fillLight.position.set(-8,8,theme.compactService ? -6 : 6);
    this.fillLight.intensity = (theme.compactService ? 1.18 : .55) * (grade.evening?.fill ?? grade.fill ?? 1);
    this.fillLight.color.set(theme.setting==='night_market'?'#cbd8e8':theme.compactService?'#d8efff':'#dbeaff');
    this.grade = brightDiner && theme.compactService && !theme.setting ? {...grade,dayWindows:true} : grade;
    // r27: the measured Burger diner's world grade, fitted to the desktop reference (card 1 centre and edge bands).
    if (mapKey === 'sd_burger') this.grade = { ...this.grade, world: BURGER_WORLD_GRADE };
    this._sizeVignette();
    this.renderer.toneMappingExposure = grade.exposure;
    this.hemiLight.intensity = (grade.evening?.ambient ?? (brightDiner ? 1.77 : bamboo ? 1.08 : 1.60)) * (grade.dim ?? 1);
    this.hemiLight.groundColor.set(grade.evening?.ground ?? '#b9c6e8');
    this.dirLight.intensity = (bamboo ? 2.18 : 1.95) * (grade.evening?.key ?? 1) * (grade.keyDim ?? 1);
    this.dirLight.color.set(art?.light ?? (brightDiner ? '#fffbff' : '#fff8ec'));
    this.dirLight.shadow.intensity = bamboo ? .62 : .55;
    const width = dims?.width || (isVersus ? 23 : 11);
    const height = dims?.height || 7;
    const kitchenWidth = isVersus ? (width - 1) / 2 : width;
    if (bamboo && theme.compactService) {
      this.shopLight.color.set(theme.setting==='night_market'?'#6e91ff':'#ffdc96');
      // In front of the storefront wall (z -2.35), over the buyers.
      const night=theme.setting==='night_market';
      this.shopLight.position.set(width/2,night?1.8:2.82,night?-3.40:-1.45);
      this.shopLight.intensity=night?18:28;
      this.shopLight.distance=night?4.4:10;
      if(!this.shopLight.parent) this.scene.add(this.shopLight);
    } else this.shopLight.removeFromParent();
    for (const [i, light] of this.passLights.entries()) {
      if (i === 1 && !isVersus) {
        light.removeFromParent();
        continue;
      }
      if (!light.parent) this.scene.add(light);
      light.position.set(i * (kitchenWidth + 1) + kitchenWidth / 2,
        theme.compactService ? 4.6 : 2.95, theme.compactService ? 1.3 : grade.evening ? -1.55 : -.35);
      light.distance=8;
      light.color.set(grade.evening?.spill ?? (bamboo ? '#ffcf82' : brightDiner ? '#ffe4e0' : art?.light));
      light.intensity = (grade.evening?.power ?? (bamboo ? 30 : 8)) * (theme.compactService ? 1.65 : 1);
      if(theme.setting==='night_market') {
        light.position.set(i*(kitchenWidth+1)+kitchenWidth/2-2.6,2.95,-.66);
        light.color.set(isVersus && i===1?'#ffd699':'#ffb472');
        light.distance=6.1;
        light.intensity*=.60;
      }
    }
    const lamp = grade.lamp;
    if (lamp) {
      this.poolLight.color.set(lamp.color);
      this.poolLight.intensity = lamp.power;
      this.poolLight.angle = lamp.angle;
      this.poolLight.penumbra = 1;
      this.poolLight.position.set(width / 2, lamp.height, height / 2 + 1.2);
      this.poolLight.target.position.set(width / 2, 0, height / 2 - .2);
      if (!this.poolLight.parent) this.scene.add(this.poolLight, this.poolLight.target);
    } else {
      this.poolLight.removeFromParent();
      this.poolLight.target.removeFromParent();
    }
    for (const [i, light] of this.lanternLights.entries()) {
      if (bamboo && theme.compactService) {
        const night = theme.setting === 'night_market';
        light.color.set(night ? '#ff8f4d' : '#ffd29a');
        light.intensity = night ? (i ? 13 : 26) : 20;
        light.distance = night ? 5.8 : 12;
        light.position.set(width / 2 + (i ? 5.6 : -5.6), 3.7, -.6);
        if (!light.parent) this.scene.add(light);
      } else light.removeFromParent();
    }
    this.compact = Boolean(theme.compactService);
    this.sunset = theme.setting === 'sunset_grill';
    this.sushiStall = bamboo && this.compact;
    this.renderer.domElement.toggleAttribute('data-long-counter', this.compact && !isVersus);
    this.counterLift = SERVICE_COUNTER_LIFT;

    // The diner room (floors, walls, door, jukebox, booths, stools) wraps the kitchen
    const signTitle = level ? `LV ${level.number} • ${level.name}` : theme.name;
    const signSub = level ? `${theme.name} • ${level.mapTag}` : theme.subtitle;
    const diner = room?.counter ? createShowdownRoom(mapKey, width, height) : createDinerEnvironment({
      restaurantId,
      theme,
      width,
      height,
      isVersus,
      signTexture: createSignTexture(signTitle, signSub, theme.accent),
    });
    this.disposeRoom = diner.dispose;
    this.worldGroup.add(diner.group);
    // Table lamps and floor lanterns in the dining areas carry real warm light (plain point
    // lights: the round moods only tint the sky, key and fill, so these pools stay warm all day).
    this.lampLights ??= [new THREE.PointLight('#ffffff', 0, 6, 2), new THREE.PointLight('#ffffff', 0, 6, 2)];
    this.lampLights.forEach((light, i) => {
      const lamp = diner.lamps?.[i];
      if (!lamp) { light.removeFromParent(); return; }
      light.color.set(lamp.color);
      light.intensity = lamp.power;
      light.distance = lamp.distance ?? 6;
      light.position.set(lamp.x, lamp.y, lamp.z);
      if (!light.parent) this.scene.add(light);
    });
    this.floorMesh = diner.kitchenFloor;
    this.dinerDoor = diner.doorPosition;
    this.scene.background = new THREE.Color(diner.palette.bg);
    this.scene.fog = new THREE.FogExp2(art?.fog ?? (brightDiner ? '#acc9da' : '#92999c'), theme.setting==='sunset_grill'?.017:theme.compactService?.007:.013);

    // Shadows only need to cover the kitchen + customer line
    const cx = width / 2;
    const cz = height / 2 - 0.6;
    const half = Math.max(width, height) / 2 + 2.5;
    this.dirLight.position.set(cx + 5, 18, cz + 6);
    this.dirLight.target.position.set(cx, 0, cz);
    const sc = this.dirLight.shadow.camera;
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.updateProjectionMatrix();

    // Build all kitchen stations
    if (stationsList) {
      if (this.counterRuns) this.counterRuns.traverse(part => {
        if (part.isMesh) { part.geometry.dispose(); part.material.dispose(); }
      });
      this.counterRuns = createCounterRuns(stationsList, theme, this.counterLift);
      this.worldGroup.add(this.counterRuns);
      if (theme.compactService) {
        // The counter block stands in its own soft shadow, and the cooks' floor is shaded
        // where it meets the cabinets: the kitchen sits on the room instead of floating on it.
        const sunsetRoom = theme.setting === 'sunset_grill';
        const wing = sunsetRoom ? .65 : .48, apron = sunsetRoom ? 1.38 : .65, pass = bamboo ? .29 : 0;
        const ink = bamboo ? '#140a1f' : sunsetRoom ? '#2a0d12' : '#2a2452';
        for (let k = 0; k < (isVersus ? 2 : 1); k++) {
          const left = k * (kitchenWidth + 1);
          // Sushi counters: measured wings, slim against the divider of a two-kitchen match.
          const wl = !bamboo ? wing : isVersus && k === 1 ? .17 : theme.setting === 'night_market' ? .6 : .78, wr = !bamboo ? wing : isVersus && k === 0 ? .17 : .78;
          const bambooDay = bamboo && !theme.setting;
          const skirt = skirtShadow(kitchenWidth + wl + wr, height + apron + pass, bambooDay ? 1.85 : 1, bambooDay ? .8 : bamboo ? .62 : .5, ink);
          skirt.position.set(left + kitchenWidth / 2 + (wr - wl) / 2, .016, (height + apron - pass) / 2);
          const well = wellShadow(kitchenWidth - 2, height - 2, bamboo ? .44 : .34, ink, .19);
          well.position.set(left + kitchenWidth / 2, .062, height / 2);
          this.worldGroup.add(skirt, well);
        }
      }
      for (const st of stationsList) {
        const obj = createStationObject(st, theme);
        if (st.type !== 'divider' && st.type !== 'pillar') obj.root.position.y =
          (mapKey === 'sd_sushi' || mapKey === 'sd_burger') && st.supportXYZ ? st.supportXYZ[1] - .892 : this.counterLift;
        this.worldGroup.add(obj.root);
        this.stationObjs.set(st.id, obj);
        if (st.type !== 'divider' && st.type !== 'pillar') {
          this.pickMeshes.push(obj.root);
        }
      }
      if (mapKey === 'sd_burger' || mapKey === 'sd_sushi') {
        // Overlapping flush pick volumes (notably W4 at the right corner):
        // prefer the actual station to the blank slab at the same depth.
        this.pickMeshes.sort((a,b)=>Number(Boolean(b.userData.measuredSupport))-Number(Boolean(a.userData.measuredSupport)));
        this.measuredPickRoots = this.pickMeshes.filter(root=>root.userData.measuredSupport);
      }
    }
    this._setupPostGrade(mapKey === 'sd_burger' || mapKey === 'sd_sushi');
    // r27: the same rooms take the grade in world space (WorldGrade.js) instead of from the screen quad.
    // r27b: Sunset Grill takes the world grade too (it has no post-grade sets), so its band is the same on every screen.
    this.worldGrade = this.postGrade || this.sunset;
    this.vignette.visible = !this.worldGrade;
    this.gradeCam = null;
    if (this.worldGrade) {
      // The sky gap over the walls takes the grade too: a far backdrop in the background colour (the same Color
      // object, so round moods still reach it). It replaces the quad's draw call.
      this.backdrop ??= new THREE.Mesh(new THREE.SphereGeometry(45, 24, 12),
        new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
      this.backdrop.material.color = this.scene.background;
      this.backdrop.renderOrder = -1000;
      this.backdrop.position.set(width / 2, 0, height / 2);
      this.worldGroup.add(this.backdrop);
    }
  }

  // r25/r26 post-grade sets (measured Showdown rooms only). The screen grade (vignette, renderOrder 999) washes the
  // far booth panels, table burgers and rice so far that their reference colours are out of reach. Objects flagged
  // userData.postGrade go on POST_LAYER and are drawn in a second pass after the grade: opaque, lit and depth-tested
  // against the first pass. They are the same objects with the same materials on every screen. The chefs' glass domes
  // write depth in the first pass (see _markChefPostGrade) and the FX (particles, station glow and fire) draw in the
  // second pass, so both stay over those sets. Other rooms: one pass.
  _setupPostGrade(on) {
    this.postGrade = on;
    this.particles.fxLayer = on ? POST_LAYER : null;
    this.postGlow = []; this.postLightRef = 0;
    if (!on) return;
    this.scene.traverse(o => { if (o.isLight) o.layers.enable(POST_LAYER); });
    const glow = new Set();
    this.worldGroup.traverse(o => {
      if (o.userData.postGrade) o.traverse(p => { p.layers.set(POST_LAYER); if (p.material?.emissive) glow.add(p.material); });
    });
    for (const obj of this.stationObjs.values()) for (const fx of [obj.glowMesh, obj.fireGroup]) fx?.traverse(p => p.layers.set(POST_LAYER));
    // Their self-light is bound to the room's lights: each frame it scales with the lights' total output against the
    // level they were built under, so a darker time of day or mood dims the post-grade sets along with the room.
    this.postGlow = [...glow].map(m => [m, m.userData.baseGlow ??= m.emissiveIntensity]);
    this.postLightRef = this._lightLevel();
  }

  _lightLevel() {
    let sum = 0;
    this.scene.traverse(o => { if (o.isLight && o.visible) sum += o.intensity * (.2126 * o.color.r + .7152 * o.color.g + .0722 * o.color.b); });
    return sum;
  }

  _markChefPostGrade(obj) {
    // The glass dome (the figure's only see-through surface) stays in the room pass, graded as before, but writes
    // depth there, so no post-grade set or ember copy behind a dome is drawn over it in the second pass: the dome
    // stays on top of them at no extra draw call. (Name tags ignore depth; nothing later in the room pass sits
    // behind a dome.)
    if (this.postGrade) obj.root.traverse(o => { if (o.isMesh && o.material?.isShaderMaterial && o.material.transparent) o.material.depthWrite = true; });
  }

  _createVignette() {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: createVignetteTexture(levelLighting('burger_diner')), transparent: true,
        depthTest: false, depthWrite: false, toneMapped: false,
      })
    );
    mesh.position.z = -1;
    mesh.renderOrder = 999;
    mesh.frustumCulled = false;
    this._sizeVignette(mesh);
    return mesh;
  }

  _sizeVignette(mesh = this.vignette) {
    if (!mesh) return;
    if (this.grade) {
      // r26 device rule: one grade on every screen (the portrait-only 'work lights' clearing is gone).
      mesh.material.map = createVignetteTexture(this.grade);
    }
    const hgt = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    mesh.scale.set(hgt * this.camera.aspect * 1.02, hgt * 1.02, 1);

  }

  // Lip landmarks in reference pixels: far width, near width, far y, near y, frame height (see _positionCamera).
  _landmarks(portraitSun) {
    return portraitSun ? [220,266,399,722,839] :
      this.sushiStall ? (this.grade.evening ? [165.84,209.13,147,304,339] : [183.86,232.54,182,353,395]) :
      [251,320.84,242,495,559];
  }

  // Solves the lens that puts the worktop's inner lip on the landmark rows, for a frame H px high.
  _landmarkLens(state, landmark, H, scale, focus, cx) {
    const w = state.width || (state.isVersus ? 23 : 11);
    const h = state.height || 7;
    // Reserve only the clearance needed by the bottom versus controls.
    // Apply a uniform image-space reduction about the far lip so the
    // near/far ratio and the apparent depth/width stay unchanged.
    // (The co-op landmarks grew about 9% in round 4; versus keeps its earlier on-screen size.)
    const clearance=state.isVersus?(focus?.84:.88):1;
    const far=landmark[0]*scale*clearance, near=landmark[1]*scale*clearance;
    const yFar=(landmark[2]-(state.isVersus?(focus?11:6):0))*scale;
    const yNear=yFar+(landmark[3]-landmark[2])*scale*clearance;
    const shift=(H-landmark[4]*scale)*.5;
    const wy=this.counterLift+.892, wellWidth=(state.isVersus?(w-1)/2:w)-2, depth=h-2;
    const sin=THREE.MathUtils.clamp(wellWidth/depth*((H/2-yFar-shift)/far-(H/2-yNear-shift)/near),.14,.98);
    const cos=Math.sqrt(1-sin*sin), range=depth*cos*far/(near-far);
    const focal=range*near/wellWidth, up=range*(H/2-yNear-shift)/focal;
    const pos=new THREE.Vector3(cx,wy+range*sin-up*cos,h-1+range*cos+up*sin);
    return { fov: THREE.MathUtils.radToDeg(2*Math.atan(H/(2*focal))), pos,
      target: pos.clone().sub(new THREE.Vector3(0,sin,cos).multiplyScalar(range)) };
  }

  // r27 world grade: the frozen camera is the room's 16:9 desktop camera. It depends on the map and mode only,
  // never on this screen, so every device looks the grade up through the same camera.
  _freezeGradeCamera(state) {
    if (!this.worldGrade) return;
    // Sunset Grill (co-op) freezes its phone reference frame instead: the only frame its grade and tilts were fitted to.
    const sunsetFrame = this.sunset && !state.isVersus;
    const landmark = this._landmarks(sunsetFrame), w = state.width || (state.isVersus ? 23 : 11);
    const lens = this._landmarkLens(state, landmark, landmark[4], 1, null, w / 2);
    const cam = this.gradeCam ??= new THREE.PerspectiveCamera();
    cam.fov = lens.fov; cam.aspect = sunsetFrame ? SUNSET_FRAME_ASPECT : 16 / 9; cam.near = this.camera.near; cam.far = this.camera.far;
    cam.updateProjectionMatrix();
    cam.position.copy(lens.pos); cam.lookAt(lens.target); cam.updateMatrixWorld();
  }

  /**
   * Fits a high-angle perspective camera so the whole playable kitchen (plus the customer line
   * and their order bubbles) fills the screen-safe window for the current aspect ratio.
   */
  _positionCamera(state) {
    const w = state.width || (state.isVersus ? 23 : 11);
    const h = state.height || 7;
    const aspect = this.camera.aspect;
    this._freezeGradeCamera(state);

    // On a phone the outside cabinet corners may reach the frame. Every
    // station center still has the rest of its half tile as a touch margin.
    const edgeInset = this.compact && !state.isVersus && aspect < .8 ? (this.sunset ? -.29 : .015) : -.15;
    let xMin = edgeInset;
    let xMax = w - edgeInset;
    // Versus on narrow screens: fit the local player's own kitchen
    this.focusTeam = null;
    this.cameraTeam = state.isVersus ? state.chefs?.find(c => c.id===this.localPlayerId)?.team ?? null : null;
    if (state.isVersus && (aspect < 1.35 || (this.compact && window.innerWidth < 760))) {
      this.focusTeam = this.cameraTeam;
      if (this.focusTeam === 'red') xMax = (w-1)/2 - edgeInset;
      if (this.focusTeam === 'blue') xMin = (w+1)/2 + edgeInset;
    }
    this.renderer.domElement.toggleAttribute('data-team-camera',Boolean(this.focusTeam));

    // Calibrate against the inside lip, not the screen-cropped front fascia.
    // Each row is the visible far/near width and the two screen ordinates
    // in units of image height. Solve the planar trapezoid for a real lens;
    // nothing in the world, including interactive footprints, is stretched.
    const portraitSun = (this.sunset || state.mapKey === 'sd_burger') && !state.isVersus && aspect<.70;
    if(this.compact && (portraitSun || aspect>=1.42)) {
      // Round 4: read off 5x-8x enlargements of each reference at the edge where the flat
      // worktop meets its inner lip (the tile boundary x=1..w-1, z=1..h-1 at worktop height),
      // in pixels of the true game frame. Three references are not full frames: the diner shot
      // is a 994x559 frame missing 86 px on the left, the night market frame is 603x339 inside
      // black borders, and the phone frame is 373 px wide.
      // The diner's pale lip stands about 3 px proud of the tile boundary on every side, so its
      // rows are the reference readings (227,270,396,725 and 257,322,240,497) less that overhang.
      // Round 6: checked against colour masks of the aisle and the counter ring in each
      // reference (ringmask.py). Diner, night market and phone already coincided to about
      // 3 px with the round 4 readings, so those are restored. Bamboo's front lip was 7-9 px
      // low and its far lip 3 px high: the aisle is 182 px wide at y=206 and 218 px at y=351.
      // The night market sits 5 px higher than measured so the front row of stations stays
      // inside the frame on a desktop.
      // Fixed-y least squares in native reference space: fit x=cx+dx*(a+b*y)
      // to four lip corners and three pairs of points along the outer rails.
      // The fitted widths are not measurements of a different sized gameplay well.
      const landmark=this._landmarks(portraitSun);
      const H=window.innerHeight, scale=portraitSun?Math.min(H/839,window.innerWidth/365):H/landmark[4];
      const lens=this._landmarkLens(state, landmark, H, scale, this.focusTeam, this.focusTeam?(xMin+xMax)/2:w/2);
      this.camera.fov=lens.fov;
      this.camera.updateProjectionMatrix(); this._sizeVignette();
      this.baseCamPos=lens.pos;
      this.baseCamTarget=lens.target;
      this.camera.position.copy(this.baseCamPos); this.camera.lookAt(this.baseCamTarget);
      this.camera.updateMatrixWorld();
      return;
    }
    this.camera.fov=35; this.camera.updateProjectionMatrix(); this._sizeVignette();
    const pts = [];
    for (const x of [xMin, xMax]) {
      // Frame the front controls on the worktop. The cabinet skirt can bleed
      // to the bottom of a short landscape view without hiding an input.
      const front = this.compact && (!state.isVersus || this.focusTeam) && aspect >= 1.35;
      pts.push(new THREE.Vector3(x, front ? .84 : 0, front ? h-.12 : h+.1),
        new THREE.Vector3(x, .95, h+.1));
      pts.push(new THREE.Vector3(x, 0, -1.1));
    }
    // Customer order-bubble anchors (HTML bubble is drawn ~75px above this point)
    const bubblePts = [];
    const ticketHeight = customerTicketHeight(true, this.compact);
    for (const x of [xMin + 2.5, xMax - 2.5, (xMin + xMax) / 2]) bubblePts.push(new THREE.Vector3(x, ticketHeight, -0.65));

    // Screen-safe window in NDC, reserving pixels for the HUD bars (top: cash/timer, bottom: hands)
    const H = Math.max(1, window.innerHeight);
    const cornerScore = this.compact && (!state.isVersus || this.focusTeam) && aspect >= 1.4;
    const hudTop = cornerScore ? 10 : THREE.MathUtils.clamp(0.095 * H, 44, 80);
    // The controls sit at the sides on wide displays. The front apron can
    // approach the frame while the stations on top remain above the controls.
    const hudBottom = this.compact && state.isVersus ? THREE.MathUtils.clamp(.16*H,57,84)
      : this.compact && aspect > 1.4
      ? THREE.MathUtils.clamp(.035 * H, 12, 28)
      : THREE.MathUtils.clamp(.09 * H, 36, 80);
    const fitTop = 1 - (2 * hudTop) / H;
    const fitBubble = 1 - (2 * (hudTop + (cornerScore ? 61 : 76))) / H;
    const fitBottom = -1 + (2 * hudBottom) / H;

    const cam = this.camera;
    const portrait = THREE.MathUtils.clamp((.95 - aspect) / .45, 0, 1);
    const landscapePitch = this.sushiStall ? (state.isVersus ? 53 : 48) : 47;
    const elevation = this.compact ? THREE.MathUtils.degToRad(THREE.MathUtils.lerp(landscapePitch,72,portrait))
      : CAM_ELEVATION + THREE.MathUtils.degToRad(12) * portrait;
    const dir = new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation));
    const target = new THREE.Vector3((xMin + xMax) / 2, 0.3, (h - 1.1) / 2);
    const v = new THREE.Vector3();
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);

    const apply = (d) => {
      cam.position.copy(target).addScaledVector(dir, d);
      cam.lookAt(target);
      cam.updateMatrixWorld();
    };
    const measure = () => {
      let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
      for (const p of pts) {
        v.copy(p).project(cam);
        minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
        minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      }
      // Bubble anchors are folded into the top edge, shifted by the bubble/HUD allowance
      for (const p of bubblePts) {
        v.copy(p).project(cam);
        maxY = Math.max(maxY, v.y + (fitTop - fitBubble));
      }
      return { minX, maxX, minY, maxY };
    };
    const fits = (d) => {
      apply(d);
      const b = measure();
      return b.minX >= -FIT_X && b.maxX <= FIT_X && b.minY >= fitBottom && b.maxY <= fitTop;
    };

    let d = 12;
    for (let iter = 0; iter < 4; iter++) {
      let lo = 4;
      let hi = 80;
      for (let i = 0; i < 26; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid; else lo = mid;
      }
      d = hi;
      apply(d);
      const b = measure();
      // Re-centre the projected kitchen inside the safe window
      const cxN = (b.minX + b.maxX) / 2;
      const cyN = (b.minY + b.maxY) / 2 - (fitTop + fitBottom) / 2;
      target.x += cxN * d * tanHalf * aspect;
      target.z -= (cyN * d * tanHalf) / Math.sin(elevation);
    }
    // Final fit after re-centring, with a hair of breathing room
    let lo = 4;
    let hi = 80;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid; else lo = mid;
    }
    d = hi * 1.01;

    // In portrait, place the work surface below the customer tickets and leave room for the hand controls.
    apply(d);
    const fb = measure();
    const slack = (fitTop - fb.maxY) + (fb.minY - fitBottom);
    if (slack > 0.05) {
      const portraitBias = this.sunset && !state.isVersus ? .16 : this.compact ? .36 : .22;
      const dy = (fitTop - (.3 + portraitBias * portrait) * slack) - fb.maxY;
      target.z += (dy * d * tanHalf) / Math.sin(elevation);
    }

    // Shift parallel to the image plane: move the pass below the arrivals
    // without changing perspective or stretching the station hit areas.
    if (this.compact) {
      const shift = this.sunset && !state.isVersus ? .14 * portrait :
        state.isVersus ? (this.focusTeam ? .045 : .035) : .075 * (1 - portrait);
      target.y += shift * d * tanHalf * Math.cos(elevation);
      target.z -= shift * d * tanHalf * Math.sin(elevation);
      // A small-screen versus view cuts through the far kitchen's aisle,
      // rather than clipping through the rival chef or their first worktop.
      if(this.focusTeam && this.sushiStall && aspect>1.35)
        target.x+=(this.focusTeam==='red'?1:-1)*.75;
    }
    this.baseCamTarget = target.clone();
    this.baseCamPos = target.clone().addScaledVector(dir, d);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamTarget);
  }

  syncState(state, localPlayerId) {
    this.isPreviewMode = false;
    this.localPlayerId = localPlayerId;
    this.latestState = state;

    const nextKey = `${state.mapKey ? state.mapKey + ':' + (state.stageId ?? '') : state.restaurantId}_${state.levelId || 'default'}_${state.isVersus ? 'vs' : 'coop'}_${state.width}_${state.height}`;
    const team = state.isVersus ? state.chefs?.find(c => c.id===localPlayerId)?.team ?? null : null;
    const needsCamera = this.currentLayoutKey !== nextKey || this.cameraTeam !== team;
    this._rebuildWorld(state.restaurantId, state.isVersus, state.stations, state.levelId, state, state.mapKey, state.stageId ?? '');
    if (needsCamera) {
      this._positionCamera(state);
      this._customersPrimed = false;
    }

    // Sync stations items, glow, and fires
    for (const st of state.stations) {
      const obj = this.stationObjs.get(st.id);
      if (!obj) continue;

      // Sync item mesh on station
      if (obj.itemAnchor && obj.currentItemId !== st.item) {
        obj.currentItemId = st.item;
        while (obj.itemAnchor.children.length > 0) {
          obj.itemAnchor.remove(obj.itemAnchor.children[0]);
        }
        if (st.item) {
          const mesh = createFoodMesh(st.item, SHOWDOWN_ROOMS[state.mapKey]?.counter ? state.mapKey : this.figureRestaurant, st.type);
          mesh.scale.setScalar(1.08);
          obj.itemAnchor.add(mesh);
        }
      }

      // Glow intensity when cooking / brewing / burning
      if (obj.glowMesh) {
        if (st.state === 'cooking' || st.state === 'brewing') {
          if (obj.glowMesh.material.opacity !== undefined) {
            obj.glowMesh.material.opacity = 0.75;
          }
        } else if (st.state === 'done' && st.burnProgress > 0.5) {
          if (obj.glowMesh.material.opacity !== undefined) {
            obj.glowMesh.material.opacity = 0.9;
          }
        } else if (obj.glowMesh.material.transparent) {
          obj.glowMesh.material.opacity = st.type === 'pizza_oven' ? 0.25 : 0.0;
        }
      }

      // Fire visibility
      if (obj.fireGroup) {
        obj.fireGroup.visible = Boolean(st.onFire);
      }
      obj.lastState = st;
    }

    // Sync customers across all teams
    const allCustomers = [];
    for (const t of Object.values(state.teams || {})) {
      if (t.customers) allCustomers.push(...t.customers);
    }
    const activeCustIds = new Set(allCustomers.map((c) => c.id));
    for (const [cid, cObj] of this.customerObjs.entries()) {
      if (!activeCustIds.has(cid)) {
        this.worldGroup.remove(cObj.root);
        const idx = this.pickMeshes.indexOf(cObj.root);
        if (idx !== -1) this.pickMeshes.splice(idx, 1);
        this.customerObjs.delete(cid);
      }
    }
    for (const cust of allCustomers) {
      let cObj = this.customerObjs.get(cust.id);
      if (!cObj) {
        // Buyers lean in over the pass at both measured Showdown counters.
        cObj = createCustomerModel(cust, this.figureRestaurant, this.compact,
          state.mapKey==='sd_burger' ? BURGER_LEAN : state.mapKey==='sd_sushi' && state.stageId==='vs_sushi' ? true
            : state.mapKey==='sd_sushi' && cust.slotIndex===3 ? SUSHI_DAY_Q4 : false);
        // Newly arriving customers walk in through the diner door (skip on first sync / reconnect)
        if (this._customersPrimed && this.dinerDoor) {
          const start = this.dinerDoor;
          cObj.root.position.set(start.x + (Math.random() - 0.5) * 0.4, 0, start.z);
          const dist = Math.hypot(cust.x - start.x, cust.y - start.z);
          cObj.walkSpeed = Math.max(2.6, dist / 2.2);
          cObj.walking = true;
        }
        this.worldGroup.add(cObj.root);
        this.pickMeshes.push(cObj.root);
        this.customerObjs.set(cust.id, cObj);
      }
      cObj.target.set(cust.x, 0, cust.y);
      cObj.data = cust;
    }
    this._customersPrimed = true;

    // Sync local player's Action Queue floor line!
    this._syncQueueVisual(state);
  }

  _syncChefs(chefs, dt) {
    const activeIds = new Set(chefs.map((c) => c.id));
    for (const [id, obj] of this.chefObjs.entries()) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(obj.root);
        this.chefObjs.delete(id);
      }
    }

    for (const c of chefs) {
      const isSelf = Boolean(c.id) && (c.id === this.localPlayerId || (this.isPreviewMode && c.id === 'preview_me'));
      let obj = this.chefObjs.get(c.id);
      if (!obj || obj.species !== c.species || obj.hat !== c.hat || obj.apronColor !== c.apronColor || obj.isAI !== Boolean(c.isAI)) {
        if (obj) this.worldGroup.remove(obj.root);
        obj = createChefModel(c, { isSelf, restaurantId: this.figureRestaurant, compact: this.compact, hemEase: chefs.indexOf(c) === 0 });
        if(SHOWDOWN_ROOMS[this.latestState?.mapKey]?.counter)obj.restaurantId=this.latestState.mapKey;
        obj.root.position.set(c.x, 0, c.y);
        obj.root.rotation.y = c.facing || 0;
        this.worldGroup.add(obj.root);
        this.chefObjs.set(c.id, obj);
        this._markChefPostGrade(obj);
      }

      // Live identity updates: PFP arriving/changing after spawn, local-player ring, name tag
      setChefAvatar(obj, c.avatarUrl || null);
      setChefSelf(obj, isSelf);
      setChefNameTag(obj, c.name, isSelf);

      // Smooth interpolation toward authoritative position
      const lerp = Math.min(1, dt * 18);
      obj.root.position.x += (c.x - obj.root.position.x) * lerp;
      obj.root.position.z += (c.y - obj.root.position.z) * lerp;

      // Smooth shortest-angle facing interpolation
      let diff = (c.facing || 0) - obj.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      obj.root.rotation.y += diff * Math.min(1, dt * 16);
      // r27b: Sunset Grill's figure plane leans back about its planted feet by one constant on every screen (turn and
      // gait still animate inside it; the ground ring, movement and gameplay coordinates stay flat). Other rooms: upright.
      const angle = this.sunset ? SUNSET_FIGURE_TILT : 0;
      this.figureAxis.set(Math.cos(obj.root.rotation.y), 0, Math.sin(obj.root.rotation.y));
      obj.figurePlane.quaternion.setFromAxisAngle(this.figureAxis, -angle);
      obj.figurePlane.scale.setScalar(1 + angle * .37);

      // Sync held items in Left & Right hands
      syncChefHeldMeshes(obj, c.hands || [null, null]);

      // Procedural posing: smoothed, dt-driven gait, carry and work blends (see poseChef above).
      poseChef(obj, c, dt);
      if (obj.animatedHands) {
        for (let i = 0; i < 2; i++) {
          if (c.hands?.[i]) {
            // The glove follows the fitted sleeve. Cancel its full linear
            // transform at the grip so round dishes keep their proportions
            // and stay level whatever the arm, lean or stride is doing.
            const elbow = obj.elbows[i], grip = obj.handAnchors[i];
            elbow.updateWorldMatrix(true, false);
            grip.matrixAutoUpdate = false;
            grip.matrix.copy(elbow.matrixWorld).invert().multiply(obj.root.matrixWorld)
              .scale(obj.bodyGroup.scale).setPosition(grip.position);
            grip.matrixWorldNeedsUpdate = true;
          }
        }
      }
      // Update the gaze and keep the name and optional portrait legible beside the chef.
      updateChefHeadBillboard(obj, this.camera);

      // Gentle pulse on the local player's neon selection ring
      if (obj.isSelf) {
        const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.05;
        obj.ring.scale.set(pulse, pulse, 1);
      }
    }
  }

  _placeChefNames() {
    // r28: one rule on every screen, in the LIVE projection. Each chef's obstacles are its body column and its real
    // head box (the dome and hat as they stand, so Sunset Grill's leaning figures count where they are drawn). Each
    // name tries both sides at its true anchor and on-screen size; the side with less overlap with the other chefs'
    // obstacles and the labels already placed (and less spill off the frame) wins.
    const V = new THREE.Vector3(), W = window.innerWidth;
    const camRight = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), camUp = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const P = v => this.project(v.x, v.y, v.z);
    const actors = [];
    for (const obj of this.chefObjs.values()) {
      if (!obj.nameTag?.visible) continue;
      obj.root.updateMatrixWorld(true);
      const scale = obj.bodyGroup.scale.y, {x, z} = obj.root.position;
      const chest = P(obj.bodyGroup.localToWorld(V.set(0, .95, 0))), foot = this.project(x, 0, z);
      const headC = P(obj.portrait.getWorldPosition(V)), r = HEAD_R_WORLD * scale * obj.figurePlane.scale.x;
      // The dome is a sphere: its outline is r along the camera's own axes; the hat adds .9 r above it.
      const hw = V.clone(), edge = P(hw.clone().addScaledVector(camRight, r)), top = P(hw.clone().addScaledVector(camUp, 1.9 * r)), low = P(hw.clone().addScaledVector(camUp, -r));
      if (!chest || !foot || !headC || !edge || !top || !low) continue;
      const hr = Math.abs(edge.x - headC.x), cr = .30 / HEAD_R_WORLD * hr;
      const body = [chest.x - cr, Math.min(chest.y, low.y), chest.x + cr, foot.y];
      const head = [headC.x - hr, top.y, headC.x + hr, low.y];
      actors.push({ obj, scale, boxes: [body, head] });
    }
    const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const labels = [];
    for (const actor of actors) {
      const { obj } = actor, tag = obj.nameTag;
      const candidates = [1, -1].map(side => {
        // The tag where it would really be drawn: place it, read its world anchor, size it along the camera's axes.
        updateChefNameTagPosition(obj, side); tag.updateMatrixWorld(true);
        const c0 = tag.getWorldPosition(new THREE.Vector3()), a = P(c0);
        const b = P(V.copy(c0).addScaledVector(camRight, tag.scale.x)), c = P(V.copy(c0).addScaledVector(camUp, tag.scale.y));
        if (!a || !b || !c) return { side, box: [0, 0, 0, 0], score: Infinity };
        const w = Math.hypot(b.x - a.x, b.y - a.y), h = Math.hypot(c.x - a.x, c.y - a.y), x0 = a.x - tag.center.x * w;
        const box = [x0, a.y - h / 2, x0 + w, a.y + h / 2];
        let score = (Math.max(0, -box[0]) + Math.max(0, box[2] - W)) * h;
        for (const other of actors) if (other !== actor) for (const ob of other.boxes) score += overlap(box, ob);
        for (const lb of labels) score += overlap(box, lb);
        return { box, side, score };
      });
      const best = candidates[0].score <= candidates[1].score ? candidates[0] : candidates[1];
      updateChefNameTagPosition(obj, best.side);
      labels.push(best.box);
    }
    this.nameLayout = labels;  // harness: the chosen label boxes in screen px
  }
  _syncQueueVisual(state) {
    while (this.queueLineGroup.children.length > 0) {
      const ch = this.queueLineGroup.children[0];
      this.queueLineGroup.remove(ch);
      ch.geometry?.dispose();
      ch.material?.dispose();
    }
    const me = state.chefs?.find((c) => c.id === this.localPlayerId);
    if (!me || !me.queue || me.queue.length === 0) return;

    const pts = [new THREE.Vector3(me.x, 0.08, me.y)];
    const supportFor = q => !q.walkOnly && this.stationObjs.get(`st_${q.x}_${q.y}`)?.root.userData.measuredSupport;
    for (const q of me.queue) {
      if (q.path && q.path.length > 0) {
        for (const wp of q.path) {
          pts.push(new THREE.Vector3(wp.x + 0.5, 0.08, wp.y + 0.5));
        }
      }
      const p=supportFor(q);
      pts.push(new THREE.Vector3(p?p[0]:q.x+.5, .14, p?p[2]:q.y+.5));
    }

    if (pts.length >= 2) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: '#ffd147', transparent: true, opacity: 0.9 })
      );
      this.queueLineGroup.add(line);
    }

    // Small glowing ring on each queued station or walked floor tile
    for (const q of me.queue) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.45, 20),
        new THREE.MeshBasicMaterial({
          color: q.walkOnly ? '#ffd147' : '#34c759',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      const p=supportFor(q);
      ring.position.set(p?p[0]:q.x+.5, p?p[1]+.058:q.walkOnly?.06:.95+this.counterLift, p?p[2]:q.y+.5);
      this.queueLineGroup.add(ring);
    }
  }

  handleEvents(events) {
    for (const ev of events) {
      const x = ev.x ?? 5.5;
      const z = ev.y ?? 3.5;
      if (ev.type === 'order_completed') {
        this.particles.burst({ x, y: 1.3, z, count: 16, color: [0xffd147, 0x34c759, 0xff7043, 0x42a5f5], speed: 2.8, rise: 2.6, life: 0.95, confetti: true });
      } else if (ev.type === 'double_serve') {
        this.particles.burst({ x, y: 1.5, z, count: 22, color: [0xffd147, 0xfff176, 0x34c759], speed: 3.4, rise: 3.0, life: 1.1, confetti: true });
      } else if (ev.type === 'showtime_fever') {
        const cx = ev.team === 'blue' ? 17.5 : 5.5;
        this.particles.burst({ x: cx, y: 2.2, z: 3.2, count: 36, color: [0xffd147, 0xff9f1c, 0xfff59d, 0xff5252], speed: 4.2, rise: 3.2, life: 1.5, confetti: true });
        this.triggerShake(0.24);
      } else if (ev.type === 'dish_served') {
        this.particles.burst({ x, y: 1.2, z, count: 8, color: 0xffd147, speed: 1.8, rise: 1.8, life: 0.65 });
      } else if (ev.type === 'item_combined') {
        this.particles.burst({ x, y: 1.15, z, count: 7, color: 0x66e088, speed: 1.4, rise: 1.5, life: 0.5 });
      } else if (ev.type === 'chop_done') {
        this.particles.burst({ x, y: 1.1, z, count: 8, color: 0x81d47e, speed: 1.5, rise: 1.4, life: 0.5 });
      } else if (ev.type === 'cook_done') {
        this.particles.burst({ x, y: 1.2, z, count: 6, color: 0xfff176, speed: 1.2, rise: 1.6, life: 0.55 });
      } else if (ev.type === 'food_burnt' || ev.type === 'kitchen_fire') {
        this.particles.burst({ x, y: 1.25, z, count: 12, color: [0xff5722, 0x262222, 0xffca28], speed: 2.0, rise: 2.2, life: 0.85 });
        if (ev.type === 'kitchen_fire') this.triggerShake(0.35);
      } else if (ev.type === 'fire_extinguished') {
        this.particles.burst({ x, y: 1.2, z, count: 16, color: [0xffffff, 0xb3e5fc], speed: 2.6, rise: 2.0, life: 0.75 });
      } else if (ev.type === 'chef_dash') {
        this.particles.burst({ x, y: 0.25, z, count: 5, color: 0xffffff, speed: 1.1, rise: 0.6, life: 0.35 });
      } else if (ev.type === 'rush_hour') {
        this.triggerShake(0.28);
      } else if (ev.type === 'match_finished') {
        const w = this.latestState?.width || 11;
        this.particles.burst({ x: w / 2, y: 2.5, z: 3, count: 40, color: [0xffd147, 0xe6493a, 0x2d8cf0, 0x34c759], speed: 4.5, rise: 3.2, life: 1.8, confetti: true });
      }
    }
  }

  projectCustomerTicket(cust) {
    const guest = this.customerObjs.get(cust.id);
    const a = this.sunset ? SUNSET_BUYER_TILT : 0;  // r27b: the anchor follows the buyer's constant Sunset Grill lean
    const h=customerTicketHeight(cust.vip,this.compact);
    return this.project(guest?.root.position.x ?? cust.x,h*Math.cos(a),(guest?.root.position.z ?? cust.y)-h*Math.sin(a));
  }

  project(worldX, worldY, worldZ) {
    const v = new THREE.Vector3(worldX, worldY, worldZ);
    v.project(this.camera);
    if (v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    return { x, y };
  }

  render(dt) {
    const now = performance.now() * 0.001;

    if (this.latestState?.chefs) {
      this._syncChefs(this.latestState.chefs, dt);
    }

    // Animate stations (chopping knife, flames, cooking steam, burn smoke)
    this.smokeAccum += dt;
    const emitSmoke = this.smokeAccum > 0.16;
    if (emitSmoke) this.smokeAccum = 0;

    for (const obj of this.stationObjs.values()) {
      const st = obj.lastState;
      if (!st) continue;

      if (obj.knife) {
        if (st.state === 'chopping') {
          obj.knife.position.y = obj.knifeRestY + 0.03 + Math.abs(Math.sin(now * 28)) * 0.16;
          obj.knife.rotation.x = Math.sin(now * 28) * 0.25;
        } else {
          obj.knife.position.y = obj.knifeRestY;
          obj.knife.rotation.x = 0;
        }
      }
      if (obj.basket) {
        const offset = st.state === 'done' || st.state === 'burnt' ? 0.105 : st.state === 'cooking' ? -0.057 : 0;
        const height = obj.basketRestY + offset;
        obj.basket.position.y = THREE.MathUtils.damp(obj.basket.position.y, height, 14, dt);
      }
        if (obj.lid) {
          if(obj.riceDisplay){
            obj.lid.visible=st.state==='cooking';
            obj.riceDisplay.visible=!st.item && !obj.lid.visible;
          }
        const angle = st.state === 'cooking' ? 0 : -0.96;
        obj.lid.rotation.x = THREE.MathUtils.damp(obj.lid.rotation.x, angle, 14, dt);
        obj.itemAnchor.visible = obj.lid.rotation.x < -0.4;
      }

      if (obj.fireGroup && st.onFire) {
        const flicker = 0.85 + Math.sin(now * 22 + st.x) * 0.22;
        obj.fireGroup.scale.set(1, flicker, 1);
        obj.fireGroup.rotation.y = now * 3;
      }

      if (emitSmoke) {
        const p=obj.root.userData.measuredSupport, x=p?p[0]:st.x+.5, z=p?p[2]:st.y+.5;
        if (st.onFire || st.state === 'burnt' || (st.state === 'done' && st.burnProgress > 0.55)) {
          this.particles.puffSmoke(x, z, true);
        } else if (st.state === 'cooking') {
          this.particles.puffSmoke(x, z, false);
        }
      }
    }

    // Animate customers (happy bounce vs impatient angry wiggle!)
    for (const cObj of this.customerObjs.values()) {
      const cust = cObj.data;
      if (!cust) continue;
      const tilt = this.sunset ? SUNSET_BUYER_TILT : 0;  // r27b: constant Sunset Grill lean, every screen
      this.figureAxis.set(Math.cos(cObj.root.rotation.y), 0, Math.sin(cObj.root.rotation.y));
      cObj.body.quaternion.setFromAxisAngle(this.figureAxis, -tilt);
      if (updateCustomerWalk(cObj, dt)) continue;
      const ratio = cust.patience / Math.max(1, cust.maxPatience);
      const excited = ratio >= 0.3 && Array.isArray(cust.items) && cust.items.some((it) => it.served);
      if (ratio < 0.3) {
        cObj.body.position.y = Math.abs(Math.sin(now * 16 + cObj.phase)) * 0.12;
        cObj.head.rotation.z = Math.sin(now * 24 + cObj.phase) * 0.14;
        poseCustomerArms(cObj, 'impatient', now);
      } else if (excited) {
        cObj.body.position.y = Math.abs(Math.sin(now * 9 + cObj.phase)) * 0.08;
        cObj.head.rotation.z = Math.sin(now * 6 + cObj.phase) * 0.08;
        poseCustomerArms(cObj, 'excited', now);
      } else {
        cObj.body.position.y = Math.sin(now * 2.8 + cObj.phase) * 0.012;
        cObj.body.rotateY(cObj.head.rotation.y > 0 ? .20 : -.20);
        cObj.head.rotation.z = Math.sin(now * 2 + cObj.phase) * 0.04;
        poseCustomerArms(cObj, 'idle', now);
      }
    }

    // Subtle idle lobby orbit or gameplay screen shake
    if (this.isPreviewMode && this.baseCamPos && this.baseCamTarget) {
      this.previewAngle += dt * 0.22;
      this.camera.position.set(
        this.baseCamPos.x + Math.sin(this.previewAngle) * 1.4,
        this.baseCamPos.y + Math.cos(this.previewAngle * 0.7) * 0.25,
        this.baseCamPos.z
      );
      this.camera.lookAt(this.baseCamTarget);
    } else if (this.baseCamPos && this.baseCamTarget) {
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        const mag = this.shakeTimer * 0.32;
        this.camera.position.set(
          this.baseCamPos.x + (Math.random() - 0.5) * mag,
          this.baseCamPos.y + (Math.random() - 0.5) * mag,
          this.baseCamPos.z
        );
      } else {
        this.camera.position.copy(this.baseCamPos);
      }
      this.camera.lookAt(this.baseCamTarget);
    }

    // Pulse hover ring gently
    if (this.hoverRing.visible) {
      const s = 1 + Math.sin(now * 8) * 0.06;
      this.hoverRing.scale.set(s, s, 1);
    }

    this.particles.update(dt);
    this.camera.updateMatrixWorld();
    this._placeChefNames();
    if (!this.postGrade && !this.worldGrade) { this.renderer.render(this.scene, this.camera); return; }
    // Measured Showdown rooms: the room and its grade, then the post-grade sets (see _setupPostGrade).
    const r = this.renderer, cam = this.camera, bg = this.scene.background, autoClear = r.autoClear, shadows = r.shadowMap.autoUpdate;
    if (this.postLightRef) { const k = this._lightLevel() / this.postLightRef; for (const [m, base] of this.postGlow) m.emissiveIntensity = base * (m.userData.glowCurve ? Math.pow(Math.min(k, 1), m.userData.glowCurve) : k); }
    if (this.worldGrade && this.gradeCam) {
      // r27: every material takes the grade (room pass) and the frozen eye for highlights and fog (both passes)
      // through the frozen camera (WorldGrade.js); the quad stays hidden but keeps its texture, colour and opacity
      // (round moods still drive those).
      patchWorldGradeTree(this.scene, this.vignette);
      updateWorldGrade(cam, this.gradeCam, this.vignette.material);
      worldGradeUniforms.uWGOn.value = 1; worldGradeUniforms.uWGView.value = 1;
    }
    r.render(this.scene, cam);
    worldGradeUniforms.uWGOn.value = 0;
    if (!this.postGrade) { worldGradeUniforms.uWGView.value = 0; return; }  // Sunset Grill: one pass
    // info counts both passes (the first pass resets it after its shadow maps, as a single pass would).
    r.info.autoReset = false;
    cam.layers.set(POST_LAYER); this.scene.background = null; r.autoClear = false; r.shadowMap.autoUpdate = false;
    r.render(this.scene, cam);
    cam.layers.set(0); this.scene.background = bg; r.autoClear = autoClear; r.shadowMap.autoUpdate = shadows; r.info.autoReset = true;
    worldGradeUniforms.uWGView.value = 0;
  }
}
