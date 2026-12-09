import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bakeGroup, makeInstanced, lam, phong, shade } from './RenderUtils.js';
import { timberBoards } from './Timber.js';
import { cloneKitModel, tintPilotMaterials } from './PilotModels.js';
import { ACCENT, bannerFace, bunLamp, chalkboard, discFace, mascotFigure, plantPot } from './BrandArt.js';

// ==================== SHARED ROOM PARTS ====================
// Furniture and wall pieces for the rooms around the kitchen. Every builder
// only pushes transforms into a kit; the kit then makes one instanced mesh per
// primitive, so a whole rear room costs about a dozen draw calls.

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A flat unlit picture (signs, glass, glows). */
export function picture(texture, w, h, { additive = false, opacity = 1, transparent = false } = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: texture, toneMapped: false, transparent: transparent || additive || opacity < 1, opacity,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !additive,
  }));
  mesh.userData.noBake = true;
  return mesh;
}

let softGlow;
/** Soft additive halo: light spilling from a neon tube or a paper lantern. */
export function glowPlane(w, h, color, opacity = .6) {
  softGlow ??= canvasTexture(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, '#ffffffff');
    g.addColorStop(.4, '#ffffff77');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: softGlow, color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, fog: false,
  }));
  mesh.userData.noBake = true;
  return mesh;
}

/**
 * Many soft halos in one draw call: [{ x, y, z, w, h, flat }]. Upright halos face the camera's
 * side of the room (+z, leaning back a little); flat ones lie on the floor as pools of light.
 */
export function glowField(spots, color, opacity = .5) {
  const probe = glowPlane(1, 1, color, opacity);
  const mesh = makeInstanced(probe.geometry, probe.material, spots.map(({ x, y, z, w, h, flat }) => (
    { x, y, z, sx: w, sy: h, rx: flat ? -Math.PI / 2 : -.5 })));
  mesh.name = 'Lamp halos';
  mesh.userData.noBake = true;
  mesh.renderOrder = 2;
  return mesh;
}

let softDark;
/** A soft dark patch lying on the floor: the contact shadow under a figure or a block of furniture. */
export function blobShadow(w, d, opacity = .4, color = '#170d22') {
  softDark ??= canvasTexture(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
    g.addColorStop(0, '#ffffffff');
    g.addColorStop(.55, '#ffffffa0');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    map: softDark, color, transparent: true, opacity, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  mesh.userData.noBake = true;
  mesh.userData.keep = true;
  return mesh;
}

/** One mesh of soft contact shadows under many pieces of furniture: [{ x, z, w, d, ry }]. */
export function floorShadows(spots, opacity = .42, color = '#170d22') {
  const probe = blobShadow(1, 1, opacity, color);
  const position = [], uv = [], index = [];
  spots.forEach(({ x, z, w, d, ry = 0 }, i) => {
    const cos = Math.cos(ry), sin = Math.sin(ry);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - .5) * w, lz = (v - .5) * d;
      position.push(x + lx * cos + lz * sin, .011, z - lx * sin + lz * cos);
      uv.push(u, v);
    }
    index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, probe.material);
  probe.geometry.dispose();
  mesh.name = 'Furniture contact shadows';
  mesh.renderOrder = 1;
  mesh.userData.noBake = true;
  return mesh;
}

/** Shadow gathered round the foot of a rectangular block (soft outside it, hidden under it). */
export function skirtShadow(w, d, spread = 1.1, opacity = .5, color = '#170d22') {
  // Preserve the footprint of the contact line while widening its soft falloff.
  const px = 128, pad = Math.round(px*.5*(1-1/(1+spread*52/76)));
  const texture = canvasTexture(px, px, ctx => {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = pad * .8;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 2; i++) ctx.fillRect(pad, pad, px - pad * 2, px - pad * 2);
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(pad + 3, pad + 3, px - pad * 2 - 6, px - pad * 2 - 6);
  });
  const k = px / (px - pad * 2);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * k, d * k), new THREE.MeshBasicMaterial({
    map: texture, color, transparent: true, opacity, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData.noBake = true;
  return mesh;
}

/** Darkening round the inside edge of a sunken floor: clear in the middle, shaded against the walls. */
export function wellShadow(w, d, opacity = .45, color = '#170d22', reach = .2) {
  const texture = canvasTexture(128, 128, ctx => {
    const r = 128 * reach;
    for (const [x0, y0, x1, y1, rect] of [[0, 0, r, 0, [0, 0, r, 128]], [128, 0, 128 - r, 0, [128 - r, 0, r, 128]],
      [0, 0, 0, r, [0, 0, 128, r]], [0, 128, 0, 128 - r, [0, 128 - r, 128, r]]]) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#ffffffff');
      g.addColorStop(.45, '#ffffff66');
      g.addColorStop(1, '#ffffff00');
      ctx.fillStyle = g;
      ctx.fillRect(...rect);
    }
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    map: texture, color, transparent: true, opacity, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData.noBake = true;
  return mesh;
}

// Opening angle of the measured diner's door leaf (radians about y).
const boothCream = new WeakMap();
const BOOTH_PANEL = '#f2d6d6', BOOTH_PANEL_GLOW = '#6a2a20', BOOTH_PANEL_EDGE = '#f4f1f6', BOOTH_EDGE = .045;
const DOOR_TURN = -1.42;
export function partKit() {
  const lists = { box: [], crisp: [], slab: [], soft: [], cyl: [], chrome: [], ball: [], lit: [], litCyl: [], glow: [], board: [] };
  const push = kind => (x, y, z, sx, sy, sz, color, rot) => lists[kind].push({ x, y, z, sx, sy, sz, color, ...rot });
  const kit = { lists, models: [], shadows: [] };
  for (const kind of Object.keys(lists)) kit[kind] = push(kind);
  /** Seats a Blender kit model (tinted by material name). False when the kit is not loaded. */
  kit.model = (name, tints, x, y, z, { ry = 0, sx = 1, sy = 1, sz = 1, shadow = null, finish = null } = {}) => {
    const model = cloneKitModel(name);
    if (!model) return false;
    tintPilotMaterials(model, tints);
    finish?.(model);
    model.position.set(x, y, z);
    model.rotation.y = ry;
    model.scale.set(sx, sy, sz);
    kit.models.push(model);
    if (shadow) kit.shadows.push({ x, z, ry, w: shadow[0], d: shadow[1] });
    return true;
  };
  kit.flush = (group, { receiveShadow = true, castShadow = false } = {}) => {
    const add = (geometry, material, items) => {
      if (items.length) group.add(makeInstanced(geometry, material, items, { receiveShadow, castShadow }));
    };
    const unlit = () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    add(new THREE.BoxGeometry(1, 1, 1), lam('#ffffff'), lists.box);
    add(new RoundedBoxGeometry(1, 1, 1, 2, .06), lam('#ffffff'), lists.crisp);
    add(new RoundedBoxGeometry(1, 1, 1, 3, .13), lam('#ffffff'), lists.slab);
    add(new RoundedBoxGeometry(1, 1, 1, 4, .24), lam('#ffffff'), lists.soft);
    add(new THREE.CylinderGeometry(.5, .5, 1, 20), lam('#ffffff'), lists.cyl);
    add(new THREE.CylinderGeometry(.5, .5, 1, 16), phong('#ffffff', 46), lists.chrome);
    add(new THREE.SphereGeometry(.5, 18, 12), lam('#ffffff'), lists.ball);
    add(new THREE.BoxGeometry(1, 1, 1), unlit(), lists.lit);
    add(new THREE.CylinderGeometry(.5, .5, 1, 16), unlit(), lists.litCyl);
    add(new THREE.SphereGeometry(.5, 16, 10), unlit(), lists.glow);
    if (lists.board.length) group.add(timberBoards(lists.board));
    if (kit.models.length) {
      // All kit furniture of a room becomes one vertex-coloured mesh per material kind.
      const holder = new THREE.Group();
      holder.name = 'Kit furniture';
      for (const model of kit.models) holder.add(model);
      group.add(holder);
      const baked = bakeGroup(holder, { lambert: true, receiveShadow, castShadow });
      // r25/r26: the measured booths' back panels (their own emissive bucket, so one merged, opaque, lit mesh) are a
      // post-grade set: the day-window wash (alpha ~0.38 there) caps them near R 180 against the reference's 207.
      for (const m of baked) if (m.material.emissive?.getHexString() === BOOTH_PANEL_GLOW.slice(1)) m.userData.postGrade = true;
    }
    if (kit.shadows.length) group.add(floorShadows(kit.shadows));
  };
  return kit;
}

// ---------- wood built from separate boards ----------
const STEP = [0, .036, .012, .04, .02, .03, .006, .034];
const TONE = [0, .045, -.03, .03, -.04, .05, -.015, .04];

/**
 * A wooden top made of separate boards over a dark underlay. Neighbouring
 * boards sit at different heights with open gaps between them, and a lower
 * lip board runs along the front edge. `y` is the lowest board's top face.
 * along 'x': boards run left-right and stack front to back; 'z': the reverse.
 */
export function plankTop(kit, { x, y, z, w, d, along = 'x', color, plank = .5, gap = .06, thick = .12, lip = true, seed = 0, under = '#170f0d', relief = 1 }) {
  const across = along === 'x' ? d : w, length = along === 'x' ? w : d;
  const n = Math.max(2, Math.round(across / plank));
  const each = (across - gap * (n - 1)) / n;
  kit.box(x, y - thick * .62, z, w - .05, thick * .7, d - .05, under);
  for (let i = 0; i < n; i++) {
    const k = (i + seed) % 8, offset = -across / 2 + each / 2 + i * (each + gap);
    const top = y + STEP[k] * relief, tone = shade(color, TONE[k]);
    if (along === 'x') kit.board(x, top - thick / 2, z + offset, length, thick, each, tone);
    else kit.board(x + offset, top - thick / 2, z, length, thick, each, tone, { ry: Math.PI / 2 });
  }
  if (lip) kit.board(x, y - thick * .72, z + d / 2 + .05, w + .09, thick * 1.25, .1, shade(color, -.09));
}

/**
 * Wall panelling from separate upright boards. Boards stand proud of a dark
 * underlay by different amounts; a cap rail is the lip along the top.
 * The wall faces +z and spans x0..x1, floor to `h`.
 */
export function plankWall(kit, { x0, x1, z, h = 1.15, y0 = 0, color, plank = .52, gap = .065, seed = 0, cap = true, under = '#1d1311', depth = 1 }) {
  const width = x1 - x0, n = Math.max(1, Math.round(width / plank));
  const each = (width - gap * (n - 1)) / n;
  kit.box((x0 + x1) / 2, y0 + h / 2, z + .02, width, h, .04, under);
  for (let i = 0; i < n; i++) {
    const k = (i + seed) % 8, proud = (.05 + STEP[k] * 1.4) * depth;
    kit.board(x0 + each / 2 + i * (each + gap), y0 + h / 2 - .012, z + .04 + proud / 2, h - .03, each, proud,
      shade(color, TONE[k]), { rz: Math.PI / 2 });
  }
  if (cap) kit.board((x0 + x1) / 2, y0 + h + .045, z + .1, width + .04, .11, .22, shade(color, .07));
}

// ---------- diner furniture ----------
export const DINER_SET = {
  red: '#e0525d', redDeep: '#b53c49', stripe: '#fff3ee', top: '#ee7479', rim: '#ffd3da',
  stool: '#f47a90', chrome: '#d6cdea', ketchup: '#e23b33', mustard: '#f6c63c',
};
// r25 measured Burger diner tables: the same set, with the bottles lifted.
const MEASURED_TABLE_SET = { ...DINER_SET, condimentGain: 1.6 };

/**
 * Booth bench. axis 'z': the bench runs away from the camera and the sitter
 * looks along x (face = +1 or -1). axis 'x': it runs left-right and the sitter
 * looks along z. The back carries broad white vertical stripes.
 */
export function bench(kit, { x, z, len, axis = 'z', face = 1, set = DINER_SET, backH = .92, stripes = true, paleBolster = false }) {
  const put = (kind, along, across, y, sLen, sy, sAcross, color) => {
    if (axis === 'z') kit[kind](x + across * face, y, z + along, sAcross, sy, sLen, color);
    else kit[kind](x + along, y, z + across * face, sLen, sy, sAcross, color);
  };
  // Blender bench: rounded seat, padded back with a rolled top and tufted pale panels.
  const ry = axis === 'x' ? (face > 0 ? 0 : Math.PI) : face * Math.PI / 2;
  if (kit.model('bench', { seat: set.red, 'seat-deep': set.redDeep, 'seat-light': shade(set.red, .06),
    stripe: stripes ? set.stripe : set.red, chrome: set.chrome }, x, 0, z,
  { ry, sx: len / 2.2, sy: (backH + .5) / 1.42, shadow: [len + .5, 1.35],
    finish: paleBolster ? model => {
      // Colour the existing upholstered inserts. Keep the cherry roll, end
      // returns and piping around them so the stripe reads on a 40 px bench.
      model.traverse(part => {
        if (part.isMesh && /^bench_(Bolster|LumbarInset)/.test(part.name)) tintPilotMaterials(part,set.stripe);
      });
      // A cream panel runs down the seat back from under the roll to the
      // seat, behind the existing inserts; ends, roll and piping stay cherry.
      let skin = null;
      model.traverse(part => { if (!skin && part.isMesh && /^bench_Bolster/.test(part.name)) skin = part.material; });
      if (skin) {
        // Its own pale vinyl (not the bolster's tinted stripe material). r24: two unglared
        // reference samples on the panel read light neutral grey (185,178,187) and (163,160,170), not cream.
        // r25: the band under the inserts reads light (re-sampled ref band ~(207,167,176)) though the
        // booth backs sit in the dim far room, so the vinyl carries a soft warm self-light of its own.
        if (!boothCream.has(skin)) { const m = skin.clone(); m.color.set(BOOTH_PANEL); m.emissive?.set(BOOTH_PANEL_GLOW); m.name = 'bench_BackPanelCream'; boothCream.set(skin, m); }
        if (!boothCream.has(boothCream)) { const m = skin.clone(); m.color.set(BOOTH_PANEL_EDGE); m.name = 'bench_BackPanelEdge'; boothCream.set(boothCream, m); }
        // r25: baked as its own emissive bucket, which kit.flush draws after the screen grade (depth still applies).
        // r26: except its top edge, a thin strip in the r24 vinyl drawn with the room, so the row where the panel
        // meets the cherry roll (desktop y129) keeps its r24 colour.
        const panel = new THREE.Mesh(new RoundedBoxGeometry(1.9, .62 - BOOTH_EDGE, .03, 2, .012), boothCream.get(skin));
        panel.name = 'bench_BackPanel';
        panel.position.set(0, .838 - BOOTH_EDGE / 2, -.146);
        const edge = new THREE.Mesh(new RoundedBoxGeometry(1.9, BOOTH_EDGE, .03, 2, .012), boothCream.get(boothCream));
        edge.name = 'bench_BackPanelEdge';
        edge.position.set(0, .838 + .31 - BOOTH_EDGE / 2, -.146);
        model.add(panel, edge);
      }
    } : null })) return;
  put('crisp', 0, .02, .16, len - .08, .32, .5, set.redDeep);
  put('soft', 0, .05, .43, len, .26, .62, set.red);
  put('soft', 0, -.25, .43 + backH / 2, len, backH + .1, .27, set.red);
  put('soft', 0, -.25, .47 + backH, len + .02, .2, .31, shade(set.red, .05));
  if (!stripes) return;
  const n = Math.max(1, Math.round(len / 1.3)), pitch = len / n;
  for (let i = 0; i < n; i++) {
    put('slab', -len / 2 + pitch * (i + .5), -.235, .5 + backH / 2, pitch * .44, backH + .03, .262, set.stripe);
  }
}

/** Laminate table with a pale rounded edge on chrome pedestals. */
export function dinerTable(kit, { x, z, w, d, set = DINER_SET, top = set.top, h = .78, condiments = [], napkins = [] }) {
  const long = Math.max(w, d), feet = long > 2.4 ? [-.3, .3] : [0];
  // Blender top (1 x 2, long side along z) on flared chrome pedestals.
  const fitted = kit.model('tabletop', { 'table-rim': set.rim, 'table-top': top, chrome: set.chrome }, x, h - .05, z,
    d >= w ? { sx: w, sz: d / 2, shadow: [w + .5, d + .5] } : { ry: Math.PI / 2, sx: d, sz: w / 2, shadow: [d + .5, w + .5] });
  if (!fitted) {
    kit.slab(x, h, z, w, .1, d, set.rim);
    kit.slab(x, h + .048, z, w - .15, .03, d - .15, top);
  }
  for (const t of feet) {
    const px = x + (w >= d ? t * w : 0), pz = z + (w >= d ? 0 : t * d);
    if (fitted && kit.model('pedestal', { chrome: set.chrome }, px, 0, pz, { sy: (h - .05) / .73 })) continue;
    kit.chrome(px, h / 2, pz, .11, h - .08, .11, set.chrome);
    kit.chrome(px, .025, pz, .5, .05, .5, set.chrome);
    kit.chrome(px, h - .08, pz, .3, .04, .3, set.chrome);
  }
  for (const [dx, dz] of condiments) {
    for (const [o, body, cap] of [[-.075, set.ketchup, '#fff6f0'], [.075, set.mustard, set.ketchup]]) {
      // r25 (measured diner only): condimentGain lifts the bottles above 1.0 in the instance colour.
      kit.cyl(x + dx + o, h + .18, z + dz, .1, .22, .1, set.condimentGain ? new THREE.Color(body).multiplyScalar(set.condimentGain) : body);
      kit.cyl(x + dx + o, h + .315, z + dz, .045, .07, .045, cap);
    }
  }
  for (const [dx, dz, turn] of napkins) kit.crisp(x + dx, h + .075, z + dz, turn ? .16 : .3, .025, turn ? .3 : .16, '#fffaf6');
}

/** Thick padded stool on a chrome column. */
export function stool(kit, { x, z, set = DINER_SET, rise = 0 }) {
  if (kit.model('stool', { stool: set.stool, 'stool-deep': shade(set.stool, -.13), chrome: set.chrome }, x, 0, z,
    { shadow: [.95, .95], finish: rise ? model => {
      for (const name of ['Button','Piping','Plate','Seat']) model.getObjectByName('stool_'+name).position.y += rise;
      const post = model.getObjectByName('stool_Column');
      post.scale.y *= 1 + rise/.44;
      post.position.y += rise/2;
    } : null })) return;
  kit.chrome(x, .02, z, .44, .04, .44, set.chrome);
  kit.chrome(x, .31, z, .09, .56, .09, set.chrome);
  kit.chrome(x, .575, z, .47, .05, .47, set.chrome);
  kit.cyl(x, .665, z, .5, .15, .5, set.stool);
  kit.ball(x, .735, z, .47, .13, .47, shade(set.stool, .05));
}

/**
 * Arch-top jukebox with a neon horseshoe. Neon and grille are unlit so the
 * tubes glow the same in a dim room as in a bright one.
 */
export function buildJukebox({ body = '#7a2f2a', trim = '#e9c9a2', neon = '#62e6c8', arc = '#ffa63f', grille = '#ff9838', glow = .55, recessed=false, band = null } = {}) {
  const g = new THREE.Group();
  const arch = (half, straight, depth, color, z) => {
    const s = new THREE.Shape();
    s.moveTo(-half, 0);
    s.lineTo(-half, straight);
    s.absarc(0, straight, half, Math.PI, 0, true);
    s.lineTo(half, 0);
    s.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 20 }), lam(color));
    mesh.position.z = z;
    return mesh;
  };
  g.add(arch(.5, 1.18, recessed?.30:.5, body, recessed?-.06:-.26));
  // `band` recolours the inner arch face (material only): a cyan glass band
  // under the cherry rim that still reads at phone size.
  g.add(arch(.36, 1.14, .04, band ?? shade(body, .04), .25));
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(1.12, .16, .66, 2, .04), lam(shade(body, -.14)));
  plinth.position.y = .08;
  g.add(plinth);
  // Horseshoe tube: up the left side, over the arch, down the right side.
  const points = [];
  for (let i = 0; i <= 6; i++) points.push(new THREE.Vector3(-.44, .2 + i * .165, 0));
  for (let i = 1; i < 12; i++) points.push(new THREE.Vector3(-.44 * Math.cos(Math.PI * i / 12), 1.19 + .44 * Math.sin(Math.PI * i / 12), 0));
  for (let i = 6; i >= 0; i--) points.push(new THREE.Vector3(.44, .2 + i * .165, 0));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, recessed?.029:.058, 8, false),
    recessed ? lam(neon) : new THREE.MeshBasicMaterial({ color: neon, toneMapped: false }));
  tube.position.z = .37;
  tube.userData.noBake = true;
  g.add(tube);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(.27, .04, 8, 24, Math.PI), new THREE.MeshBasicMaterial({ color: arc, toneMapped: false }));
  inner.position.set(0, 1.2, .36);
  inner.userData.noBake = true;
  g.add(inner);
  const crown = new THREE.Mesh(new THREE.CircleGeometry(.23, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: shade(arc, -.12), toneMapped: false }));
  crown.position.set(0, 1.2, .335);
  crown.userData.noBake = true;
  g.add(crown);
  const lattice = canvasTexture(64, 64, ctx => {
    ctx.fillStyle = grille;
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = shade(body, -.16);
    ctx.lineWidth = 4;
    for (let i = -64; i < 128; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 64, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 64, 0); ctx.lineTo(i, 64); ctx.stroke();
    }
  });
  const mesh = picture(lattice, .52, .6);
  mesh.position.set(0, .52, .335);
  g.add(mesh);
  const keys = new THREE.Mesh(new RoundedBoxGeometry(.6, .15, .1, 2, .03), lam(trim));
  keys.position.set(0, .98, .34);
  g.add(keys);
  if (glow) {
    const halo = glowPlane(2.3, 2.7, neon, glow);
    halo.position.set(0, 1.0, -.3);
    g.add(halo);
  }
  bakeGroup(g, { lambert: true });
  return g;
}

/** Table with a facing pair of benches; the benches run left to right. */
export function booth(kit, { x, z, w = 1.9, set = DINER_SET, near = true, far = true, top, condiments = [[.62, -.12]], napkins = [[-.5, 0], [.1, .18]] }) {
  dinerTable(kit, { x, z, w, d: .96, set, top, condiments, napkins });
  if (far) bench(kit, { x, z: z - 1.02, len: w, axis: 'x', face: 1, set });
  if (near) bench(kit, { x, z: z + 1.02, len: w, axis: 'x', face: -1, set });
}

function gradientTexture(stops, w = 8, h = 128) {
  return canvasTexture(w, h, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// Open stretches of a wall between its doorways, as [from, to] pairs.
function wallRuns(x0, x1, doors, half) {
  const runs = [];
  let from = x0;
  for (const door of doors) {
    runs.push([from, door - half]);
    from = door + half;
  }
  runs.push([from, x1]);
  return runs;
}

// ==================== SUNSET GRILL: DIM REAR DINING ROOM ====================
// Dark warm walls fall away behind the pass. A tall doorway at the back left
// opens onto a corridor, a long counter with a striped bench runs away from
// the camera on the left, a white-topped booth stands on the right and the
// jukebox glows between them. Colours are dark on purpose: the scene lights
// stay as they are and the kitchen remains the bright part of the picture.
export function buildSunsetRear({ bays, x0, x1, z1, backZ, floorMaterial }) {
  const group = new THREE.Group();
  group.name = 'Sunset rear dining room';
  const kit = partKit();
  const TOP = 8.2, doorW = 1.75, doorH = 3.2;
  const set = { red: '#9f5146', redDeep: '#75403b', stripe: '#c5a89a', top: '#aa5846', rim: '#c79c89',
    stool: '#983432', chrome: '#9484a0', ketchup: '#b02c26', mustard: '#c79b30' };
  // Deep maroon-brown boards: the wall is the darkest thing in the picture and only its top glows.
  const wall = '#7a3d2e', panel = '#5a3a30', band = '#a9562c', frame = '#9a5f3a', dado = '#532b26';
  const doors = bays.map(([a]) => a + 2.0), panes = [];
  const mid = (x0 + x1) / 2, roomW = x1 - x0;
  // The plaster field is dished at its edge. A broad, shallow lip rolls
  // into the wall instead of outlining a pill-shaped raised moulding.
  const panelWash=canvasTexture(128,96,ctx=>{
    const g=ctx.createRadialGradient(65,55,16,65,55,72);
    g.addColorStop(0,'#7a403026');g.addColorStop(.72,'#5a3a305c');g.addColorStop(1,'#5a3a3000');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,96);
  });

  for (const [from, to] of wallRuns(x0 - .3, x1 + .3, doors, doorW / 2)) {
    kit.box((from + to) / 2, TOP / 2, backZ - .15, to - from, TOP, .3, wall);
    const a = Math.max(from, x0), b = Math.min(to, x1);
    kit.box((a + b) / 2, .54, backZ + .04, b - a - .2, 1.08, .08, dado);
    kit.crisp((a + b) / 2, 1.12, backZ + .05, b - a - .16, .042, .07, shade(dado, .04));
    // Dark recessed panels between the dado and the band above.
    const inner = [a + .25, b - .25], count = Math.max(1, Math.round((inner[1] - inner[0]) / 2.9));
    const each = (inner[1] - inner[0]) / count;
    for (let i = 0; i < count; i++) {
      const cx = inner[0] + each * (i + .5);
      const field=picture(panelWash,each-.12,1.81,{transparent:true});
      field.material.depthWrite=false;field.position.set(cx,2.29,backZ+.012);group.add(field);
      // A shallow plaster bevel catches light on its lower inside edge;
      // the dark reveal is part of the wall, not applied picture moulding.
      const fw=each-.29;
      kit.box(cx,3.065,backZ+.039,fw,.18,.079,shade(wall,-.23));
      kit.soft(cx,3.17,backZ+.078,fw+.029,.085,.16,shade(wall,-.10));
      kit.box(cx,1.51,backZ+.05,fw,.14,.10,shade(wall,-.19));
      kit.soft(cx,1.431,backZ+.15,fw,.11,.31,shade(wall,-.045));
      for(const edge of [-1,1])kit.box(cx+edge*fw*.49,2.29,backZ+.03,.052,1.66,.063,shade(wall,-.09));
      // High window above the band: warm panes behind dark glazing bars, blurred by the haze.
      panes.push([cx, each]);
    }
  }
  for (const [cx, each] of panes) {
    const w = Math.min(2.3, each - .7);
    // Glazed transoms under the haze: feather the edges locally, not
    // across the wall. The centre bar stops short of the plaster.
    const pane=glowPlane(w*1.34,1.72,'#c67e50',.18);
    pane.position.set(cx,4.82,backZ+.034);group.add(pane);
    kit.soft(cx,4.82,backZ+.048,.036,1.14,.027,shade(wall,-.025));
    const spill = glowPlane(w * 1.5, 2.2, '#ff8a3c', .16);
    spill.position.set(cx, 4.7, backZ + .2);
    group.add(spill);
  }
  // Warm light hanging under the ceiling: an orange glow along the top of the wall.
  for (const [w, h, y, strength] of [[roomW * 1.25, 5.6, 7.3, .5], [roomW * .7, 3.4, 6.4, .3]]) {
    const crown = glowPlane(w, h, '#ff7d2e', strength);
    crown.position.set(mid, y, backZ + .3);
    group.add(crown);
  }
  kit.box(mid,3.53,backZ+.08,roomW,.12,.17,shade(band,-.18));
  kit.soft(mid,3.66,backZ+.19,roomW,.15,.39,band);
  for (const x of [x0 - .15, x1 + .15]) kit.box(x, TOP / 2, (backZ + z1) / 2, .3, TOP, z1 - backZ, shade(wall, -.09));

  const fade = gradientTexture([[0, '#0b0606f5'], [.5, '#0b0606cc'], [1, '#0b060670']]);
  // The floor falls into shadow towards the rear wall.
  const dusk = picture(gradientTexture([[0, '#1a0c0c70'], [.6, '#1a0c0c36'], [1, '#1a0c0c00']]), roomW, 4.6, { transparent: true });
  dusk.rotation.x = -Math.PI / 2;
  dusk.position.set(mid, .006, backZ + 2.3);
  dusk.material.depthWrite = false;
  group.add(dusk);
  const smoke = picture(gradientTexture([[0, '#6b2f1f9c'], [.45, '#6a302274'], [.85, '#6a32262c'], [1, '#6a322600']]), roomW, 8.4, { transparent: true });
  smoke.position.set(mid, 4.2, backZ + .7);
  smoke.material.depthWrite = false;
  smoke.material.fog = false;
  smoke.renderOrder = 2;
  group.add(smoke);
  for (const door of doors) {
    kit.box(door, (TOP + doorH) / 2, backZ - .15, doorW, TOP - doorH, .3, wall);
    // Corridor beyond the opening: the floor carries on and the walls close in on the dark.
    const depth = 5.2, far = backZ - depth;
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(doorW + .1, depth), floorMaterial);
    const uv = lane.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, door + (uv.getX(i) - .5) * (doorW + .1), -backZ + uv.getY(i) * depth);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(door, -.004, backZ - depth / 2);
    group.add(lane);
    const shadow = picture(fade, doorW + .1, depth, { transparent: true });
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(door, .004, backZ - depth / 2);
    group.add(shadow);
    for (const side of [-1, 1]) kit.box(door + side * (doorW / 2 + .12), doorH / 2, backZ - depth / 2 - .15, .2, doorH, depth, '#2b1a17');
    kit.box(door, doorH / 2, far, doorW + .4, doorH, .2, '#1c1211');
    kit.lit(door + .12, 1.5, far + .12, .62, 1.05, .04, '#7a4a2c');
    kit.lit(door + .12, 1.5, far + .14, .5, .92, .04, '#b8763d');
    kit.box(door, doorH + .12, backZ - depth / 2, doorW + .4, .12, depth, '#1c1211');
    // Frame and a leaf standing open into the corridor.
    // Deep casing: the opening reads as a passage through a thick wall.
    for (const side of [-1, 1]) {
      kit.soft(door+side*(doorW/2-.13),doorH/2,backZ-.76,.13,doorH,.14,frame);
      kit.box(door+side*(doorW/2-.045),doorH/2,backZ-.35,.12,doorH,.83,shade(wall,-.11),{ry:side*.14});
    }
    kit.soft(door,doorH-.089,backZ-.76,doorW-.15,.16,.15,frame);
    kit.box(door,doorH-.02,backZ-.35,doorW,.07,.86,shade(wall,-.16));
    kit.crisp(door,.043,backZ-.12,doorW-.13,.084,.62,'#412c24');
    const turn = 1.12, leaf = doorW - .1;
    kit.soft(door - doorW / 2 + .11 + Math.cos(turn) * leaf / 2, doorH / 2 - .06, backZ - .63 - Math.sin(turn) * leaf / 2,
      leaf, doorH - .12, .085, '#593a2d', { ry: turn });
  }

  // Furniture is modelled at ordinary size and enlarged as one set, so the
  // booths stay large on screen behind the buyers. P() maps room units to set units.
  const S = 1.25, P = v => v / S, seats = new THREE.Group(), fk = partKit();
  seats.scale.setScalar(S);
  for (const [a, b] of bays) {
    // Long counter running away from the camera with a striped bench behind it.
    dinerTable(fk, { x: P(a + .22), z: P(-3.4), w: 1.7, d: 3.3, set, condiments: [[-.3, -1.0], [-.3, .9]],
      napkins: [[.3, -.3, true], [.3, 1.25, true], [.3, -1.35, true], [-.35, .1, true]] });
    bench(fk, { x: P(a - 1.3), z: P(-3.4), len: 3.3, axis: 'z', face: 1, set });
    for (const z of [-2.0, -3.3, -4.6]) stool(fk, { x: P(a + 1.72), z: P(z), set });
    bench(fk, { x: P(a - .45), z: P(backZ + .55), len: 2.2, axis: 'x', face: 1, set });
    // Booth: white-topped table between two benches, a banquette on the wall behind.
    dinerTable(fk, { x: P(b - .78), z: P(-2.9), w: 1.3, d: 2.5, set:{...set,rim:'#b89b88',chrome:'#aa9287'}, top: '#ceb7a3',
      condiments: [[0, -.8]], napkins: [[-.24, .1, true], [.24, .45, true], [-.24, .85, true]] });
    bench(fk, { x: P(b - 2.1), z: P(-2.9), len: 2.5, axis: 'z', face: 1, set });
    bench(fk, { x: P(b + .54), z: P(-2.9), len: 2.5, axis: 'z', face: -1, set });
    bench(fk, { x: P(b - .75), z: P(backZ + .55), len: 2.9, axis: 'x', face: 1, set });
    const juke = buildJukebox({ body: '#5f2723', trim: '#c79a6c', neon: '#58e2bf', arc: '#ff9a38', grille: '#f08a32', glow: .42, recessed:true });
    // Measured round 9: the arch sat ~21 px left of the reference at 373 px wide; moved 0.5 right.
    juke.position.set(a + 5.1, 0, backZ + .7);
    juke.scale.setScalar(1.7);
    group.add(juke);
  }
  // Landscape screens see the room beside the kitchen as well.
  for (const x of [bays[0][0] - 3.6, bays.at(-1)[1] + 3.6]) {
    for (const z of [2.4, 6.9]) booth(fk, { x: P(x), z: P(z), set });
  }
  // ----- our own details: peach and terracotta, bun lamps, a hanging sign, cactus pots, a chalk menu -----
  const tone = ACCENT.sunset, halos = [], lamps = [], TABLE = .83 * S;
  bays.forEach(([a, b], i) => {
    // Warm haze over the tables: soft halos and a low point light, no visible fitting.
    const near = { x: a + .22, y: 2.8, z: -3.6 }, far = { x: b - .78, y: 2.8, z: -3.4 };
    for (const spot of [near, far]) halos.push({ x: spot.x, y: .07, z: spot.z + .7, w: 5.2, h: 5, flat:true });
    // Two broad layers of air between the booth backs and the pass. Normal
    // alpha both lowers contrast in the upholstery and warms the floor;
    // additive halos alone left the silhouettes razor sharp against it.
    const mist = glowPlane(b - a + 6.4, 4.8, '#e2a079', .41);
    mist.material.blending = THREE.NormalBlending;
    mist.rotation.x = -.45;
    mist.position.set((a + b)/2, 1.1, -1.35);
    group.add(mist);
    for (const spot of [near,far]) {
      const air=glowPlane(8.6,6.4,'#dfb298',.60);
      air.material.blending=THREE.NormalBlending;
      air.rotation.x=-1.20;
      air.position.set(spot.x,2.2,spot.z);
      group.add(air);
    }
    // At portrait pitch the upper lips of the benches project onto floor,
    // not wall. A low continuous stratum veils just those distant contours.
    const vapor=glowPlane(b-a+5,5.3,'#d9a086',.65);
    vapor.material.blending=THREE.NormalBlending;
    vapor.rotation.x=-1.27;vapor.position.set((a+b)/2,2.36,-4.6);
    group.add(vapor);
    if (i === 0) lamps.push({ ...near, color: '#ffba87', power: 11, distance: 6 });
    if (i === bays.length - 1) lamps.push({ ...far, color: '#ffba87', power: 11, distance: 6 });
    mascotFigure(kit, b - .78, TABLE, -3.55, 1.4);
  });
  chalkboard(kit, group, bays[0][0] - 1.9, 1.3, { s: 1.3, frame: tone.a, word: 'SIZZLE', slate: '#3a2a2c', tint: tone.a });
  chalkboard(kit, group, bays.at(-1)[1] + 1.9, 1.3, { s: 1.3, frame: tone.a, word: 'SHAKES', slate: '#3a2a2c', tint: '#ffe3a8' });
  plantPot(kit, bays[0][0] - 1.6, 4.6, { s: 1.4, pot: tone.b, leaf: '#6fa05a', kind: 'cactus', stamp: tone.cream });
  plantPot(kit, bays.at(-1)[1] + 1.6, 4.6, { s: 1.4, pot: tone.a, leaf: '#5f9a58', kind: 'bush', stamp: tone.b });
  group.add(glowField(halos, '#ff9a5c', .26));
  fk.flush(seats);
  group.add(seats);
  kit.flush(group);
  return { group, lamps, doorPosition: new THREE.Vector3(doors[0], 0, backZ + .5) };
}

// ==================== DINER: WINDOWED REAR DINING ROOM ====================
export function buildDinerRear({ bays, x0, x1, z1, backZ, measured = false }) {
  const group = new THREE.Group();
  group.name = 'Diner rear dining room';
  const kit = partKit();
  const set = DINER_SET, TOP = 5.2;
  // Only the doorway and the low partitions keep the deep navy; the window wall itself is pale.
  const navy = '#2d4a7c', navyDeep = '#223a66', wall = '#7f86b4', sill = '#dfe4f6';
  const bar = '#626d86', dado = '#566699', teal = '#426981', tealDeep = '#345771', RECESS = 1.2;
  const cherry = DINER_SET.red, halos = [], lamps = [], TABLE = 1.17;
  const mid = (x0 + x1) / 2, roomW = x1 - x0;
  const doors = bays.map(([a]) => a + (measured ? 3.33 : 3.1));
  const first = bays[0][0], last = bays.at(-1)[1];

  // The wall is built in two courses so the glazing can sit back in a real recess between them.
  if (measured) {
    for (const [a,b] of wallRuns(x0-.3,x1+.3,doors,.95))
      kit.box((a+b)/2,.6,backZ-.15,b-a,1.2,.3,wall);
  } else kit.box(mid, .6, backZ - .15, roomW + .6, 1.2, .3, wall);
  const glassTop=4.32;
  kit.box(mid, (TOP + glassTop) / 2, backZ - .15, roomW + .6, TOP - glassTop, .3, '#807997');
  kit.box(mid, TOP / 2, backZ - RECESS - .1, roomW + .6, TOP, .12, navyDeep);
  for (const x of [x0 - .15, x1 + .15]) kit.box(x, TOP / 2, (backZ + z1) / 2, .3, TOP, z1 - backZ, wall);
  for (const [x, dir] of [[x0, 1], [x1, -1]]) {
    kit.box(x + dir * .04, .58, (backZ + z1) / 2, .08, 1.16, z1 - backZ, dado);
    kit.box(x + dir * .06, 1.2, (backZ + z1) / 2, .12, .1, z1 - backZ, sill);
  }
  // Window band: hazy glass in navy frames between navy pillars.
  const haze = canvasTexture(64, 64, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#394051');
    g.addColorStop(.60, measured ? '#61788e' : '#485d75');
    g.addColorStop(1, measured ? sill : '#718ca1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.filter='blur(4px)';
    ctx.fillStyle = '#b1c6d92b';
    ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(52, 0); ctx.lineTo(22, 64); ctx.lineTo(8, 64); ctx.fill();
    ctx.beginPath(); ctx.moveTo(56, 0); ctx.lineTo(60, 0); ctx.lineTo(30, 64); ctx.lineTo(26, 64); ctx.fill();
    // The street outside, seen through the haze: pale blocks of the buildings opposite.
    ctx.fillStyle = '#202c4460';
    for (const [x, w, h] of [[0, 14, 30], [14, 9, 20], [27, 12, 36], [43, 8, 24], [52, 12, 31]]) ctx.fillRect(x, 64 - h, w, h);
    ctx.filter='none';
    // Ambient occlusion at the deep end of the reveal; leave the large
    // patch facing the room's daylight source milky and unobstructed.
    const reveal=ctx.createRadialGradient(39,38,11,39,38,52);
    reveal.addColorStop(0,'#384d7600');reveal.addColorStop(.66,'#384d7616');reveal.addColorStop(1,'#344666ad');
    ctx.fillStyle=reveal;ctx.fillRect(0,0,64,64);
  });
  const panes = [];
  for (const [from, to] of wallRuns(x0, x1, doors, .95)) {
    const count = Math.max(1, Math.round((to - from) / 2.35)), each = (to - from) / count;
    kit.box((from + to) / 2, .58, backZ + .04, to - from, 1.16, .08, dado);
    // Deep sill and soffit: the glass stands well behind the face of the wall.
    kit.box((from + to) / 2, glassTop+.04, backZ - RECESS / 2, to - from, .1, RECESS, shade(wall, -.22));
    kit.crisp((from + to) / 2, glassTop+.02, backZ + .09, to - from, .2, .18, bar);
    for (let i = 0; i <= count; i++) {
      const chunky = i === 0 || i === count || i % 2 === 0;
      if (!chunky) continue;
      // Chunky teal column standing proud of the wall, with a plinth and a capital.
      const cx = from + each * i;
      // Measured diner: the column on the right of the entrance gives up the
      // inner .2 of its width (outer face kept), so its lit return starts
      // where the reference doorway's reveal does.
      const reveal = measured && i === 0 && doors.some(d => Math.abs(cx - (d + .95)) < .01), trim = reveal ? .2 : 0;
      kit.crisp(cx + trim / 2, TOP / 2, backZ + .16, .56 - trim, TOP, .62, teal);
      kit.crisp(cx + trim * .725, .3, backZ + .2, .74 - trim * 1.45, .6, .74, tealDeep);
      kit.crisp(cx, 3.5, backZ + .2, .74, .3, .74, tealDeep);
      kit.box(cx + trim / 2, 2.77, backZ - RECESS / 2, .5 - trim, 3.14, RECESS, tealDeep);
    }
    for (let i = 0; i < count; i+=2) {
      const span=each*Math.min(2,count-i),cx=from+each*i+span/2;
      // Projecting upper window bay: a deep sill sits just over the seats,
      // with pale splayed reveals exposing the glass between the pilasters.
      // The back banquette roll sits just below this sill. Keep the apron
      // clear of its upholstery, and the glazing in front of the wall haze.
      const sillY=1.87, glassZ=backZ-(measured ? .92 : .72), faceZ=backZ+.69, h=glassTop-sillY;
      const flare=Math.min(.54,span*.135),depth=faceZ-glassZ;
      panes.push({x:cx,y:sillY+h/2,z:glassZ,sx:span-.65-flare*2,sy:h});
      for(const side of [-1,1]){
        // Side walls turn towards the recessed sash. Front and rear ends
        // coincide with their respective openings even on narrow end bays.
        const end=cx+side*(span/2-.35);
        kit.box(end-side*flare/2,sillY+h/2,(faceZ+glassZ)/2,.17,h,Math.hypot(depth,flare),
          side<0?'#516177':'#768793',{ry:side*Math.atan2(flare,depth)});
        kit.crisp(end,sillY+h/2,faceZ,.158,h+.17,.21,'#364759');
        kit.box(end-side*flare,sillY+h/2,glassZ+.08,.085,h,.15,'#738598');
        kit.box(cx+side*(span/2-.145),sillY+h/2-.15,faceZ-.34,.205,h+.31,.53,'#455368');
      }
      kit.crisp(cx,sillY,(faceZ+glassZ)/2,span-.70,.12,depth+.09,'#172739');
      kit.crisp(cx,sillY-.115,faceZ+.045,span-.68,.218,.14,'#1c3047');
      kit.box(cx,glassTop,(faceZ+glassZ)/2,span-.40,.085,depth+.07,bar);
      const sashW=span-.65-flare*2;
      kit.box(cx,glassTop-.063,glassZ+.08,sashW,.10,.14,'#506073');
      kit.box(cx,sillY+.057,glassZ+.08,sashW,.11,.14,'#56687b');
      kit.box(cx+span*.15,sillY+h/2,glassZ+.07,.067,h,.11,'#354459');
    }
  }
  for (const x of [x0 + .1, x1 - .1]) kit.crisp(x, TOP / 2, backZ + .2, .6, TOP, .7, teal);
  group.add(makeInstanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haze, toneMapped: false }), panes));
  kit.box(mid, 4.76, backZ + .04, roomW, .12, .1, set.rim);
  // Daylight haze hanging in front of the window wall: the room fades as it recedes.
  // The windows are the light source: a soft bloom on the glass band, shafts slanting into
  // the room and pale patches where they land on the floor.
  // Keep the existing light on the floor and tables, but not a single
  // milky sheet spanning the night windows and their intervening piers.
  const shaftArt = gradientTexture([[0, '#ffffffb0'], [.5, '#ffffff50'], [1, '#ffffff00']]);
  for (let x = x0 + 1.6, i = 0; x < x1; x += 2.35, i++) {
    if (doors.some(door => Math.abs(x - door) < 1.1)) continue;
    const shaft = picture(shaftArt, .73, 2.0, { additive: true, opacity: .08 + .03 * (i % 2) });
    shaft.position.set(x + .5, .97, backZ + .95);
    shaft.rotation.set(-.42, 0, -.16);
    shaft.material.fog = false;
    group.add(shaft);
    const landing = picture(shaftArt, 1.3, 2.4, { additive: true, opacity: .16 });
    landing.rotation.set(-Math.PI / 2, 0, -.16);
    landing.position.set(x + .95, .014, backZ + 2.5);
    group.add(landing);
  }

  for (const door of doors) {
    // Entrance: daylight in the opening, the glazed leaf standing open, a ribbed mat.
    const recess = measured ? .72 : 0;
    // Measured diner: the right reveal sits further right at the back of the
    // recess (the front jamb stays put), so the lit opening reaches the
    // reference's line instead of showing a deep teal return.
    const reach = measured ? .22 : 0;
    kit.box(door + reach / 2, 1.6, backZ + .05-recess, 1.9 + reach, 3.2, .16, navy);
    if (measured) {
      for (const side of [-1,1]) kit.box(door+side*.89+(side>0?reach:0),1.54,backZ-.21,.14,3.08,.88,side<0?tealDeep:teal);
      kit.box(door+reach/2,.025,backZ-.18,1.78+reach,.05,1.04,sill);
    }
    // Framed doorway: teal posts and a deep lintel standing forward of the wall.
    // Measured diner: the right post and its base give up the same inner .2
    // as the column beside them (see the window run), outer faces kept.
    for (const side of [-1, 1]) {
      const trim = measured && side > 0 ? .2 : 0;
      kit.crisp(door + side * 1.08 + trim / 2, 1.75, backZ + .26, .34 - trim, 3.5, .66, teal);
      kit.crisp(door + side * 1.08 + trim / 2, .28, backZ + .3, .5 - trim, .56, .78, tealDeep);
    }
    kit.crisp(door, 3.56, backZ + .28, 2.76, .4, .72, tealDeep);
    kit.crisp(door, 3.82, backZ + .3, 2.96, .14, .82, teal);
    const opening = measured ? 1.55 : 1.4;
    kit.lit(door + reach / 2, 1.42, backZ + .15-recess, opening + reach, 2.84, .04, '#e4f3fc');
    kit.lit(door + reach / 2, .5, backZ + .16-recess, opening + reach, 1.0, .04, '#bcd9ee');
    // Measured diner: the leaf stands nearly edge-on to the camera, a dark
    // navy slab like the reference's, its glazing dimmed to match.
    const turn = measured ? DOOR_TURN : -1.05, leaf = 1.36;
    const lx = door - opening/2 + Math.cos(turn) * leaf / 2, lz = backZ + .16 - recess*.4 - Math.sin(turn) * leaf / 2;
    kit.crisp(lx, 1.42, lz, leaf, 2.8, .09, measured ? '#28324c' : '#3f6fa2', { ry: turn });
    kit.lit(lx + .03, 1.85, lz + .03, leaf - .34, 1.3, .1, measured ? '#4d6180' : '#d3ebfa', { ry: turn });
    kit.crisp(door, .03, backZ + 1.35, 1.7, .06, .92, '#3d7f96');
    kit.crisp(door, .045, backZ + 1.35, 1.5, .06, .74, '#69b3c8');
    for (let i = 0; i < 4; i++) kit.box(door, .08, backZ + 1.08 + i * .18, 1.36, .02, .07, '#4f97ae');
  }

  // Furniture is modelled at ordinary size and enlarged as one set (see the sunset room).
  if (measured) {
    // In this room the survey locates the upholstered crest, not the plinth.
    // All dimensions below are world units (the campaign set is scaled as one group).
    const S=1.22, seats=new THREE.Group(), fk=partKit();
    const table=(x,z,w,d)=>dinerTable(fk,{x:x/S,z:z/S,w:w/S,d:d/S,h:1.16/S-.056,set:MEASURED_TABLE_SET,
      condiments:[[.06,-.18]],napkins:[[-.23,.19]]});
    const back=(x,z,axis,face,len)=>bench(fk,{x:x/S+(axis==='z'?face*.25:0),
      z:z/S+(axis==='x'?face*.25:0),axis,face,len:len/S,backH:1.66/(S*1.347)*1.42-.5,paleBolster:true});
    table(-.08,-3.90,1.12,3.98);back(-1.91,-4.11,'z',1,3.72);
    for (const [x,z] of [[1,-5.40],[1.06,-4.46],[1.01,-3.36],[1,-2.32],[-4.12,-3.46],[-4.07,-2.42],
      [-4.03,-1.48],[-4.15,-.45],[9.52,1.78],[9.52,2.68],[9.55,3.86]]) stool(fk,{x:x/S,z:z/S,rise:.15/S});
    for (const [x,z] of [[7.59,-3.85],[7.43,-1.13],[10.78,-2.15],[10.78,.36]])
      table(x,z,2.24,1.18);
    table(-1.73,5.89,1.24,2.36);table(11.60,6.32,1.24,2.36);
    for (const [x,z] of [[7.22,-4.75],[7.27,-1.75],[10.74,-3.58],[10.69,-.73]])
      back(x,z,'x',1,2.44);
    for (const [x,z,face] of [[-3.59,5.15,1],[-2.95,7.85,1],[11.59,7.58,-1]])
      back(x,z,'z',face,1.98);
    const juke=buildJukebox({body:'#cf3550',trim:'#ffd7e1',neon:'#6fe6f2',arc:'#ffd77a',grille:'#ffb04a',glow:.3,band:'#55dceb'});
    juke.position.set(5.28,0,-5.06);juke.scale.set(1.7,1.49,1.7);group.add(juke);
    // A freestanding menu stand, not a duplicate jukebox.
    kit.slab(1.91,.07,-4.86,.85,.14,.70,navyDeep);kit.chrome(1.91,.80,-4.86,.15,1.49,.15,sill);
    kit.slab(1.91,1.81,-4.86,.94,.81,.12,navy,{rx:-.12});
    kit.crisp(1.91,1.81,-4.78,.79,.68,.03,'#fff0bf',{rx:-.12});
    for(const y of [1.68,1.81,1.94])kit.crisp(1.91,y,-4.74,.52,.035,.02,navy);
    for(const x of [first-.6,last+.9])lamps.push({x,y:2.65,z:backZ+2.28,color:'#c9eeff',power:51,distance:7.4});
    fk.flush(seats);seats.scale.setScalar(S);group.add(seats);kit.flush(group);
    return {group,lamps,doorPosition:new THREE.Vector3(doors[0],0,backZ+.6),dishes:[[-1.86,1.16,5.89],[10.60,1.16,.36]]};
  }
  const S = 1.35, P = v => v / S, seats = new THREE.Group(), fk = partKit();
  seats.scale.setScalar(S);
  const wallZ = P(backZ + .56);
  const column = (x, near) => {
    // Table, benches back to back, table, wall bench; the outer columns add a near bench.
    booth(fk, { x, z: -1.52, near: false, far: false });
    bench(fk, { x, z: -2.3, len: 1.9, axis: 'x', face: 1 });
    bench(fk, { x, z: -2.8, len: 1.9, axis: 'x', face: -1 });
    booth(fk, { x, z: -3.32, near: false, far: false, condiments: [[-.6, .1]] });
    bench(fk, { x, z: wallZ, len: 1.9, axis: 'x', face: 1 });
    if (near) bench(fk, { x, z: -.66, len: 1.9, axis: 'x', face: -1 });
  };
  bays.forEach(([a, b], i) => {
    // Long table running away from the camera, stools on its open side.
    dinerTable(fk, { x: P(a + .22), z: -2.72, w: 1.1, d: 3.1, condiments: [[-.1, -.95], [-.1, .8]],
      napkins: [[.16, -.3, true], [.16, 1.2, true], [.16, -1.35, true]] });
    for (const z of [-1.45, -2.25, -3.05, -3.85]) stool(fk, { x: P(a + 1.42), z });
    if (i === 0) bench(fk, { x: P(a - .98), z: -2.72, len: 3.1, axis: 'z', face: 1 });
    const juke = buildJukebox({ body: '#cf3550', trim: '#ffd7e1', neon: '#6fe6f2', arc: '#ffd77a', grille: '#ffb04a', glow: .3 });
    juke.position.set(a + 4.9, 0, backZ + .7);
    juke.scale.setScalar(1.7);
    group.add(juke);
    column(P(b - 1.02), false);
  });
  // Low navy partitions run from the rear wall towards the kitchen corners.
  for (const x of [first - 1.6, last + .52]) {
    kit.box(x, .62, (backZ - 1.2) / 2, .2, 1.24, -1.2 - backZ, navy);
    kit.crisp(x, 1.28, (backZ - 1.2) / 2, .3, .09, -1.1 - backZ, sill);
    kit.crisp(x, .8, -1.2, .3, 1.6, .3, navyDeep);
  }
  // Outside the partitions: more booths on the right, a counter with stools on the left.
  const outer = P(last + 2.95);
  // A window is a broad source, not just a pale rectangle. These are the
  // existing two room-light slots, placed in front of the glazing so the
  // nearby booth backs, tables and tiles catch the same cool light.
  for(const x of [first-.6,last+.9])
    lamps.push({x,y:2.65,z:backZ+2.28,color:'#c9eeff',power:51,distance:7.4});
  column(outer, true);
  bench(fk, { x: P(first - 2.25), z: -2.9, len: 2.4, axis: 'z', face: -1 });
  dinerTable(fk, { x: P(first - 5.0), z: .1, w: 1.0, d: 3.6, condiments: [[0, -1.0], [0, .9]], napkins: [[.1, 0, true]] });
  for (const z of [-1.2, -.35, .5, 1.35]) stool(fk, { x: P(first - 3.95), z });
  for (const z of [.8, 1.6, 2.4]) stool(fk, { x: P(last + 1.1), z });
  const front = [[P(first - 3.5), 5.0], [P(last + 3.7), 5.2]];
  for (const [x, z] of front) booth(fk, { x, z, napkins: [] });
  // ----- our own mark: the bun mascot figurine on the outer booth table -----
  mascotFigure(kit, last + .52, 1.33, -3.6, 1.5);
  fk.flush(seats);
  group.add(seats);
  kit.flush(group);
  return { group, lamps, doorPosition: new THREE.Vector3(doors[0], 0, backZ + .6),
    dishes: [[outer - .15, .86, -1.52], ...front.map(([x, z]) => [x - .1, .86, z])].map(p => p.map(v => v * S)) };
}
