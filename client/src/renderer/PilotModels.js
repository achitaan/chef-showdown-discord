import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import pilotUrl from '../assets/chef-pilot.glb?url';
import kitUrl from '../assets/kitchen-kit.glb?url';
import showdownKitUrl from '../assets/showdown-kit.glb?url';

const templates = new Map();
let loading;

export function preloadPilotModels() {
  // Three libraries: figures, the existing kitchen kit, and the original-stage appliances. Each may fail on its own;
  // anything missing falls back to the built-in procedural model.
  loading ??= Promise.all([pilotUrl, kitUrl, showdownKitUrl].map(url => new GLTFLoader().loadAsync(url).then(({ scene }) => {
    for (const model of [...scene.children]) {
      if (model.userData.asset_type) templates.set(model.name, model);
    }
  }).catch((error) => {
    console.warn('Chef Showdown: could not load a Blender asset pack. Using built-in models.', error);
  })));
  return loading;
}

export function clonePilotModel(name) {
  return templates.get(name)?.clone(true) ?? null;
}

const tintedMaterials = new WeakMap();

// glTF clones share materials. Cache color variants without recoloring a second player.
export function tintPilotMaterials(root, colors) {
  root?.traverse(part => {
    if (!part.isMesh) return;
    const source = part.material;
    const tint = typeof colors === 'string' ? colors : colors[source.name];
    if (!tint) return;
    let variants = tintedMaterials.get(source);
    if (!variants) tintedMaterials.set(source, variants = new Map());
    if (!variants.has(tint)) {
      const material = source.clone();
      material.color.set(tint);
      variants.set(tint, material);
    }
    part.material = variants.get(tint);
  });
}

/** A fresh copy of a kitchen-kit station model, or null when the kit is not loaded. */
export function cloneKitModel(name) {
  return clonePilotModel('kit_' + name);
}

export function pilotModelsReady() {
  return templates.size > 0;
}

// Blender gives repeated node names a numeric suffix across the two outfits.
export function findPilotPart(model, prefix) {
  let part;
  model?.traverse((node) => {
    if (!part && node.name.startsWith(prefix)) part = node;
  });
  return part;
}
