import * as THREE from 'three';
import { buildAnimalHead } from './ChefModels.js';

const SHIRT_PALETTE = ['#ff7043', '#42a5f5', '#66bb6a', '#ab47bc', '#ffa726', '#26a69a', '#ec407a'];

export function createCustomerModel(cust) {
  const root = new THREE.Group();
  root.position.set(cust.x, 0, cust.y);
  root.userData = { customerId: cust.id };

  const shirtCol = cust.vip
    ? '#ffd147'
    : SHIRT_PALETTE[cust.id % SHIRT_PALETTE.length];

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.24, 0.48, 12),
    new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.55 })
  );
  torso.position.y = 0.34;
  torso.castShadow = true;
  body.add(torso);

  const head = buildAnimalHead(cust.species);
  head.position.y = 0.78;
  body.add(head);

  if (cust.vip) {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: '#ffd147', roughness: 0.25, metalness: 0.6 })
    );
    crown.position.y = 0.28;
    head.add(crown);
  }

  // Face toward the serving counter (+Z)
  root.rotation.y = 0;

  return {
    root,
    body,
    head,
    phase: Math.random() * Math.PI * 2,
    id: cust.id,
  };
}
