import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ==================== SHARED MODELLING PARTS ====================
// Small bevelled building blocks for the station and food models. Every helper
// returns a plain flat-coloured Mesh so station dressing can still be collapsed
// by bakeGroup and food can be merged per colour.

const paints = new Map();

/** Cached flat-colour material. Shared between models: never mutate the result. */
export function paint(color, roughness = 0.5, metalness = 0.04, emissive = null, emissiveIntensity = 1, side = THREE.FrontSide) {
  const key = `${color}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}|${side}`;
  let material = paints.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness, metalness, side });
    if (emissive) {
      material.emissive.set(emissive);
      material.emissiveIntensity = emissiveIntensity;
    }
    paints.set(key, material);
  }
  return material;
}

const asMaterial = (color, roughness) => (color?.isMaterial ? color : paint(color, roughness));

/** Position and rotate a part, then hand it back for chaining. */
export function put(part, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  part.position.set(x, y, z);
  part.rotation.set(rx, ry, rz);
  return part;
}

/** Add parts to a parent and return the parent. */
export function join(parent, ...parts) {
  for (const part of parts) if (part) parent.add(part);
  return parent;
}

/** Bevelled box centred on the origin. */
export function rbox(w, h, d, color, radius = 0.03, roughness, segments = 2) {
  const r = Math.max(0.001, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segments, r), asMaterial(color, roughness));
}

/** Plain box centred on the origin (wires, thin strips). */
export function box(w, h, d, color, roughness) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), asMaterial(color, roughness));
}

/**
 * Surface of revolution from [radius, height] pairs. List the profile from the
 * bottom centre outward and up so the faces point away from the axis.
 */
export function lathe(profile, color, segments = 24, roughness, phiStart = 0, phiLength = Math.PI * 2) {
  const points = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
  return new THREE.Mesh(new THREE.LatheGeometry(points, segments, phiStart, phiLength), asMaterial(color, roughness));
}

export function ball(radius, color, roughness, widthSegments = 14, heightSegments = 10) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, widthSegments, heightSegments), asMaterial(color, roughness));
}

/** Faceted pebble for seeds, crumbs, coals and chopped pieces. */
export function nugget(radius, color, roughness, detail = 0) {
  return new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), asMaterial(color, roughness));
}

export function cyl(radiusTop, radiusBottom, height, color, segments = 16, roughness) {
  return new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), asMaterial(color, roughness));
}

export function capsule(radius, length, color, roughness, capSegments = 4, radialSegments = 10) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments), asMaterial(color, roughness));
}

/** Ring lying flat on the XZ plane. */
export function torus(radius, tube, color, roughness, arc = Math.PI * 2, tubularSegments = 24, radialSegments = 8) {
  const geometry = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc);
  geometry.rotateX(Math.PI / 2);
  return new THREE.Mesh(geometry, asMaterial(color, roughness));
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Straight round bar between two points. */
export function rod(from, to, radius, color, roughness, radialSegments = 8) {
  _a.fromArray(from);
  _b.fromArray(to);
  const length = _a.distanceTo(_b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, radialSegments), asMaterial(color, roughness));
  mesh.position.copy(_a).add(_b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(_up, _b.sub(_a).normalize());
  return mesh;
}

/** Smooth bent bar through a list of [x, y, z] points. */
export function tube(points, radius, color, roughness, tubularSegments = 14, radialSegments = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false), asMaterial(color, roughness));
}

/** Rounded rectangle outline in footprint space (x across, z toward the camera). */
export function roundedRect(path, w, d, radius, cx = 0, cz = 0) {
  const r = Math.max(0.001, Math.min(radius, w / 2 - 0.001, d / 2 - 0.001));
  const x0 = cx - w / 2, x1 = cx + w / 2;
  // Shape space is mirrored on its second axis once the extrusion is laid flat.
  const y0 = -cz - d / 2, y1 = -cz + d / 2;
  // Plain points, one fan per corner: curve commands leave near-duplicate
  // points where an arc meets a straight edge, and the bevel spikes there.
  const corners = [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]];
  const steps = 5;
  let first = true;
  for (const [px, py, start] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = start + (i / steps) * Math.PI / 2;
      const x = px + r * Math.cos(a), y = py + r * Math.sin(a);
      if (first) path.moveTo(x, y); else path.lineTo(x, y);
      first = false;
    }
  }
  return path;
}

/**
 * Extrude a footprint Shape upward. The result stands on y = 0, is `height`
 * tall and keeps the drawn outline as its widest extent.
 */
export function extrudeUp(shape, height, color, { bevel = 0.012, roughness, curveSegments = 5, bevelSegments = 2 } = {}) {
  const b = Math.max(0, Math.min(bevel, height / 2 - 0.0005));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * b,
    bevelEnabled: b > 0,
    bevelSize: b,
    bevelThickness: b,
    bevelOffset: -b,
    bevelSegments,
    curveSegments,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, b, 0);
  return new THREE.Mesh(geometry, asMaterial(color, roughness));
}

/**
 * Bevelled slab with rounded corners standing on y = 0.
 * holes: [{ w, d, r, x, z }] rounded cut-outs through the slab.
 */
export function slab(w, d, height, radius, color, { holes = [], ...options } = {}) {
  const shape = roundedRect(new THREE.Shape(), w, d, radius);
  for (const hole of holes) {
    shape.holes.push(roundedRect(new THREE.Path(), hole.w, hole.d, hole.r ?? 0.02, hole.x ?? 0, hole.z ?? 0));
  }
  return extrudeUp(shape, height, color, options);
}

/** Rounded rectangular frame (rims, borders, basket hoops) standing on y = 0. */
export function frame(w, d, height, radius, band, color, options = {}) {
  return slab(w, d, height, radius, color, {
    ...options,
    holes: [{ w: w - 2 * band, d: d - 2 * band, r: Math.max(0.004, radius - band) }],
  });
}

/** Round disc with a soft shoulder standing on y = 0. */
export function puck(radius, height, color, roughness, segments = 24, shoulder = 0.3) {
  const s = Math.min(height * shoulder, radius * 0.3);
  return lathe([[0, 0], [radius - s, 0], [radius, s], [radius, height - s], [radius - s, height], [0, height]],
    color, segments, roughness);
}

/** Displace every vertex of a mesh's geometry in place: fn(position: Vector3). */
export function sculpt(mesh, fn) {
  const position = mesh.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    _a.fromBufferAttribute(position, i);
    fn(_a);
    position.setXYZ(i, _a.x, _a.y, _a.z);
  }
  mesh.geometry.computeVertexNormals();
  return mesh;
}

/** Deterministic 0..1 noise so every client builds identical models. */
export function jitter(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const _matrix = new THREE.Matrix4();
const _inverse = new THREE.Matrix4();

/**
 * Collapse a model into one mesh per material. Colours stay as ordinary
 * materials (no vertex colours) so later baking can still read them.
 */
export function mergeByMaterial(group, { castShadow = true, receiveShadow = false } = {}) {
  group.updateMatrixWorld(true);
  _inverse.copy(group.matrixWorld).invert();
  const buckets = new Map();
  group.traverse((part) => {
    if (!part.isMesh) return;
    if (!buckets.has(part.material)) buckets.set(part.material, []);
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    _matrix.multiplyMatrices(_inverse, part.matrixWorld);
    geometry.applyMatrix4(_matrix);
    buckets.get(part.material).push(geometry);
  });
  const merged = new THREE.Group();
  for (const [material, geometries] of buckets) {
    const mesh = new THREE.Mesh(geometries.length > 1 ? mergeGeometries(geometries) : geometries[0], material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    merged.add(mesh);
    if (geometries.length > 1) geometries.forEach((geometry) => geometry.dispose());
  }
  return merged;
}
