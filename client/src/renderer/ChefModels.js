import * as THREE from 'three';
import { CHEF_SPECIES, CHEF_HATS } from '@shared/constants.js';
import { createFoodMesh } from './FoodModels.js';

function std(color, roughness = 0.55, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function buildHat(hatId) {
  const g = new THREE.Group();
  const def = CHEF_HATS.find((h) => h.id === hatId) || CHEF_HATS[0];

  if (hatId === 'crown') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.14, 8), std('#ffd147', 0.25, 0.6));
    band.position.y = 0.07;
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), std('#ffdf6b', 0.2, 0.65));
      tip.position.set(Math.cos(ang) * 0.14, 0.16, Math.sin(ang) * 0.14);
      g.add(tip);
    }
    return g;
  }

  if (hatId === 'headband') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.04, 8, 16), std('#e0423f', 0.5));
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.05;
    g.add(band);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), std('#ffffff', 0.5));
    knot.position.set(0, -0.05, 0.25);
    g.add(knot);
    return g;
  }

  if (hatId === 'beret') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), std('#c93855', 0.7));
    cap.scale.set(1.1, 0.45, 1.1);
    cap.position.set(0.03, 0.06, 0);
    cap.rotation.z = -0.15;
    g.add(cap);
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 6), std('#99243b', 0.7));
    nub.position.set(0.05, 0.18, 0);
    g.add(nub);
    return g;
  }

  if (hatId === 'party') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 12), std('#34b6e8', 0.45));
    cone.position.y = 0.17;
    g.add(cone);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), std('#ffd147', 0.6));
    pom.position.y = 0.35;
    g.add(pom);
    return g;
  }

  // Default: Classic Puffy Chef Toque!
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.16, 14), std(def.color, 0.6));
  brim.position.y = 0.08;
  brim.castShadow = true;
  g.add(brim);

  const puffOffsets = [[0, 0.24, 0, 0.17], [0.11, 0.22, 0.07, 0.13], [-0.11, 0.22, 0.07, 0.13], [0.11, 0.22, -0.07, 0.13], [-0.11, 0.22, -0.07, 0.13]];
  for (const [px, py, pz, r] of puffOffsets) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), std('#ffffff', 0.6));
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    g.add(puff);
  }
  return g;
}

export function buildAnimalHead(speciesId) {
  const sp = CHEF_SPECIES.find((s) => s.id === speciesId) || CHEF_SPECIES[0];
  const head = new THREE.Group();

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), std(sp.primary, 0.65));
  skull.castShadow = true;
  head.add(skull);

  // Cute snout
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std(sp.secondary, 0.6));
  snout.scale.set(1.15, 0.8, 0.9);
  snout.position.set(0, -0.04, 0.20);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), std(sp.nose, 0.3));
  nose.position.set(0, -0.015, 0.285);
  head.add(nose);

  // Species-specific markings & ears!
  if (speciesId === 'raccoon') {
    // Signature Chef Showdown Ricky Raccoon dark mask!
    const maskL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), std('#2c3038', 0.6));
    maskL.scale.set(1.25, 0.85, 0.55);
    maskL.position.set(-0.095, 0.035, 0.205);
    const maskR = maskL.clone();
    maskR.position.x = 0.095;
    head.add(maskL, maskR);
  } else if (speciesId === 'panda') {
    const patchL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), std('#1d2128', 0.65));
    patchL.scale.set(1.0, 1.15, 0.5);
    patchL.position.set(-0.095, 0.04, 0.21);
    const patchR = patchL.clone();
    patchR.position.x = 0.095;
    head.add(patchL, patchR);
  }

  // Glossy expressive eyes
  const eyeGeo = new THREE.SphereGeometry(0.034, 8, 8);
  const eyeMat = std('#181a1f', 0.15, 0.2);
  const eyeY = speciesId === 'frog' ? 0.16 : 0.04;
  const eyeZ = speciesId === 'frog' ? 0.15 : 0.225;
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.095, eyeY, eyeZ);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.095;
  head.add(eyeL, eyeR);

  // Little specular sparkle dots
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const gL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), glintMat);
  gL.position.set(-0.085, eyeY + 0.012, eyeZ + 0.028);
  const gR = gL.clone();
  gR.position.x = 0.105;
  head.add(gL, gR);

  // Ears per species
  if (speciesId === 'bunny') {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 6, 8), std(sp.primary, 0.65));
      ear.position.set(sx * 0.11, 0.30, -0.02);
      ear.rotation.z = sx * -0.14;
      head.add(ear);
    }
  } else if (speciesId === 'fox' || speciesId === 'cat') {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.19, 4), std(sp.primary, 0.65));
      ear.position.set(sx * 0.15, 0.21, -0.01);
      ear.rotation.z = sx * -0.26;
      head.add(ear);
    }
  } else if (speciesId === 'dog') {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.15, 5, 8), std(sp.accent, 0.65));
      ear.position.set(sx * 0.22, 0.02, 0);
      ear.rotation.z = sx * 0.22;
      head.add(ear);
    }
  } else if (speciesId === 'frog') {
    for (const sx of [-1, 1]) {
      const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), std(sp.primary, 0.5));
      bulge.position.set(sx * 0.11, 0.18, 0.11);
      head.add(bulge);
    }
  } else {
    // Raccoon, Bear, Panda: adorable round ears!
    const earCol = speciesId === 'panda' ? '#1d2128' : sp.primary;
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), std(earCol, 0.65));
      ear.scale.set(1, 1, 0.55);
      ear.position.set(sx * 0.17, 0.20, -0.02);
      head.add(ear);
    }
  }

  return head;
}

export function createChefModel(chefData) {
  const root = new THREE.Group();
  const sp = CHEF_SPECIES.find((s) => s.id === chefData.species) || CHEF_SPECIES[0];

  // Soft player color ground ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.30, 0.39, 24),
    new THREE.MeshBasicMaterial({ color: chefData.apronColor || '#e6493a', side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  root.add(ring);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Feet
  const footGeo = new THREE.CapsuleGeometry(0.075, 0.08, 4, 8);
  const footMat = std(sp.accent, 0.6);
  const footL = new THREE.Mesh(footGeo, footMat);
  footL.position.set(-0.11, 0.10, 0);
  footL.castShadow = true;
  const footR = new THREE.Mesh(footGeo, footMat);
  footR.position.set(0.11, 0.10, 0);
  footR.castShadow = true;
  bodyGroup.add(footL, footR);

  // Crisp white chef coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.44, 14), std('#ffffff', 0.55));
  torso.position.y = 0.40;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Colored apron front
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.34, 0.06),
    std(chefData.apronColor || '#e6493a', 0.55)
  );
  apron.position.set(0, 0.36, 0.20);
  bodyGroup.add(apron);

  // Cute tail on the back (especially raccoon/fox/cat!)
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 5, 8), std(sp.primary, 0.65));
  tail.position.set(0, 0.26, -0.25);
  tail.rotation.x = -0.8;
  bodyGroup.add(tail);

  // Head + Hat
  const head = buildAnimalHead(chefData.species);
  head.position.y = 0.80;
  bodyGroup.add(head);

  const hat = buildHat(chefData.hat);
  hat.position.y = 0.21;
  head.add(hat);

  // Articulated Arms + Left/Right Hand Item Anchors
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.20, 4, 8);
  const armMat = std('#ffffff', 0.55);

  const armL = new THREE.Group();
  armL.position.set(-0.24, 0.52, 0);
  const armLMesh = new THREE.Mesh(armGeo, armMat);
  armLMesh.position.y = -0.10;
  armL.add(armLMesh);
  bodyGroup.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.24, 0.52, 0);
  const armRMesh = new THREE.Mesh(armGeo, armMat);
  armRMesh.position.y = -0.10;
  armR.add(armRMesh);
  bodyGroup.add(armR);

  // Two clear hand anchors in front of the chef (Left hand + Right hand)
  const handAnchorL = new THREE.Group();
  handAnchorL.position.set(-0.20, 0.52, 0.34);
  const handAnchorR = new THREE.Group();
  handAnchorR.position.set(0.20, 0.52, 0.34);
  bodyGroup.add(handAnchorL, handAnchorR);

  return {
    root,
    bodyGroup,
    head,
    footL,
    footR,
    armL,
    armR,
    handAnchors: [handAnchorL, handAnchorR],
    heldIds: [null, null],
    animPhase: Math.random() * Math.PI * 2,
    species: chefData.species,
    hat: chefData.hat,
    apronColor: chefData.apronColor,
  };
}

export function syncChefHeldMeshes(chefObj, hands) {
  for (let i = 0; i < 2; i++) {
    const nextId = hands[i] || null;
    if (chefObj.heldIds[i] !== nextId) {
      chefObj.heldIds[i] = nextId;
      const anchor = chefObj.handAnchors[i];
      while (anchor.children.length > 0) anchor.remove(anchor.children[0]);
      if (nextId) {
        const mesh = createFoodMesh(nextId);
        mesh.scale.setScalar(0.95);
        anchor.add(mesh);
      }
    }
  }
}
