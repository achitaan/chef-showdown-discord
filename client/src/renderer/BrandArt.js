import * as THREE from 'three';
import { shade } from './RenderUtils.js';
import { canvasTexture, picture } from './RoomParts.js';

// ==================== OUR OWN MARKS, SIGNS, FLOORS AND SMALL PROPS ====================
// Everything here is drawn or modelled for this game: the smiling bun from our logo is the
// recurring mark (signs, lanterns, pots, lamps, figurines), signs use our own pictograms and
// English wording, and each map gets its own floor pattern and palette accent:
//   Diner mint + cherry, Bamboo sage + indigo, Lantern crimson + indigo, Sunset peach + terracotta.

export const ACCENT = {
  diner:   { a: '#9fdcc6', aDeep: '#3fa590', aInk: '#1f5f58', b: '#e23f52', bDeep: '#b22c41', cream: '#fff6e6' },
  bamboo:  { a: '#b7c79c', aDeep: '#7f9a6b', aInk: '#42583f', b: '#34407f', bDeep: '#232b5c', cream: '#fff3d6' },
  lantern: { a: '#e8463a', aDeep: '#b02b2c', aInk: '#6d1a22', b: '#3b36c9', bDeep: '#25206f', cream: '#ffefcf' },
  sunset:  { a: '#f7c39c', aDeep: '#eba377', aInk: '#b86a45', b: '#c9623f', bDeep: '#9a4630', cream: '#fff0dc' },
};

const INK = '#2b1b22';

/** The bun mark. `r` is the half width of the bun; the mark is about 2r wide and 1.9r tall. */
export function drawBunMark(ctx, cx, cy, r, { bun = '#f2a653', ink = INK, seed = '#ffe9c2', leaf = '#5fc46c',
  cheese = '#ffd03c', base = '#dd8f43', stack = true, mono = null, face = true } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r, r);
  if (mono) { bun = base = leaf = cheese = mono; seed = null; }
  if (stack) {
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.roundRect(-.92, .58, 1.84, .36, .17); ctx.fill();
    if (!mono) {
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.moveTo(-1.02, .5);
      for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(-1.02 + (i + .5) * .34, .78, -1.02 + (i + 1) * .34, .5);
      ctx.lineTo(1.02, .36); ctx.lineTo(-1.02, .36); ctx.fill();
      ctx.fillStyle = cheese;
      ctx.beginPath(); ctx.moveTo(-.98, .3); ctx.lineTo(.98, .3); ctx.lineTo(.62, .5); ctx.lineTo(.28, .34); ctx.lineTo(-.1, .52);
      ctx.lineTo(-.5, .34); ctx.lineTo(-.8, .48); ctx.fill();
    }
  }
  ctx.fillStyle = bun;
  ctx.beginPath();
  ctx.ellipse(0, -.02, 1, .9, 0, Math.PI, 0);
  ctx.lineTo(1, .14); ctx.quadraticCurveTo(1, .34, .8, .34); ctx.lineTo(-.8, .34); ctx.quadraticCurveTo(-1, .34, -1, .14);
  ctx.fill();
  if (seed) {
    ctx.fillStyle = seed;
    for (const [x, y, turn] of [[-.42, -.56, -.4], [0, -.68, 0], [.42, -.56, .4]]) {
      ctx.beginPath(); ctx.ellipse(x, y, .07, .12, turn, 0, 7); ctx.fill();
    }
  }
  if (face) {
    ctx.fillStyle = ink;
    for (const x of [-.36, .36]) { ctx.beginPath(); ctx.arc(x, -.14, .115, 0, 7); ctx.fill(); }
    ctx.strokeStyle = ink; ctx.lineWidth = .1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -.12, .2, .18 * Math.PI, .82 * Math.PI); ctx.stroke();
  }
  ctx.restore();
}

/** Our own sign pictograms, drawn in a box of half size `s` round (cx, cy). */
export function drawGlyph(ctx, name, cx, cy, s, color, paper = '#fff4cb') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = .16;
  if (name === 'fish') {
    ctx.beginPath(); ctx.ellipse(-.14, 0, .66, .42, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(.36, 0); ctx.lineTo(.94, -.46); ctx.lineTo(.8, 0); ctx.lineTo(.94, .46); ctx.fill();
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.arc(-.46, -.1, .1, 0, 7); ctx.fill();
    ctx.strokeStyle = paper; ctx.lineWidth = .09;
    ctx.beginPath(); ctx.arc(-.62, 0, .5, -.5, .5); ctx.stroke();
  } else if (name === 'cup') {
    ctx.beginPath(); ctx.moveTo(-.56, -.1); ctx.lineTo(.56, -.1); ctx.lineTo(.4, .72); ctx.quadraticCurveTo(0, .9, -.4, .72); ctx.fill();
    for (const x of [-.22, .22]) {
      ctx.beginPath(); ctx.moveTo(x, -.34); ctx.quadraticCurveTo(x + .2, -.52, x, -.7); ctx.quadraticCurveTo(x - .18, -.86, x, -.98); ctx.stroke();
    }
  } else if (name === 'bowl') {
    ctx.beginPath(); ctx.arc(0, .08, .78, 0, Math.PI); ctx.fill();
    ctx.fillRect(-.3, .78, .6, .14);
    ctx.lineWidth = .11;
    ctx.beginPath(); ctx.moveTo(-.2, -.12); ctx.lineTo(.5, -.92); ctx.moveTo(.04, -.12); ctx.lineTo(.8, -.8); ctx.stroke();
  } else if (name === 'sun') {
    ctx.beginPath(); ctx.arc(0, .5, .56, Math.PI, 0); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1 + (i + .5) / 5);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * .72, .5 + Math.sin(a) * .72); ctx.lineTo(Math.cos(a) * 1.0, .5 + Math.sin(a) * 1.0); ctx.stroke();
    }
    ctx.fillRect(-.95, .62, 1.9, .13);
  } else if (name === 'leaf') {
    ctx.beginPath(); ctx.moveTo(-.6, .7); ctx.bezierCurveTo(-.9, -.3, .1, -.9, .8, -.8); ctx.bezierCurveTo(.9, 0, .2, .8, -.6, .7); ctx.fill();
    ctx.strokeStyle = paper; ctx.lineWidth = .08;
    ctx.beginPath(); ctx.moveTo(-.5, .6); ctx.quadraticCurveTo(.1, .1, .6, -.6); ctx.stroke();
  } else if (name === 'steam') {
    for (const x of [-.5, 0, .5]) {
      ctx.beginPath(); ctx.moveTo(x, .8); ctx.bezierCurveTo(x + .4, .4, x - .4, 0, x, -.4); ctx.bezierCurveTo(x + .3, -.6, x - .1, -.8, x, -.9); ctx.stroke();
    }
  } else if (name === 'flame') {
    ctx.beginPath(); ctx.moveTo(0, -.95); ctx.bezierCurveTo(.2, -.4, .78, -.1, .62, .42); ctx.bezierCurveTo(.5, .9, -.5, .9, -.62, .42);
    ctx.bezierCurveTo(-.74, .02, -.3, -.2, -.34, -.56); ctx.bezierCurveTo(-.1, -.5, -.06, -.7, 0, -.95); ctx.fill();
  } else {  // 'bun'
    drawBunMark(ctx, 0, .05, .84, { mono: color, ink: paper });
  }
  ctx.restore();
}

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// ---------- floors ----------
function tile(size, draw) {
  const texture = canvasTexture(size, size, draw);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Square tiles with a small diamond set into every corner. One repeat = 2 x 2 tiles. */
export function cabochonFloor(a, b, dot, joint = 'rgba(40,20,30,.16)') {
  return tile(128, ctx => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? b : a;
      ctx.fillRect(i * 64, j * 64, 64, 64);
    }
    ctx.strokeStyle = joint; ctx.lineWidth = 2;
    for (const v of [0, 64, 128]) { ctx.beginPath(); ctx.moveTo(v, 0); ctx.lineTo(v, 128); ctx.moveTo(0, v); ctx.lineTo(128, v); ctx.stroke(); }
    ctx.fillStyle = dot;
    for (const x of [0, 64, 128]) for (const y of [0, 64, 128]) {
      ctx.beginPath(); ctx.moveTo(x, y - 15); ctx.lineTo(x + 15, y); ctx.lineTo(x, y + 15); ctx.lineTo(x - 15, y); ctx.fill();
      ctx.stroke();
    }
  });
}

/** Diamond harlequin with a slim inlay line. One repeat = one diamond pair. */
export function harlequinFloor(a, b, inlay = null) {
  return tile(128, ctx => {
    ctx.fillStyle = a; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = b;
    ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(128, 64); ctx.lineTo(64, 128); ctx.lineTo(0, 64); ctx.fill();
    ctx.strokeStyle = inlay ?? 'rgba(30,40,60,.1)'; ctx.lineWidth = inlay ? 5 : 2;
    ctx.stroke();
  });
}

/** Basket weave of paired mats inside cloth borders. One repeat = 2 x 2 pairs. */
export function basketFloor(mat, border, edge = 5) {
  return tile(256, ctx => {
    ctx.fillStyle = border; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
      const flat = (i + j) % 2 === 0;
      const x = i * 128 + (flat ? 0 : k * 64), y = j * 128 + (flat ? k * 64 : 0), w = flat ? 128 : 64, h = flat ? 64 : 128;
      ctx.fillStyle = shade(mat, ((i * 2 + j + k) % 3 - 1) * .022);
      ctx.fillRect(x + edge, y + edge, w - edge * 2, h - edge * 2);
      ctx.fillStyle = 'rgba(40,44,30,.07)';
      for (let s = edge + 5; s < (flat ? h : w) - edge; s += 7) {
        if (flat) ctx.fillRect(x + edge, y + s, w - edge * 2, 2); else ctx.fillRect(x + s, y + edge, 2, h - edge * 2);
      }
    }
  });
}

/** Large pavers with a small keystone tucked beside each. One repeat = 5 x 5 small squares. */
export function pinwheelFloor(big, small, joint) {
  return tile(320, ctx => {
    const u = 64, g = 4;
    ctx.fillStyle = joint; ctx.fillRect(0, 0, 320, 320);
    for (let i = -3; i <= 4; i++) for (let j = -3; j <= 4; j++) {
      const x = (2 * i - j) * u, y = (i + 2 * j) * u;
      for (const ox of [-320, 0, 320]) for (const oy of [-320, 0, 320]) {
        const px = x + ox, py = y + oy;
        if (px > 320 || py > 320 || px < -192 || py < -192) continue;
        ctx.fillStyle = shade(big, (((i * 3 + j * 5) % 3 + 3) % 3 - 1) * .028);
        ctx.fillRect(px + g / 2, py + g / 2, 2 * u - g, 2 * u - g);
        ctx.fillStyle = 'rgba(255,240,220,.07)';
        ctx.fillRect(px + g / 2, py + g / 2, 2 * u - g, 3);
        ctx.fillStyle = small;
        ctx.fillRect(px + 2 * u + g / 2, py + g / 2, u - g, u - g);
      }
    }
  });
}

/** Square setts with a bright stud where four meet. Turn the texture 45 degrees for a lattice. */
export function latticeFloor(a, b, stud, joint) {
  return tile(128, ctx => {
    ctx.fillStyle = joint; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? b : a;
      ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.fillRect(i * 64 + 3, j * 64 + 3, 58, 2);
    }
    ctx.fillStyle = stud;
    for (const x of [0, 64, 128]) for (const y of [0, 64, 128]) { ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); }
  });
}

// ---------- signs ----------
/** Upright shop sign face: accent bands, stacked pictograms and the bun mark. */
export function pictogramFace(glyphs, accent, { paper = '#fff4cb', ink = '#253332' } = {}) {
  return cached(['face', glyphs.join('+'), accent, paper, ink].join(), () => canvasTexture(128, 320, ctx => {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, 128, 320);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, 128, 40); ctx.fillRect(0, 280, 128, 40);
    drawBunMark(ctx, 64, 22, 15, { stack: false, bun: paper, ink: accent, seed: null });
    glyphs.forEach((glyph, i) => drawGlyph(ctx, glyph, 64, 100 + i * 118, 44, ink, paper));
    ctx.fillStyle = paper;
    for (const x of [34, 64, 94]) { ctx.beginPath(); ctx.arc(x, 300, 6, 0, 7); ctx.fill(); }
  }));
}

/** Small tall label (hangs on a lantern or stands on the floor): bun mark over one pictogram. */
export function tagFace(glyph, { bg = '#ffffff', ink = INK, edge = null, w = 64, h = 160, word = '' } = {}) {
  return cached(['tag', glyph, bg, ink, edge, w, h, word].join(), () => canvasTexture(w, h, ctx => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6); }
    const r = w * .3;
    drawBunMark(ctx, w / 2, h * .26, r, { mono: ink, ink: bg });
    drawGlyph(ctx, glyph, w / 2, h * (word ? .6 : .7), r * 1.05, ink, bg);
    if (word) {
      ctx.fillStyle = ink; ctx.font = `900 ${Math.round(w * .3)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(word, w / 2, h * .88, w - 10);
    }
  }));
}

/** Wide signboard: bun mark, a headline and a strapline. */
export function bannerFace(title, strap, { bg, ink = '#fff6e6', accent, w = 384, h = 128 } = {}) {
  return cached(['ban', title, strap, bg, ink, accent].join(), () => canvasTexture(w, h, ctx => {
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(4, 4, w - 8, h - 8, 26); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 7; ctx.stroke();
    drawBunMark(ctx, 62, h / 2 - 2, 38);
    ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '900 50px "Lilita One", "Bungee", system-ui, sans-serif';
    ctx.fillText(title, 118, strap ? 50 : h / 2, w - 136);
    if (strap) {
      ctx.fillStyle = accent; ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText(strap, 120, 94, w - 140);
    }
  }));
}

/** Round badge with the bun mark (lollipop signs, lantern labels). Transparent outside the disc. */
export function discFace(bg, ring, markOptions = {}) {
  return cached(['disc', bg, ring, JSON.stringify(markOptions)].join(), () => canvasTexture(128, 128, ctx => {
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(64, 64, 60, 0, 7); ctx.fill();
    ctx.strokeStyle = ring; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(64, 64, 55, 0, 7); ctx.stroke();
    drawBunMark(ctx, 64, 60, 36, markOptions);
  }));
}

/** Chalk menu: the bun, a word and two chalk rules. */
export function chalkFace(word, { slate = '#2f4a44', chalk = '#f6f1e2', tint = '#ffd98a' } = {}) {
  return cached(['chalk', word, slate, chalk, tint].join(), () => canvasTexture(128, 176, ctx => {
    ctx.fillStyle = slate; ctx.fillRect(0, 0, 128, 176);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 9; i++) ctx.fillRect((i * 37) % 110, (i * 53) % 160, 30 + (i * 11) % 40, 6);
    drawBunMark(ctx, 64, 62, 40, { bun: chalk, base: chalk, leaf: tint, cheese: chalk, seed: slate, ink: slate });
    ctx.fillStyle = tint; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 30px "Lilita One", system-ui, sans-serif';
    ctx.fillText(word, 64, 132, 112);
    ctx.fillStyle = chalk;
    ctx.fillRect(22, 152, 84, 4);
    ctx.fillRect(40, 162, 48, 3);
  }));
}

// ---------- props (all pushed into a partKit, so they share its instanced draw calls) ----------
const BUN = '#f2a653';

/** The mascot as a little figurine: heel, lettuce, cheese and the smiling crown. */
export function mascotFigure(kit, x, y, z, s = 1) {
  kit.soft(x, y + .08 * s, z, .52 * s, .16 * s, .48 * s, '#dd8f43');
  kit.cyl(x, y + .17 * s, z, .6 * s, .05 * s, .56 * s, '#62c56d');
  kit.cyl(x, y + .215 * s, z, .52 * s, .05 * s, .48 * s, '#ffd03c');
  kit.ball(x, y + .3 * s, z, .56 * s, .42 * s, .52 * s, BUN);
  for (const dx of [-.1, .1]) kit.lit(x + dx * s, y + .35 * s, z + .225 * s, .055 * s, .07 * s, .03 * s, INK);
}

/**
 * Table lamp with a glowing bun-shaped shade. Returns where its light sits.
 * `halos` collects { x, y, z, w, h, flat } for one shared glow mesh.
 */
export function bunLamp(kit, halos, x, y, z, s = 1, { shadeColor = '#ffe2ad', metal = '#c9a05c', band = '#f2a653' } = {}) {
  kit.chrome(x, y + .03 * s, z, .3 * s, .06 * s, .3 * s, metal);
  kit.chrome(x, y + .2 * s, z, .07 * s, .32 * s, .07 * s, metal);
  kit.cyl(x, y + .36 * s, z, .52 * s, .05 * s, .52 * s, band);
  kit.glow(x, y + .44 * s, z, .5 * s, .36 * s, .5 * s, shadeColor);
  halos.push({ x, y: y + .46 * s, z: z + .05, w: 1.9 * s, h: 1.7 * s });
  return { x, y: y + .62 * s, z: z + .1 };
}

/** Paper floor lantern on four legs: a lit box under a dark cap, with the bun stencilled on it. */
export function floorLantern(kit, halos, x, z, s = 1, { frame = '#3a2a3e', paper = '#ffe2b0', band = '#34407f' } = {}) {
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) kit.box(x + dx * .2 * s, .5 * s, z + dz * .2 * s, .06 * s, 1.0 * s, .06 * s, frame);
  kit.lit(x, .62 * s, z, .4 * s, .6 * s, .4 * s, paper);
  kit.lit(x, .35 * s, z, .42 * s, .07 * s, .42 * s, band);
  kit.crisp(x, 1.0 * s, z, .58 * s, .1 * s, .58 * s, frame);
  kit.crisp(x, .24 * s, z, .5 * s, .06 * s, .5 * s, frame);
  // The mark: a dark bun dome with two pale eyes on the lit paper.
  kit.lit(x, .66 * s, z + .205 * s, .2 * s, .14 * s, .02 * s, band);
  for (const dx of [-.045, .045]) kit.lit(x + dx * s, .67 * s, z + .215 * s, .03 * s, .04 * s, .02 * s, paper);
  halos.push({ x, y: .66 * s, z: z + .05, w: 2.3 * s, h: 2.2 * s });
  halos.push({ x, y: .03, z: z + .15, w: 3.4 * s, h: 3.0 * s, flat: true });
  return { x, y: .95 * s, z: z + .25 };
}

/** Chunky pot with a rolled rim and the mark stamped on its front. kind: bush | cactus | bamboo | fern */
export function plantPot(kit, x, z, { s = 1, pot = '#d9825a', leaf = '#5fae6a', kind = 'bush', stamp = '#fff0dc', y = 0 } = {}) {
  kit.cyl(x, y + .21 * s, z, .52 * s, .42 * s, .52 * s, pot);
  kit.cyl(x, y + .44 * s, z, .62 * s, .1 * s, .62 * s, shade(pot, .07));
  kit.cyl(x, y + .035 * s, z, .58 * s, .07 * s, .58 * s, shade(pot, -.1));
  kit.cyl(x, y + .495 * s, z, .48 * s, .02 * s, .48 * s, '#4a3328');
  // Stamp: a pale dome with two eyes.
  kit.litCyl(x, y + .2 * s, z + .255 * s, .24 * s, .03 * s, .2 * s, stamp, { rx: Math.PI / 2 });
  for (const dx of [-.05, .05]) kit.lit(x + dx * s, y + .215 * s, z + .275 * s, .034 * s, .044 * s, .02 * s, shade(pot, -.28));
  const top = y + .5 * s;
  if (kind === 'cactus') {
    kit.soft(x, top + .42 * s, z, .3 * s, .92 * s, .3 * s, leaf);
    kit.soft(x - .25 * s, top + .44 * s, z, .15 * s, .36 * s, .15 * s, shade(leaf, .04));
    kit.soft(x - .17 * s, top + .3 * s, z, .2 * s, .12 * s, .13 * s, shade(leaf, .04));
    kit.soft(x + .25 * s, top + .6 * s, z, .15 * s, .32 * s, .15 * s, shade(leaf, -.04));
    kit.soft(x + .17 * s, top + .48 * s, z, .2 * s, .12 * s, .13 * s, shade(leaf, -.04));
    kit.ball(x, top + .92 * s, z, .16 * s, .12 * s, .16 * s, '#ff8f7a');
  } else if (kind === 'bamboo') {
    for (const [dx, dz, h, lean] of [[-.12, 0, 1.7, .05], [.08, .06, 2.05, -.04], [.16, -.08, 1.35, .09]]) {
      kit.cyl(x + dx * s, top + h * s / 2, z + dz * s, .075 * s, h * s, .075 * s, shade(leaf, .05), { rz: lean });
      for (let k = 1; k < 4; k++) kit.cyl(x + (dx - lean * h * (k / 4 - .5)) * s, top + h * s * k / 4, z + dz * s, .1 * s, .03 * s, .1 * s, shade(leaf, -.1));
      for (const [side, at] of [[-1, .62], [1, .8], [-1, .97]]) {
        kit.soft(x + (dx + side * .2 - lean * h * (at - .5)) * s, top + h * at * s, z + dz * s, .4 * s, .09 * s, .16 * s, shade(leaf, side * .04 - .02), { rz: side * .5 });
      }
    }
  } else if (kind === 'fern') {
    for (let k = 0; k < 7; k++) {
      const a = k * Math.PI * 2 / 7 + .3;
      kit.soft(x + Math.cos(a) * .3 * s, top + .22 * s, z + Math.sin(a) * .26 * s, .62 * s, .1 * s, .2 * s, shade(leaf, (k % 3 - 1) * .045),
        { ry: -a, rz: -.5 });
    }
    kit.ball(x, top + .2 * s, z, .34 * s, .4 * s, .34 * s, shade(leaf, -.05));
  } else {
    kit.ball(x, top + .3 * s, z, .86 * s, .74 * s, .8 * s, leaf);
    kit.ball(x - .26 * s, top + .2 * s, z + .1 * s, .56 * s, .5 * s, .52 * s, shade(leaf, -.05));
    kit.ball(x + .28 * s, top + .26 * s, z - .04 * s, .58 * s, .52 * s, .54 * s, shade(leaf, .05));
    kit.ball(x + .05 * s, top + .66 * s, z, .5 * s, .46 * s, .48 * s, shade(leaf, .07));
  }
}

/** A-frame chalkboard facing the camera. The face is the only extra draw call. */
export function chalkboard(kit, group, x, z, { s = 1, frame = '#b4703f', word = 'TODAY', slate, chalk, tint } = {}) {
  const lean = -.2, h = 1.3 * s, w = .9 * s;
  kit.crisp(x, h / 2 + .02, z, w, h, .09 * s, frame, { rx: lean });
  kit.crisp(x, h / 2 - .02, z - .34 * s, w * .94, h * .96, .06 * s, shade(frame, -.12), { rx: -lean * 1.3 });
  kit.crisp(x, .05 * s, z + .16 * s, w * 1.04, .08 * s, .1 * s, shade(frame, -.05));
  const face = picture(chalkFace(word, { slate, chalk, tint }), w * .82, h * .82);
  face.rotation.x = lean;
  face.position.set(x, h / 2 + .03, z + .055 * s);
  group.add(face);
}
