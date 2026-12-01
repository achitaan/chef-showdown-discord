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
