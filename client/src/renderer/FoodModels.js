import * as THREE from 'three';
import { ITEMS } from '@shared/recipes.js';

const matCache = new Map();
function mat(color, roughness = 0.52, metalness = 0.05, emissive = 0x000000) {
  const key = `${color}_${roughness}_${metalness}_${emissive}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
    }));
  }
  return matCache.get(key);
}

function addPlate(group, radius = 0.25) {
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.84, 0.035, 16),
    mat(0xffffff, 0.28, 0.05)
  );
  plate.position.y = 0.018;
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);
}

function addBurgerStack(group, { patty = false, cheese = false, lettuce = false, tomato = false, bunTop = true }) {
  addPlate(group, 0.24);
  let y = 0.04;
  // Bottom bun
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.055, 14), mat(0xdf9c4a, 0.65));
  bot.position.y = y + 0.025;
  bot.castShadow = true;
  group.add(bot);
  y += 0.052;

  if (patty) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 14), mat(0x6b381e, 0.72));
    p.position.y = y + 0.03;
    p.castShadow = true;
    group.add(p);
    y += 0.055;
  }
  if (cheese) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.022, 0.30), mat(0xffca28, 0.45));
    c.position.y = y + 0.01;
    c.rotation.y = Math.PI / 5;
    group.add(c);
    y += 0.022;
  }
  if (lettuce) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.20, 0.032, 10), mat(0x4caf50, 0.6));
    l.position.y = y + 0.015;
    group.add(l);
    y += 0.03;
  }
  if (tomato) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.028, 12), mat(0xe53935, 0.42));
    t.position.y = y + 0.014;
    group.add(t);
    y += 0.028;
  }
  if (bunTop) {
    const top = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mat(0xf0b25c, 0.55)
    );
    top.scale.set(1, 0.65, 1);
    top.position.y = y;
    top.castShadow = true;
    group.add(top);
  }
}

function addPizza(group, { raw = false, sauce = false, cheese = false, pepperoni = false, mushroom = false, pepper = false }) {
  addPlate(group, 0.27);
  const crustColor = raw ? 0xf5e1be : 0xd9933c;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.22, 0.036, 18), mat(crustColor, 0.68));
  base.position.y = 0.05;
  base.castShadow = true;
  group.add(base);

  if (sauce) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 16), mat(0xd32f2f, 0.4));
    s.position.y = 0.07;
    group.add(s);
  }
  if (cheese) {
    const ch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.012, 16),
      mat(raw ? 0xfff8dc : 0xffd54f, 0.42)
    );
    ch.position.y = 0.078;
    group.add(ch);
  }
  if (pepperoni) {
    const pos = [[-0.08, -0.05], [0.08, -0.06], [0, 0.07], [-0.07, 0.08], [0.09, 0.05]];
    for (const [px, pz] of pos) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 10), mat(0xb71c1c, 0.5));
      p.position.set(px, 0.088, pz);
      group.add(p);
    }
  }
  if (mushroom) {
    const pos = [[-0.06, 0.02], [0.06, -0.02], [0.01, -0.09]];
    for (const [px, pz] of pos) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.04), mat(0xa1887f, 0.65));
      m.position.set(px, 0.092, pz);
      group.add(m);
    }
  }
  if (pepper) {
    const pos = [[-0.09, -0.06], [0.07, 0.07], [-0.01, 0.01]];
    for (const [px, pz] of pos) {
      const gp = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 10), mat(0x43a047, 0.5));
      gp.rotation.x = Math.PI / 2;
      gp.position.set(px, 0.094, pz);
      group.add(gp);
    }
  }
}

function addWaffle(group, { maple = false, berry = false, banana = false, choco = false, cream = false }) {
  addPlate(group, 0.25);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.055, 16), mat(0xe6a847, 0.6));
  w.position.y = 0.06;
  w.castShadow = true;
  group.add(w);

  if (maple) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.014, 12), mat(0xa85212, 0.2));
    m.position.y = 0.09;
    group.add(m);
    const butter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.08), mat(0xfff176, 0.35));
    butter.position.y = 0.105;
    group.add(butter);
  }
  if (choco) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), mat(0x4e2c18, 0.25));
    c.rotation.x = Math.PI / 2;
    c.position.y = 0.095;
    group.add(c);
  }
  if (berry) {
    for (const [bx, bz] of [[-0.09, 0.04], [0.09, -0.04], [-0.02, -0.09]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xe53935, 0.4));
      s.position.set(bx, 0.105, bz);
      group.add(s);
    }
  }
  if (banana) {
    for (const [bx, bz] of [[-0.08, -0.04], [0.08, 0.05], [0.01, 0.09]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 10), mat(0xffee58, 0.5));
      b.position.set(bx, 0.098, bz);
      group.add(b);
    }
  }
  if (cream) {
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 10), mat(0xffffff, 0.35));
    cr.position.y = 0.14;
    group.add(cr);
  }
}

function addTaco(group, { cheese = false, salsa = false, guac = false }) {
  addPlate(group, 0.25);
  // Folded corn tortilla shell (two tilted golden half-shells + bottom keel)
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.10), mat(0xe6b54c, 0.65));
  keel.position.y = 0.055;
  group.add(keel);

  for (const side of [-1, 1]) {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.025, 14, 1, false, 0, Math.PI),
      mat(0xf5c95d, 0.62)
    );
    shell.rotation.z = Math.PI / 2;
    shell.rotation.y = Math.PI / 2;
    shell.rotation.x = side * 0.32;
    shell.position.set(0, 0.08, side * 0.065);
    shell.castShadow = true;
    group.add(shell);
  }

  // Sizzled carnitas filling along the center ridge
  for (const ox of [-0.08, 0, 0.08]) {
    const meat = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), mat(0x85421f, 0.72));
    meat.position.set(ox, 0.125, 0);
    meat.castShadow = true;
    group.add(meat);
  }

  if (cheese) {
    for (const [ox, oz] of [[-0.07, 0.02], [0.01, -0.02], [0.08, 0.015]]) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.04), mat(0xffd54f, 0.45));
      ch.position.set(ox, 0.168, oz);
      ch.rotation.y = ox * 6;
      group.add(ch);
    }
  }
  if (salsa) {
    for (const [ox, oz] of [[-0.05, -0.015], [0.05, 0.02]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xd32f2f, 0.35));
      s.position.set(ox, 0.175, oz);
      group.add(s);
    }
  }
  if (guac) {
    for (const [ox, oz] of [[-0.08, 0.01], [0, -0.01], [0.08, 0.01]]) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), mat(0x8bc34a, 0.45));
      g.position.set(ox, 0.185, oz);
      group.add(g);
    }
  }
}

export function createFoodMesh(itemId) {
  const group = new THREE.Group();
  if (!itemId) return group;

  switch (itemId) {
    // === BURGER DINER ===
    case 'bun':
      addBurgerStack(group, { bunTop: true });
      break;
    case 'raw_patty': {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14), mat(0xd95f69, 0.65));
      p.position.y = 0.035;
      p.castShadow = true;
      group.add(p);
      break;
    }
    case 'cooked_patty': {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14), mat(0x6b381e, 0.72));
      p.position.y = 0.035;
      p.castShadow = true;
      group.add(p);
      break;
    }
    case 'cheese': {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.28), mat(0xffca28, 0.42));
      c.position.y = 0.015;
      group.add(c);
      break;
    }
    case 'lettuce': {
      const l = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), mat(0x52b755, 0.65));
      l.position.y = 0.14;
      l.castShadow = true;
      group.add(l);
      break;
    }
    case 'chopped_lettuce': {
      addPlate(group, 0.20);
      for (let i = 0; i < 4; i++) {
        const piece = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.10), mat(0x4caf50, 0.6));
        piece.position.set((i % 2 - 0.5) * 0.1, 0.055 + i * 0.006, (Math.floor(i / 2) - 0.5) * 0.1);
        piece.rotation.y = i * 0.7;
        group.add(piece);
      }
      break;
    }
    case 'tomato': {
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(0xe53935, 0.35));
      t.position.y = 0.12;
      t.castShadow = true;
      group.add(t);
      const stem = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.04, 5), mat(0x43a047));
      stem.position.y = 0.24;
      group.add(stem);
      break;
    }
    case 'chopped_tomato': {
      addPlate(group, 0.20);
      for (const [tx, tz] of [[-0.06, 0.02], [0.06, -0.02]]) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.024, 12), mat(0xe53935, 0.35));
        s.position.set(tx, 0.05, tz);
        group.add(s);
      }
      break;
    }
    case 'raw_fries': {
      for (let i = -2; i <= 2; i++) {
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.035), mat(0xf3d68b, 0.6));
        stick.position.set(i * 0.045, 0.09, (i % 2) * 0.03);
        stick.rotation.z = i * 0.08;
        group.add(stick);
      }
      break;
    }
    case 'crispy_fries': {
      const box = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.20, 8), mat(0xe53935, 0.45));
      box.position.y = 0.10;
      box.castShadow = true;
      group.add(box);
      for (let i = -2; i <= 2; i++) {
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.036), mat(0xffca28, 0.5));
        stick.position.set(i * 0.038, 0.22, (i % 2 === 0 ? 0.02 : -0.02));
        stick.rotation.z = i * 0.11;
        group.add(stick);
      }
      break;
    }
    case 'soda':
    case 'italian_soda': {
      const col = itemId === 'italian_soda' ? 0xff7043 : 0xe53935;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.25, 14), mat(col, 0.35));
      cup.position.y = 0.125;
      cup.castShadow = true;
      group.add(cup);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.03, 14), mat(0xffffff, 0.3));
      lid.position.y = 0.26;
      group.add(lid);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.15, 6), mat(0xffca28, 0.4));
      straw.position.set(0.02, 0.33, 0);
      straw.rotation.z = -0.2;
      group.add(straw);
      break;
    }
    case 'classic_burger':
      addBurgerStack(group, { patty: true });
      break;
    case 'cheeseburger':
      addBurgerStack(group, { patty: true, cheese: true });
      break;
    case 'burger_lettuce':
      addBurgerStack(group, { patty: true, lettuce: true });
      break;
    case 'burger_tomato':
      addBurgerStack(group, { patty: true, tomato: true });
      break;
    case 'cheese_lettuce_burger':
      addBurgerStack(group, { patty: true, cheese: true, lettuce: true });
      break;
    case 'cheese_tomato_burger':
      addBurgerStack(group, { patty: true, cheese: true, tomato: true });
      break;
    case 'deluxe_burger':
      addBurgerStack(group, { patty: true, cheese: true, lettuce: true, tomato: true });
      break;
    case 'bun_cheese':
      addBurgerStack(group, { cheese: true });
      break;
    case 'bun_lettuce':
      addBurgerStack(group, { lettuce: true });
      break;
    case 'bun_tomato':
      addBurgerStack(group, { tomato: true });
      break;
    case 'bun_veggie':
      addBurgerStack(group, { lettuce: true, tomato: true });
      break;
    case 'veggie_burger':
      addBurgerStack(group, { cheese: true, lettuce: true, tomato: true });
      break;

    // === SUSHI BAR ===
    case 'raw_rice':
    case 'sushi_rice': {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.10, 14), mat(0x264653, 0.4));
      bowl.position.y = 0.05;
      group.add(bowl);
      const rice = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mat(itemId === 'raw_rice' ? 0xeae2cf : 0xffffff, 0.7)
      );
      rice.position.y = 0.09;
      group.add(rice);
      break;
    }
    case 'nori': {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.26), mat(0x1e3a28, 0.8));
      sheet.position.y = 0.01;
      group.add(sheet);
      break;
    }
    case 'raw_salmon':
    case 'sliced_salmon':
    case 'raw_tuna':
    case 'sliced_tuna': {
      const col = itemId.includes('salmon') ? 0xff7043 : 0xd81b60;
      const sliced = itemId.startsWith('sliced_');
      if (sliced) {
        addPlate(group, 0.20);
        for (const ox of [-0.07, 0.07]) {
          const sl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.18), mat(col, 0.35));
          sl.position.set(ox, 0.055, 0);
          group.add(sl);
        }
      } else {
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.16), mat(col, 0.4));
        block.position.y = 0.05;
        block.castShadow = true;
        group.add(block);
      }
      break;
    }
    case 'salmon_nigiri':
    case 'tuna_nigiri': {
      addPlate(group, 0.23);
      const fishCol = itemId === 'salmon_nigiri' ? 0xff7043 : 0xd81b60;
      for (const oz of [-0.08, 0.08]) {
        const rice = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.07, 0.10), mat(0xffffff, 0.65));
        rice.position.set(0, 0.07, oz);
        group.add(rice);
        const fish = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.038, 0.11), mat(fishCol, 0.32));
        fish.position.set(0, 0.12, oz);
        fish.castShadow = true;
        group.add(fish);
      }
      break;
    }
    case 'kappa_maki':
    case 'california_roll':
    case 'dragon_roll': {
      addPlate(group, 0.24);
      const outer = itemId === 'california_roll' ? 0xffffff : itemId === 'dragon_roll' ? 0x7cb342 : 0x1e3a28;
      const core = itemId === 'dragon_roll' ? 0xff7043 : 0x4caf50;
      for (const [ox, oz] of [[-0.08, -0.05], [0.08, -0.05], [0, 0.08]]) {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 12), mat(outer, 0.55));
        roll.position.set(ox, 0.08, oz);
        roll.castShadow = true;
        group.add(roll);
        const center = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.095, 10), mat(core, 0.45));
        center.position.set(ox, 0.082, oz);
        group.add(center);
      }
      break;
    }
    case 'matcha_tea': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.19, 14), mat(0x2e5942, 0.4));
      cup.position.y = 0.095;
      cup.castShadow = true;
      group.add(cup);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 12), mat(0x76c86c, 0.3));
      top.position.y = 0.19;
      group.add(top);
      break;
    }

    // === WAFFLE BISTRO ===
    case 'plain_waffle':
      addWaffle(group, {});
      break;
    case 'maple_waffle':
      addWaffle(group, { maple: true });
      break;
    case 'waffle_berry':
      addWaffle(group, { berry: true });
      break;
    case 'waffle_cream':
      addWaffle(group, { cream: true });
      break;
    case 'waffle_banana':
      addWaffle(group, { banana: true });
      break;
    case 'waffle_choco':
      addWaffle(group, { choco: true });
      break;
    case 'waffle_berry_choco':
      addWaffle(group, { berry: true, choco: true });
      break;
    case 'berry_waffle':
      addWaffle(group, { berry: true, cream: true });
      break;
    case 'choco_banana_waffle':
      addWaffle(group, { banana: true, choco: true });
      break;
    case 'royal_waffle':
      addWaffle(group, { berry: true, choco: true, cream: true });
      break;
    case 'fruit_cup': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.15, 12), mat(0xffffff, 0.35));
      cup.position.y = 0.075;
      group.add(cup);
      for (const [fx, fz, fc] of [[-0.05, 0, 0xe53935], [0.05, 0.03, 0xffee58], [0, -0.05, 0xef5350]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat(fc, 0.4));
        b.position.set(fx, 0.16, fz);
        group.add(b);
      }
      break;
    }
    case 'caramel_latte': {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.21, 14), mat(0xfff8f0, 0.3));
      mug.position.y = 0.105;
      mug.castShadow = true;
      group.add(mug);
      const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 12), mat(0xb5743e, 0.25));
      coffee.position.y = 0.21;
      group.add(coffee);
      break;
    }

    // === PIZZERIA ===
    case 'dough':
      addPizza(group, { raw: true });
      break;
    case 'dough_sauce':
      addPizza(group, { raw: true, sauce: true });
      break;
    case 'raw_garlic_bread':
      addPizza(group, { raw: true, cheese: true });
      break;
    case 'raw_margherita':
      addPizza(group, { raw: true, sauce: true, cheese: true });
      break;
    case 'raw_pepperoni':
      addPizza(group, { raw: true, sauce: true, cheese: true, pepperoni: true });
      break;
    case 'raw_mush_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, mushroom: true });
      break;
    case 'raw_veggie_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, mushroom: true, pepper: true });
      break;
    case 'raw_supreme_pizza':
      addPizza(group, { raw: true, sauce: true, cheese: true, pepperoni: true, mushroom: true });
      break;
    case 'garlic_bread':
      addPizza(group, { raw: false, cheese: true });
      break;
    case 'margherita_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true });
      break;
    case 'pepperoni_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, pepperoni: true });
      break;
    case 'veggie_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, mushroom: true, pepper: true });
      break;
    case 'supreme_pizza':
      addPizza(group, { raw: false, sauce: true, cheese: true, pepperoni: true, mushroom: true });
      break;

    // === TACO CANTINA ===
    case 'tortilla': {
      addPlate(group, 0.22);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.018, 16), mat(0xf5d57a, 0.65));
      t.position.y = 0.048;
      t.castShadow = true;
      group.add(t);
      break;
    }
    case 'raw_carnitas':
    case 'cooked_carnitas': {
      const col = itemId === 'raw_carnitas' ? 0xd96b6b : 0x85421f;
      addPlate(group, 0.20);
      for (const [ox, oz] of [[-0.06, -0.03], [0.06, -0.02], [0, 0.06]]) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), mat(col, 0.68));
        chunk.position.set(ox, 0.085, oz);
        chunk.castShadow = true;
        group.add(chunk);
      }
      break;
    }
    case 'raw_chips': {
      for (let i = -1; i <= 1; i++) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.02, 3), mat(0xf6df9b, 0.62));
        chip.position.set(i * 0.07, 0.045 + Math.abs(i) * 0.01, i * 0.03);
        chip.rotation.y = i * 0.9;
        group.add(chip);
      }
      break;
    }
    case 'crispy_chips': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.12, 12), mat(0xd84315, 0.5));
      basket.position.y = 0.06;
      basket.castShadow = true;
      group.add(basket);
      for (let i = -2; i <= 2; i++) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.022, 3), mat(0xffca28, 0.5));
        chip.position.set(i * 0.042, 0.14 + (i % 2) * 0.018, (i % 2 === 0 ? 0.03 : -0.03));
        chip.rotation.x = 0.45;
        chip.rotation.z = i * 0.28;
        group.add(chip);
      }
      break;
    }
    case 'salsa_tomato': {
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(0xe53935, 0.35));
      t.position.set(-0.04, 0.11, 0);
      t.castShadow = true;
      group.add(t);
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), mat(0x43a047, 0.4));
      chili.position.set(0.09, 0.11, 0.02);
      chili.rotation.z = -0.45;
      group.add(chili);
      break;
    }
    case 'fresh_salsa': {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.10, 12), mat(0x3e2723, 0.6));
      bowl.position.y = 0.05;
      group.add(bowl);
      const dip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), mat(0xd32f2f, 0.32));
      dip.position.y = 0.105;
      group.add(dip);
      break;
    }
    case 'agua_fresca': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.25, 14), mat(0x8bc34a, 0.32));
      cup.position.y = 0.125;
      cup.castShadow = true;
      group.add(cup);
      const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), mat(0x558b2f, 0.4));
      lime.position.set(0.10, 0.25, 0);
      lime.rotation.z = Math.PI / 2;
      group.add(lime);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.15, 6), mat(0xff7043, 0.4));
      straw.position.set(-0.02, 0.32, 0);
      straw.rotation.z = 0.2;
      group.add(straw);
      break;
    }
    case 'street_taco':
      addTaco(group, {});
      break;
    case 'cheesy_taco':
      addTaco(group, { cheese: true });
      break;
    case 'taco_salsa':
      addTaco(group, { salsa: true });
      break;
    case 'taco_guac':
      addTaco(group, { guac: true });
      break;
    case 'cheesy_taco_salsa':
      addTaco(group, { cheese: true, salsa: true });
      break;
    case 'cheesy_taco_guac':
      addTaco(group, { cheese: true, guac: true });
      break;
    case 'fiesta_taco':
      addTaco(group, { salsa: true, guac: true });
      break;
    case 'supreme_taco':
      addTaco(group, { cheese: true, salsa: true, guac: true });
      break;
    case 'guac_chips': {
      addPlate(group, 0.25);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.09, 12), mat(0x3e2723, 0.6));
      bowl.position.y = 0.075;
      group.add(bowl);
      const guac = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x8bc34a, 0.45));
      guac.position.y = 0.115;
      group.add(guac);
      for (const angle of [0, 1.2, 2.4, 3.6, 4.8]) {
        const chip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.018, 3), mat(0xffca28, 0.5));
        chip.position.set(Math.cos(angle) * 0.16, 0.06, Math.sin(angle) * 0.16);
        chip.rotation.y = angle;
        chip.rotation.x = 0.35;
        group.add(chip);
      }
      break;
    }

    // === RAMEN HOUSE ===
    case 'shoyu_ramen':
    case 'egg_ramen':
    case 'chashu_ramen':
    case 'ramen_scallion':
    case 'ramen_egg_chashu':
    case 'ramen_egg_scallion':
    case 'ramen_chashu_scallion':
    case 'tonkotsu_deluxe': {
      const darkBowl = itemId === 'tonkotsu_deluxe';
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.13, 0.14, 16),
        mat(darkBowl ? 0x263238 : 0xc62828, 0.35)
      );
      bowl.position.y = 0.07;
      bowl.castShadow = true;
      group.add(bowl);
      const broth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16),
        mat(darkBowl ? 0xf5deb3 : 0xc77c2e, 0.25)
      );
      broth.position.y = 0.135;
      group.add(broth);
      const noods = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 14), mat(0xffd54f, 0.6));
      noods.rotation.x = Math.PI / 2;
      noods.position.y = 0.148;
      group.add(noods);
      if (itemId.includes('egg') || itemId === 'tonkotsu_deluxe') {
        const eggW = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 10), mat(0xffffff, 0.4));
        eggW.position.set(0.08, 0.155, -0.02);
        group.add(eggW);
        const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mat(0xff9800, 0.35));
        yolk.position.set(0.08, 0.168, -0.02);
        group.add(yolk);
      }
      if (itemId.includes('chashu') || itemId === 'tonkotsu_deluxe') {
        const pork = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.024, 10), mat(0x8f442a, 0.6));
        pork.position.set(-0.08, 0.156, 0.02);
        group.add(pork);
      }
      if (itemId.includes('scallion') || itemId === 'tonkotsu_deluxe') {
        for (const [ox, oz] of [[-0.02, -0.07], [0.02, 0.07], [0, 0]]) {
          const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 8), mat(0x43a047, 0.5));
          sc.position.set(ox, 0.165, oz);
          group.add(sc);
        }
      }
      break;
    }
    case 'raw_gyoza':
    case 'crispy_gyoza': {
      addPlate(group, 0.22);
      const col = itemId === 'raw_gyoza' ? 0xf5e6cc : 0xe6a247;
      for (const ox of [-0.07, 0.07]) {
        const g = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          mat(col, 0.55)
        );
        g.scale.set(1.2, 0.9, 0.65);
        g.position.set(ox, 0.04, 0);
        g.castShadow = true;
        group.add(g);
      }
      break;
    }
    case 'ramune_soda': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.20, 14), mat(0x29b6f6, 0.2));
      body.position.y = 0.10;
      body.castShadow = true;
      group.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.11, 12), mat(0x81d4fa, 0.18));
      neck.position.y = 0.25;
      group.add(neck);
      break;
    }

    // === DONUT BAKERY ===
    case 'donut_dough':
    case 'plain_donut':
    case 'glazed_donut':
    case 'choco_donut':
    case 'berry_donut':
    case 'donut_berry':
    case 'donut_sprinkle':
    case 'party_sprinkle_donut': {
      addPlate(group, 0.23);
      const baseCol = itemId === 'donut_dough' ? 0xf3d7a4 : 0xe09e48;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.052, 10, 18), mat(baseCol, 0.6));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.085;
      ring.castShadow = true;
      group.add(ring);
      if (itemId !== 'donut_dough' && itemId !== 'plain_donut') {
        const frostCol = itemId === 'choco_donut' || itemId === 'party_sprinkle_donut' ? 0x5c331c
          : itemId === 'berry_donut' || itemId === 'donut_berry' ? 0xf06292
          : 0xfff8ee;
        const frost = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.044, 8, 16), mat(frostCol, 0.28));
        frost.rotation.x = Math.PI / 2;
        frost.position.y = 0.106;
        group.add(frost);
      }
      if (itemId.includes('sprinkle')) {
        const cols = [0xffca28, 0xec407a, 0x29b6f6, 0x66bb6a];
        cols.forEach((c, i) => {
          const ang = (i / cols.length) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.018), mat(c, 0.35));
          sp.position.set(Math.cos(ang) * 0.11, 0.145, Math.sin(ang) * 0.11);
          sp.rotation.y = ang;
          group.add(sp);
        });
      }
      break;
    }
    case 'croissant_dough':
    case 'butter_croissant': {
      addPlate(group, 0.22);
      const c = new THREE.Mesh(
        new THREE.TorusGeometry(0.10, 0.05, 8, 12, Math.PI * 1.15),
        mat(itemId === 'croissant_dough' ? 0xf7e0ad : 0xe69e38, 0.55)
      );
      c.rotation.x = Math.PI / 2;
      c.position.y = 0.085;
      c.castShadow = true;
      group.add(c);
      break;
    }
    case 'boba_tea': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 14), mat(0xd4a373, 0.32));
      cup.position.y = 0.12;
      cup.castShadow = true;
      group.add(cup);
      const pearls = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.055, 12), mat(0x261812, 0.35));
      pearls.position.y = 0.032;
      group.add(pearls);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), mat(0x241c19, 0.4));
      straw.position.set(0.02, 0.29, 0);
      group.add(straw);
      break;
    }

    // === BBQ SMOKEHOUSE ===
    case 'raw_brisket':
    case 'smoked_brisket':
    case 'sauced_brisket': {
      addPlate(group, 0.24);
      const col = itemId === 'raw_brisket' ? 0xd45c5c : itemId === 'sauced_brisket' ? 0x822717 : 0x5c2414;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.18), mat(col, 0.58));
      slab.position.y = 0.075;
      slab.castShadow = true;
      group.add(slab);
      break;
    }
    case 'raw_ribs':
    case 'smoked_ribs':
    case 'bbq_ribs':
    case 'ribs_slaw':
    case 'ribs_cornbread':
    case 'pitmaster_platter': {
      addPlate(group, 0.27);
      const col = itemId === 'raw_ribs' ? 0xd96464 : itemId === 'smoked_ribs' ? 0x732e1a : 0x9c2b17;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.16), mat(col, 0.42));
      rack.position.set(itemId === 'pitmaster_platter' ? -0.04 : 0, 0.072, 0);
      rack.castShadow = true;
      group.add(rack);
      for (const ox of [-0.08, 0, 0.08]) {
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.21, 6), mat(0xfff3e0, 0.5));
        bone.rotation.x = Math.PI / 2;
        bone.position.set(ox + (itemId === 'pitmaster_platter' ? -0.04 : 0), 0.068, 0);
        group.add(bone);
      }
      if (itemId === 'ribs_cornbread' || itemId === 'pitmaster_platter') {
        const cb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.065, 0.10), mat(0xf5b82e, 0.6));
        cb.position.set(0.13, 0.07, -0.04);
        group.add(cb);
      }
      if (itemId === 'ribs_slaw' || itemId === 'pitmaster_platter') {
        const sl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0xa5d6a7, 0.65));
        sl.position.set(0.11, 0.075, 0.08);
        group.add(sl);
      }
      break;
    }
    case 'golden_cornbread': {
      addPlate(group, 0.22);
      const cb = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 0.18), mat(0xf5b82e, 0.62));
      cb.position.y = 0.08;
      cb.castShadow = true;
      group.add(cb);
      const butter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.06), mat(0xfff59d, 0.35));
      butter.position.y = 0.135;
      group.add(butter);
      break;
    }
    case 'brisket_bun':
    case 'pulled_bbq_sandwich':
      addBurgerStack(group, { patty: true, tomato: itemId === 'pulled_bbq_sandwich' });
      break;
    case 'sweet_lemonade': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 14), mat(0xfdd835, 0.3));
      cup.position.y = 0.12;
      cup.castShadow = true;
      group.add(cup);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 6), mat(0xffffff, 0.35));
      straw.position.set(0.02, 0.30, 0);
      group.add(straw);
      break;
    }

    // === DIM SUM TEAHOUSE ===
    case 'raw_pork_bao':
    case 'pork_bao':
    case 'raw_veggie_dumpling':
    case 'veggie_dumpling':
    case 'raw_har_gow':
    case 'shrimp_har_gow': {
      addPlate(group, 0.23);
      const col = itemId.includes('veggie') ? 0xa5d6a7 : itemId.includes('har_gow') ? 0xffe0d4 : 0xfffdf7;
      for (const [ox, oz] of [[-0.075, -0.04], [0.075, -0.04], [0, 0.075]]) {
        const bao = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mat(col, 0.55));
        bao.scale.set(1.05, 0.85, 1.05);
        bao.position.set(ox, 0.085, oz);
        bao.castShadow = true;
        group.add(bao);
      }
      break;
    }
    case 'raw_egg_tart':
    case 'egg_tart': {
      addPlate(group, 0.21);
      const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.07, 14), mat(0xe09e48, 0.6));
      crust.position.y = 0.065;
      crust.castShadow = true;
      group.add(crust);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), mat(0xffd54f, 0.25));
      fill.position.y = 0.10;
      group.add(fill);
      break;
    }
    case 'raw_spring_roll':
    case 'spring_rolls': {
      addPlate(group, 0.23);
      const col = itemId === 'raw_spring_roll' ? 0xe6deb8 : 0xe09a36;
      for (const oz of [-0.055, 0.055]) {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), mat(col, 0.55));
        roll.rotation.z = Math.PI / 2;
        roll.position.set(0, 0.075, oz);
        roll.castShadow = true;
        group.add(roll);
      }
      break;
    }
    case 'raw_imperial_dim_sum':
    case 'imperial_dim_sum': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.10, 16), mat(0xd4a36a, 0.72));
      basket.position.y = 0.05;
      basket.castShadow = true;
      group.add(basket);
      for (const [ox, oz, col] of [[-0.08, -0.05, 0xfffdf7], [0.08, -0.05, 0xffe0d4], [0, 0.08, 0xffd54f]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), mat(col, 0.45));
        b.position.set(ox, 0.125, oz);
        group.add(b);
      }
      break;
    }
    case 'jasmine_tea': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.19, 14), mat(0xa62626, 0.35));
      cup.position.y = 0.095;
      cup.castShadow = true;
      group.add(cup);
      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 12), mat(0xe6be5c, 0.25));
      tea.position.y = 0.19;
      group.add(tea);
      break;
    }

    // === GELATO & SUNDAE PARLOR ===
    case 'waffle_cone':
    case 'vanilla_cone':
    case 'sprinkle_cone': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 12), mat(0xd9984a, 0.65));
      cone.rotation.x = Math.PI;
      cone.position.y = 0.12;
      cone.castShadow = true;
      group.add(cone);
      if (itemId !== 'waffle_cone') {
        const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mat(0xfffdf2, 0.4));
        scoop.position.y = 0.27;
        scoop.castShadow = true;
        group.add(scoop);
      }
      if (itemId === 'sprinkle_cone') {
        for (const [ox, oz, col] of [[-0.06, 0.05, 0xec407a], [0.06, 0.04, 0x29b6f6], [0, -0.06, 0xffca28]]) {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.018), mat(col, 0.35));
          sp.position.set(ox, 0.35, oz);
          group.add(sp);
        }
      }
      break;
    }
    case 'berry_gelato_cup':
    case 'choco_fudge_sundae':
    case 'banana_gelato_cup':
    case 'choco_banana_sundae':
    case 'choco_berry_sundae':
    case 'berry_banana_sundae': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.14, 14), mat(0x00acc1, 0.35));
      cup.position.y = 0.07;
      cup.castShadow = true;
      group.add(cup);
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(0xfffdf2, 0.42));
      scoop.position.y = 0.18;
      group.add(scoop);
      if (itemId.includes('choco')) {
        const fudge = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x5d4037, 0.25));
        fudge.position.y = 0.205;
        group.add(fudge);
      }
      if (itemId.includes('berry')) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0xe53935, 0.35));
        b.position.set(0.06, 0.25, 0.04);
        group.add(b);
      }
      if (itemId.includes('banana')) {
        const bn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), mat(0xffee58, 0.45));
        bn.position.set(-0.06, 0.24, 0.04);
        group.add(bn);
      }
      break;
    }
    case 'grand_banana_split': {
      const boat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.18), mat(0xffffff, 0.3));
      boat.position.y = 0.03;
      boat.castShadow = true;
      group.add(boat);
      const ban = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 8), mat(0xfdd835, 0.5));
      ban.rotation.z = Math.PI / 2;
      ban.position.set(0, 0.075, 0.05);
      group.add(ban);
      for (const [ox, col] of [[-0.09, 0xfffdf2], [0, 0xf48fb1], [0.09, 0x6d4c41]]) {
        const sc = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mat(col, 0.42));
        sc.position.set(ox, 0.12, -0.01);
        sc.castShadow = true;
        group.add(sc);
      }
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), mat(0xe53935, 0.3));
      cherry.position.set(0, 0.20, -0.01);
      group.add(cherry);
      break;
    }
    case 'berry_milkshake': {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.24, 14), mat(0xf48fb1, 0.3));
      glass.position.y = 0.12;
      glass.castShadow = true;
      group.add(glass);
      const whip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.10, 10), mat(0xffffff, 0.35));
      whip.position.y = 0.28;
      group.add(whip);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mat(0xe53935, 0.3));
      cherry.position.y = 0.34;
      group.add(cherry);
      break;
    }

    // === SPECIAL ===
    case 'burnt': {
      addPlate(group, 0.22);
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), mat(0x232020, 0.95));
      lump.scale.set(1.1, 0.65, 1.1);
      lump.position.y = 0.09;
      lump.castShadow = true;
      group.add(lump);
      break;
    }
    case 'extinguisher': {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.36, 14), mat(0xe53935, 0.3, 0.2));
      tank.position.y = 0.18;
      tank.castShadow = true;
      group.add(tank);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.07, 12), mat(0x37474f, 0.4, 0.4));
      cap.position.y = 0.39;
      group.add(cap);
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), mat(0x263238, 0.5));
      nozzle.position.set(0.11, 0.36, 0);
      nozzle.rotation.z = -Math.PI * 0.4;
      group.add(nozzle);
      break;
    }

    // === GENERIC FALLBACK FOR SECONDARY INGREDIENTS ===
    default: {
      const info = ITEMS[itemId];
      const col = info?.color || '#ffb74d';
      addPlate(group, 0.20);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(col, 0.5));
      m.scale.set(1.1, 0.72, 1.1);
      m.position.y = 0.11;
      m.castShadow = true;
      group.add(m);
      break;
    }
  }

  return group;
}
