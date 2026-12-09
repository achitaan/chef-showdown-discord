// Handcrafted ergonomic kitchen grid layouts for all 4 restaurants.
// Single kitchen grid: 11 columns (x: 0..10) x 7 rows (y: 0..6).
// Row 0 = Serving Counter (customers stand outside at y = -1 facing the kitchen!)
// Row 1..5 = Spacious walkable kitchen + center prep island (guaranteed wide 2-tile aisles so 4-8 chefs never deadlock!)
// Row 6 = Back hot-line (grills, fryers, ovens, chopping boards, trash, extinguisher)
//
// In Versus (PvP) mode, we clone the kitchen side-by-side:
//   Red Kitchen:  x = 0..10
//   Divider Wall: x = 11 (decorative red/blue rope barrier + duel podium!)
//   Blue Kitchen: x = 12..22 (exact fair layout, identical coordinates shifted by +12!)

import { getShowdownStage } from './showdownStages.js';
import { buildMeasuredShowdownLayout } from './showdownLayouts.js';

export const SINGLE_WIDTH = 11;
export const SINGLE_HEIGHT = 7;
export const PVP_GAP = 1;
export const PVP_WIDTH = SINGLE_WIDTH * 2 + PVP_GAP; // 23

function makeBaseKitchen(spec, layoutOptions = null) {
  // Build a tile map of stations. Empty tiles are walkable floor.
  const stations = [];
  const occupied = new Set();

  const add = (x, y, type, extra = {}) => {
    const key = `${x},${y}`;
    if (occupied.has(key)) {
      throw new Error(`Duplicate station at ${key} in ${spec.id}`);
    }
    occupied.add(key);
    stations.push({
      id: `st_${x}_${y}`,
      x,
      y,
      type,
      ...extra,
    });
  };

  // === ROW 0: TOP SERVING COUNTER (4 customer windows + accessible drink dispensers + corner counters) ===
  add(0, 0, 'counter');
  add(1, 0, spec.drinkStation, { label: spec.drinkLabel });
  add(2, 0, 'serve_window', { slotIndex: 0 });
  add(3, 0, 'counter');
  add(4, 0, 'serve_window', { slotIndex: 1 });
  add(5, 0, 'counter');
  add(6, 0, 'serve_window', { slotIndex: 2 });
  add(7, 0, 'counter');
  add(8, 0, 'serve_window', { slotIndex: 3 });
  add(9, 0, spec.drinkStation, { label: spec.drinkLabel });
  add(10, 0, 'counter');

  // === LEFT WALL (x = 0, y = 1..5): Ingredient Crates ===
  spec.leftCrates.forEach((crate, i) => {
    if (crate) {
      add(0, i + 1, 'crate', { item: crate.item, label: crate.label });
    } else {
      add(0, i + 1, 'counter');
    }
  });

  // === RIGHT WALL (x = 10, y = 1..5): Ingredient Crates & Chopping ===
  spec.rightWall.forEach((cell, i) => {
    if (cell.type === 'crate') {
      add(10, i + 1, 'crate', { item: cell.item, label: cell.label });
    } else {
      add(10, i + 1, cell.type, cell.extra || {});
    }
  });

  const interior = layoutOptions?.interiorStations ??
    spec.centerIsland.map((cell, idx) => ({ ...cell, x: 3 + idx, y: 3 }));
  if (!layoutOptions?.perimeterOnly) {
    for (const { x, y, type, ...extra } of interior) add(x, y, type, extra);
  }

  // === BACK WALL (y = 6, x = 0..10): Hot appliances, trash & fire extinguisher ===
  const overrides = layoutOptions?.backWallOverrides || {};
  spec.backWall.forEach((cell, x) => {
    const chosen = overrides[x] || cell;
    add(x, 6, chosen.type, chosen.extra || {});
  });

  if (layoutOptions?.perimeterOnly) {
    // Move functional prep equipment onto the nearest free length of worktop.
    // Outside corners have no cardinal interaction tile, so keep those clear.
    const worktops = stations.filter(s => s.type === 'counter' && s.y > 0 &&
      !(s.y === SINGLE_HEIGHT-1 && (s.x === 0 || s.x === SINGLE_WIDTH-1)));
    for (const { x, y, type, ...extra } of interior) {
      if (type === 'counter' || type === 'pillar') continue;
      if (!worktops.length) throw new Error('No perimeter worktop available for ' + type + ' in ' + spec.id);
      const distance = slot => Math.abs(slot.x - x) + Math.abs(slot.y - y);
      worktops.sort((a, b) => distance(a) - distance(b));
      Object.assign(worktops.shift(), { type, ...extra });
    }
  }

  // Build up to 8 guaranteed walkable, non-overlapping spawn points
  const preferredSpawns = layoutOptions?.spawns || [
    { x: 2, y: 2 },
    { x: 8, y: 2 },
    { x: 2, y: 4 },
    { x: 8, y: 4 },
    { x: 5, y: 2 },
    { x: 5, y: 4 },
    { x: 4, y: 5 },
    { x: 6, y: 5 },
    { x: 1, y: 2 },
    { x: 9, y: 2 },
    { x: 1, y: 4 },
    { x: 9, y: 4 },
    { x: 3, y: 1 },
    { x: 7, y: 1 },
    { x: 3, y: 5 },
    { x: 7, y: 5 },
  ];
  const spawns = [];
  const usedSpawn = new Set();
  for (const sp of preferredSpawns) {
    const key = `${sp.x},${sp.y}`;
    if (!occupied.has(key) && !usedSpawn.has(key)) {
      usedSpawn.add(key);
      spawns.push({ x: sp.x, y: sp.y });
      if (spawns.length >= 8) break;
    }
  }
  // Fallback scan across interior floor if a dense map needs extra spawn slots
  if (spawns.length < 8) {
    for (let y = 1; y <= 5 && spawns.length < 8; y++) {
      for (let x = 1; x <= 9 && spawns.length < 8; x++) {
        const key = `${x},${y}`;
        if (!occupied.has(key) && !usedSpawn.has(key)) {
          usedSpawn.add(key);
          spawns.push({ x, y });
        }
      }
    }
  }

  return {
    width: SINGLE_WIDTH,
    height: SINGLE_HEIGHT,
    stations,
    spawns,
  };
}

export const KITCHEN_SPECS = {
  happy_hour: {
    id: 'happy_hour',
    leftCrates: [], rightWall: [], // Drinks come straight from the six generators.
    defaultLayout: getShowdownStage('sa_happy_pro').layout,
  },
  burger_diner: {
    id: 'burger_diner',
    drinkStation: 'soda_machine',
    drinkLabel: 'Soda',
    leftCrates: [
      { item: 'bun', label: 'Buns' },
      { item: 'raw_patty', label: 'Patties' },
      { item: 'cheese', label: 'Cheese' },
      { item: 'raw_fries', label: 'Potatoes' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'lettuce', label: 'Lettuce' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'tomato', label: 'Tomato' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'grill' },
      { type: 'grill' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'fryer' },
      { type: 'fryer' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  sushi_bar: {
    id: 'sushi_bar',
    drinkStation: 'tea_brewer',
    drinkLabel: 'Matcha',
    leftCrates: [
      { item: 'nori', label: 'Nori' },
      { item: 'raw_rice', label: 'Rice' },
      { item: 'raw_salmon', label: 'Salmon' },
      { item: 'raw_tuna', label: 'Tuna' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'cucumber', label: 'Cucumber' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'avocado', label: 'Avocado' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'chopping_board' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'rice_cooker' },
      { type: 'rice_cooker' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'chopping_board' },
      { type: 'counter' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  waffle_bistro: {
    id: 'waffle_bistro',
    drinkStation: 'espresso_machine',
    drinkLabel: 'Latte',
    leftCrates: [
      { item: 'batter', label: 'Batter' },
      { item: 'maple_syrup', label: 'Maple' },
      { item: 'choco_sauce', label: 'Choco' },
      { item: 'whipped_cream', label: 'Cream' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'strawberry', label: 'Berries' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'banana', label: 'Banana' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'waffle_iron' },
      { type: 'waffle_iron' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'waffle_iron' },
      { type: 'counter' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  taco_cantina: {
    id: 'taco_cantina',
    drinkStation: 'agua_fresca_tap',
    drinkLabel: 'Agua Frsc',
    leftCrates: [
      { item: 'tortilla', label: 'Tortillas' },
      { item: 'raw_carnitas', label: 'Carnitas' },
      { item: 'cheese', label: 'Cheese' },
      { item: 'raw_chips', label: 'Chips' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'salsa_tomato', label: 'Salsa' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'avocado', label: 'Avocado' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'chopping_board' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'grill' },
      { type: 'grill' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'fryer' },
      { type: 'fryer' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  pizzeria: {
    id: 'pizzeria',
    drinkStation: 'italian_soda_tap',
    drinkLabel: 'Ital. Soda',
    leftCrates: [
      { item: 'dough', label: 'Dough' },
      { item: 'tomato_sauce', label: 'Sauce' },
      { item: 'mozzarella', label: 'Mozz' },
      { item: 'pepperoni', label: 'Pepperoni' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'mushroom', label: 'Mushrooms' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'bell_pepper', label: 'Peppers' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'pizza_oven' },
      { type: 'pizza_oven' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'pizza_oven' },
      { type: 'counter' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  ramen_house: {
    id: 'ramen_house',
    drinkStation: 'ramune_tap',
    drinkLabel: 'Ramune',
    leftCrates: [
      { item: 'raw_noodles', label: 'Noodles' },
      { item: 'broth_base', label: 'Broth' },
      { item: 'raw_gyoza', label: 'Gyoza' },
      { item: 'soft_egg', label: 'Eggs' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'chashu_pork', label: 'Chashu' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'green_onion', label: 'Scallion' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'chopping_board' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'soup_pot' },
      { type: 'soup_pot' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'grill' },
      { type: 'grill' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  donut_bakery: {
    id: 'donut_bakery',
    drinkStation: 'boba_bar',
    drinkLabel: 'Boba Tea',
    leftCrates: [
      { item: 'donut_dough', label: 'Dough' },
      { item: 'sugar_glaze', label: 'Glaze' },
      { item: 'choco_frosting', label: 'Choco' },
      { item: 'sprinkles', label: 'Sprinkles' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'strawberry', label: 'Berries' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'croissant_dough', label: 'Pastry' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'fryer' },
      { type: 'fryer' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'pastry_oven' },
      { type: 'pastry_oven' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  bbq_smokehouse: {
    id: 'bbq_smokehouse',
    drinkStation: 'lemonade_tap',
    drinkLabel: 'Lemonade',
    leftCrates: [
      { item: 'raw_brisket', label: 'Brisket' },
      { item: 'raw_ribs', label: 'Ribs' },
      { item: 'bbq_sauce', label: 'BBQ Sauce' },
      { item: 'bun', label: 'Buns' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'cabbage', label: 'Cabbage' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'cornbread_mix', label: 'Corn Mix' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'smoker_grill' },
      { type: 'smoker_grill' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'fryer' },
      { type: 'fryer' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  dim_sum: {
    id: 'dim_sum',
    drinkStation: 'jasmine_brewer',
    drinkLabel: 'Jasmine',
    leftCrates: [
      { item: 'bao_dough', label: 'Bao Dough' },
      { item: 'pork_filling', label: 'Pork' },
      { item: 'wonton_wrap', label: 'Wraps' },
      { item: 'custard', label: 'Custard' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'shrimp', label: 'Shrimp' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'cabbage', label: 'Cabbage' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'chopping_board' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'bamboo_steamer' },
      { type: 'bamboo_steamer' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'fryer' },
      { type: 'fryer' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },

  gelato_parlor: {
    id: 'gelato_parlor',
    drinkStation: 'shake_blender',
    drinkLabel: 'Shake',
    leftCrates: [
      { item: 'waffle_cone', label: 'Cones' },
      { item: 'cream_base', label: 'Cream' },
      { item: 'choco_sauce', label: 'Fudge' },
      { item: 'sprinkles', label: 'Sprinkles' },
      null,
    ],
    rightWall: [
      { type: 'crate', item: 'strawberry', label: 'Berries' },
      { type: 'chopping_board' },
      { type: 'crate', item: 'banana', label: 'Banana' },
      { type: 'chopping_board' },
      { type: 'counter' },
    ],
    centerIsland: [
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
      { type: 'counter' },
    ],
    backWall: [
      { type: 'counter' },
      { type: 'trash' },
      { type: 'gelato_churner' },
      { type: 'gelato_churner' },
      { type: 'counter' },
      { type: 'extinguisher_stand' },
      { type: 'counter' },
      { type: 'gelato_churner' },
      { type: 'counter' },
      { type: 'trash' },
      { type: 'counter' },
    ],
  },
};

export const MAP_ARCHETYPES = {
  open_pods: () => [
    { x: 4, y: 3, type: 'counter' },
    { x: 6, y: 3, type: 'counter' },
  ],
  breezy_trio: () => [
    { x: 3, y: 3, type: 'counter' },
    { x: 5, y: 3, type: 'chopping_board' },
    { x: 7, y: 3, type: 'counter' },
  ],
  center_bar: () => [
    { x: 3, y: 3, type: 'counter' },
    { x: 4, y: 3, type: 'chopping_board' },
    { x: 5, y: 3, type: 'counter' },
    { x: 6, y: 3, type: 'chopping_board' },
    { x: 7, y: 3, type: 'counter' },
  ],
  twin_columns: () => [
    { x: 3, y: 2, type: 'counter' },
    { x: 3, y: 3, type: 'chopping_board' },
    { x: 3, y: 4, type: 'counter' },
    { x: 7, y: 2, type: 'counter' },
    { x: 7, y: 3, type: 'chopping_board' },
    { x: 7, y: 4, type: 'counter' },
  ],
  diagonal_split: (style) => [
    { x: 2, y: 2, type: 'pillar', style },
    { x: 3, y: 2, type: 'counter' },
    { x: 4, y: 2, type: 'counter' },
    { x: 5, y: 3, type: 'chopping_board' },
    { x: 6, y: 4, type: 'counter' },
    { x: 7, y: 4, type: 'counter' },
    { x: 8, y: 4, type: 'pillar', style },
  ],
  zen_pillars: (style) => [
    { x: 3, y: 2, type: 'pillar', style },
    { x: 7, y: 2, type: 'pillar', style },
    { x: 3, y: 4, type: 'pillar', style },
    { x: 7, y: 4, type: 'pillar', style },
    { x: 5, y: 2, type: 'counter' },
    { x: 5, y: 3, type: 'chopping_board' },
    { x: 5, y: 4, type: 'counter' },
  ],
  u_bar: () => [
    { x: 3, y: 2, type: 'counter' },
    { x: 3, y: 3, type: 'chopping_board' },
    { x: 3, y: 4, type: 'counter' },
    { x: 4, y: 4, type: 'counter' },
    { x: 5, y: 4, type: 'chopping_board' },
    { x: 6, y: 4, type: 'counter' },
    { x: 7, y: 4, type: 'counter' },
    { x: 7, y: 3, type: 'chopping_board' },
    { x: 7, y: 2, type: 'counter' },
  ],
  s_curve: (style) => [
    { x: 2, y: 2, type: 'counter' },
    { x: 3, y: 2, type: 'chopping_board' },
    { x: 4, y: 2, type: 'counter' },
    { x: 5, y: 3, type: 'pillar', style },
    { x: 6, y: 4, type: 'counter' },
    { x: 7, y: 4, type: 'chopping_board' },
    { x: 8, y: 4, type: 'counter' },
  ],
  cross_banquet: (style) => [
    { x: 5, y: 2, type: 'counter' },
    { x: 4, y: 3, type: 'counter' },
    { x: 5, y: 3, type: 'pillar', style },
    { x: 6, y: 3, type: 'counter' },
    { x: 5, y: 4, type: 'counter' },
    { x: 2, y: 3, type: 'chopping_board' },
    { x: 8, y: 3, type: 'chopping_board' },
  ],
  split_express: () => [
    { x: 2, y: 3, type: 'counter' },
    { x: 3, y: 3, type: 'chopping_board' },
    { x: 4, y: 3, type: 'counter' },
    { x: 6, y: 3, type: 'counter' },
    { x: 7, y: 3, type: 'chopping_board' },
    { x: 8, y: 3, type: 'counter' },
  ],
  diamond_plaza: (style) => [
    { x: 2, y: 3, type: 'pillar', style },
    { x: 5, y: 2, type: 'counter' },
    { x: 4, y: 3, type: 'chopping_board' },
    { x: 5, y: 3, type: 'pillar', style },
    { x: 6, y: 3, type: 'chopping_board' },
    { x: 5, y: 4, type: 'counter' },
    { x: 8, y: 3, type: 'pillar', style },
  ],
  master_arena: (style) => [
    { x: 2, y: 2, type: 'pillar', style },
    { x: 8, y: 2, type: 'pillar', style },
    { x: 2, y: 4, type: 'pillar', style },
    { x: 8, y: 4, type: 'pillar', style },
    { x: 4, y: 3, type: 'counter' },
    { x: 5, y: 3, type: 'chopping_board' },
    { x: 6, y: 3, type: 'counter' },
  ],
  horseshoe_north: () => [
    { x: 3, y: 4, type: 'counter' },
    { x: 3, y: 3, type: 'chopping_board' },
    { x: 3, y: 2, type: 'counter' },
    { x: 4, y: 2, type: 'counter' },
    { x: 5, y: 2, type: 'chopping_board' },
    { x: 6, y: 2, type: 'counter' },
    { x: 7, y: 2, type: 'counter' },
    { x: 7, y: 3, type: 'chopping_board' },
    { x: 7, y: 4, type: 'counter' },
  ],
  twin_islands: (style) => [
    { x: 2, y: 2, type: 'counter' },
    { x: 3, y: 2, type: 'chopping_board' },
    { x: 2, y: 4, type: 'counter' },
    { x: 3, y: 4, type: 'counter' },
    { x: 5, y: 3, type: 'pillar', style },
    { x: 7, y: 2, type: 'counter' },
    { x: 8, y: 2, type: 'counter' },
    { x: 7, y: 4, type: 'chopping_board' },
    { x: 8, y: 4, type: 'counter' },
  ],
  pinwheel_plaza: (style) => [
    { x: 4, y: 2, type: 'counter' },
    { x: 5, y: 2, type: 'chopping_board' },
    { x: 2, y: 3, type: 'counter' },
    { x: 3, y: 3, type: 'pillar', style },
    { x: 7, y: 3, type: 'pillar', style },
    { x: 8, y: 3, type: 'counter' },
    { x: 5, y: 4, type: 'chopping_board' },
    { x: 6, y: 4, type: 'counter' },
  ],
  grand_pavilion: (style) => [
    { x: 2, y: 2, type: 'chopping_board' },
    { x: 4, y: 2, type: 'pillar', style },
    { x: 6, y: 2, type: 'pillar', style },
    { x: 8, y: 2, type: 'chopping_board' },
    { x: 3, y: 4, type: 'counter' },
    { x: 4, y: 4, type: 'counter' },
    { x: 5, y: 4, type: 'chopping_board' },
    { x: 6, y: 4, type: 'counter' },
    { x: 7, y: 4, type: 'counter' },
  ],
};

// Each array follows a working edge. The corners stay clear for the curved worktop.
function makeServiceKitchen(spec, rails, extraSpawns = []) {
  const diner = spec.id === 'burger_diner';
  const ingredients = [...spec.leftCrates, ...spec.rightWall].filter(cell => cell?.item);
  const left = rails?.left ?? (diner ? ['bun','grill','raw_patty','grill'] : ['raw_salmon','chopping_board','raw_tuna','chopping_board']);
  const right = rails?.right ?? (diner ? ['raw_fries','fryer','soda_machine','cheese'] : ['raw_rice','rice_cooker','tea_brewer','counter']);
  const front = rails?.front ?? (diner ? ['lettuce','chopping_board','tomato','trash','extinguisher_stand'] :
    ['nori','avocado','cucumber','trash','extinguisher_stand']);
  const width = 8, height = 10;
  const stations = [];
  function place(x, y, kind, extra = {}) {
    const ingredient = ingredients.find(cell => cell.item === kind);
    const contents = ingredient ? { type: 'crate', item: kind, label: ingredient.label } : { type: kind };
    stations.push({ id: 'st_' + x + '_' + y, x, y, ...contents, ...extra });
  }
  let slotIndex = 0;
  for (let x = 0; x < width; x++) {
    if ([1,2,width-3,width-2].includes(x)) place(x, 0, 'serve_window', { slotIndex: slotIndex++ });
    else place(x, 0, 'counter');
    place(x, height-1, front[x-1] || 'counter');
  }
  for (let y = 1; y < height-1; y++) {
    const index = Math.floor((y-1)/2);
    place(0, y, y % 2 ? left[index] : 'counter');
    place(width-1, y, y % 2 ? 'counter' : right[index]);
  }
  const spawns = [[3,4],[4,6],[2,6],[4,2],[1,4],[5,4],[2,2],[3,7],...extraSpawns].map(([x,y]) => ({x,y}));
  return { width, height, stations, spawns };
}

export function buildKitchenLayout(restaurantId, isVersus = false, layoutOptions = null) {
  if (!Object.hasOwn(KITCHEN_SPECS,restaurantId)) throw new Error(`Unknown kitchen: ${restaurantId}`);
  const spec = KITCHEN_SPECS[restaurantId];
  layoutOptions ??= spec.defaultLayout;
  if (layoutOptions?.measuredMap) {
    if (isVersus) throw new Error('Measured Showdown stages use one shared kitchen, not a mirrored layout');
    return buildMeasuredShowdownLayout(layoutOptions);
  }
  const single = layoutOptions?.compactService ? makeServiceKitchen(spec, layoutOptions.rails,layoutOptions.extraSpawns) : makeBaseKitchen(spec, layoutOptions);
  const slots = single.stations.filter(s => s.type === 'serve_window').map(({ slotIndex, x, y }) => ({ slotIndex, x, y }));

  if (!isVersus) {
    return {
      width: single.width,
      height: single.height,
      isVersus: false,
      stations: single.stations.map((s) => ({ ...s, team: 'coop' })),
      spawns: { coop: single.spawns },
      servingSlots: { coop: slots },
    };
  }

  // Versus mode: Team Red (left, x=0..10), Divider (x=11), Team Blue (right, x=12..22)
  const shift = single.width + PVP_GAP;
  const stations = [];
  for (const s of single.stations) {
    stations.push({ ...s, id: `red_${s.x}_${s.y}`, team: 'red' });
  }
  // Divider barrier tiles at x = 11, y = 0..6
  for (let y = 0; y < single.height; y++) {
    stations.push({
      id: `divider_${single.width}_${y}`,
      x: single.width,
      y,
      type: 'divider',
      team: 'neutral',
    });
  }
  for (const s of single.stations) {
    stations.push({
      ...s,
      id: `blue_${s.x + shift}_${s.y}`,
      x: s.x + shift,
      team: 'blue',
    });
  }

  return {
    width: single.width * 2 + PVP_GAP,
    height: single.height,
    isVersus: true,
    stations,
    spawns: {
      red: single.spawns.map((p) => ({ x: p.x, y: p.y })),
      blue: single.spawns.map((p) => ({ x: p.x + shift, y: p.y })),
    },
    servingSlots: {
      red: slots,
      blue: slots.map(s => ({ ...s, x: s.x + shift })),
    },
  };
}
