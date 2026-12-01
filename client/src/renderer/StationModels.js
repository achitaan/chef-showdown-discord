import * as THREE from 'three';
import { createFoodMesh } from './FoodModels.js';

function makeStd(color, roughness = 0.55, metalness = 0.08, emissive = 0x000000) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive });
}

const labelTexCache = new Map();
// Create a crisp mini canvas texture label for ingredient crates (zero external font fetches!)
function makeCrateLabelTexture(label, accentColor) {
  const key = `${label}_${accentColor}`;
  if (labelTexCache.has(key)) return labelTexCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff9ee';
  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 84, 18);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.fillStyle = '#2d2420';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  labelTexCache.set(key, tex);
  return tex;
}

export function createStationObject(st, restaurantTheme) {
  const root = new THREE.Group();
  root.position.set(st.x + 0.5, 0, st.y + 0.5);
  root.userData = { stationId: st.id, stationType: st.type };

  const baseColor = st.team === 'red'
    ? '#c83b32'
    : st.team === 'blue'
      ? '#2673cc'
      : restaurantTheme.counterBase;
  const topColor = restaurantTheme.counterTop;

  // === VERSUS DIVIDER ===
  if (st.type === 'divider') {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.95, 0.98),
      makeStd('#353945', 0.45, 0.25)
    );
    post.position.y = 0.475;
    post.castShadow = true;
    post.receiveShadow = true;
    root.add(post);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.14, 0.99),
      makeStd(st.y % 2 === 0 ? '#ffd147' : '#ffffff', 0.35, 0.1)
    );
    stripe.position.y = 0.96;
    root.add(stripe);
    return { root, itemAnchor: null, knife: null, glowMesh: null, fireGroup: null };
  }

  // === DECORATIVE MAP PILLAR / PLANTER OBSTACLE ===
  if (st.type === 'pillar') {
    const style = st.style || 'stone';
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.72, 0.86),
      makeStd(
        style === 'bamboo' ? '#3d5a45'
          : style === 'terracotta' ? '#c85a32'
          : style === 'marble' ? '#e6ece8'
          : style === 'diner' ? '#c83b32'
          : style === 'lantern' ? '#8d2b24'
          : style === 'pastel' ? '#e0679b'
          : style === 'barrel' ? '#6b3221'
          : style === 'gelato' ? '#0097a7'
          : '#7d4130',
        0.55,
        0.08
      )
    );
    plinth.position.y = 0.36;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.10, 0.94),
      makeStd(restaurantTheme.counterTop, 0.35, 0.1)
    );
    cap.position.y = 0.77;
    cap.castShadow = true;
    root.add(cap);

    if (style === 'bamboo') {
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.20, 0.18, 0.36, 8),
        makeStd('#fff3d4', 0.3, 0.05, '#8c5a18')
      );
      lantern.position.y = 1.04;
      lantern.castShadow = true;
      root.add(lantern);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.18, 4),
        makeStd('#264653', 0.5)
      );
      roof.position.y = 1.30;
      roof.rotation.y = Math.PI / 4;
      root.add(roof);
    } else if (style === 'lantern') {
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        makeStd('#e53935', 0.35, 0.05, '#7a1210')
      );
      globe.scale.set(1, 1.25, 1);
      globe.position.y = 1.12;
      globe.castShadow = true;
      root.add(globe);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 10), makeStd('#ffd147', 0.3, 0.4));
      capTop.position.y = 1.42;
      root.add(capTop);
    } else if (style === 'terracotta') {
      const cactus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.52, 10),
        makeStd('#43a047', 0.7)
      );
      cactus.position.y = 1.08;
      cactus.castShadow = true;
      root.add(cactus);
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 0.24, 8),
        makeStd('#4caf50', 0.7)
      );
      arm.position.set(0.18, 1.12, 0);
      arm.rotation.z = -0.5;
      root.add(arm);
    } else if (style === 'barrel') {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.26, 0.48, 12),
        makeStd('#8d4925', 0.72)
      );
      barrel.position.y = 1.06;
      barrel.castShadow = true;
      root.add(barrel);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.06, 12), makeStd('#37474f', 0.35, 0.65));
      band.position.y = 1.06;
      root.add(band);
    } else if (style === 'pastel' || style === 'gelato') {
      const swirl = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.44, 12),
        makeStd(style === 'pastel' ? '#f48fb1' : '#80deea', 0.35)
      );
      swirl.position.y = 1.04;
      swirl.castShadow = true;
      root.add(swirl);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), makeStd('#e53935', 0.3));
      cherry.position.y = 1.30;
      root.add(cherry);
    } else {
      const shrub = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.30, 0),
        makeStd(style === 'marble' ? '#4db6ac' : '#52b755', 0.65)
      );
      shrub.position.y = 1.06;
      shrub.castShadow = true;
      root.add(shrub);
    }
    return { root, itemAnchor: null, knife: null, glowMesh: null, fireGroup: null };
  }

  // Standard counter body (0.94 x 0.84 x 0.94)
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.78, 0.92),
    makeStd(st.type === 'trash' ? '#45505c' : baseColor, 0.55, 0.08)
  );
  cabinet.position.y = 0.39;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  root.add(cabinet);

  // Glossy overhanging countertop
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.10, 0.98),
    makeStd(st.type === 'trash' ? '#606d7a' : topColor, 0.32, 0.08)
  );
  counterTop.position.y = 0.83;
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  root.add(counterTop);

  // Subtle decorative front panel accent
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.05, 0.94),
    makeStd('#ffffff', 0.4, 0.1)
  );
  trim.position.y = 0.70;
  root.add(trim);

  const itemAnchor = new THREE.Group();
  itemAnchor.position.set(0, 0.88, 0);
  root.add(itemAnchor);

  let knife = null;
  let glowMesh = null;

  // === STATION-SPECIFIC 3D CRAFT ===
  if (st.type === 'serve_window') {
    // Golden brass serving pass & classic service bell!
    const matTray = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.04, 0.72),
      makeStd('#ffd147', 0.32, 0.45)
    );
    matTray.position.y = 0.90;
    root.add(matTray);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeStd('#ffdf6b', 0.2, 0.7)
    );
    bell.position.set(0.32, 0.92, 0.25);
    root.add(bell);

    // Overhead little warm pass arch sign
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.14, 4),
      makeStd('#34c759', 0.4, 0.1, '#12381c')
    );
    arrow.position.set(0, 0.94, -0.34);
    arrow.rotation.x = -Math.PI / 2;
    root.add(arrow);
  } else if (st.type === 'crate') {
    // Wooden open supply crate with sample food model heaped inside + angled label plaque!
    const crateBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.22, 0.78),
      makeStd('#c68a4c', 0.75, 0.04)
    );
    crateBox.position.y = 0.98;
    crateBox.castShadow = true;
    root.add(crateBox);

    const sample = createFoodMesh(st.item);
    sample.position.set(0, 1.07, 0);
    sample.scale.setScalar(1.22);
    root.add(sample);

    if (st.label) {
      const tex = makeCrateLabelTexture(st.label, restaurantTheme.accent);
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.26),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      // Tilt toward the isometric camera for instant legibility
      plaque.position.set(0, 1.02, 0.44);
      plaque.rotation.x = -0.38;
      root.add(plaque);
    }
  } else if (st.type === 'chopping_board') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.05, 0.58),
      makeStd('#deb478', 0.7, 0.02)
    );
    board.position.y = 0.90;
    board.receiveShadow = true;
    root.add(board);

    // Chef knife animated during chopping!
    knife = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.28), makeStd('#dce4ea', 0.2, 0.85));
    blade.position.set(0, 0.04, -0.05);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), makeStd('#3b2820', 0.6));
    handle.position.set(0, 0.05, 0.14);
    knife.add(blade, handle);
    knife.position.set(0.24, 0.96, 0);
    root.add(knife);
    itemAnchor.position.y = 0.93;
  } else if (st.type === 'grill') {
    const steel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.80), makeStd('#424852', 0.4, 0.65));
    steel.position.y = 0.93;
    steel.castShadow = true;
    root.add(steel);

    // Griddle bars
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.66), makeStd('#23262b', 0.5, 0.7));
      bar.position.set(i * 0.1, 1.0, 0);
      root.add(bar);
    }
    glowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.66),
      new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.0 })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 0.995;
    root.add(glowMesh);
    itemAnchor.position.y = 1.01;
  } else if (st.type === 'fryer') {
    const vat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.78), makeStd('#9aa5b1', 0.3, 0.75));
    vat.position.y = 0.95;
    vat.castShadow = true;
    root.add(vat);

    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.04, 0.58),
      makeStd('#f7b731', 0.25, 0.1, '#613c00')
    );
    glowMesh.position.y = 1.02;
    root.add(glowMesh);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), makeStd('#2b2d30', 0.5));
    handle.position.set(0.28, 1.12, 0.36);
    handle.rotation.x = 0.4;
    root.add(handle);
    itemAnchor.position.y = 1.06;
  } else if (st.type === 'rice_cooker') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.32, 16), makeStd('#f5f7fa', 0.25, 0.2));
    pot.position.y = 1.04;
    pot.castShadow = true;
    root.add(pot);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.31, 0.06, 16), makeStd('#cfd8dc', 0.2, 0.65));
    lid.position.y = 1.22;
    root.add(lid);

    glowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x34c759 })
    );
    glowMesh.position.set(0, 1.04, 0.32);
    root.add(glowMesh);
    itemAnchor.position.y = 1.26;
  } else if (st.type === 'waffle_iron') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.12, 16), makeStd('#c93855', 0.3, 0.35));
    base.position.y = 0.94;
    base.castShadow = true;
    root.add(base);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 16), makeStd('#2c3038', 0.5, 0.6));
    plate.position.y = 1.01;
    root.add(plate);

    glowMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.31, 16),
      new THREE.MeshBasicMaterial({ color: 0xff9800, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 1.035;
    root.add(glowMesh);
    itemAnchor.position.y = 1.04;
  } else if (st.type === 'pizza_oven') {
    // Terracotta domed brick oven!
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeStd('#b54b32', 0.78, 0.04)
    );
    dome.position.y = 0.88;
    dome.castShadow = true;
    root.add(dome);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.22), makeStd('#241816', 0.9));
    arch.position.set(0, 1.01, 0.30);
    root.add(arch);

    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.25 })
    );
    glowMesh.position.set(0, 0.99, 0.39);
    root.add(glowMesh);
    itemAnchor.position.y = 1.32;
  } else if (st.type === 'soup_pot') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.34, 16), makeStd('#b87333', 0.32, 0.55));
    pot.position.y = 1.05;
    pot.castShadow = true;
    root.add(pot);
    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.04, 14),
      makeStd('#f5b82e', 0.25, 0.1, '#7a4b00')
    );
    glowMesh.position.y = 1.22;
    root.add(glowMesh);
    itemAnchor.position.y = 1.26;
  } else if (st.type === 'pastry_oven') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.78), makeStd('#f48fb1', 0.35, 0.18));
    box.position.y = 1.14;
    box.castShadow = true;
    root.add(box);
    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.26, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0.3 })
    );
    glowMesh.position.set(0, 1.12, 0.38);
    root.add(glowMesh);
    itemAnchor.position.y = 1.42;
  } else if (st.type === 'smoker_grill') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 14), makeStd('#26292e', 0.45, 0.65));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.y = 1.10;
    barrel.castShadow = true;
    root.add(barrel);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), makeStd('#37474f', 0.35, 0.7));
    stack.position.set(0.28, 1.40, -0.14);
    root.add(stack);
    glowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.10, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff5722, transparent: true, opacity: 0.2 })
    );
    glowMesh.position.set(0, 1.06, 0.31);
    root.add(glowMesh);
    itemAnchor.position.y = 1.44;
  } else if (st.type === 'bamboo_steamer') {
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.18, 16), makeStd('#d8a86b', 0.75, 0.04));
    tier1.position.y = 0.97;
    tier1.castShadow = true;
    root.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.18, 16), makeStd('#e2b87e', 0.75, 0.04));
    tier2.position.y = 1.16;
    tier2.castShadow = true;
    root.add(tier2);
    glowMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 1.26;
    root.add(glowMesh);
    itemAnchor.position.y = 1.28;
  } else if (st.type === 'gelato_churner') {
    const tub = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.72), makeStd('#e0f7fa', 0.22, 0.35));
    tub.position.y = 1.05;
    tub.castShadow = true;
    root.add(tub);
    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.05, 14),
      new THREE.MeshBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.45 })
    );
    glowMesh.position.y = 1.24;
    root.add(glowMesh);
    itemAnchor.position.y = 1.27;
  } else if (
    st.type === 'soda_machine' ||
    st.type === 'tea_brewer' ||
    st.type === 'espresso_machine' ||
    st.type === 'italian_soda_tap' ||
    st.type === 'agua_fresca_tap' ||
    st.type === 'ramune_tap' ||
    st.type === 'boba_bar' ||
    st.type === 'lemonade_tap' ||
    st.type === 'jasmine_brewer' ||
    st.type === 'shake_blender'
  ) {
    const bodyCol = st.type === 'tea_brewer' ? '#2e5942'
      : st.type === 'espresso_machine' ? '#c97b3e'
      : st.type === 'italian_soda_tap' ? '#f06a38'
      : st.type === 'agua_fresca_tap' ? '#43a047'
      : st.type === 'ramune_tap' ? '#0288d1'
      : st.type === 'boba_bar' ? '#8d5a34'
      : st.type === 'lemonade_tap' ? '#eab308'
      : st.type === 'jasmine_brewer' ? '#a62626'
      : st.type === 'shake_blender' ? '#ec407a'
      : '#d93832';
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.44), makeStd(bodyCol, 0.3, 0.35));
    machine.position.set(0, 1.16, -0.14);
    machine.castShadow = true;
    root.add(machine);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 10), makeStd('#cfd8dc', 0.2, 0.8));
    nozzle.position.set(0, 1.24, 0.12);
    root.add(nozzle);

    glowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: '#7ee0ff', transparent: true, opacity: 0.0 })
    );
    glowMesh.position.set(0, 1.08, 0.12);
    root.add(glowMesh);

    const drinkLabel = makeCrateLabelTexture(st.label || 'DRINK', bodyCol);
    const drinkPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.22),
      new THREE.MeshBasicMaterial({ map: drinkLabel })
    );
    drinkPlaque.position.set(0, 1.38, 0.12);
    drinkPlaque.rotation.x = -0.3;
    root.add(drinkPlaque);

    itemAnchor.position.set(0, 0.89, 0.16);
  } else if (st.type === 'trash') {
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.68), makeStd('#1f242b', 0.9));
    chute.position.y = 0.88;
    root.add(chute);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.94), makeStd('#ffca28', 0.4));
    stripe.position.y = 0.42;
    root.add(stripe);

    const trashTex = makeCrateLabelTexture('TRASH', '#45505c');
    const trashPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.22),
      new THREE.MeshBasicMaterial({ map: trashTex })
    );
    trashPlaque.position.set(0, 0.98, 0.44);
    trashPlaque.rotation.x = -0.38;
    root.add(trashPlaque);
  } else if (st.type === 'extinguisher_stand') {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.06, 14), makeStd('#e53935', 0.4));
    pad.position.y = 0.91;
    root.add(pad);

    const ext = createFoodMesh('extinguisher');
    ext.position.y = 0.94;
    ext.scale.setScalar(1.3);
    root.add(ext);
  }

  // Animated 3D Fire Flames (hidden unless station.onFire === true!)
  const fireGroup = new THREE.Group();
  fireGroup.position.set(0, 1.0, 0);
  fireGroup.visible = false;
  const f1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.62, 7),
    new THREE.MeshBasicMaterial({ color: 0xff5722 })
  );
  f1.position.y = 0.31;
  const f2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.44, 7),
    new THREE.MeshBasicMaterial({ color: 0xffca28 })
  );
  f2.position.set(0.08, 0.24, 0.05);
  const f3 = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.38, 7),
    new THREE.MeshBasicMaterial({ color: 0xff9800 })
  );
  f3.position.set(-0.09, 0.20, -0.04);
  fireGroup.add(f1, f2, f3);
  root.add(fireGroup);

  return {
    root,
    itemAnchor: st.type === 'crate' ? null : itemAnchor,
    knife,
    glowMesh,
    fireGroup,
    currentItemId: null,
  };
}
