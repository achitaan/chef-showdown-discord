// Visual-only colour mood for endless Classic rounds. The map never changes; only
// the light and sky colours drift through the day. Round 1 and every other mode
// keep the level's own look.
import * as THREE from 'three';

const BLEND_MS = 1500;

// [tint, amount] pairs are mixed into the level's own colours, and the numbers
// scale its intensities, so each level keeps its character.
const mood = ({ name, sky, ground, key, fill, back, wash, hemiPower, keyPower, fillPower, edgePower }) => ({
  name,
  sky: [new THREE.Color(sky[0]), sky[1]],
  ground: [new THREE.Color(ground[0]), ground[1]],
  key: [new THREE.Color(key[0]), key[1]],
  fill: [new THREE.Color(fill[0]), fill[1]],
  back: [new THREE.Color(back[0]), back[1]],
  wash: [new THREE.Color(wash[0]), wash[1]],
  hemiPower,
  keyPower,
  fillPower,
  edgePower,
});

// The original's named lighting phases. Round 1 is the level's own base look;
// rounds 2, 3, 4, 5 -> MIDDAY, AFTERNOON, NIGHT, MORNING; then repeat.
const MOODS = [
  mood({ // crisp, bright, slightly cool high noon
    name: 'MIDDAY',
    sky: ['#d6efff', 0.8], ground: ['#8fc0ee', 0.7], key: ['#f2faff', 0.75], fill: ['#b4dcff', 0.65],
    back: ['#8ccaff', 0.85], wash: ['#bfe3ff', 0.5],
    hemiPower: 1.4, keyPower: 1.3, fillPower: 1.1, edgePower: 0.55,
  }),
  mood({ // warm orange late day
    name: 'AFTERNOON',
    sky: ['#ffd49a', 0.55], ground: ['#c27c46', 0.5], key: ['#ff9a4a', 0.65], fill: ['#ffc288', 0.45],
    back: ['#de8748', 0.5], wash: ['#ffb070', 0.55],
    hemiPower: 0.95, keyPower: 1.05, fillPower: 0.95, edgePower: 0.9,
  }),
  mood({ // cool purple night
    name: 'NIGHT',
    sky: ['#a99cff', 0.65], ground: ['#4a2c8f', 0.65], key: ['#b7b0ff', 0.65], fill: ['#c56bff', 0.6],
    back: ['#1a1442', 0.75], wash: ['#6a5cff', 0.5],
    hemiPower: 0.78, keyPower: 0.72, fillPower: 1.5, edgePower: 1,
  }),
  mood({ // soft pink-gold dawn
    name: 'MORNING',
    sky: ['#ffd0c8', 0.75], ground: ['#f4aaa0', 0.65], key: ['#ffc08e', 0.75], fill: ['#ffb8cc', 0.65],
    back: ['#ffa6b0', 0.85], wash: ['#ffc4b8', 0.5],
    hemiPower: 1.25, keyPower: 1.15, fillPower: 1.4, edgePower: 0.7,
  }),
];

/** Lighting phase name for a Classic round, or null for the level's base look (Round 1). */
export function roundPhaseName(round) {
  return round >= 2 ? MOODS[(round - 2) % MOODS.length].name : null;
}

export class RoundMood {
  constructor() {
    this.colors = new Map(); // live THREE.Color -> { role, base, from, to, written }
    this.powers = new Map(); // light or material -> { role, prop, base, from, to, written }
    this.background = null;
    this.fog = null;
    this.levelId = null;
    this.round = 1;
    this.mood = undefined; // undefined = no target chosen yet
    this.frame = 0;
    this.startedAt = 0;
    this._step = this._step.bind(this);
  }

  /** Call after sceneManager.syncState with the same snapshot. */
  update(sceneManager, state) {
    const scene = sceneManager?.scene;
    if (!scene || state?.mode !== 'showdown_classic' || state.phase === 'lobby' || state.phase === 'preview') {
      this.reset();
      return;
    }
    const round = state.round || 1;
    if (round < this.round) this.reset(); // a new match starts from the exact base look
    this.round = round;

    // A world rebuild replaces the background and fog objects.
    if (!this.colors.size || scene.background !== this.background || scene.fog !== this.fog
        || state.levelId !== this.levelId) {
      this._capture(sceneManager, state.levelId);
    }

    const next = round >= 2 ? MOODS[(round - 2) % MOODS.length] : null;
    if (next === this.mood) return;
    this.mood = next;
    this._blendTo(next);
  }

  /** Put the base look back at once and forget it. */
  reset() {
    this._stop();
    // Anything that no longer holds our value was rewritten by the scene: leave it.
    for (const [color, slot] of this.colors) {
      if (color.equals(slot.written)) color.copy(slot.base);
    }
    for (const [obj, slot] of this.powers) {
      if (obj[slot.prop] === slot.written) obj[slot.prop] = slot.base;
    }
    this.colors.clear();
    this.powers.clear();
    this.background = null;
    this.fog = null;
    this.levelId = null;
    this.round = 1;
    this.mood = undefined;
  }

  _capture(sceneManager, levelId) {
    const scene = sceneManager.scene;
    this._stop();
    const oldColors = this.colors;
    const oldPowers = this.powers;
    this.colors = new Map();
    this.powers = new Map();

    // A value still equal to what we last wrote keeps its old base (the rebuild
    // does not rewrite every light property). Anything else is a new base.
    const addColor = (color, role) => {
      if (!color?.isColor) return;
      const old = oldColors.get(color);
      const base = old && color.equals(old.written) ? old.base : color.clone();
      this.colors.set(color, { role, base, from: color.clone(), to: base.clone(), written: color.clone() });
    };
    const addPower = (obj, role, prop = 'intensity') => {
      const old = oldPowers.get(obj);
      const base = old && obj[prop] === old.written ? old.base : obj[prop];
      this.powers.set(obj, { role, prop, base, from: obj[prop], to: base, written: obj[prop] });
    };

    scene.traverse((node) => {
      if (node.isHemisphereLight) {
        addColor(node.color, 'sky');
        addColor(node.groundColor, 'ground');
        addPower(node, 'hemiPower');
      } else if (node.isAmbientLight) {
        addColor(node.color, 'sky');
        addPower(node, 'hemiPower');
      } else if (node.isDirectionalLight) {
        addColor(node.color, node.castShadow ? 'key' : 'fill');
        addPower(node, node.castShadow ? 'keyPower' : 'fillPower');
      }
    });
    addColor(scene.background, 'back');
    // The screen-space edge grade is part of the sky colouring, so each phase also washes it
    const edge = sceneManager?.vignette?.material;
    if (edge) {
      addColor(edge.color, 'wash');
      addPower(edge, 'edgePower', 'opacity');
    }
    addColor(scene.fog?.color, 'back');

    this.background = scene.background;
    this.fog = scene.fog;
    this.levelId = levelId;
    this.mood = undefined;
  }

  _blendTo(target) {
    for (const [color, slot] of this.colors) {
      slot.from.copy(color);
      slot.to.copy(slot.base);
      if (target) slot.to.lerp(target[slot.role][0], target[slot.role][1]);
    }
    for (const [obj, slot] of this.powers) {
      slot.from = obj[slot.prop];
      slot.to = slot.base * (target ? target[slot.role] : 1);
    }
    this._stop();
    this.startedAt = performance.now();
    this.frame = requestAnimationFrame(this._step);
  }

  _step() {
    const t = Math.min(1, Math.max(0, (performance.now() - this.startedAt) / BLEND_MS));
    const k = t * t * (3 - 2 * t);
    for (const [color, slot] of this.colors) {
      if (t === 1) color.copy(slot.to);
      else color.lerpColors(slot.from, slot.to, k);
      slot.written.copy(color);
    }
    for (const [obj, slot] of this.powers) {
      obj[slot.prop] = t === 1 ? slot.to : slot.from + (slot.to - slot.from) * k;
      slot.written = obj[slot.prop];
    }
    this.frame = t < 1 ? requestAnimationFrame(this._step) : 0;
  }

  _stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}
