import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bakeGroup, makeInstanced, shade, lam, phong } from './RenderUtils.js';
import { CAMPAIGN_ART, FESTIVAL_ART } from './RestaurantArt.js';
import { buildSushiRoom, sushiFloorTexture } from './SushiRoom.js';
import { createFoodMesh } from './FoodModels.js';
import { pilotModelsReady } from './PilotModels.js';
import { timberBoards } from './Timber.js';
import { buildSunsetRear, buildDinerRear } from './RoomParts.js';

// ==================== DINER ROOM AROUND THE KITCHEN ====================
// World layout: kitchen tiles span x 0..W, z 0..H. Customers queue at z ~ -0.65 behind
// the serving counter (row 0). The room wraps the kitchen: back wall (door, windows,
// jukebox, sign) behind the customers, booths + stools on both sides and in front.

const ROOM_SIDE = 7.5;   // diner width on each side of the kitchen
const ROOM_FRONT = 9;    // diner depth in front of the kitchen (toward the camera)
const ROOM_BACK = -5.65; // room behind the serving pass
const WALL_H = 4.4;

const BURGER_PALETTE = {
  dinerA: '#a1c9e0', dinerB: '#fff7fc',
  kitchenA: '#b1cfe1', kitchenB: '#fffaff',
  wall: '#acadcc', wainscot: '#6c7798', trim: '#d27a9b',
  seat: '#dc526c', seatBack: '#ff7587', table: '#ffa0ae',
  stoolSeat: '#ff6678', chrome: '#d9deee', window: '#bcecff', door: '#5c86a1', bg: '#767593',
};

const BAMBOO_PALETTE = {
  dinerA: '#414c45', dinerB: '#bdc0a0',
  kitchenA: '#35434f', kitchenB: '#3e4c58',
  wall: '#a9b8a7', wainscot: '#6c5448', trim: '#c28e66',
  seat: '#b74e48', seatBack: '#de7763', table: '#edbf87',
  stoolSeat: '#d65b4d', chrome: '#c4b9a6', window: '#c6dbd6', door: '#446866', bg: '#574552',
};

export function getDinerPalette(restaurantId, theme) {
  if (FESTIVAL_ART[theme?.setting]) return FESTIVAL_ART[theme.setting].room;
  if (restaurantId === 'sushi_bar') return BAMBOO_PALETTE;
  if (restaurantId==='burger_diner' && theme?.compactService) return {...BURGER_PALETTE,
    kitchenA:'#6fbde6',kitchenB:'#ffffff',dinerA:'#8ac6e8',dinerB:'#f6fbff',
    wall:'#576578',wainscot:'#435064',seat:'#ce3546',seatBack:'#eb4858',table:'#ff9b9e'};
  if (restaurantId === 'burger_diner' || !theme) return BURGER_PALETTE;
  const art = CAMPAIGN_ART[restaurantId];
  if (art) return {
    dinerA: art.dining[0], dinerB: art.dining[1], kitchenA: art.kitchen[0], kitchenB: art.kitchen[1],
    wall: art.wall, wainscot: art.panel, trim: art.counter.trim, seat: art.vinyl,
    seatBack: art.vinyl, table: art.table, stoolSeat: art.vinyl, chrome: '#c8cdd1',
    window: '#c8e0e2', door: art.panel, bg: art.fog,
  };
  const accent = theme.accent || '#e6493a';
  const trim = theme.trimColor || accent;
  return {
    dinerA: shade(trim, 0.27, -0.18),
    dinerB: theme.wallColor || '#f6f1e8',
    kitchenA: theme.floorB || '#e8e0d2',
    kitchenB: theme.floorA || '#ffffff',
    wall: shade(trim, -0.3, -0.1),
    wainscot: shade(trim, -0.22, -0.1),
    trim: accent,
    seat: accent,
    seatBack: shade(accent, 0.16),
    table: theme.counterTop || '#ffffff',
    stoolSeat: shade(accent, 0.1),
    chrome: '#d9dee6',
    window: '#a9dcff',
    door: shade(trim, 0.05),
    bg: shade(trim, -0.42, -0.15),
  };
}

function checkerTexture(a, b) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);
  ctx.strokeStyle = 'rgba(20, 30, 60, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  ctx.strokeRect(1, 1, 62, 62);
  ctx.strokeRect(65, 65, 62, 62);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Floor-level illumination from a shop window. World-space projection keeps
// the falloff attached to the stall as the camera changes aspect or team.
function windowSpill(w, d, night) {
  const c=document.createElement('canvas'); c.width=256;c.height=256;
  const ctx=c.getContext('2d');
  const grad=ctx.createRadialGradient(128,40,6,128,66,164);
  grad.addColorStop(0,night?'#ff9d62dd':'#ffe1a3b8');
  grad.addColorStop(.44,night?'#ff724b91':'#ffc7767f');
  grad.addColorStop(1,'#fb995900');
  ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
  ctx.globalCompositeOperation='destination-out';
  ctx.fillStyle=night?'rgba(0,0,0,.36)':'rgba(0,0,0,.60)';
  if(night) {
    for(let i=0;i<27;i++) ctx.fillRect((i*67)%256,8+i*9,24+(i*13)%81,1+i%2);
  } else {
    ctx.transform(1,0,-.52,1,0,0);
    for(let i=0;i<7;i++) ctx.fillRect(i*57,0,8,256);
    ctx.fillRect(0,120,440,7);
  }
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const light=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({
    map:tex,transparent:true,opacity:night ? .55 : .24,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  light.rotation.x=-Math.PI/2;light.position.y=.009;
  return light;
}

function textTexture(text, { w = 256, h = 96, bg = null, color = '#ff4d8d', glow = '#ff4d8d', font = '900 54px system-ui, sans-serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 16);
    ctx.fill();
  }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Rotates a local (x, z) offset by yaw and adds the unit centre. */
function place(cx, cz, yaw, lx, ly, lz, extra = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: cx + lx * c + lz * s, y: ly, z: cz - lx * s + lz * c, ry: yaw, ...extra };
}

const tableDishes = new Map();
// r26 measured Burger diner: per-dish colour gains for the two far table burgers (left, right), on the baked colours.
// gain: [r, g, b, white] on the fillings and plate (weighted by saturation); bunGain: [r, g, b] on the bun.
// r28: the right (far) burger sits a little right and back and is 1.4x, as large as the reference's on its table.
const GRADED_DISH = [{ gain: [1.4, 1.2, 1.2, 1.25], bunGain: [2.4, 1.5, 2.6] }, { gain: [1.4, 1.2, 1.2, 1.25], bunGain: [1.24, 0.81, 2.7], scale: 1.4, dx: .128, dz: -.07 }];
const GRADED_BUN = 'dd8f37', GRADED_BUN_GLOW = '#6a2a06';
const NIGHT_PIT_GAIN = [1.85, 2.4, 2.5];

function addTableDish(group, restaurantId, dish, spots, pale = 0) {
  const key = dish + ':' + pilotModelsReady() + (pale ? ':pale' + pale : '');
  if (!tableDishes.has(key)) {
    const model = createFoodMesh(dish, restaurantId);
    // Baking consumes its inputs, so leave the shared gameplay assets intact.
    model.traverse(part => {
      if (!part.isMesh) return;
      part.geometry = part.geometry.clone();
      part.material = part.material.clone();
      if (pale && part.material.color) part.material.color.lerp(new THREE.Color('#ffffff'), pale);
    });
    tableDishes.set(key, bakeGroup(model));
  }
  for (const mesh of tableDishes.get(key)) {
    group.add(makeInstanced(mesh.geometry, mesh.material, spots));
  }
}

// r26 measured Burger diner: the far table burgers as one lit, opaque mesh per material bucket (the same draw
// calls as the instanced version). Each dish carries its own gain on the baked colours, weighted by saturation:
// bun, cheese and lettuce take the warm gain, the near-white plate and sesame the neutral one. The meshes are a
// post-grade set (SceneManager._setupPostGrade): the day-window wash (alpha ~0.46 over the far tables)
// otherwise caps a bun near R 165 against the reference's 230.
function addGradedDishes(group, restaurantId, dish, spots) {
  const model = createFoodMesh(dish, restaurantId);
  model.traverse(part => { if (part.isMesh) { part.geometry = part.geometry.clone(); part.material = part.material.clone(); } });
  // The bun is split out into its own lit material (its own bake bucket), so it can carry a soft warm self-light
  // that flattens its shading toward the reference's evenly lit buns without lifting the plate or the fillings.
  model.updateMatrixWorld(true);
  const bunModel = new THREE.Group(), buns = [];
  model.traverse(part => { if (part.isMesh && part.material.color?.getHexString() === GRADED_BUN) buns.push(part); });
  for (const part of buns) {
    bunModel.add(new THREE.Mesh(part.geometry.clone().applyMatrix4(part.matrixWorld), part.material));
    part.removeFromParent(); part.geometry.dispose();
  }
  const bunBaked = buns.length ? bakeGroup(bunModel) : [];
  const baked = [...bakeGroup(model), ...bunBaked], m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (const mesh of baked) {
    const bun = bunBaked.includes(mesh);
    const parts = spots.map(({ x, y, z, sx = 1, sy = 1, sz = 1, gain, bunGain }) => {
      const g = mesh.geometry.clone(), c = g.attributes.color;
      for (let i = 0; i < c.count; i++) {
        const r = c.getX(i), gg = c.getY(i), b = c.getZ(i), t = Math.min(1, Math.max(0, (Math.max(r, gg, b) - Math.min(r, gg, b) - .1) / .3));
        if (bun) c.setXYZ(i, r * bunGain[0], gg * bunGain[1], b * bunGain[2]);
        else c.setXYZ(i, r * (gain[3] + (gain[0] - gain[3]) * t), gg * (gain[3] + (gain[1] - gain[3]) * t), b * (gain[3] + (gain[2] - gain[3]) * t));
      }
      return g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    });
    // Lambert: lit by the room's lights (and its time-of-day state) like the rest, without the standard
    // material's sheen, which put a pale cap on the far buns.
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: mesh.material.side,
      emissive: bun ? GRADED_BUN_GLOW : mesh.material.emissive, emissiveIntensity: bun ? 1 : mesh.material.emissiveIntensity });
    mesh.material.dispose();
    const merged = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach(p => p.dispose()); mesh.geometry.dispose();
    merged.userData.postGrade = true;
    group.add(merged);
  }
}

function buildBooths(units, pal, restaurantId) {
  const dish = CAMPAIGN_ART[restaurantId]?.dish ?? (restaurantId === 'sushi_bar' ? 'salmon_nigiri' : restaurantId==='burger_diner'?'classic_burger':null);
  const parts = {
    top: [], band: [], pedestal: [], foot: [], seat: [], base: [], back: [],
    bottle: [], cap: [], plate: [], bun: [], patty: [], bunTop: [],
    rib: [], welt: [], serving: [],
  };
  units.forEach(({ x, z, yaw }, i) => {
    parts.top.push(place(x, z, yaw, 0, 0.74, 0));
    parts.band.push(place(x, z, yaw, 0, 0.705, 0));
    parts.pedestal.push(place(x, z, yaw, 0, 0.36, 0));
    parts.foot.push(place(x, z, yaw, 0, 0.015, 0));
    for (const side of [-1, 1]) {
      parts.seat.push(place(x, z, yaw, 0, 0.44, side * 0.64));
      parts.base.push(place(x, z, yaw, 0, 0.18, side * 0.64));
      parts.back.push(place(x, z, yaw, 0, 0.86, side * 0.9));
      parts.welt.push(place(x, z, yaw, 0, 1.18, side * .88));
      for (const dx of [-.35, 0, .35]) parts.rib.push(place(x, z, yaw, dx, .90, side*.797));
    }
    if (i % 2 === 0) {
      parts.bottle.push(place(x, z, yaw, 0.34, 0.85, -0.12, { color: '#e53935' }));
      parts.cap.push(place(x, z, yaw, 0.34, 0.95, -0.12, { color: '#ffffff' }));
      parts.bottle.push(place(x, z, yaw, 0.38, 0.85, 0.02, { color: '#ffc928' }));
      parts.cap.push(place(x, z, yaw, 0.38, 0.95, 0.02, { color: '#e53935' }));
      if (dish) {
        parts.serving.push(place(x, z, yaw, -.12, .775, .04, {sx:.84, sy:.84, sz:.84}));
      } else {
        parts.plate.push(place(x, z, yaw, -0.12, 0.785, 0.05));
        parts.bun.push(place(x, z, yaw, -0.12, 0.81, 0.05));
        parts.patty.push(place(x, z, yaw, -0.12, 0.84, 0.05));
        parts.bunTop.push(place(x, z, yaw, -0.12, 0.865, 0.05));
      }
    }
  });

  const g = new THREE.Group();
  const chrome = phong(pal.chrome);
  g.add(makeInstanced(new RoundedBoxGeometry(1.05, 0.06, 0.72, 1, 0.025), lam(pal.table, 0.3), parts.top, { receiveShadow: true }));
  if(restaurantId==='burger_diner'){
    const planks=[];
    for(const {x,z,yaw} of units)for(let j=0;j<3;j++){
      planks.push(place(x,z,yaw,0,.776+(j%2)*.006,(j-1)*.229,
        {sx:1.03,sy:.032,sz:.217,color:['#eb887e','#f8a094','#e79586'][j]}));
    }
    g.add(timberBoards(planks));
  }
  g.add(makeInstanced(new THREE.BoxGeometry(1.0, 0.03, 0.68), chrome, parts.band));
  g.add(makeInstanced(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 8), chrome, parts.pedestal));
  g.add(makeInstanced(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 12), chrome, parts.foot));
  g.add(makeInstanced(new RoundedBoxGeometry(1.12, 0.14, 0.5, 1, 0.05), lam(pal.seat, 0.45), parts.seat));
  g.add(makeInstanced(new RoundedBoxGeometry(1.06,.36,.44,2,.038),lam(shade(pal.seat,-.15)),parts.base));
  g.add(makeInstanced(new RoundedBoxGeometry(1.12, 0.78, 0.2, 1, 0.08), lam(pal.seatBack, 0.45), parts.back));
  g.add(makeInstanced(new RoundedBoxGeometry(.24, .47, .08, 2, .037), lam(restaurantId === 'burger_diner' ? '#ffb9bf' : pal.seatBack), parts.rib));
  g.add(makeInstanced(new RoundedBoxGeometry(1.05,.035,.155,2,.016),lam(pal === BURGER_PALETTE ? '#fff2fa' : '#edd6a6'), parts.welt));
  if (parts.bottle.length) {
    g.add(makeInstanced(new THREE.CylinderGeometry(0.038, 0.042, 0.17, 8), lam('#ffffff', 0.35), parts.bottle));
    g.add(makeInstanced(new THREE.ConeGeometry(0.03, 0.06, 8), lam('#ffffff', 0.35), parts.cap));
  }
  if (parts.serving.length) addTableDish(g, restaurantId, dish, parts.serving);
  if (parts.plate.length) {
    g.add(makeInstanced(new THREE.CylinderGeometry(0.16, 0.13, 0.025, 16), lam('#ffffff', 0.25), parts.plate));
    g.add(makeInstanced(new THREE.CylinderGeometry(0.1, 0.09, 0.04, 12), lam('#e8a856', 0.6), parts.bun));
    g.add(makeInstanced(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 12), lam('#6b3b23', 0.7), parts.patty));
    const bunTopGeo = new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    bunTopGeo.scale(1, 0.6, 1);
    g.add(makeInstanced(bunTopGeo, lam('#e8a856', 0.6), parts.bunTop));
  }
  return g;
}

function buildStools(spots, pal) {
  const g = new THREE.Group();
  const chrome = phong(pal.chrome);
  g.add(makeInstanced(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 12), chrome, spots.map((p) => ({ ...p, y: 0.015 }))));
  g.add(makeInstanced(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), chrome, spots.map((p) => ({ ...p, y: 0.32 }))));
  g.add(makeInstanced(new THREE.CylinderGeometry(0.2, 0.18, 0.09, 14), lam(pal.stoolSeat, 0.4), spots.map((p) => ({ ...p, y: 0.66 }))));
  g.add(makeInstanced(new THREE.TorusGeometry(0.19, 0.018, 6, 16), chrome, spots.map((p) => ({ ...p, y: 0.63, rx: Math.PI / 2 }))));
  g.add(makeInstanced(new THREE.LatheGeometry([[.0,.059],[.14,.059],[.188,.045],[.205,.023],[.201,0]].map(([x,y])=>new THREE.Vector2(x,y)),20),
    lam(pal.stoolSeat),spots.map(p=>({...p,y:.684}))));
  g.add(makeInstanced(new THREE.TorusGeometry(.133,.014,6,18),chrome,spots.map(p=>({...p,y:.25,rx:Math.PI/2}))));
  return g;
}

function buildJukebox(pal) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.95, 1.35, 0.62, 1, 0.08), lam(pal.trim, 0.4, 0.1));
  body.position.y = 0.68;
  g.add(body);
  const dome = new THREE.Shape();
  dome.moveTo(-.46,1.17);
  dome.lineTo(-.46,1.36);
  dome.absarc(0,1.36,.46,Math.PI,0,true);
  dome.lineTo(.46,1.17);
  dome.closePath();
  const hood = new THREE.Mesh(new THREE.ExtrudeGeometry(dome,{depth:.51,bevelThickness:.025,
    bevelSize:.025,bevelSegments:2}),phong('#873d51',36));
  hood.position.z=-.26;
  g.add(hood);
  for(const [r,color] of [[.41,'#ffd489'],[.325,'#8be8e4']]) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(r,.025,8,28,Math.PI),
      new THREE.MeshBasicMaterial({color}));
    halo.position.set(0,1.35,.30);
    g.add(halo);
  }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.04), new THREE.MeshLambertMaterial({ color: '#ffe082', emissive: '#ff9f1c', emissiveIntensity: 0.9 }));
  panel.position.set(0, 1.05, 0.31);
  g.add(panel);
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 18), lam('#20232b', 0.7));
  grille.rotation.x = Math.PI / 2;
  grille.position.set(0, 0.45, 0.31);
  g.add(grille);
  for(let i=-2;i<=2;i++) {
    const bar=new THREE.Mesh(new THREE.BoxGeometry(.37-Math.abs(i)*.045,.018,.035),phong('#c9cccb',42));
    bar.position.set(0,.45+i*.068,.35);
    g.add(bar);
  }
  for(let i=0;i<5;i++) {
    const key=new THREE.Mesh(new RoundedBoxGeometry(.077,.047,.045,1,.008),lam('#fff2cc'));
    key.position.set((i-2)*.097,.74,.34);
    g.add(key);
  }
  for (const sx of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), new THREE.MeshLambertMaterial({ color: '#7ee0ff', emissive: '#29b6f6', emissiveIntensity: 0.8 }));
    tube.position.set(sx * 0.43, 0.75, 0.3);
    g.add(tube);
  }
  bakeGroup(g, { castShadow: true, lambert: true });
  return g;
}

function buildDoor(pal) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(1.35,2.35,.12,2,.034),lam('#e9edf2',.4));
  frame.position.y = 1.175;
  g.add(frame);
  const panel = new THREE.Mesh(new RoundedBoxGeometry(1.12,2.18,.14,2,.036),lam(pal.door,.45));
  panel.position.y = 1.1;
  g.add(panel);
  const kick=new THREE.Mesh(new RoundedBoxGeometry(.98,.25,.033,2,.013),phong('#9caeb3',29));
  kick.position.set(0,.19,.078);g.add(kick);
  const port = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 18), new THREE.MeshLambertMaterial({ color: pal.window, emissive: pal.window, emissiveIntensity: 0.35 }));
  port.rotation.x = Math.PI / 2;
  port.position.y = 1.55;
  g.add(port);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 18), phong('#d9dee6'));
  ring.position.set(0, 1.55, 0.08);
  g.add(ring);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.06), phong('#d9dee6'));
  handle.position.set(0.42, 1.05, 0.1);
  g.add(handle);
  bakeGroup(g, { lambert: true });
  return g;
}

function buildPlant() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 10), lam('#e8ecf2', 0.5));
  pot.position.y = 0.25;
  g.add(pot);
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), lam('#3faa5a', 0.75));
  bush.position.y = 0.78;
  g.add(bush);
  const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), lam('#58c46f', 0.75));
  bush2.position.set(0.15, 1.08, 0.05);
  g.add(bush2);
  bakeGroup(g, { castShadow: true, lambert: true });
  return g;
}

/**
 * Builds the whole diner room. Returns { group, kitchenFloor, bounds, palette, doorPosition }.
 * `signTexture` (optional) is the level / restaurant marquee hung on the back wall.
 */
export function createDinerEnvironment({ restaurantId, theme, width: W, height: H, isVersus = false, signTexture = null }) {
  const recessedDiner=theme.compactService && restaurantId==='burger_diner' && !theme.setting;
  const sunset = theme?.setting === 'sunset_grill';
  const BACK_Z = sunset ? -6.3 : recessedDiner ? -6.0 : ROOM_BACK;
  const pal = getDinerPalette(restaurantId, theme);
  const group = new THREE.Group();
  const storefront = restaurantId === 'sushi_bar' && theme.compactService;
  const x0 = storefront ? -35 : -ROOM_SIDE;
  const x1 = W - x0;
  const z1 = H + ROOM_FRONT;
  const roomW = x1 - x0;
  const roomD = z1 - BACK_Z;

  // Floors: tiles come from one repeating texture, UVs are in world units (1 tile = 1 unit).
  // Only the strip customers stand on (and the kitchen) receive shadows; the rest skips the
  // shadow lookup entirely, which matters on fill-rate-bound phone GPUs.
  const sushi = restaurantId === 'sushi_bar';
  const market = theme?.setting === 'night_market';
  const dinerTex = sushi ? sushiFloorTexture(pal, false, storefront ? 2 : 4) : checkerTexture(pal.dinerA, pal.dinerB);
  // Tatami mats are 3.2 x 1.6 units (6.4 x 3.2 with the long side toward the camera beside a
  // storefront kitchen, as in the references); the sunset room has small dark tiles.
  if (sushi) dinerTex.repeat.set(.15625, .15625);
  if (sushi && storefront) { dinerTex.repeat.set(.078125, .078125); dinerTex.rotation = Math.PI / 2; }
  if (sunset) dinerTex.repeat.set(1.4, 1.4);
  const dinerMat = new THREE.MeshLambertMaterial({ map: dinerTex,
    color: storefront || sunset ? '#ffffff' : theme.compactService ? '#f5fcff' : '#ffffff' });
  const floorPiece = (xa, xb, za, zb, receive) => {
    const geo = new THREE.PlaneGeometry(xb - xa, zb - za);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (xa + uv.getX(i) * (xb - xa)), (-zb + uv.getY(i) * (zb - za)));
    }
    const m = new THREE.Mesh(geo, dinerMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((xa + xb) / 2, -0.004, (za + zb) / 2);
    m.receiveShadow = receive;
    group.add(m);
  };
  floorPiece(-1.2, W + 1.2, BACK_Z, 0, true);
  floorPiece(x0, -1.2, BACK_Z, z1, false);
  floorPiece(W + 1.2, x1, BACK_Z, z1, false);
  floorPiece(-1.2, W + 1.2, H, z1, false);
  floorPiece(-1.2, 0, 0, H, false);
  floorPiece(W, W + 1.2, 0, H, false);
  if (storefront) floorPiece(x0, x1, -9, BACK_Z, false);

  const kitchenTex = sushi ? sushiFloorTexture(pal, true) : checkerTexture(pal.kitchenA, pal.kitchenB);
  const freq=sushi?.60:sunset?.81:recessedDiner?1:.89;
  kitchenTex.repeat.set(W*freq,H*freq);
  const kitchenFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshLambertMaterial({ map: kitchenTex })
  );
  kitchenFloor.rotation.x = -Math.PI / 2;
  kitchenFloor.position.set(W / 2, 0.002, H / 2);
  kitchenFloor.receiveShadow = true;
  // r26 measured night Sushi: the cooks' slate reads a lighter, greyer stone in the reference, (66,49,59) against
  // our (45,21,28) under the night grade.
  if (theme.mapKey === 'sd_sushi' && market) kitchenFloor.material.color.setRGB(...NIGHT_PIT_GAIN);
  group.add(kitchenFloor);
  if(recessedDiner) {
    // The long blue insets break up the surrounding checker field just
    // as the smaller runner does inside the pass.
    const insets=[];
    for(const x of [-2.95,W+2.95]) for(const [z,d] of [[0,3.5],[6.25,5.6]]) insets.push({x,z,d});
    const field=new THREE.PlaneGeometry(1,1);
    group.add(makeInstanced(field,lam('#f4fbff'),insets.map(({x,z,d})=>({x,y:.004,z,sx:3.22,sy:d+.12,rx:-Math.PI/2}))));
    group.add(makeInstanced(field,lam('#a2c8e2'),insets.map(({x,z,d})=>({x,y:.007,z,sx:3.1,sy:d,rx:-Math.PI/2})),
      {receiveShadow:true}));
  }
  if (market) {
    // Warm light from the shop pools on the paving beside each kitchen.
    const kitchenW=isVersus?(W-1)/2:W;
    for(let i=0;i<(isVersus?2:1);i++) {
      const center=i*(kitchenW+1)+kitchenW/2;
      for(const side of [-1,1]) {
        const pool=windowSpill(5.8,7.2,true);
        pool.position.x=center+side*(kitchenW/2+.15);pool.position.z=.90;
        group.add(pool);
      }
    }
  }
  if (theme.compactService && !sushi) {
    // Diner: the runner measured 143 px against 169 px in the reference, so it is 0.846 as long.
    const matWidth = sunset?2.53:2.45, matDepth = H * (sunset?.64:.457);
    const rubber = lam(sunset ? '#9fa37e' : '#8fb6d2');
    const ridges = [];
    const halfKitchen = (W-1)/4;
    const centers = isVersus ? [halfKitchen, W-halfKitchen] : [W/2];
    for (const x of centers) {
      // Sunset's cream surround is paint on the floor, not a raised kerb.
      if(sunset){
        const edging=new THREE.Mesh(new THREE.PlaneGeometry(matWidth+.62,matDepth+.45),lam('#eed5a8'));
        edging.rotation.x=-Math.PI/2;edging.position.set(x,.0045,H/2);
        edging.receiveShadow=true;group.add(edging);
      }
      const runner = new THREE.Mesh(new RoundedBoxGeometry(matWidth, sunset?.008:.035, matDepth, 2, sunset?.004:.017), rubber);
      runner.position.set(x, sunset?.007:.022, H/2);
      runner.receiveShadow = true;
      group.add(runner);
      if (!sunset) for (let i of [-1,1]) ridges.push({x: x+i*(matWidth/2-.04), y:.041, z:H/2});
    }
    group.add(makeInstanced(new THREE.BoxGeometry(.018,.007,matDepth-.17),
      lam(sunset ? '#beb891' : '#bcd9ea'), ridges, {receiveShadow:true}));
  }

  if (storefront) {
    const measured = theme.mapKey === 'sd_sushi';
    const storefrontZ = measured ? -4.85 : -2.35;
    const room = buildSushiRoom(W, H, storefrontZ, theme.setting === 'night_market', true, measured);
    group.add(room.group);
    return { group, kitchenFloor, palette: pal, doorPosition: room.doorPosition, lamps: room.lamps,
      bounds: { x0, x1, z0: storefrontZ, z1, wallH: WALL_H } };
  }
  const bays = isVersus ? [[0, (W-1)/2], [(W+1)/2, W]] : [[0, W]];
  if (sunset || recessedDiner) {
    // Both rooms are modelled as their own set; nothing is shared with the plank-walled diner below.
    const rear = sunset
      ? buildSunsetRear({ bays, x0, x1, z1, backZ: BACK_Z, floorMaterial: dinerMat })
      : buildDinerRear({ bays, x0, x1, z1, backZ: BACK_Z, measured: theme.mapKey === 'sd_burger' });
    group.add(rear.group);
    // Burger Showdown: the booth burgers are smaller (0.7x); r25/r26: full-colour, lifted warm per dish (see addGradedDishes).
    if (rear.dishes && theme.mapKey === 'sd_burger') addGradedDishes(group, restaurantId, 'classic_burger', rear.dishes.map(([x, y, z], i) => { const g = GRADED_DISH[i] ?? GRADED_DISH[0], s = g.scale ?? 1.05; return { x: x + (g.dx ?? 0), y, z: z + (g.dz ?? 0), sx: s, sy: s, sz: s, ...g }; }));
    else if (rear.dishes) addTableDish(group, restaurantId, 'classic_burger', rear.dishes.map(([x, y, z]) => ({ x, y, z, sx: 1.5, sy: 1.5, sz: 1.5 })), 0);
    return { group, kitchenFloor, palette: pal, doorPosition: rear.doorPosition, lamps: rear.lamps,
      bounds: { x0, x1, z0: BACK_Z, z1, wallH: WALL_H } };
  }
  // Walls: back wall + both side walls, dark with a coloured wainscot stripe
  const walls = new THREE.Group();
  const wallMat = lam(pal.wall, 0.8);
  const back = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.6, WALL_H, 0.3), wallMat);
  back.position.set((x0 + x1) / 2, WALL_H / 2, BACK_Z - 0.15);
  walls.add(back);
  for (const sx of [x0 - 0.15, x1 + 0.15]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.3, WALL_H, roomD), wallMat);
    side.position.set(sx, WALL_H / 2, (BACK_Z + z1) / 2);
    walls.add(side);
  }
  const wains = lam(pal.wainscot, 0.7);
  const stripe = lam(pal.trim, 0.45);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(roomW, 1.0, 0.06), wains);
  backW.position.set((x0 + x1) / 2, 0.5, BACK_Z + 0.03);
  walls.add(backW);
  const backS = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.09, 0.09), stripe);
  backS.position.set((x0 + x1) / 2, 1.04, BACK_Z + 0.05);
  walls.add(backS);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.07, 0.09), new THREE.MeshLambertMaterial({ color: pal.seatBack, emissive: pal.seatBack, emissiveIntensity: 0.6 }));
  neon.position.set((x0 + x1) / 2, 3.25, BACK_Z + 0.05);
  walls.add(neon);
  for (const [sx, dir] of [[x0, 1], [x1, -1]]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, roomD), wains);
    w.position.set(sx + dir * 0.03, 0.5, (BACK_Z + z1) / 2);
    walls.add(w);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, roomD), stripe);
    s.position.set(sx + dir * 0.05, 1.04, (BACK_Z + z1) / 2);
    walls.add(s);
  }
  bakeGroup(walls, { receiveShadow: true, lambert: true });
  group.add(walls);
  if(theme.compactService && !sushi) {
    const boards=[], count=Math.ceil(roomW/.65);
    for(let j=0;j<count;j++){
      const x=x0+(j+.5)*roomW/count, tone=j%3;
      boards.push({x,y:.49,z:BACK_Z+.088+.005*tone,sx:roomW/count-.018,sy:.955,sz:.08,
        color:shade(pal.wainscot,(tone-1)*.042)});
    }
    group.add(timberBoards(boards));
  }
  if (sushi) {
    const room = buildSushiRoom(W, H, BACK_Z, theme?.setting === 'night_market');
    group.add(room.group);
    return { group, kitchenFloor, palette: pal, doorPosition: room.doorPosition,
      bounds: { x0, x1, z0: BACK_Z, z1, wallH: WALL_H } };
  }

  // Back-wall features: door (left of the kitchen), jukebox (right), sign (centre), windows elsewhere
  const doorX = W * .29;
  const door = buildDoor(pal);
  door.position.set(doorX, 0, BACK_Z + 0.02);
  group.add(door);

  const openTex = textTexture('OPEN', { color: '#ff5ca8', glow: '#ff2d8a' });
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: openTex, transparent: true, toneMapped: false }));
  openSign.position.set(doorX, 2.6, BACK_Z + 0.03);
  group.add(openSign);

  const jukeX = W * .61;
  const juke = buildJukebox(pal);
  juke.position.set(jukeX, 0, BACK_Z + .72);
  if (theme.compactService) juke.scale.setScalar(1.43);
  group.add(juke);

  if (signTexture) {
    const signW = 2.35;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 4), new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false }));
    sign.position.set(jukeX, 2.55, BACK_Z + 0.09);
    group.add(sign);
  }

  const windowXs = [];
  for (let x = x0 + 1.4; x <= x1 - 1.4; x += 2.4) {
    if (Math.abs(x - doorX) < 1.5 || Math.abs(x - jukeX) < 1.3) continue;
    if (signTexture && Math.abs(x - jukeX) < 1.8) continue;
    windowXs.push(x);
  }
  const winY = 2.15;
  group.add(makeInstanced(new THREE.BoxGeometry(1.5, 1.15, 0.08), lam('#eef2f7', 0.4), windowXs.map((x) => ({ x, y: winY, z: BACK_Z + 0.04 }))));
  group.add(makeInstanced(
    new THREE.BoxGeometry(1.3, 0.95, 0.09),
    new THREE.MeshLambertMaterial({ color: pal.window, emissive: pal.window, emissiveIntensity: 0.45 }),
    windowXs.map((x) => ({ x, y: winY, z: BACK_Z + 0.045 }))
  ));
  group.add(makeInstanced(new THREE.BoxGeometry(0.06, 0.95, 0.1), lam('#eef2f7', 0.4), windowXs.map((x) => ({ x, y: winY, z: BACK_Z + 0.05 }))));

  // Booths: two columns on each side, rows across the front
  const units = [];
  // A bank of booth tables behind the pass leaves a clear arrival lane for diners.
  for (let x = -1.5; x < W+2; x += 2.55) {
    // Keep the approach to the pass open so walking guests stay visible.
    if (x < doorX - 1.6 || x > jukeX + 1.4) units.push({ x, z: -3.16, yaw: Math.PI / 2 });
  }
  for (const cx of (theme.compactService ? [-2.9] : [-2.7, -5.5])) {
    const offset = cx < -4 ? 1.4 : 0;
    for (let z = -.3 + offset; z < z1 - 1; z += theme.compactService ? 4.8 : 2.8) units.push({ x: cx, z, yaw: 0 });
  }
  for (const cx of (theme.compactService ? [W+3.4] : [W + 2.7, W + 5.5])) {
    const offset = cx > W + 4 ? 1.4 : 0;
    for (let z = (theme.compactService ? 1.7 : -.3) + offset; z < z1 - 1; z += theme.compactService ? 4.8 : 2.8) units.push({ x: cx, z, yaw: 0 });
  }
  if (!theme?.openAisle) {
    for (let z = H + 2.4; z < z1 - 0.8; z += 2.8) {
      for (let x = 1.6; x <= W - 1.4; x += 3.1) units.push({ x, z, yaw: Math.PI / 2 });
    }
  }
  if (theme.compactService) {
    // Enlarge the original booth assemblies around their own centres rather
    // than spreading the furniture apart. Leave the door approach open.
    const scale = 1.60;
    const booths = buildBooths(units.map(u=>({...u,x:u.x/scale,z:u.z/scale})),pal,restaurantId);
    booths.scale.setScalar(scale);
    group.add(booths);
  } else group.add(buildBooths(units, pal, restaurantId));

  // Opal globes on brass wall brackets light the rear booths.
  const brackets = [], globes = [], collars = [];
  for (let x = x0 + 1; x < x1; x += 2.55) {
    if (Math.abs(x - doorX) < .9 || Math.abs(x - jukeX) < 1.2) continue;
    brackets.push({ x, y: 2.76, z: BACK_Z+.19 });
    collars.push({ x, y: 2.76, z: BACK_Z+.37 });
    globes.push({ x, y: 2.59, z: BACK_Z+.37 });
  }
  group.add(makeInstanced(new THREE.BoxGeometry(.055,.07,.40), phong('#ac8759'),brackets));
  group.add(makeInstanced(new THREE.CylinderGeometry(.10,.13,.09,16),phong('#b58850'),collars));
  group.add(makeInstanced(new THREE.SphereGeometry(.17,16,10),new THREE.MeshLambertMaterial({
    color: '#fff0c6', emissive: '#ffdf9f', emissiveIntensity: .48 }),globes));

  // Chrome stools with pink seats along the kitchen's outer counters
  const stools = [];
  for (let z = 1.4; z <= H - 1; z += 1.35) {
    const setBack=theme.compactService?1.16:.62;
    stools.push({ x: -setBack, z });
    stools.push({ x: W + setBack, z });
  }
  group.add(buildStools(stools, pal));

  // Potted plants in the back corners
  if(!theme.compactService) for (const [px, pz] of [[x0 + 0.7, BACK_Z + 0.7], [x1 - 0.7, BACK_Z + 0.7], [doorX - 1.2, BACK_Z + 0.5]]) {
    const p = buildPlant();
    p.position.set(px, 0, pz);
    group.add(p);
  }

  return {
    group,
    kitchenFloor,
    palette: pal,
    doorPosition: new THREE.Vector3(doorX, 0, BACK_Z + 0.5),
    bounds: { x0, x1, z0: BACK_Z, z1, wallH: WALL_H },
  };
}
