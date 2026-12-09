import * as THREE from 'three';
import { createChefModel, setChefAvatar } from '../renderer/ChefModels.js';
import { createFoodMesh } from '../renderer/FoodModels.js';
import { preloadPilotModels, pilotModelsReady } from '../renderer/PilotModels.js';

// Per-kitchen diorama palettes for the stage-card thumbnails
const THUMB_THEMES = {
  burger_diner:   { wall: '#1fb8c4', wallHi: '#5fe6ec', stripe: '#ff2e88', checkA: '#f6f7fb', checkB: '#1d2330', counter: '#e23d4d', top: '#f4f6fa', trim: '#c9d2de', tray: '#1d78d8' },
  sushi_bar:      { wall: '#6e1048', wallHi: '#a8226f', stripe: '#38f2ff', checkA: '#e9d3a8', checkB: '#3a2232', counter: '#3b2434', top: '#e6c38f', trim: '#a5784a', tray: '#1f2937' },
  waffle_bistro:  { wall: '#1a8794', wallHi: '#47c1c9', stripe: '#ffd166', checkA: '#fff4dc', checkB: '#6b3e26', counter: '#7a4528', top: '#fff5e1', trim: '#d9a066', tray: '#0ea5e9' },
  taco_cantina:   { wall: '#a8223d', wallHi: '#de4a5c', stripe: '#ffbe0b', checkA: '#fde8c8', checkB: '#0f8a5f', counter: '#d94f30', top: '#fde8c8', trim: '#f2b35c', tray: '#16a34a' },
  pizzeria:       { wall: '#8f2424', wallHi: '#c23d32', stripe: '#2ecc71', checkA: '#f7efe3', checkB: '#b3261e', counter: '#9b3a26', top: '#f7efe3', trim: '#d6b48c', tray: '#b45309' },
  ramen_house:    { wall: '#28215c', wallHi: '#4a3c9c', stripe: '#ff9f1c', checkA: '#f5dec2', checkB: '#1b1636', counter: '#4a2c2a', top: '#f5dec2', trim: '#b9875a', tray: '#1e293b' },
  donut_bakery:   { wall: '#d95b96', wallHi: '#f28dbb', stripe: '#5ce1e6', checkA: '#fff7fb', checkB: '#f48fb1', counter: '#f48fb1', top: '#fff7fb', trim: '#ffd1e6', tray: '#38bdf8' },
  bbq_smokehouse: { wall: '#5c2010', wallHi: '#8c3a1c', stripe: '#ff8c00', checkA: '#f2d9b8', checkB: '#2a1a12', counter: '#6e3418', top: '#f2d9b8', trim: '#a0663a', tray: '#374151' },
  dim_sum:        { wall: '#0f6b63', wallHi: '#1fa496', stripe: '#ffd147', checkA: '#fdf3dc', checkB: '#8b2635', counter: '#8b2635', top: '#fdf3dc', trim: '#e0b45c', tray: '#d97706' },
  gelato_parlor:  { wall: '#1fa2c9', wallHi: '#62d0ee', stripe: '#ff66b2', checkA: '#fffdf7', checkB: '#ec4899', counter: '#38bdf8', top: '#fffdf7', trim: '#bfe9f7', tray: '#ec4899' },
  sushi_street:   { wall: '#4e1240', wallHi: '#932165', stripe: '#38f2ff', checkA: '#f2dfb8', checkB: '#2d1a2c', counter: '#362133', top: '#ecd09b', trim: '#c18e54', tray: '#1e293b' },
  happy_hour:     { wall: '#3c1361', wallHi: '#6b239c', stripe: '#00f5d4', checkA: '#fff0f6', checkB: '#261138', counter: '#c72874', top: '#ffeaf2', trim: '#ffd166', tray: '#0ea5e9' },
  waffle_lodge:   { wall: '#1f7a84', wallHi: '#42b6c2', stripe: '#ffd166', checkA: '#fff4dc', checkB: '#6b3e26', counter: '#854b2c', top: '#fff5e1', trim: '#dfa86e', tray: '#d97706' },
};

const THUMB_W = 320;
const THUMB_H = 224;
const HELMET_R = 0.205;

// Disposes only the props built here: food meshes share cached materials with the game renderer.
function disposeObject(root) {
  const visit = (obj) => {
    if (obj.userData.sharedFood) return;
    if (obj.geometry) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const m of mats) {
      if (m?.map?.userData?.thumbOwned) m.map.dispose();
      m?.dispose?.();
    }
    for (const child of obj.children) visit(child);
  };
  visit(root);
}

function canvasTex(draw, w, h, repeat = null) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.thumbOwned = true;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Scale a food mesh so its largest side is `target` and stand it on y = baseY at (x, z). */
function placeFood(mesh, target, x, baseY, z, yaw = 0) {
  mesh.userData.sharedFood = true;
  const box = new THREE.Box3().setFromObject(mesh);
  if (box.isEmpty()) return mesh;
  const sz = box.getSize(new THREE.Vector3());
  mesh.scale.multiplyScalar(target / Math.max(sz.x, sz.y, sz.z, 0.01));
  mesh.rotation.y += yaw;
  mesh.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(mesh);
  const c = b2.getCenter(new THREE.Vector3());
  mesh.position.x += x - c.x;
  mesh.position.z += z - c.z;
  mesh.position.y += baseY - b2.min.y;
  return mesh;
}

// ---------- Glossy glass-bubble PFP helmet for the showcase chefs ----------
const RIM_VS = `
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const RIM_FS = `
uniform vec3 uColor; uniform float uPow; uniform float uStr;
varying vec3 vN; varying vec3 vV;
void main() {
  float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), uPow);
  gl_FragColor = vec4(uColor, f * uStr);
}`;

const UP = new THREE.Vector3(0, 1, 0);
const _qParent = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _boxTmp = new THREE.Box3();
const _vecTmp = new THREE.Vector3();
// r27: the results line-up is composed for this aspect on every screen (see _fitCamera).
const RESULTS_ASPECT = 16 / 9;

function findAnkles(chefObj) {
  if (Array.isArray(chefObj.ankles) && chefObj.ankles.length >= 2) return chefObj.ankles;
  return (chefObj.knees || []).map(
    (k) => k?.children?.find((c) => c.isGroup && c.userData?.keep)
      || k?.children?.find((c) => c.isGroup)
      || null,
  );
}

function findTorso(chefObj, helmet) {
  const skip = new Set([chefObj.head, chefObj.legL, chefObj.legR, chefObj.armL, chefObj.armR, helmet]);
  return chefObj.bodyGroup?.children?.find((c) => c.isGroup && !skip.has(c)) || null;
}

function pulseWindow(t, period, offset, duration) {
  const local = ((t + offset) % period + period) % period;
  if (local >= duration) return 0;
  const s = Math.sin((local / duration) * Math.PI);
  return s * s;
}

const POSE_PRESETS = {
  results_hero: {
    rootRotY: 0.32,
    helmetRot: [-0.02, -0.30, 0.025],
    hatTiltZ: 0.21,
    hatTiltX: -0.10,
    torsoRot: [-0.015, 0, -0.02],
    // Wide planted stance (~1.6-1.8x hip width), subtle knee flex, zero apron clip
    legL: [0.02, -0.06, -0.13],
    kneeL: [0.05, 0, 0.03],
    legR: [-0.05, 0.14, 0.145],
    kneeR: [0.13, 0, -0.03],
    footYaws: [-0.18, 0.24],
    // Broad diagonal crossed arms high in front of chest (left over right, elbows out)
    armL: [-0.82, 0.10, -0.22],
    elbowL: [-0.34, 0.44, 1.54],
    armR: [-0.70, -0.10, 0.22],
    elbowR: [-0.28, -0.46, -1.50],
    fallbackArms: [[-0.45, 0.25, 0.65], [-0.40, -0.25, -0.62]],
    greetKind: 'poise',
  },
  results_secondary: {
    rootRotY: -0.34,
    helmetRot: [0.02, 0.30, -0.055],
    hatTiltZ: -0.14,
    hatTiltX: -0.14,
    torsoRot: [0.01, 0, 0.02],
    legL: [-0.04, -0.08, -0.085],
    kneeL: [0.10, 0, 0.02],
    legR: [0.02, 0.06, 0.095],
    kneeR: [0.04, 0, -0.02],
    footYaws: [-0.14, 0.16],
    // Compact crossed arms cleanly across front of chest
    armL: [-0.70, 0.04, -0.06],
    elbowL: [-0.36, 0.46, 1.40],
    armR: [-0.78, -0.04, 0.08],
    elbowR: [-0.34, -0.48, -1.44],
    fallbackArms: [[-0.42, 0.22, 0.58], [-0.42, -0.22, -0.58]],
    greetKind: 'poise',
  },
  results_support_left: {
    rootRotY: 0.36,
    helmetRot: [0.01, -0.32, 0.045],
    hatTiltZ: 0.12,
    hatTiltX: -0.13,
    torsoRot: [0, 0, -0.02],
    legL: [0.03, -0.05, -0.10],
    kneeL: [0.04, 0, 0.02],
    legR: [-0.05, 0.08, 0.105],
    kneeR: [0.12, 0, -0.02],
    footYaws: [-0.16, 0.20],
    armL: [0.12, 0.10, -0.52],
    elbowL: [-0.22, 0.26, 1.24],
    armR: [-0.34, -0.08, 0.16],
    elbowR: [-0.68, -0.28, -0.40],
    fallbackArms: [[-0.15, 0.15, 0.45], [-0.35, -0.15, -0.35]],
    greetKind: 'poise',
  },
  results_support_right: {
    rootRotY: -0.38,
    helmetRot: [0.02, 0.34, -0.06],
    hatTiltZ: -0.17,
    hatTiltX: -0.11,
    torsoRot: [0, 0, 0.025],
    legL: [-0.05, -0.07, -0.10],
    kneeL: [0.12, 0, 0.02],
    legR: [0.03, 0.06, 0.10],
    kneeR: [0.05, 0, -0.02],
    footYaws: [-0.18, 0.16],
    armL: [-0.32, 0.08, -0.16],
    elbowL: [-0.64, 0.26, 0.40],
    armR: [0.12, -0.10, 0.52],
    elbowR: [-0.22, -0.26, -1.24],
    fallbackArms: [[-0.35, 0.15, 0.35], [-0.15, -0.15, -0.45]],
    greetKind: 'poise',
  },
  home_local: {
    rootRotY: 0.16,
    helmetRot: [-0.02, -0.14, 0.03],
    hatTiltZ: 0.22,
    hatTiltX: -0.10,
    torsoRot: [-0.015, 0, -0.02],
    legL: [0.02, -0.08, -0.13],
    kneeL: [0.05, 0, 0.02],
    legR: [-0.05, 0.14, 0.14],
    kneeR: [0.13, 0, -0.03],
    footYaws: [-0.18, 0.24],
    // Hand on hip (left) + confident open ready arm (right)
    armL: [0.12, 0.12, -0.58],
    elbowL: [-0.22, 0.28, 1.28],
    armR: [-0.22, -0.08, 0.18],
    elbowR: [-0.54, -0.14, -0.14],
    fallbackArms: [[0.10, 0.15, -0.45], [-0.20, -0.10, 0.18]],
    greetKind: 'salute_right',
  },
  home_teammate: {
    rootRotY: -0.34,
    helmetRot: [0.02, 0.28, -0.045],
    hatTiltZ: -0.15,
    hatTiltX: -0.13,
    torsoRot: [0.01, 0, 0.04],
    // Relaxed staggered stance leaning toward partner (clean apron line)
    legL: [-0.06, -0.09, -0.10],
    kneeL: [0.14, 0, 0.02],
    legR: [0.04, 0.08, 0.11],
    kneeR: [0.05, 0, -0.02],
    footYaws: [-0.16, 0.18],
    // Asymmetric arms: right hand casually on hip, left arm bent softly forward
    armL: [-0.36, 0.10, -0.18],
    elbowL: [-0.74, 0.34, 0.38],
    armR: [0.12, -0.10, 0.54],
    elbowR: [-0.20, -0.24, -1.24],
    fallbackArms: [[-0.35, 0.15, -0.18], [0.10, -0.15, 0.42]],
    greetKind: 'wave_left',
  },
  home_ai_active: {
    rootRotY: -0.38,
    helmetRot: [0.05, 0.32, -0.12],
    hatTiltZ: -0.16,
    hatTiltX: -0.14,
    torsoRot: [0.02, 0, 0.035],
    // Eager staggered stance
    legL: [-0.06, -0.08, -0.095],
    kneeL: [0.15, 0, 0.02],
    legR: [0.04, 0.08, 0.105],
    kneeR: [0.07, 0, -0.02],
    footYaws: [-0.14, 0.16],
    // Attentive gesture: right arm lifted in eager ready salute, left arm neatly bent
    armL: [-0.28, 0.10, -0.18],
    elbowL: [-0.62, 0.30, 0.62],
    armR: [-1.02, -0.10, 0.44],
    elbowR: [-0.64, -0.18, -0.16],
    fallbackArms: [[-0.30, 0.15, -0.20], [-0.95, -0.15, 0.36]],
    greetKind: 'nod_attentive',
  },
  home_rival: {
    rootRotY: -0.32,
    helmetRot: [-0.01, 0.28, -0.02],
    hatTiltZ: -0.18,
    hatTiltX: -0.10,
    torsoRot: [-0.015, 0, 0.02],
    legL: [-0.05, -0.10, -0.13],
    kneeL: [0.12, 0, 0.02],
    legR: [0.02, 0.08, 0.13],
    kneeR: [0.05, 0, -0.02],
    footYaws: [-0.20, 0.18],
    armL: [-0.78, 0.08, -0.20],
    elbowL: [-0.34, 0.44, 1.50],
    armR: [-0.68, -0.08, 0.20],
    elbowR: [-0.28, -0.46, -1.46],
    fallbackArms: [[-0.45, 0.25, 0.62], [-0.42, -0.25, -0.62]],
    greetKind: 'poise',
  },
};

function buildShowcaseHelmet(chefObj, accent, hatId, hatTiltZ = 0, hatTiltX = -0.12) {
  const R = HELMET_R;
  const helmet = new THREE.Group();
  helmet.name = 'ShowcaseHelmet';
  helmet.rotation.order = 'YXZ';

  // Toon outline + deep navy interior so the portrait pops
  const outline = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.04, 36, 24),
    new THREE.MeshBasicMaterial({ color: '#12060f', side: THREE.BackSide }),
  );
  helmet.add(outline);
  const interior = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 36, 24),
    new THREE.MeshBasicMaterial({ color: '#0e1730', side: THREE.BackSide }),
  );
  helmet.add(interior);

  // Big, crisp PFP disc facing the camera (shares the chef's face material so avatar swaps propagate)
  const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.84, 56), chefObj.faceMat);
  face.position.set(0, -R * 0.02, R * 0.36);
  helmet.add(face);
  const faceRing = new THREE.Mesh(
    new THREE.RingGeometry(R * 0.84, R * 0.9, 56),
    new THREE.MeshBasicMaterial({ color: accent, toneMapped: false }),
  );
  faceRing.position.copy(face.position);
  faceRing.position.z -= 0.001;
  helmet.add(faceRing);

  // Glossy glass dome
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R, 40, 28),
    new THREE.MeshPhysicalMaterial({
      color: '#d8ecff',
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  glass.renderOrder = 6;
  helmet.add(glass);

  // Fresnel rim so the bubble reads as glass against the dark stage
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.002, 40, 28),
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#dff6ff') },
        uPow: { value: 2.6 },
        uStr: { value: 0.9 },
      },
      vertexShader: RIM_VS,
      fragmentShader: RIM_FS,
      transparent: true,
      depthWrite: false,
    }),
  );
  rim.renderOrder = 7;
  helmet.add(rim);

  // Specular highlights
  const hl = (dir, sx, sy, opacity, rot = 0) => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(1, 28),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, toneMapped: false }),
    );
    const n = new THREE.Vector3(...dir).normalize();
    m.position.copy(n).multiplyScalar(R * 1.008);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    m.rotateZ(rot);
    m.scale.set(sx, sy, 1);
    m.renderOrder = 8;
    helmet.add(m);
  };
  hl([-0.5, 0.52, 0.69], R * 0.36, R * 0.13, 0.85, 0.62);
  hl([-0.66, 0.2, 0.72], R * 0.06, R * 0.06, 0.9);
  hl([0.52, -0.5, 0.69], R * 0.24, R * 0.05, 0.35, 0.7);

  // Neck seal ring in the player's colour
  const seal = new THREE.Mesh(
    new THREE.TorusGeometry(R * 0.52, R * 0.09, 10, 32),
    new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.2 }),
  );
  seal.rotation.x = Math.PI / 2;
  seal.position.y = -R * 0.86;
  helmet.add(seal);

  // Perch the chef's own hat (toque, headband, beret, party, crown) on top of the dome
  const hat = chefObj.hatMesh;
  if (hat) {
    if (hatId === 'toque') hat.scale.setScalar(0.95);
    const probe = new THREE.Group();
    hat.position.set(0, 0, 0);
    hat.rotation.set(0, 0, 0);
    probe.add(hat);
    probe.updateMatrixWorld(true);
    const hb = new THREE.Box3().setFromObject(hat);
    helmet.add(hat);
    if (hatId === 'headband') {
      const sink = R * 0.56;
      hat.position.set(
        -(hb.min.x + hb.max.x) / 2,
        sink - hb.min.y,
        -R * 0.14 - (hb.min.z + hb.max.z) / 2,
      );
      hat.rotation.set(-0.28, 0, hatTiltZ * 0.35);
    } else {
      const sink = R * 0.79;
      hat.position.set(
        -(hb.min.x + hb.max.x) / 2 - Math.sin(hatTiltZ) * R * 0.16,
        sink - hb.min.y - Math.abs(Math.sin(hatTiltZ)) * R * 0.08,
        -R * 0.12 - (hb.min.z + hb.max.z) / 2,
      );
      hat.rotation.set(hatTiltX, 0, hatTiltZ);
    }
  }
  return helmet;
}

function levelFeetAndGround(entry, snapGround = false) {
  const { obj, ankles, footYaws } = entry;
  obj.root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) {
    const knee = obj.knees?.[i];
    const ankle = ankles[i];
    if (knee && ankle) {
      knee.getWorldQuaternion(_qParent);
      _qTarget.setFromAxisAngle(UP, obj.root.rotation.y + footYaws[i]);
      ankle.quaternion.copy(_qParent).invert().multiply(_qTarget);
    }
    const trouser = obj.trousers?.[i];
    if (trouser?.morphTargetInfluences && knee) {
      const bend = THREE.MathUtils.clamp(Math.max(0, knee.rotation.x) / 0.85, 0, 1);
      const inf = trouser.morphTargetInfluences;
      if (inf.length >= 2) {
        inf[0] = bend <= 0.5 ? bend * 2 : (1 - bend) * 2;
        inf[1] = Math.max(0, (bend - 0.5) * 2);
      } else if (inf.length === 1) {
        inf[0] = bend;
      }
    }
  }
  if (snapGround) {
    obj.root.updateMatrixWorld(true);
    _boxTmp.makeEmpty();
    if (obj.legL) _boxTmp.expandByObject(obj.legL);
    if (obj.legR) _boxTmp.expandByObject(obj.legR);
    if (!_boxTmp.isEmpty()) {
      const localMinY = _boxTmp.min.y - obj.root.position.y;
      obj.bodyGroup.position.y += (0.005 - localMinY);
      obj.root.updateMatrixWorld(true);
    }
  }
}

function poseShowcaseChef(chefObj, poseName, accent, hatId) {
  const pose = POSE_PRESETS[poseName] || POSE_PRESETS.results_hero;
  chefObj.ring.visible = false;
  chefObj.glow.visible = false;
  if (chefObj.nameTag) chefObj.nameTag.visible = false;

  chefObj.root.rotation.set(0, pose.rootRotY, 0);

  // Swap the sculpted head for the signature glass-bubble PFP helmet
  const helmet = buildShowcaseHelmet(chefObj, accent, hatId, pose.hatTiltZ, pose.hatTiltX);
  helmet.position.copy(chefObj.head.position);
  helmet.position.y += 0.035;
  helmet.rotation.set(...pose.helmetRot);
  chefObj.head.visible = false;
  chefObj.bodyGroup.add(helmet);

  const torso = findTorso(chefObj, helmet);
  if (torso) torso.rotation.set(...pose.torsoRot);

  // Lower-body stance via existing hip + knee joints
  if (chefObj.legL) {
    chefObj.legL.rotation.order = 'YXZ';
    chefObj.legL.rotation.set(...pose.legL);
  }
  if (chefObj.legR) {
    chefObj.legR.rotation.order = 'YXZ';
    chefObj.legR.rotation.set(...pose.legR);
  }
  if (chefObj.knees?.[0]) {
    chefObj.knees[0].rotation.order = 'YXZ';
    chefObj.knees[0].rotation.set(...pose.kneeL);
  }
  if (chefObj.knees?.[1]) {
    chefObj.knees[1].rotation.order = 'YXZ';
    chefObj.knees[1].rotation.set(...pose.kneeR);
  }

  // Upper-body expression
  if (chefObj.elbows) {
    const [elbowL, elbowR] = chefObj.elbows;
    chefObj.armL.rotation.set(...pose.armL);
    chefObj.armR.rotation.set(...pose.armR);
    elbowL.rotation.set(...pose.elbowL);
    elbowR.rotation.set(...pose.elbowR);
  } else {
    chefObj.armL.rotation.set(...pose.fallbackArms[0]);
    chefObj.armR.rotation.set(...pose.fallbackArms[1]);
  }

  return { helmet, torso, pose };
}

export class LobbyStage3D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'stage-3d-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Live duo showcase scene
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 0.8, 0.1, 60);
    this.camera.position.set(0, 1.85, 7);
    this.camera.lookAt(0, 1.6, 0);

    this.scene.add(new THREE.HemisphereLight('#fff4f8', '#4a1428', 1.4));
    const key = new THREE.DirectionalLight('#fff8ed', 2.1);
    key.position.set(2.6, 5.5, 6.0);
    this.scene.add(key);
    this.rimCyan = new THREE.DirectionalLight('#48f0ff', 1.6);
    this.rimCyan.position.set(-5, 3.2, -3);
    this.scene.add(this.rimCyan);
    this.rimPink = new THREE.DirectionalLight('#ff3b9a', 1.4);
    this.rimPink.position.set(5, 2.5, -3);
    this.scene.add(this.rimPink);
    this.warmRim = new THREE.DirectionalLight('#ff7b2b', 0.35);
    this.warmRim.position.set(0.5, 1.0, -4.6);
    this.scene.add(this.warmRim);

    this.duoGroup = new THREE.Group();
    this.scene.add(this.duoGroup);
    this.duoBox = null;

    this.stageMode = 'lobby';
    this.hasStandbySlot = false;
    this.onLayoutChange = null;

    this.chefs = [];
    this.chefKey = '';
    this.running = false;
    this.active = false;
    this.rafId = 0;
    this.clock = 0;
    this.lastTime = 0;
    this.width = 0;
    this.height = 0;

    this._reducedMotionMql = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

    // Offscreen copy target: thumbnails are rendered by this same WebGL context, then copied out
    this.copyCanvas = document.createElement('canvas');
    this.copyCtx = this.copyCanvas.getContext('2d');
    this.thumbCache = new Map();
    this.spriteCache = new Map();

    this.pilotsLoaded = pilotModelsReady();
    this.onPilotsReady = null;
    this.lastChefSpecs = null;
    this.lastChefOptions = {};
    if (!this.pilotsLoaded) {
      preloadPilotModels().then(() => {
        this.pilotsLoaded = pilotModelsReady();
        if (!this.pilotsLoaded) return;
        this.chefKey = '';
        if (this.lastChefSpecs) this.setChefs(this.lastChefSpecs, this.lastChefOptions);
        this.onPilotsReady?.();
      }).catch(() => {});
    }
  }

  _prefersReducedMotion() {
    return Boolean(this._reducedMotionMql?.matches);
  }

  _applyStageLighting() {
    if (this.stageMode === 'results') {
      this.warmRim.intensity = 1.65;
      this.rimCyan.intensity = 0.82;
      this.rimPink.intensity = 1.05;
    } else {
      this.warmRim.intensity = 0.45;
      this.rimCyan.intensity = 1.6;
      this.rimPink.intensity = 1.4;
    }
  }

  mount(hostEl) {
    if (!hostEl) return;
    if (this.canvas.parentElement !== hostEl) hostEl.appendChild(this.canvas);
    this.resize(true);
    this.start();
  }

  resize(force = false) {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(60, Math.round(rect.width));
    const h = Math.max(60, Math.round(rect.height));
    if (!force && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this._fitCamera();
    this.renderOnce();
  }

  _fitBox(box, fillV = 0.90, fillH = 0.92, yBias = 0.015) {
    if (!box || box.isEmpty()) return;
    const cam = this.camera;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const distH = (size.y / fillV) / 2 / tanV;
    const distW = (size.x / fillH) / 2 / (tanV * cam.aspect);
    const dist = Math.max(distH, distW) + size.z * 0.5;
    cam.position.set(center.x, center.y + size.y * yBias, center.z + dist);
    cam.lookAt(center.x, center.y + size.y * 0.005, center.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  _measureBodyHeight(obj) {
    obj.root.updateMatrixWorld(true);
    const b = new THREE.Box3();
    obj.bodyGroup.traverse((n) => {
      if (n.isMesh && n.visible && isVisibleChain(n)) b.expandByObject(n);
    });
    return b.isEmpty() ? 2.85 : Math.max(2.2, b.max.y - b.min.y);
  }

  /** Frame chefs according to stage mode (exact hero/secondary perspective on results, auto-fit on lobby). */
  _fitCamera() {
    const cam = this.camera;
    cam.updateProjectionMatrix();
    if (!this.chefs.length) return;

    // r27: one results line-up on every screen. The chefs stand where the 16:9 composition puts them (their world
    // positions and scales no longer follow this screen's orientation or aspect); only the camera adapts: the composed
    // camera when the whole line-up fits the frame, else a fit to the line-up's box (portrait and narrow screens).
    if (this.stageMode === 'results') {
      const count = this.chefs.length;
      const slots = count === 1
        ? [{ tx: 0.56, feetY: 0.87, heightFrac: 0.645 }]
        : count === 2
          ? [
              { tx: 0.50, feetY: 0.87, heightFrac: 0.645 },
              { tx: 0.69, feetY: 0.80, heightFrac: 0.482 },
            ]
          : count === 3
            ? [
                { tx: 0.51, feetY: 0.87, heightFrac: 0.645 },
                { tx: 0.68, feetY: 0.80, heightFrac: 0.482 },
                { tx: 0.415, feetY: 0.785, heightFrac: 0.462 },
              ]
            : [
                { tx: 0.50, feetY: 0.87, heightFrac: 0.645 },
                { tx: 0.66, feetY: 0.80, heightFrac: 0.482 },
                { tx: 0.41, feetY: 0.79, heightFrac: 0.455 },
                { tx: 0.785, feetY: 0.815, heightFrac: 0.435 },
              ];

      const hero = this.chefs[0];
      const heroH = hero.naturalHeight;
      const f0 = slots[0].heightFrac;
      const ndcFeet0 = 1 - 2 * slots[0].feetY; // -0.74
      const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      const visH0 = heroH / f0;
      const D = (visH0 / 2) / tanV;
      const camY = -ndcFeet0 * (visH0 / 2);

      cam.position.set(0, camY, D);
      cam.lookAt(0, camY, 0);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);

      this.chefs.forEach((entry, idx) => {
        const slot = slots[Math.min(idx, slots.length - 1)];
        const ndcFeet = 1 - 2 * slot.feetY;
        const depthScale = ndcFeet0 / ndcFeet;
        const z = D * (1 - depthScale);
        const scale = (slot.heightFrac / f0) * depthScale;
        const ndcX = 2 * slot.tx - 1;
        const halfW = (D - z) * tanV * RESULTS_ASPECT;
        const x = ndcX * halfW;
        entry.obj.root.scale.setScalar(scale);
        entry.obj.root.position.set(x, 0, z);
      });
      this.duoGroup.updateMatrixWorld(true);
      // Each chef's own box must stay inside the composed frame (the union box's corners would mix depths).
      const v = new THREE.Vector3();
      let fits = true;
      for (const entry of this.chefs) {
        const b = new THREE.Box3();
        entry.obj.bodyGroup.traverse((n) => { if (n.isMesh && n.visible && isVisibleChain(n)) b.expandByObject(n); });
        if (b.isEmpty()) continue;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          v.set(x, y, z).project(cam); if (Math.abs(v.x) > .96 || Math.abs(v.y) > .98) fits = false;
        }
      }
      if (!fits) this._fitBox(this._computeChefsBox(), 0.90, 0.92, 0.01);
      this.onLayoutChange?.(this.getChefScreenAnchors());
      return;
    }

    // Lobby mode: keep generous separation & frame cleanly inside .chefs-3d-host
    this.duoGroup.updateMatrixWorld(true);
    const box = this._computeChefsBox();
    if (this.hasStandbySlot && this.chefs.length === 1 && !box.isEmpty()) {
      // Reserve right half for the clickable standby silhouette so the solo chef balances on the left
      box.expandByPoint(new THREE.Vector3(1.12, 0, 0));
      box.expandByPoint(new THREE.Vector3(1.12, Math.max(2.3, box.max.y * 0.82), 0));
    }
    this.duoBox = box.isEmpty() ? null : box;
    this._fitBox(this.duoBox, 0.92, 0.92, 0.015);
    this.onLayoutChange?.(this.getChefScreenAnchors());
  }

  _computeChefsBox() {
    const box = new THREE.Box3();
    for (const entry of this.chefs) {
      entry.obj.bodyGroup.traverse((n) => {
        if (n.isMesh && n.visible && isVisibleChain(n)) box.expandByObject(n);
      });
    }
    return box;
  }

  getChefScreenAnchors() {
    this.duoGroup.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    return this.chefs.map((entry) => {
      const b = new THREE.Box3();
      entry.obj.bodyGroup.traverse((n) => {
        if (n.isMesh && n.visible && isVisibleChain(n)) b.expandByObject(n);
      });
      if (b.isEmpty()) return { x: 0.5, topY: 0.2, bottomY: 0.85, height: 0.65 };
      const cx = (b.min.x + b.max.x) / 2;
      const cz = (b.min.z + b.max.z) / 2;
      _vecTmp.set(cx, b.max.y, cz).project(this.camera);
      const x = (_vecTmp.x + 1) * 0.5;
      const topY = (1 - _vecTmp.y) * 0.5;
      _vecTmp.set(cx, b.min.y, cz).project(this.camera);
      const bottomY = (1 - _vecTmp.y) * 0.5;
      return { x, topY, bottomY, height: bottomY - topY };
    });
  }

  _pickPoseName(spec, idx) {
    if (spec.pose && POSE_PRESETS[spec.pose]) return spec.pose;
    if (this.stageMode === 'results') {
      if (idx === 0) return 'results_hero';
      if (idx === 1) return 'results_secondary';
      if (idx === 2) return 'results_support_left';
      return 'results_support_right';
    }
    if (idx === 0) return 'home_local';
    if (spec.isAI) return 'home_ai_active';
    if (spec.isRival) return 'home_rival';
    return 'home_teammate';
  }

  setChefs(specs, options = {}) {
    this.lastChefSpecs = specs;
    this.lastChefOptions = options;
    const mode = options.mode || this.stageMode || 'lobby';
    const hasStandbySlot = Boolean(options.hasStandbySlot);
    if (options.onLayoutChange !== undefined) this.onLayoutChange = options.onLayoutChange;
    this.stageMode = mode;
    this.hasStandbySlot = hasStandbySlot;
    this._applyStageLighting();

    const key = JSON.stringify({
      p: this.pilotsLoaded,
      m: mode,
      sb: hasStandbySlot,
      s: specs.map((c) => [c.species, c.hat, c.apronColor, c.isAI, c.isRival, c.restaurantId, c.muted, c.pose]),
    });

    if (key !== this.chefKey) {
      this.chefKey = key;
      for (const entry of this.chefs) {
        this.duoGroup.remove(entry.obj.root);
      }
      this.chefs = [];
      this.clock = 0;

      const count = specs.length;
      const breathRates = [1.55, 1.82, 1.38, 1.67];
      const shiftPeriods = [3.9, 4.7, 3.4, 4.3];
      const glancePeriods = [5.4, 6.3, 4.8, 6.8];
      const greetPeriods = [7.8, 9.2, 6.9, 8.6];
      const tiltPeriods = [4.5, 5.7, 5.1, 6.1];

      specs.forEach((spec, idx) => {
        const obj = createChefModel(spec, {
          hemEase: idx === 0,
          restaurantId: spec.restaurantId || 'burger_diner',
          isSelf: false,
        });
        const poseName = this._pickPoseName(spec, idx);
        setChefAvatar(obj, spec.avatarUrl || null);
        const { helmet, torso, pose } = poseShowcaseChef(
          obj,
          poseName,
          spec.apronColor || '#e6493a',
          spec.hat || 'toque',
        );
        const ankles = findAnkles(obj);
        const entry = {
          obj,
          helmet,
          torso,
          pose,
          ankles,
          footYaws: [...pose.footYaws],
          hatPos: obj.hatMesh ? obj.hatMesh.position.clone() : null,
          hatRot: obj.hatMesh ? obj.hatMesh.rotation.clone() : null,
          side: idx === 0 ? 'left' : 'right',
          towardNeighbor: idx === 0 ? 1 : -1,
          phase: idx * 2.17,
          breathRate: breathRates[idx % 4],
          shiftPeriod: shiftPeriods[idx % 4],
          glancePeriod: glancePeriods[idx % 4],
          greetPeriod: greetPeriods[idx % 4],
          tiltPeriod: tiltPeriods[idx % 4],
          naturalHeight: 2.85,
          base: null,
        };

        this.duoGroup.add(obj.root);
        levelFeetAndGround(entry, true);
        entry.naturalHeight = this._measureBodyHeight(obj);

        entry.base = {
          bodyX: obj.bodyGroup.position.x,
          bodyY: obj.bodyGroup.position.y,
          torsoX: torso ? torso.position.x : 0,
          torsoY: torso ? torso.position.y : 0,
          torsoRot: torso ? torso.rotation.clone() : new THREE.Euler(),
          helmetPos: helmet.position.clone(),
          helmetRot: helmet.rotation.clone(),
          armLPos: obj.armL.position.clone(),
          armRPos: obj.armR.position.clone(),
          armLRot: obj.armL.rotation.clone(),
          armRRot: obj.armR.rotation.clone(),
          elbowLRot: obj.elbows?.[0] ? obj.elbows[0].rotation.clone() : null,
          elbowRRot: obj.elbows?.[1] ? obj.elbows[1].rotation.clone() : null,
          legLRot: obj.legL.rotation.clone(),
          legRRot: obj.legR.rotation.clone(),
          kneeLRot: obj.knees?.[0] ? obj.knees[0].rotation.clone() : null,
          kneeRRot: obj.knees?.[1] ? obj.knees[1].rotation.clone() : null,
        };

        if (mode === 'lobby') {
          if (count === 1) {
            obj.root.position.set(hasStandbySlot ? -0.44 : 0, 0, 0);
            obj.root.scale.setScalar(1.0);
          } else {
            const scale = idx === 0 ? 1.0 : spec.isAI ? 0.88 : spec.isRival ? 0.98 : 0.94;
            const z = idx === 0 ? 0.08 : spec.isRival ? 0.04 : spec.isAI ? -0.14 : -0.10;
            const x = idx === 0 ? -0.50 : 0.54;
            obj.root.scale.setScalar(scale);
            obj.root.position.set(x, 0, z);
          }
        }
        this.chefs.push(entry);
      });

      this._fitCamera();
      this.renderOnce();
    }

    // Hot-swap avatars without rebuilding meshes
    specs.forEach((spec, idx) => {
      const entry = this.chefs[idx];
      if (entry) setChefAvatar(entry.obj, spec.avatarUrl || null);
    });
  }

  /** Renders `scene` into the shared WebGL canvas at w×h and copies the pixels out as an image URL. */
  _snapshot(scene, cam, w, h, { toneMapping = THREE.ACESFilmicToneMapping, exposure = 1.1 } = {}) {
    const r = this.renderer;
    const prevTM = r.toneMapping;
    const prevEx = r.toneMappingExposure;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.toneMapping = toneMapping;
    r.toneMappingExposure = exposure;
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, cam);
    this.copyCanvas.width = w;
    this.copyCanvas.height = h;
    this.copyCtx.clearRect(0, 0, w, h);
    this.copyCtx.drawImage(this.canvas, 0, 0, w, h);
    r.toneMapping = prevTM;
    r.toneMappingExposure = prevEx;
    r.setPixelRatio(this.pixelRatio);
    r.setSize(Math.max(1, this.width), Math.max(1, this.height), false);
    if (this.running && this.width) r.render(this.scene, this.camera);
    return this.copyCanvas.toDataURL('image/webp', 0.9);
  }

  /** Transparent 3D food render for UI emblems (banner burger, card badges). */
  getFoodSprite(itemId, restaurantId = 'burger_diner', size = 160) {
    const key = `${itemId}|${restaurantId}|${size}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#fffaf2', '#5a2a3a', 1.6));
    const k = new THREE.DirectionalLight('#fff6e8', 2.4);
    k.position.set(2, 4, 3.5);
    sc.add(k);
    const f = new THREE.DirectionalLight('#9ff3ff', 0.7);
    f.position.set(-3, 1.5, 2);
    sc.add(f);
    const dish = placeFood(createFoodMesh(itemId, restaurantId), 1, 0, 0, 0, 0.5);
    sc.add(dish);
    const box = new THREE.Box3().setFromObject(dish);
    const c = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    cam.position.set(c.x, c.y + 1.1, c.z + 2.55);
    cam.lookAt(c);
    const url = this._snapshot(sc, cam, size, size);
    disposeObject(sc);
    this.spriteCache.set(key, url);
    return url;
  }

  /** Vibrant mini diorama: tiled wall, neon stripe, checker band, counter, tray and two dishes. */
  getStageThumb(restaurantId, itemId, opts = {}) {
    const sideId = opts.sideId && opts.sideId !== itemId ? opts.sideId : null;
    const variant = opts.variant ?? 0;
    const key = `${restaurantId}|${itemId}|${sideId}|${variant}`;
    if (this.thumbCache.has(key)) return this.thumbCache.get(key);

    const pal = THUMB_THEMES[restaurantId] || THUMB_THEMES.burger_diner;
    const seed = hashStr(key);
    const sc = new THREE.Scene();

    sc.add(new THREE.HemisphereLight('#fffaf2', '#3a2234', 1.5));
    const keyLight = new THREE.DirectionalLight('#fff7eb', 2.3);
    keyLight.position.set(2.4, 4.6, 3.6);
    sc.add(keyLight);
    const fill = new THREE.DirectionalLight('#8eeeff', 0.75);
    fill.position.set(-3, 2, 2);
    sc.add(fill);

    // Back wall: vertical gradient with soft tile grid
    const wallTex = canvasTex((ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, pal.wallHi);
      g.addColorStop(1, pal.wall);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }, 256, 256);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false }));
    wall.position.set(0, 1.55, -1.05);
    sc.add(wall);

    // Checkered wainscot band + neon stripe
    const checkTex = canvasTex((ctx, w, h) => {
      const n = 2;
      const s = w / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = (i + j) % 2 ? pal.checkB : pal.checkA;
          ctx.fillRect(i * s, j * s, s, s);
        }
      }
    }, 64, 64, [26, 2.6]);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.7), new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.5 }));
    band.position.set(0, 0.35, -1.04);
    sc.add(band);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7, 0.09, 0.05), new THREE.MeshBasicMaterial({ color: pal.stripe, toneMapped: false }));
    stripe.position.set(0, 0.74, -1.02);
    sc.add(stripe);
    const stripe2 = stripe.clone();
    stripe2.scale.y = 0.45;
    stripe2.position.y = 0.86;
    sc.add(stripe2);

    // Counter with chrome trim
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 1.9), new THREE.MeshStandardMaterial({ color: pal.counter, roughness: 0.5 }));
    counterBody.position.set(0, -0.47, -0.05);
    sc.add(counterBody);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.06, 1.96), new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.25, metalness: 0.6 }));
    trim.position.set(0, -0.05, -0.05);
    sc.add(trim);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.08, 2.0), new THREE.MeshStandardMaterial({ color: pal.top, roughness: 0.32 }));
    counterTop.position.set(0, 0.0, -0.05);
    sc.add(counterTop);

    // Serving tray (angled per variant) with the hero dish
    const trayYaw = ((seed % 7) - 3) * 0.06;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: pal.tray, roughness: 0.38, metalness: 0.12 }));
    tray.position.set(-0.12, 0.065, 0.12);
    tray.rotation.y = trayYaw;
    sc.add(tray);
    const trayLip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.03, 0.95), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 }));
    trayLip.position.set(-0.12, 0.045, 0.12);
    trayLip.rotation.y = trayYaw;
    sc.add(trayLip);

    const mainSize = 0.9 + ((seed >> 3) % 3) * 0.04;
    sc.add(placeFood(createFoodMesh(itemId, restaurantId), mainSize, -0.12, 0.09, 0.12, 0.35 + trayYaw));
    if (sideId) {
      const sideX = variant % 2 ? -1.0 : 0.82;
      sc.add(placeFood(createFoodMesh(sideId, restaurantId), 0.5, sideX, 0.04, -0.45, -0.4));
    }

    // Camera orbit varies per stage so neighbouring cards never look identical
    const cam = new THREE.PerspectiveCamera(30, THUMB_W / THUMB_H, 0.1, 30);
    const yaw = (((seed >> 6) % 5) - 2) * 0.1;
    const dist = 2.75;
    cam.position.set(Math.sin(yaw) * dist - 0.08, 1.28, Math.cos(yaw) * dist + 0.1);
    cam.lookAt(-0.04, 0.3, -0.05);

    const dataUrl = this._snapshot(sc, cam, THUMB_W, THUMB_H, { exposure: 1.05 });
    disposeObject(sc);
    this.thumbCache.set(key, dataUrl);
    return dataUrl;
  }

  _applyBasePose(entry) {
    const { obj, helmet, torso, base } = entry;
    if (!base) return;
    obj.head.visible = false;
    obj.bodyGroup.position.x = base.bodyX;
    obj.bodyGroup.position.y = base.bodyY;
    if (torso) {
      torso.position.x = base.torsoX;
      torso.position.y = base.torsoY;
      torso.rotation.copy(base.torsoRot);
    }
    helmet.position.copy(base.helmetPos);
    helmet.rotation.copy(base.helmetRot);
    if (entry.hatPos && obj.hatMesh) obj.hatMesh.position.copy(entry.hatPos);
    if (entry.hatRot && obj.hatMesh) obj.hatMesh.rotation.copy(entry.hatRot);
    obj.armL.position.copy(base.armLPos);
    obj.armR.position.copy(base.armRPos);
    obj.armL.rotation.copy(base.armLRot);
    obj.armR.rotation.copy(base.armRRot);
    if (obj.elbows?.[0] && base.elbowLRot) obj.elbows[0].rotation.copy(base.elbowLRot);
    if (obj.elbows?.[1] && base.elbowRRot) obj.elbows[1].rotation.copy(base.elbowRRot);
    obj.legL.rotation.copy(base.legLRot);
    obj.legR.rotation.copy(base.legRRot);
    if (obj.knees?.[0] && base.kneeLRot) obj.knees[0].rotation.copy(base.kneeLRot);
    if (obj.knees?.[1] && base.kneeRRot) obj.knees[1].rotation.copy(base.kneeRRot);
    levelFeetAndGround(entry, false);
  }

  _applyIdle(entry, t) {
    const { obj, helmet, torso, pose, base } = entry;
    if (!base) return;
    this._applyBasePose(entry);

    // 1. Continuous breathing & subtle shoulder rise (legs stay firmly planted)
    const breath = Math.sin(t * entry.breathRate + entry.phase);
    const breathLift = breath * 0.0085;
    if (torso) torso.position.y = base.torsoY + breathLift;
    obj.armL.position.y = base.armLPos.y + breathLift * 1.15;
    obj.armR.position.y = base.armRPos.y + breathLift * 1.15;
    obj.armL.rotation.z = base.armLRot.z - breath * 0.018;
    obj.armR.rotation.z = base.armRRot.z + breath * 0.018;
    helmet.position.y = base.helmetPos.y + breathLift * 0.7;

    // 2. Weight shift every 3–5 s (staggered per chef)
    const shift = Math.sin((t * Math.PI * 2) / entry.shiftPeriod + entry.phase * 0.85);
    const swayX = shift * 0.015;
    if (torso) {
      torso.position.x = base.torsoX + swayX;
      torso.rotation.z = base.torsoRot.z - shift * 0.024;
    }
    obj.armL.position.x = base.armLPos.x + swayX;
    obj.armR.position.x = base.armRPos.x + swayX;
    helmet.position.x = base.helmetPos.x + swayX * 0.85;
    obj.legL.rotation.z = base.legLRot.z - shift * 0.016;
    obj.legR.rotation.z = base.legRRot.z - shift * 0.016;
    if (obj.knees?.[0] && base.kneeLRot) obj.knees[0].rotation.x = Math.max(0.02, base.kneeLRot.x + shift * 0.045);
    if (obj.knees?.[1] && base.kneeRRot) obj.knees[1].rotation.x = Math.max(0.02, base.kneeRRot.x - shift * 0.045);

    // 3. Occasional glance toward teammate every 4–7 s (returns cleanly to base pose)
    const glance = this.chefs.length > 1
      ? pulseWindow(t, entry.glancePeriod, entry.glancePeriod - 2.2 - entry.phase * 0.3, 1.35)
      : 0;
    // 4. Occasional head tilt
    const tilt = pulseWindow(t, entry.tiltPeriod, entry.tiltPeriod - 1.6 - entry.phase * 0.25, 1.6);
    // 5. Brief greeting / salute / poise beat every 6–10 s (returns cleanly to base pose)
    const greet = pulseWindow(t, entry.greetPeriod, entry.greetPeriod - 3.0 - entry.phase * 0.4, 1.4);

    helmet.rotation.y = base.helmetRot.y + glance * entry.towardNeighbor * 0.24;
    helmet.rotation.x = base.helmetRot.x + glance * 0.035 + greet * (pose.greetKind === 'poise' ? 0.055 : -0.04);
    helmet.rotation.z = base.helmetRot.z + tilt * (entry.side === 'left' ? 0.075 : -0.075);

    if (greet > 0.001 && obj.elbows) {
      const [elbowL, elbowR] = obj.elbows;
      if (pose.greetKind === 'salute_right') {
        // Brief confident right-hand salute / chin-up beat
        obj.armR.rotation.x = base.armRRot.x - greet * 0.72;
        obj.armR.rotation.z = base.armRRot.z + greet * 0.22;
        elbowR.rotation.x = base.elbowRRot.x - greet * 0.48;
        elbowR.rotation.z = base.elbowRRot.z - greet * 0.28;
      } else if (pose.greetKind === 'wave_left') {
        // Brief friendly casual forearm wave toward camera
        const wiggle = Math.sin(t * 14) * 0.14 * greet;
        obj.armL.rotation.x = base.armLRot.x - greet * 0.65;
        obj.armL.rotation.z = base.armLRot.z - greet * 0.28 + wiggle;
        elbowL.rotation.x = base.elbowLRot.x - greet * 0.32;
      } else if (pose.greetKind === 'nod_attentive') {
        // Brief eager AI ready-salute lift + curious head bob
        obj.armR.rotation.x = base.armRRot.x - greet * 0.28;
        elbowR.rotation.x = base.elbowRRot.x - greet * 0.22;
        helmet.rotation.z += greet * -0.06;
      } else {
        // End screen / rival: restrained proud shoulder-settle & chin nod
        obj.armL.rotation.x = base.armLRot.x - greet * 0.05;
        obj.armR.rotation.x = base.armRRot.x - greet * 0.05;
      }
    }

    // Re-level ankles so shoes remain flat during hip sway & knee transfer
    levelFeetAndGround(entry, false);
  }

  renderOnce() {
    if (!this.width || !this.height) return;
    if (this._prefersReducedMotion()) {
      for (const entry of this.chefs) this._applyBasePose(entry);
    }
    this.renderer.render(this.scene, this.camera);
  }

  start() {
    this.active = true;
    if (this._prefersReducedMotion()) {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      this.renderOnce();
      return;
    }
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      if (this._prefersReducedMotion()) {
        this.running = false;
        this.rafId = 0;
        this.renderOnce();
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.clock += dt;
      this.resize();
      for (const entry of this.chefs) {
        this._applyIdle(entry, this.clock);
      }
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.active = false;
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }
}

function isVisibleChain(node) {
  for (let n = node; n; n = n.parent) {
    if (!n.visible) return false;
  }
  return true;
}
