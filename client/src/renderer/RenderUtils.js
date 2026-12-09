import * as THREE from 'three';

// ==================== LOW-DRAW-CALL HELPERS ====================
// Phones in Discord are draw-call bound: these helpers collapse rigid groups of
// flat-coloured meshes into one vertex-coloured mesh, and build InstancedMeshes
// for repeated props.

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _c = new THREE.Color();
const _v = new THREE.Vector3();

function isBakeable(mesh) {
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return false;
  if (mesh.userData.noBake) return false;
  const mat = mesh.material;
  if (!mat || Array.isArray(mat)) return false;
  if (mat.map || mat.transparent || mat.vertexColors) return false;
  if (!mat.color) return false;
  return true;
}

/**
 * Merges every bakeable descendant mesh of `group` (positions expressed in `group`'s
 * local frame) into one vertex-coloured mesh per (side, shiny, emissive) bucket, removes
 * the originals and adds the merged meshes to `group`. Textured, transparent or
 * `userData.noBake` meshes stay as they are. Children flagged `userData.keep`
 * (animated pivots, item anchors) are not descended into.
 */
export function bakeGroup(group, { castShadow = false, receiveShadow = false, lambert = false } = {}) {
  group.updateMatrixWorld(true);
  _inv.copy(group.matrixWorld).invert();

  const buckets = new Map();
  const victims = [];
  const visit = (obj) => {
    for (const child of obj.children) {
      if (child.userData.keep) continue;
      if (isBakeable(child)) {
        const mat = child.material;
        const shiny = (mat.metalness || 0) > 0.4;
        const em = mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.05;
        const key = `${mat.side}|${shiny ? 's' : 'm'}|${em ? mat.emissive.getHexString() + mat.emissiveIntensity : ''}`;
        if (!buckets.has(key)) buckets.set(key, { mat, meshes: [] });
        buckets.get(key).meshes.push(child);
        victims.push(child);
      }
      visit(child);
    }
  };
  visit(group);
  if (victims.length === 0) return [];

  const out = [];
  for (const { mat, meshes } of buckets.values()) {
    let count = 0;
    const prepared = meshes.map((mesh) => {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      count += g.attributes.position.count;
      return { mesh, g };
    });
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    let o = 0;
    for (const { mesh, g } of prepared) {
      _m.multiplyMatrices(_inv, mesh.matrixWorld);
      _n.getNormalMatrix(_m);
      _c.copy(mesh.material.color);
      const p = g.attributes.position;
      const nn = g.attributes.normal;
      for (let i = 0; i < p.count; i++, o++) {
        _v.fromBufferAttribute(p, i).applyMatrix4(_m);
        pos[o * 3] = _v.x; pos[o * 3 + 1] = _v.y; pos[o * 3 + 2] = _v.z;
        if (nn) {
          _v.fromBufferAttribute(nn, i).applyMatrix3(_n).normalize();
          nor[o * 3] = _v.x; nor[o * 3 + 1] = _v.y; nor[o * 3 + 2] = _v.z;
        }
        col[o * 3] = _c.r; col[o * 3 + 1] = _c.g; col[o * 3 + 2] = _c.b;
      }
      if (g !== mesh.geometry) g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const em = mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.05;
    const matOpts = {
      vertexColors: true,
      side: mat.side,
      emissive: em ? mat.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: em ? (mat.emissiveIntensity ?? 1) : 1,
    };
    const merged = new THREE.Mesh(geo, lambert
      ? new THREE.MeshLambertMaterial(matOpts)
      : new THREE.MeshStandardMaterial({ ...matOpts, roughness: mat.roughness ?? 0.55, metalness: mat.metalness ?? 0.05 }));
    merged.castShadow = castShadow;
    merged.receiveShadow = receiveShadow;
    out.push(merged);
  }

  for (const v of victims) {
    v.parent?.remove(v);
    v.geometry.dispose?.();
    v.material.dispose?.();
  }
  for (const m of out) group.add(m);
  return out;
}

/**
 * Builds an InstancedMesh from a list of transforms.
 * items: [{ x, y, z, rx, ry, rz, sx, sy, sz, color? }]
 */
export function makeInstanced(geometry, material, items, { castShadow = false, receiveShadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  const dummy = new THREE.Object3D();
  const hasColor = items.some((it) => it.color);
  items.forEach((it, i) => {
    dummy.position.set(it.x || 0, it.y || 0, it.z || 0);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (hasColor) mesh.setColorAt(i, _c.set(it.color || '#ffffff'));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.computeBoundingSphere();
  return mesh;
}

export function std(color, roughness = 0.55, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/** Cheap per-pixel material for large background surfaces (floors, walls, furniture). */
export function lam(color) {
  return new THREE.MeshLambertMaterial({ color });
}

/** Cheap shiny material (chrome trims) without full PBR cost. */
export function phong(color, shininess = 60) {
  return new THREE.MeshPhongMaterial({ color, shininess, specular: '#ffffff' });
}

export function shade(hex, dl = 0, ds = 0) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.max(0, Math.min(1, hsl.s + ds)), Math.max(0, Math.min(1, hsl.l + dl)));
  return `#${c.getHexString()}`;
}
