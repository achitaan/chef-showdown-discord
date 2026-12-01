// 20-Level Culinary Campaign across 5 themed Restaurant Worlds!
// Each world features 4 handcrafted kitchen maps with unique obstacle geometries,
// progressive menus, distinct floor tints, pacing rules, and 3-star score goals (60★ total).

export const MAX_CAMPAIGN_STARS = 60;

export const WORLDS = [
  {
    id: 'burger_diner',
    index: 1,
    name: 'Burger Diner',
    shortName: 'Burgers',
    tagline: 'Retro 50s Grill & Fries',
    accent: '#e6493a',
    icon: 'classic_burger',
  },
  {
    id: 'sushi_bar',
    index: 2,
    name: 'Sushi Bar',
    shortName: 'Sushi',
    tagline: 'Izakaya Knife Mastery',
    accent: '#e05a47',
    icon: 'salmon_nigiri',
  },
  {
    id: 'waffle_bistro',
    index: 3,
    name: 'Waffle Bistro',
    shortName: 'Waffles',
    tagline: 'Sunny Brunch Patisserie',
    accent: '#d97b29',
    icon: 'berry_waffle',
  },
  {
    id: 'taco_cantina',
    index: 4,
    name: 'Taco Cantina',
    shortName: 'Tacos',
    tagline: 'Sizzling Fiesta Street Grill',
    accent: '#1b9aaa',
    icon: 'supreme_taco',
  },
  {
    id: 'pizzeria',
    index: 5,
    name: 'Brick Oven Pizzeria',
    shortName: 'Pizza',
    tagline: 'Wood-Fired Italian Hearth',
    accent: '#c93c2b',
    icon: 'pepperoni_pizza',
  },
];

export const LEVELS = [
  // === WORLD 1: BURGER DINER (Levels 1–4) ===
  {
    id: 'lv1_diner_opening',
    number: 1,
    worldIndex: 1,
    restaurantId: 'burger_diner',
    name: 'Diner Opening',
    mapTag: 'Open Floor',
    description: 'Spacious twin-pod floor to master classic burgers, crispy fries, and fizzy soda.',
    menuItems: ['classic_burger', 'crispy_fries', 'soda'],
    starThresholds: [350, 650, 950],
    spawnPace: 1.18,
    vipChance: 0.05,
    rushHourAt: 30,
    floorTint: { floorA: '#f9f1e4', floorB: '#ebd9be' },
    layout: {
      interiorStations: [
        { x: 4, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv2_rush_counter',
    number: 2,
    worldIndex: 1,
    restaurantId: 'burger_diner',
    name: 'Rush Hour Counter',
    mapTag: 'Center Island',
    description: 'Classic 5-tile retro diner island as cheeseburgers join the lunch rush.',
    menuItems: ['classic_burger', 'cheeseburger', 'crispy_fries', 'soda'],
    starThresholds: [420, 760, 1120],
    spawnPace: 1.08,
    vipChance: 0.10,
    rushHourAt: 35,
    floorTint: { floorA: '#f7efe2', floorB: '#e8d7be' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv3_double_decker',
    number: 3,
    worldIndex: 1,
    restaurantId: 'burger_diner',
    name: 'Double-Decker Alley',
    mapTag: 'Twin Columns',
    description: 'Twin vertical prep bars with center chopping boards as veggie burgers arrive.',
    menuItems: ['classic_burger', 'cheeseburger', 'veggie_burger', 'crispy_fries', 'soda'],
    starThresholds: [480, 860, 1250],
    spawnPace: 1.00,
    vipChance: 0.14,
    rushHourAt: 40,
    floorTint: { floorA: '#f5e8d7', floorB: '#e3c7ab' },
    layout: {
      interiorStations: [
        { x: 3, y: 2, type: 'counter' },
        { x: 3, y: 3, type: 'chopping_board' },
        { x: 3, y: 4, type: 'counter' },
        { x: 7, y: 2, type: 'counter' },
        { x: 7, y: 3, type: 'chopping_board' },
        { x: 7, y: 4, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv4_highway_drivethru',
    number: 4,
    worldIndex: 1,
    restaurantId: 'burger_diner',
    name: 'Highway Drive-Thru',
    mapTag: 'Diagonal Split',
    description: 'High-speed diagonal chicane with a 3rd grill and full Deluxe Burger menu.',
    menuItems: ['classic_burger', 'cheeseburger', 'veggie_burger', 'deluxe_burger', 'crispy_fries', 'soda'],
    starThresholds: [550, 960, 1400],
    spawnPace: 0.92,
    vipChance: 0.20,
    rushHourAt: 45,
    floorTint: { floorA: '#f2e4d0', floorB: '#deb896' },
    layout: {
      interiorStations: [
        { x: 2, y: 2, type: 'pillar', style: 'diner' },
        { x: 3, y: 2, type: 'counter' },
        { x: 4, y: 2, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 6, y: 4, type: 'counter' },
        { x: 7, y: 4, type: 'counter' },
        { x: 8, y: 4, type: 'pillar', style: 'diner' },
      ],
      backWallOverrides: {
        4: { type: 'grill' },
      },
    },
  },

  // === WORLD 2: SUSHI BAR (Levels 5–8) ===
  {
    id: 'lv5_bamboo_counter',
    number: 5,
    worldIndex: 2,
    restaurantId: 'sushi_bar',
    name: 'Bamboo Counter',
    mapTag: 'Open Izakaya',
    description: 'Airy izakaya prep pods for fresh salmon nigiri, tuna nigiri, and hot matcha tea.',
    menuItems: ['salmon_nigiri', 'tuna_nigiri', 'matcha_tea'],
    starThresholds: [380, 700, 1050],
    spawnPace: 1.12,
    vipChance: 0.08,
    rushHourAt: 35,
    floorTint: { floorA: '#f0e2ca', floorB: '#e2cea9' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv6_izakaya_island',
    number: 6,
    worldIndex: 2,
    restaurantId: 'sushi_bar',
    name: 'Izakaya Island',
    mapTag: 'Chop Island',
    description: 'Central dual-board sushi bar built for crisp Kappa Maki rolls alongside nigiri.',
    menuItems: ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'matcha_tea'],
    starThresholds: [450, 820, 1200],
    spawnPace: 1.04,
    vipChance: 0.12,
    rushHourAt: 40,
    floorTint: { floorA: '#ecdcc3', floorB: '#dfcaa8' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 4, y: 3, type: 'chopping_board' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'chopping_board' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv7_koi_courtyard',
    number: 7,
    worldIndex: 2,
    restaurantId: 'sushi_bar',
    name: 'Koi Courtyard',
    mapTag: 'Zen Pillars',
    description: 'Four glowing zen lantern pillars surround a vertical bar for fresh Avocado Maki.',
    menuItems: ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'california_roll', 'matcha_tea'],
    starThresholds: [520, 920, 1340],
    spawnPace: 0.96,
    vipChance: 0.16,
    rushHourAt: 45,
    floorTint: { floorA: '#e5e9dc', floorB: '#d1dbc2' },
    layout: {
      interiorStations: [
        { x: 3, y: 2, type: 'pillar', style: 'bamboo' },
        { x: 7, y: 2, type: 'pillar', style: 'bamboo' },
        { x: 3, y: 4, type: 'pillar', style: 'bamboo' },
        { x: 7, y: 4, type: 'pillar', style: 'bamboo' },
        { x: 5, y: 2, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 5, y: 4, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv8_omakase_grand',
    number: 8,
    worldIndex: 2,
    restaurantId: 'sushi_bar',
    name: 'Omakase Grand Bar',
    mapTag: 'U-Bar Master',
    description: 'U-shaped master sushi bar with 3 chopping stations, 3 rice cookers, and Dragon Rolls.',
    menuItems: ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'california_roll', 'dragon_roll', 'matcha_tea'],
    starThresholds: [600, 1040, 1500],
    spawnPace: 0.90,
    vipChance: 0.22,
    rushHourAt: 50,
    floorTint: { floorA: '#e8d7bd', floorB: '#d6be9c' },
    layout: {
      interiorStations: [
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
      backWallOverrides: {
        4: { type: 'rice_cooker' },
      },
    },
  },

  // === WORLD 3: WAFFLE BISTRO (Levels 9–12) ===
  {
    id: 'lv9_morning_sun',
    number: 9,
    worldIndex: 3,
    restaurantId: 'waffle_bistro',
    name: 'Morning Sun Cafe',
    mapTag: 'Sunny Floor',
    description: 'Compact morning bistro counter serving golden maple waffles, fruit cups, and lattes.',
    menuItems: ['maple_waffle', 'fruit_cup', 'caramel_latte'],
    starThresholds: [400, 740, 1100],
    spawnPace: 1.10,
    vipChance: 0.10,
    rushHourAt: 35,
    floorTint: { floorA: '#f7f5ee', floorB: '#e1f2eb' },
    layout: {
      interiorStations: [
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv10_berry_brunch',
    number: 10,
    worldIndex: 3,
    restaurantId: 'waffle_bistro',
    name: 'Berry Brunch Island',
    mapTag: 'Marble Island',
    description: 'Central marble island with built-in fruit slicing for Berry Cream Waffles.',
    menuItems: ['maple_waffle', 'berry_waffle', 'fruit_cup', 'caramel_latte'],
    starThresholds: [480, 860, 1260],
    spawnPace: 1.02,
    vipChance: 0.14,
    rushHourAt: 40,
    floorTint: { floorA: '#f5f2ea', floorB: '#dcefe8' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 6, y: 3, type: 'counter' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv11_patisserie_maze',
    number: 11,
    worldIndex: 3,
    restaurantId: 'waffle_bistro',
    name: 'Patisserie Maze',
    mapTag: 'S-Curve Bars',
    description: 'Staggered S-curve patisserie counters around a marble pillar as Choco-Banana joins.',
    menuItems: ['maple_waffle', 'berry_waffle', 'choco_banana_waffle', 'fruit_cup', 'caramel_latte'],
    starThresholds: [540, 960, 1400],
    spawnPace: 0.95,
    vipChance: 0.18,
    rushHourAt: 45,
    floorTint: { floorA: '#f6eff5', floorB: '#e5d8e8' },
    layout: {
      interiorStations: [
        { x: 2, y: 2, type: 'counter' },
        { x: 3, y: 2, type: 'chopping_board' },
        { x: 4, y: 2, type: 'counter' },
        { x: 5, y: 3, type: 'pillar', style: 'marble' },
        { x: 6, y: 4, type: 'counter' },
        { x: 7, y: 4, type: 'chopping_board' },
        { x: 8, y: 4, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv12_royal_tea',
    number: 12,
    worldIndex: 3,
    restaurantId: 'waffle_bistro',
    name: 'Royal Tea Party',
    mapTag: 'Cross Banquet',
    description: 'Symmetrical cross-hall banquet table with 4 waffle irons and Royal Sundae Waffles.',
    menuItems: ['maple_waffle', 'berry_waffle', 'choco_banana_waffle', 'royal_waffle', 'fruit_cup', 'caramel_latte'],
    starThresholds: [620, 1080, 1560],
    spawnPace: 0.88,
    vipChance: 0.24,
    rushHourAt: 50,
    floorTint: { floorA: '#f4f0e4', floorB: '#d9ebe3' },
    layout: {
      interiorStations: [
        { x: 5, y: 2, type: 'counter' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'pillar', style: 'marble' },
        { x: 6, y: 3, type: 'counter' },
        { x: 5, y: 4, type: 'counter' },
        { x: 2, y: 3, type: 'chopping_board' },
        { x: 8, y: 3, type: 'chopping_board' },
      ],
      backWallOverrides: {
        8: { type: 'waffle_iron' },
      },
    },
  },

  // === WORLD 4: TACO CANTINA (Levels 13–16) ===
  {
    id: 'lv13_street_cart',
    number: 13,
    worldIndex: 4,
    restaurantId: 'taco_cantina',
    name: 'Street Food Cart',
    mapTag: 'Open Cart',
    description: 'Breezy street cantina layout grilling carnitas tacos, crispy chips, and lime agua fresca.',
    menuItems: ['street_taco', 'crispy_chips', 'agua_fresca'],
    starThresholds: [420, 760, 1140],
    spawnPace: 1.08,
    vipChance: 0.10,
    rushHourAt: 38,
    floorTint: { floorA: '#faefd9', floorB: '#f2dbb8' },
    layout: {
      interiorStations: [
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 6, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv14_plaza_fiesta',
    number: 14,
    worldIndex: 4,
    restaurantId: 'taco_cantina',
    name: 'Plaza Fiesta',
    mapTag: 'Cantina Bar',
    description: 'Central fiesta assembly bar with dual chopping boards for Cheesy Tacos and Chips & Guac.',
    menuItems: ['street_taco', 'cheesy_taco', 'crispy_chips', 'guac_chips', 'agua_fresca'],
    starThresholds: [500, 900, 1320],
    spawnPace: 1.00,
    vipChance: 0.15,
    rushHourAt: 42,
    floorTint: { floorA: '#f8ecd6', floorB: '#efd4b0' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 4, y: 3, type: 'chopping_board' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'chopping_board' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv15_salsa_express',
    number: 15,
    worldIndex: 4,
    restaurantId: 'taco_cantina',
    name: 'Salsa Express',
    mapTag: 'Split Express',
    description: 'Dual split pass counters with a center express shortcut lane for fiery Fiesta Tacos.',
    menuItems: ['street_taco', 'cheesy_taco', 'fiesta_taco', 'guac_chips', 'crispy_chips', 'agua_fresca'],
    starThresholds: [560, 1000, 1460],
    spawnPace: 0.94,
    vipChance: 0.20,
    rushHourAt: 48,
    floorTint: { floorA: '#f7e5cf', floorB: '#e8c49e' },
    layout: {
      interiorStations: [
        { x: 2, y: 3, type: 'counter' },
        { x: 3, y: 3, type: 'chopping_board' },
        { x: 4, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
        { x: 7, y: 3, type: 'chopping_board' },
        { x: 8, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv16_midnight_mercado',
    number: 16,
    worldIndex: 4,
    restaurantId: 'taco_cantina',
    name: 'Midnight Mercado',
    mapTag: 'Diamond Plaza',
    description: 'Terracotta cactus pillars form a festive diamond plaza with 3 grills and Supreme Tacos.',
    menuItems: ['street_taco', 'cheesy_taco', 'fiesta_taco', 'supreme_taco', 'guac_chips', 'agua_fresca'],
    starThresholds: [640, 1120, 1620],
    spawnPace: 0.88,
    vipChance: 0.25,
    rushHourAt: 52,
    floorTint: { floorA: '#f2dfcc', floorB: '#e0bc9a' },
    layout: {
      interiorStations: [
        { x: 5, y: 2, type: 'pillar', style: 'terracotta' },
        { x: 3, y: 3, type: 'pillar', style: 'terracotta' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 6, y: 3, type: 'counter' },
        { x: 7, y: 3, type: 'pillar', style: 'terracotta' },
        { x: 5, y: 4, type: 'pillar', style: 'terracotta' },
      ],
      backWallOverrides: {
        4: { type: 'grill' },
      },
    },
  },

  // === WORLD 5: BRICK OVEN PIZZERIA (Levels 17–20) ===
  {
    id: 'lv17_corner_slice',
    number: 17,
    worldIndex: 5,
    restaurantId: 'pizzeria',
    name: 'Corner Slice Shop',
    mapTag: 'Open Hearth',
    description: 'Open dough-tossing floor for cheesy garlic bread, Margherita pizza, and Italian soda.',
    menuItems: ['garlic_bread', 'margherita_pizza', 'italian_soda'],
    starThresholds: [450, 820, 1220],
    spawnPace: 1.04,
    vipChance: 0.12,
    rushHourAt: 40,
    floorTint: { floorA: '#f6ecde', floorB: '#e6d2ba' },
    layout: {
      interiorStations: [
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv18_trattoria_hearth',
    number: 18,
    worldIndex: 5,
    restaurantId: 'pizzeria',
    name: 'Trattoria Hearth',
    mapTag: 'Dough Island',
    description: 'Full 5-tile dough assembly island as wood-fired Pepperoni Pizzas heat up orders.',
    menuItems: ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'italian_soda'],
    starThresholds: [540, 960, 1400],
    spawnPace: 0.96,
    vipChance: 0.18,
    rushHourAt: 45,
    floorTint: { floorA: '#f4e8d8', floorB: '#e3ccb2' },
    layout: {
      interiorStations: [
        { x: 3, y: 3, type: 'counter' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'counter' },
        { x: 6, y: 3, type: 'counter' },
        { x: 7, y: 3, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv19_nonnas_kitchen',
    number: 19,
    worldIndex: 5,
    restaurantId: 'pizzeria',
    name: "Nonna's Kitchen",
    mapTag: 'Twin Benches',
    description: 'Twin vertical prep benches with extra chopping stations for Garden Veggie Pizzas.',
    menuItems: ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'veggie_pizza', 'italian_soda'],
    starThresholds: [620, 1100, 1580],
    spawnPace: 0.90,
    vipChance: 0.24,
    rushHourAt: 50,
    floorTint: { floorA: '#f2e3cf', floorB: '#dec1a3' },
    layout: {
      interiorStations: [
        { x: 3, y: 2, type: 'counter' },
        { x: 3, y: 3, type: 'chopping_board' },
        { x: 3, y: 4, type: 'counter' },
        { x: 5, y: 3, type: 'counter' },
        { x: 7, y: 2, type: 'counter' },
        { x: 7, y: 3, type: 'chopping_board' },
        { x: 7, y: 4, type: 'counter' },
      ],
    },
  },
  {
    id: 'lv20_grand_finale',
    number: 20,
    worldIndex: 5,
    restaurantId: 'pizzeria',
    name: 'Grand Chef Finale',
    mapTag: 'Master Arena',
    description: 'Four stone columns frame the ultimate 4-oven championship kitchen with Supreme Pizzas.',
    menuItems: ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'veggie_pizza', 'supreme_pizza', 'italian_soda'],
    starThresholds: [720, 1250, 1800],
    spawnPace: 0.84,
    vipChance: 0.30,
    rushHourAt: 55,
    floorTint: { floorA: '#f5e4cd', floorB: '#ddb991' },
    layout: {
      interiorStations: [
        { x: 2, y: 2, type: 'pillar', style: 'stone' },
        { x: 8, y: 2, type: 'pillar', style: 'stone' },
        { x: 2, y: 4, type: 'pillar', style: 'stone' },
        { x: 8, y: 4, type: 'pillar', style: 'stone' },
        { x: 4, y: 3, type: 'counter' },
        { x: 5, y: 3, type: 'chopping_board' },
        { x: 6, y: 3, type: 'counter' },
      ],
      backWallOverrides: {
        8: { type: 'pizza_oven' },
      },
    },
  },
];

export function getLevelById(levelId) {
  if (!levelId) return LEVELS[0] || null;
  if (typeof levelId === 'number') {
    return LEVELS.find((l) => l.number === levelId) || LEVELS[0] || null;
  }
  return LEVELS.find((l) => l.id === levelId) || LEVELS[0] || null;
}

export function getLevelByNumber(num) {
  return LEVELS.find((l) => l.number === num) || LEVELS[0] || null;
}

export function getDefaultLevelForRestaurant(restaurantId) {
  return LEVELS.find((l) => l.restaurantId === restaurantId) || LEVELS[0] || null;
}

export function getLevelsByWorld(restaurantId) {
  if (!restaurantId || restaurantId === 'all') return LEVELS;
  return LEVELS.filter((l) => l.restaurantId === restaurantId);
}

export function getNextLevel(levelId) {
  const cur = getLevelById(levelId);
  if (!cur) return null;
  return LEVELS.find((l) => l.number === cur.number + 1) || null;
}

export function computeStarsForLevel(score, level) {
  const thresholds = level?.starThresholds || [450, 850, 1300];
  let stars = 0;
  for (const t of thresholds) {
    if (score >= t) stars += 1;
  }
  return stars;
}
