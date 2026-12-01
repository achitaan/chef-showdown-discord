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

  // === INTERIOR FLOOR STATIONS (custom per-level map or default center prep island) ===
  if (layoutOptions && Array.isArray(layoutOptions.interiorStations)) {
    for (const cell of layoutOptions.interiorStations) {
      const { x, y, type, ...extra } = cell;
      add(x, y, type, extra);
    }
  } else {
    spec.centerIsland.forEach((cell, idx) => {
      add(3 + idx, 3, cell.type, cell.extra || {});
    });
  }

  // === BACK WALL (y = 6, x = 0..10): Hot appliances, trash & fire extinguisher ===
  const overrides = layoutOptions?.backWallOverrides || {};
  spec.backWall.forEach((cell, x) => {
    const chosen = overrides[x] || cell;
    add(x, 6, chosen.type, chosen.extra || {});
  });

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

const KITCHEN_SPECS = {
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
};

export function buildKitchenLayout(restaurantId, isVersus = false, layoutOptions = null) {
  const spec = KITCHEN_SPECS[restaurantId] || KITCHEN_SPECS.burger_diner;
  const single = makeBaseKitchen(spec, layoutOptions);

  if (!isVersus) {
    return {
      width: SINGLE_WIDTH,
      height: SINGLE_HEIGHT,
      isVersus: false,
      stations: single.stations.map((s) => ({ ...s, team: 'coop' })),
      spawns: { coop: single.spawns },
      servingSlots: {
        coop: [
          { slotIndex: 0, x: 2, y: 0 },
          { slotIndex: 1, x: 4, y: 0 },
          { slotIndex: 2, x: 6, y: 0 },
          { slotIndex: 3, x: 8, y: 0 },
        ],
      },
    };
  }

  // Versus mode: Team Red (left, x=0..10), Divider (x=11), Team Blue (right, x=12..22)
  const shift = SINGLE_WIDTH + PVP_GAP;
  const stations = [];
  for (const s of single.stations) {
    stations.push({ ...s, id: `red_${s.x}_${s.y}`, team: 'red' });
  }
  // Divider barrier tiles at x = 11, y = 0..6
  for (let y = 0; y < SINGLE_HEIGHT; y++) {
    stations.push({
      id: `divider_${SINGLE_WIDTH}_${y}`,
      x: SINGLE_WIDTH,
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
    width: PVP_WIDTH,
    height: SINGLE_HEIGHT,
    isVersus: true,
    stations,
    spawns: {
      red: single.spawns.map((p) => ({ x: p.x, y: p.y })),
      blue: single.spawns.map((p) => ({ x: p.x + shift, y: p.y })),
    },
    servingSlots: {
      red: [
        { slotIndex: 0, x: 2, y: 0 },
        { slotIndex: 1, x: 4, y: 0 },
        { slotIndex: 2, x: 6, y: 0 },
        { slotIndex: 3, x: 8, y: 0 },
      ],
      blue: [
        { slotIndex: 0, x: 2 + shift, y: 0 },
        { slotIndex: 1, x: 4 + shift, y: 0 },
        { slotIndex: 2, x: 6 + shift, y: 0 },
        { slotIndex: 3, x: 8 + shift, y: 0 },
      ],
    },
  };
}
