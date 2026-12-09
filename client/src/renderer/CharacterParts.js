import * as THREE from 'three';
import { bakeGroup, std } from './RenderUtils.js';

// Shared stylized humanoid parts (chefs + customers use the same slim body style).
// Every limb is a pivot Group whose static content is baked into one draw call.

/**
 * Leg pivoting at the hip with a chunky high-top sneaker.
 * Returns a Group positioned at (side * hipX, hipY, 0).
 */
export function buildLeg({
  side, hipX = 0.085, hipY = 0.74, pants = '#1f2329', upper = '#1b1e24', sole = '#ffffff',
  radius = 0.068, highTop = true, shadow = true,
}) {
  const leg = new THREE.Group();
  leg.position.set(side * hipX, hipY, 0);

  const ankle = 0.12;
  const span = hipY - ankle + 0.03;
  const pantsMesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.05, span - radius * 2), 4, 10), std(pants, 0.7));
  pantsMesh.position.y = -(hipY - ankle) / 2 + 0.015;
  leg.add(pantsMesh);

  const shoe = new THREE.Group();
  shoe.position.set(0, -hipY, 0);
  leg.add(shoe);

  const soleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.25), std(sole, 0.5));
  soleMesh.position.set(0, 0.0225, 0.03);
  shoe.add(soleMesh);

  const up = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8), std(upper, 0.55));
  up.scale.set(0.92, 0.85, 1.55);
  up.position.set(0, 0.075, 0.02);
  shoe.add(up);

  if (highTop) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.004, 0.07, 0.11, 10), std(upper, 0.55));
    collar.position.set(0, 0.135, -0.015);
    shoe.add(collar);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.008, radius + 0.008, 0.018, 10), std(sole, 0.5));
    rim.position.set(0, 0.19, -0.015);
    shoe.add(rim);
  }

  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(sole, 0.45));
  toe.scale.set(1.02, 0.62, 1.05);
  toe.position.set(0, 0.044, 0.105);
  shoe.add(toe);

  const laceMat = std(sole, 0.5);
  for (const [lz, ly] of [[0.075, 0.128], [0.045, 0.14], [0.015, 0.148]]) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.014), laceMat);
    lace.position.set(0, ly, lz);
    lace.rotation.x = -0.45;
    shoe.add(lace);
  }

  bakeGroup(leg, { castShadow: shadow });
  return leg;
}

/**
 * Straight arm pivoting at the shoulder (chef style: sleeve + coloured cuff + hand).
 */
export function buildArm({
  side, shoulderX = 0.205, shoulderY = 1.08, sleeve = '#f8fafc', cuff = '#e6493a', skin = '#f1c29b',
  radius = 0.056, length = 0.36, shadow = true,
}) {
  const arm = new THREE.Group();
  arm.position.set(side * shoulderX, shoulderY, 0);

  const sleeveLen = length - 0.08;
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(radius, sleeveLen - radius, 4, 10), std(sleeve, 0.6));
  s.position.y = -sleeveLen / 2 + 0.02;
  arm.add(s);

  const c = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.006, radius + 0.004, 0.05, 10), std(cuff, 0.5));
  c.position.y = -sleeveLen + 0.03;
  arm.add(c);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.95, 10, 8), std(skin, 0.6));
  hand.scale.set(1, 1.1, 0.9);
  hand.position.y = -length + 0.01;
  arm.add(hand);

  bakeGroup(arm, { castShadow: shadow });
  return arm;
}

/**
 * Two-segment arm (upper + forearm pivot at the elbow) for customer poses.
 * Returns { arm, fore }.
 */
export function buildJointedArm({
  side, shoulderX = 0.18, shoulderY = 1.0, sleeve = '#42a5f5', skin = '#f1c29b', radius = 0.046,
  upperLen = 0.2, foreLen = 0.18, longSleeve = false, shadow = false,
}) {
  const arm = new THREE.Group();
  arm.position.set(side * shoulderX, shoulderY, 0);
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(radius, upperLen - radius, 4, 8), std(sleeve, 0.6));
  upper.position.y = -upperLen / 2 + 0.01;
  arm.add(upper);

  const fore = new THREE.Group();
  fore.position.y = -upperLen;
  fore.userData.keep = true;
  arm.add(fore);
  const foreMesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.88, foreLen - radius, 4, 8), std(longSleeve ? sleeve : skin, 0.6));
  foreMesh.position.y = -foreLen / 2 + 0.01;
  fore.add(foreMesh);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.98, 10, 8), std(skin, 0.6));
  hand.position.y = -foreLen - 0.01;
  fore.add(hand);

  bakeGroup(arm, { castShadow: shadow });
  bakeGroup(fore, { castShadow: shadow });
  return { arm, fore };
}
