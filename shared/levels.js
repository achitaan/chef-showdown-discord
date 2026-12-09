// Chef Showdown campaign across 10 culinary worlds.
// - World Tour (Lv 1–40): 4 handcrafted starter-to-finale maps per world across all 10 cuisines
// - Pro Circuit (Lv 41–80): 40 elevated kitchen challenges with Discord Chef Showdown shift modifiers
// - Master Gauntlet (Lv 81–120): 40 championship arenas culminating in Lv 120 Grand Discord Showdown
// Festival shifts follow the Master Gauntlet and also award three stars.

import { MAP_ARCHETYPES } from './kitchens.js';
import { ITEMS } from './recipes.js';

export const LEVEL_TIERS = {
  tour:   { id: 'tour',   name: 'World Tour',      range: 'Lv 1–40',   badge: 'TOUR',   accent: '#27ae60' },
  pro:    { id: 'pro',    name: 'Pro Circuit',     range: 'Lv 41–80',  badge: 'PRO',    accent: '#f39c12' },
  master: { id: 'master', name: 'Master Gauntlet', range: 'Lv 81–120', badge: 'MASTER', accent: '#e6493a' },
  festival: { id: 'festival', name: 'Festival Shifts', range: 'Lv 121–122', badge: 'FESTIVAL', accent: '#996185' },
};

export const LEVEL_MODIFIERS = {
  standard: {
    id: 'standard',
    name: 'Classic Shift',
    badge: 'CLASSIC',
    icon: '🍽️',
    color: '#5c6b7a',
    desc: 'Balanced Discord Chef Showdown kitchen shift.',
    tipMult: 1.0,
    speedMult: 1.0,
    cookMult: 1.0,
    patienceMult: 1.0,
    vipBonus: 0,
    feverAt: 5,
  },
  turbo_service: {
    id: 'turbo_service',
    name: 'Turbo Service',
    badge: '⚡ TURBO',
    icon: '⚡',
    color: '#f39c12',
    desc: '+18% chef sprint & +15% faster appliances!',
    tipMult: 1.08,
    speedMult: 1.18,
    cookMult: 1.15,
    patienceMult: 0.94,
    vipBonus: 0,
    feverAt: 5,
  },
  vip_gala: {
    id: 'vip_gala',
    name: 'VIP Gala',
    badge: '👑 VIP GALA',
    icon: '👑',
    color: '#8e44ad',
    desc: 'Golden VIP diners flood the counter with huge cash tips!',
    tipMult: 1.25,
    speedMult: 1.02,
    cookMult: 1.04,
    patienceMult: 0.96,
    vipBonus: 0.16,
    feverAt: 5,
  },
  early_rush: {
    id: 'early_rush',
    name: 'Dinner Rush',
    badge: '🔥 RUSH',
    icon: '🔥',
    color: '#e6493a',
    desc: 'Double-Tip Rush Hour hits early — chain combos fast!',
    tipMult: 1.15,
    speedMult: 1.06,
    cookMult: 1.08,
    patienceMult: 0.95,
    vipBonus: 0.05,
    feverAt: 5,
  },
  big_tippers: {
    id: 'big_tippers',
    name: 'Big Tippers',
    badge: '💰 BIG TIPS',
    icon: '💰',
    color: '#27ae60',
    desc: '+35% Speed Tips on every happy customer served!',
    tipMult: 1.35,
    speedMult: 1.0,
    cookMult: 1.0,
    patienceMult: 1.04,
    vipBonus: 0.04,
    feverAt: 5,
  },
  express_combo: {
    id: 'express_combo',
    name: 'Fever Express',
    badge: '🎯 FEVER x4',
    icon: '🎯',
    color: '#2d8cf0',
    desc: 'Showtime Fever triggers at just 4x streak + turbo prep!',
    tipMult: 1.18,
    speedMult: 1.10,
    cookMult: 1.10,
    patienceMult: 0.96,
    vipBonus: 0.02,
    feverAt: 4,
  },
  double_heat: {
    id: 'double_heat',
    name: 'Double Heat',
    badge: '🌶️ HOT LINE',
    icon: '🌶️',
    color: '#d84315',
    desc: '+25% faster cooking appliances for non-stop ticket flow!',
    tipMult: 1.20,
    speedMult: 1.08,
    cookMult: 1.25,
    patienceMult: 0.92,
    vipBonus: 0.08,
    feverAt: 5,
  },
  showdown_crown: {
    id: 'showdown_crown',
    name: 'Showdown Crown',
    badge: '🏆 CROWN',
    icon: '🏆',
    color: '#d4900a',
    desc: 'Championship shift: +25% Tips, VIP guests, 4x Fever & +12% speed!',
    tipMult: 1.25,
    speedMult: 1.12,
    cookMult: 1.18,
    patienceMult: 0.93,
    vipBonus: 0.14,
    feverAt: 4,
  },
};

export const WORLDS = [
  {
    id: 'burger_diner',
    index: 1,
    name: 'Burger Diner',
    shortName: 'Burgers',
    tagline: 'Retro 50s Grill & Fries',
    accent: '#e6493a',
    icon: 'classic_burger',
    pillarStyle: 'diner',
    extraAppliance: { slot: 4, type: 'grill' },
  },
  {
    id: 'sushi_bar',
    index: 2,
    name: 'Sushi Bar',
    shortName: 'Sushi',
    tagline: 'Izakaya Knife Mastery',
    accent: '#e05a47',
    icon: 'salmon_nigiri',
    pillarStyle: 'bamboo',
    extraAppliance: { slot: 4, type: 'rice_cooker' },
  },
  {
    id: 'waffle_bistro',
    index: 3,
    name: 'Waffle Bistro',
    shortName: 'Waffles',
    tagline: 'Sunny Brunch Patisserie',
    accent: '#d97b29',
    icon: 'berry_waffle',
    pillarStyle: 'marble',
    extraAppliance: { slot: 8, type: 'waffle_iron' },
  },
  {
    id: 'taco_cantina',
    index: 4,
    name: 'Taco Cantina',
    shortName: 'Tacos',
    tagline: 'Sizzling Fiesta Street Grill',
    accent: '#1b9aaa',
    icon: 'supreme_taco',
    pillarStyle: 'terracotta',
    extraAppliance: { slot: 4, type: 'grill' },
  },
  {
    id: 'pizzeria',
    index: 5,
    name: 'Brick Oven Pizzeria',
    shortName: 'Pizza',
    tagline: 'Wood-Fired Italian Hearth',
    accent: '#c93c2b',
    icon: 'pepperoni_pizza',
    pillarStyle: 'stone',
    extraAppliance: { slot: 8, type: 'pizza_oven' },
  },
  {
    id: 'ramen_house',
    index: 6,
    name: 'Ramen House',
    shortName: 'Ramen',
    tagline: 'Steaming Broth & Gyoza',
    accent: '#d84315',
    icon: 'tonkotsu_deluxe',
    pillarStyle: 'lantern',
    extraAppliance: { slot: 4, type: 'soup_pot' },
  },
  {
    id: 'donut_bakery',
    index: 7,
    name: 'Donut Bakery',
    shortName: 'Bakery',
    tagline: 'Glazed Rings & Boba Bar',
    accent: '#e85d9e',
    icon: 'party_sprinkle_donut',
    pillarStyle: 'pastel',
    extraAppliance: { slot: 4, type: 'fryer' },
  },
  {
    id: 'bbq_smokehouse',
    index: 8,
    name: 'BBQ Smokehouse',
    shortName: 'BBQ',
    tagline: 'Hickory Pit & Rib Shack',
    accent: '#9c2b17',
    icon: 'pitmaster_platter',
    pillarStyle: 'barrel',
    extraAppliance: { slot: 4, type: 'smoker_grill' },
  },
  {
    id: 'dim_sum',
    index: 9,
    name: 'Dim Sum Teahouse',
    shortName: 'Dim Sum',
    tagline: 'Bamboo Steamers & Bao',
    accent: '#c62828',
    icon: 'imperial_dim_sum',
    pillarStyle: 'lantern',
    extraAppliance: { slot: 4, type: 'bamboo_steamer' },
  },
  {
    id: 'gelato_parlor',
    index: 10,
    name: 'Gelato Parlor',
    shortName: 'Gelato',
    tagline: 'Swirled Cones & Sundaes',
    accent: '#00acc1',
    icon: 'grand_banana_split',
    pillarStyle: 'gelato',
    extraAppliance: { slot: 8, type: 'gelato_churner' },
  },
];

const WORLD_BY_ID = Object.fromEntries(WORLDS.map((w) => [w.id, w]));

const ARCHETYPE_TAGS = {
  open_pods: 'Open Pods',
  breezy_trio: 'Breezy Trio',
  center_bar: 'Center Bar',
  twin_columns: 'Twin Columns',
  diagonal_split: 'Diagonal Split',
  zen_pillars: 'Zen Pillars',
  u_bar: 'U-Bar Master',
  s_curve: 'S-Curve Pass',
  cross_banquet: 'Cross Banquet',
  split_express: 'Split Express',
  diamond_plaza: 'Diamond Plaza',
  master_arena: 'Master Arena',
  horseshoe_north: 'Horseshoe Bar',
  twin_islands: 'Twin Islands',
  pinwheel_plaza: 'Pinwheel Plaza',
  grand_pavilion: 'Grand Pavilion',
};

// === ORIGINAL 20 HANDCRAFTED LEVELS (World Tour: Worlds 1–5, preserved 100%) ===
const ORIGINAL_LEVELS = [
  // === WORLD 1: BURGER DINER (Levels 1–4) ===
  {
    id: 'lv1_diner_opening',
    number: 1,
    worldIndex: 1,
    tier: 'tour',
    modifier: 'standard',
    restaurantId: 'burger_diner',
    name: 'Diner Opening',
    mapTag: 'Open Floor',
    description: 'Work the grill and fry line across an open aisle, then pass burgers, fries, and soda to waiting guests.',
    menuItems: ['classic_burger', 'crispy_fries', 'soda'],
    starThresholds: [350, 650, 950],
    spawnPace: 1.18,
    vipChance: 0.05,
    rushHourAt: 30,
    floorTint: { floorA: '#f9f1e4', floorB: '#ebd9be' },
    layout: {
      compactService: true,
    },
  },
  {
    id: 'lv2_rush_counter',
    number: 2,
    worldIndex: 1,
    tier: 'tour',
    modifier: 'standard',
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
    tier: 'tour',
    modifier: 'big_tippers',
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
    tier: 'tour',
    modifier: 'turbo_service',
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
    tier: 'tour',
    modifier: 'standard',
    restaurantId: 'sushi_bar',
    name: 'Bamboo Counter',
    mapTag: 'Open Izakaya',
    description: 'Slice fish across from the rice cooker and serve fresh nigiri and matcha at the bamboo counter.',
    menuItems: ['salmon_nigiri', 'tuna_nigiri', 'matcha_tea'],
    starThresholds: [380, 700, 1050],
    spawnPace: 1.12,
    vipChance: 0.08,
    rushHourAt: 35,
    floorTint: { floorA: '#f0e2ca', floorB: '#e2cea9' },
    layout: {
      compactService: true,
    },
  },
  {
    id: 'lv6_izakaya_island',
    number: 6,
    worldIndex: 2,
    tier: 'tour',
    modifier: 'standard',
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
    tier: 'tour',
    modifier: 'express_combo',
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
    tier: 'tour',
    modifier: 'vip_gala',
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
    tier: 'tour',
    modifier: 'standard',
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
    tier: 'tour',
    modifier: 'big_tippers',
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
    tier: 'tour',
    modifier: 'turbo_service',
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
    tier: 'tour',
    modifier: 'vip_gala',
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
    tier: 'tour',
    modifier: 'standard',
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
    tier: 'tour',
    modifier: 'big_tippers',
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
    tier: 'tour',
    modifier: 'double_heat',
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
    tier: 'tour',
    modifier: 'early_rush',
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
        { x: 2, y: 3, type: 'pillar', style: 'terracotta' },
        { x: 5, y: 2, type: 'counter' },
        { x: 4, y: 3, type: 'chopping_board' },
        { x: 5, y: 3, type: 'pillar', style: 'terracotta' },
        { x: 6, y: 3, type: 'chopping_board' },
        { x: 5, y: 4, type: 'counter' },
        { x: 8, y: 3, type: 'pillar', style: 'terracotta' },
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
    tier: 'tour',
    modifier: 'standard',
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
    tier: 'tour',
    modifier: 'big_tippers',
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
    tier: 'tour',
    modifier: 'express_combo',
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
    tier: 'tour',
    modifier: 'showdown_crown',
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

// Progressive culinary menus per world across 4 depth stages (stage 0..3)
const WORLD_MENU_STAGES = {
  burger_diner: [
    ['classic_burger', 'cheeseburger', 'crispy_fries', 'soda'],
    ['classic_burger', 'cheeseburger', 'veggie_burger', 'crispy_fries', 'soda'],
    ['cheeseburger', 'veggie_burger', 'deluxe_burger', 'crispy_fries', 'soda'],
    ['classic_burger', 'cheeseburger', 'veggie_burger', 'deluxe_burger', 'crispy_fries', 'soda'],
  ],
  sushi_bar: [
    ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'matcha_tea'],
    ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'california_roll', 'matcha_tea'],
    ['tuna_nigiri', 'kappa_maki', 'california_roll', 'dragon_roll', 'matcha_tea'],
    ['salmon_nigiri', 'tuna_nigiri', 'kappa_maki', 'california_roll', 'dragon_roll', 'matcha_tea'],
  ],
  waffle_bistro: [
    ['maple_waffle', 'berry_waffle', 'fruit_cup', 'caramel_latte'],
    ['maple_waffle', 'berry_waffle', 'choco_banana_waffle', 'fruit_cup', 'caramel_latte'],
    ['berry_waffle', 'choco_banana_waffle', 'royal_waffle', 'fruit_cup', 'caramel_latte'],
    ['maple_waffle', 'berry_waffle', 'choco_banana_waffle', 'royal_waffle', 'fruit_cup', 'caramel_latte'],
  ],
  taco_cantina: [
    ['street_taco', 'cheesy_taco', 'crispy_chips', 'agua_fresca'],
    ['street_taco', 'cheesy_taco', 'guac_chips', 'fiesta_taco', 'agua_fresca'],
    ['cheesy_taco', 'fiesta_taco', 'supreme_taco', 'guac_chips', 'agua_fresca'],
    ['street_taco', 'cheesy_taco', 'fiesta_taco', 'supreme_taco', 'crispy_chips', 'guac_chips', 'agua_fresca'],
  ],
  pizzeria: [
    ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'italian_soda'],
    ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'veggie_pizza', 'italian_soda'],
    ['margherita_pizza', 'pepperoni_pizza', 'veggie_pizza', 'supreme_pizza', 'italian_soda'],
    ['garlic_bread', 'margherita_pizza', 'pepperoni_pizza', 'veggie_pizza', 'supreme_pizza', 'italian_soda'],
  ],
  ramen_house: [
    ['shoyu_ramen', 'crispy_gyoza', 'ramune_soda'],
    ['shoyu_ramen', 'egg_ramen', 'crispy_gyoza', 'ramune_soda'],
    ['shoyu_ramen', 'egg_ramen', 'chashu_ramen', 'crispy_gyoza', 'ramune_soda'],
    ['shoyu_ramen', 'egg_ramen', 'chashu_ramen', 'tonkotsu_deluxe', 'crispy_gyoza', 'ramune_soda'],
  ],
  donut_bakery: [
    ['glazed_donut', 'butter_croissant', 'boba_tea'],
    ['glazed_donut', 'choco_donut', 'butter_croissant', 'boba_tea'],
    ['glazed_donut', 'choco_donut', 'berry_donut', 'butter_croissant', 'boba_tea'],
    ['glazed_donut', 'choco_donut', 'berry_donut', 'party_sprinkle_donut', 'butter_croissant', 'boba_tea'],
  ],
  bbq_smokehouse: [
    ['smoked_brisket', 'golden_cornbread', 'sweet_lemonade'],
    ['smoked_brisket', 'bbq_ribs', 'golden_cornbread', 'sweet_lemonade'],
    ['smoked_brisket', 'bbq_ribs', 'pulled_bbq_sandwich', 'golden_cornbread', 'sweet_lemonade'],
    ['smoked_brisket', 'bbq_ribs', 'pulled_bbq_sandwich', 'pitmaster_platter', 'golden_cornbread', 'sweet_lemonade'],
  ],
  dim_sum: [
    ['pork_bao', 'egg_tart', 'jasmine_tea'],
    ['pork_bao', 'egg_tart', 'spring_rolls', 'jasmine_tea'],
    ['pork_bao', 'egg_tart', 'spring_rolls', 'shrimp_har_gow', 'veggie_dumpling', 'jasmine_tea'],
    ['pork_bao', 'egg_tart', 'spring_rolls', 'shrimp_har_gow', 'veggie_dumpling', 'imperial_dim_sum', 'jasmine_tea'],
  ],
  gelato_parlor: [
    ['vanilla_cone', 'berry_gelato_cup', 'berry_milkshake'],
    ['vanilla_cone', 'sprinkle_cone', 'berry_gelato_cup', 'berry_milkshake'],
    ['vanilla_cone', 'sprinkle_cone', 'berry_gelato_cup', 'choco_fudge_sundae', 'berry_milkshake'],
    ['vanilla_cone', 'sprinkle_cone', 'berry_gelato_cup', 'choco_fudge_sundae', 'grand_banana_split', 'berry_milkshake'],
  ],
};

// Hand-tuned floor palettes per world (4 subtle visual variations so every room looks distinct)
const WORLD_FLOOR_TINTS = {
  burger_diner: [
    { floorA: '#f9f0e1', floorB: '#ebd6b8' },
    { floorA: '#f6e7d4', floorB: '#e3c4a2' },
    { floorA: '#f8ede4', floorB: '#e7cab8' },
    { floorA: '#f3e2ca', floorB: '#dcb48e' },
  ],
  sushi_bar: [
    { floorA: '#f1e4cd', floorB: '#e1cba5' },
    { floorA: '#e7ecdf', floorB: '#d1dcc2' },
    { floorA: '#ede0cc', floorB: '#d9c09e' },
    { floorA: '#e5dfd1', floorB: '#cec3ab' },
  ],
  waffle_bistro: [
    { floorA: '#f7f4ec', floorB: '#dff1ea' },
    { floorA: '#f7eef5', floorB: '#e5d5e7' },
    { floorA: '#f8f2e4', floorB: '#e5e8d2' },
    { floorA: '#f3eee2', floorB: '#d3e8df' },
  ],
  taco_cantina: [
    { floorA: '#faeed7', floorB: '#f1d6b0' },
    { floorA: '#f7e4cd', floorB: '#e6c096' },
    { floorA: '#f9ece0', floorB: '#e8c7ae' },
    { floorA: '#f2dcc7', floorB: '#ddb58e' },
  ],
  pizzeria: [
    { floorA: '#f6ebdc', floorB: '#e5cfb4' },
    { floorA: '#f3e3ce', floorB: '#ddbda0' },
    { floorA: '#f6e8d5', floorB: '#e2c5a3' },
    { floorA: '#efe0ca', floorB: '#d6b48e' },
  ],
  ramen_house: [
    { floorA: '#f5e7d2', floorB: '#e4cca9' },
    { floorA: '#f2e0ca', floorB: '#ddc09d' },
    { floorA: '#efe4d4', floorB: '#d8c3a5' },
    { floorA: '#eddac3', floorB: '#d2b28d' },
  ],
  donut_bakery: [
    { floorA: '#fff1f6', floorB: '#f8dce7' },
    { floorA: '#fef0fa', floorB: '#efd4eb' },
    { floorA: '#fff4ef', floorB: '#f6dcd1' },
    { floorA: '#f9ebf5', floorB: '#e9cde2' },
  ],
  bbq_smokehouse: [
    { floorA: '#f3e6d6', floorB: '#e0c9a9' },
    { floorA: '#efe0cd', floorB: '#d8ba95' },
    { floorA: '#f2e2d2', floorB: '#dcbc9d' },
    { floorA: '#ebdac6', floorB: '#cfa982' },
  ],
  dim_sum: [
    { floorA: '#f7ecd9', floorB: '#e7d0b0' },
    { floorA: '#f3e6d0', floorB: '#dfc39c' },
    { floorA: '#f4ebd9', floorB: '#dfcea9' },
    { floorA: '#efe0c8', floorB: '#d5b78c' },
  ],
  gelato_parlor: [
    { floorA: '#eefafc', floorB: '#d4edf4' },
    { floorA: '#eff8f6', floorB: '#d2ece5' },
    { floorA: '#f1f5fc', floorB: '#d8e3f6' },
    { floorA: '#e8f7fa', floorB: '#c8e5ee' },
  ],
};

function makeSlug(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function buildCampaignLevel({
  number,
  worldId,
  tier,
  stageIdx,
  name,
  archetype,
  modifier,
  description,
  extraAppliance = false,
}) {
  const world = WORLD_BY_ID[worldId];
  const archFn = MAP_ARCHETYPES[archetype] || MAP_ARCHETYPES.center_bar;
  const interiorStations = archFn(world.pillarStyle);
  const layout = { interiorStations };
  if (extraAppliance && world.extraAppliance) {
    layout.backWallOverrides = {
      [world.extraAppliance.slot]: { type: world.extraAppliance.type },
    };
  }

  const tierBase = tier === 'tour' ? 0 : tier === 'pro' ? 1 : 2;
  const stageMenu = WORLD_MENU_STAGES[worldId][Math.min(3, stageIdx)];
  const tintPalette = WORLD_FLOOR_TINTS[worldId];
  const floorTint = tintPalette[(stageIdx + tierBase) % tintPalette.length];

  // Smooth ascending Cash ($) 3-star goals calibrated to tier & menu complexity
  const base1 = Math.round((380 + world.index * 12 + tierBase * 185 + stageIdx * 65) / 10) * 10;
  const base2 = Math.round((base1 * 1.72) / 10) * 10;
  const base3 = Math.round((base1 * 2.48) / 10) * 10;

  // Responsive pacing curve: welcoming on World Tour, electric on Pro, thrilling on Master
  const spawnPace = Number(
    Math.max(0.68, 1.12 - tierBase * 0.14 - stageIdx * 0.055 - (world.index - 1) * 0.004).toFixed(2),
  );
  const vipChance = Number(
    Math.min(0.42, 0.08 + tierBase * 0.09 + stageIdx * 0.045).toFixed(2),
  );
  const rushHourAt = Math.min(72, 34 + tierBase * 10 + stageIdx * 4 + (modifier === 'early_rush' ? 12 : 0));

  return {
    id: `lv${number}_${makeSlug(name)}`,
    number,
    worldIndex: world.index,
    tier,
    modifier,
    restaurantId: worldId,
    name,
    mapTag: ARCHETYPE_TAGS[archetype] || 'Chef Arena',
    description,
    menuItems: [...stageMenu],
    starThresholds: [base1, base2, base3],
    spawnPace,
    vipChance,
    rushHourAt,
    floorTint,
    layout,
  };
}

// === 100 BRAND-NEW LEVELS (Levels 21–120) ===
const NEW_LEVEL_BLUEPRINTS = [
  // ---------------------------------------------------------------------------
  // WORLD TOUR PART 2: WORLDS 6–10 (Levels 21–40)
  // ---------------------------------------------------------------------------
  // World 6: Ramen House (21–24)
  { number: 21, worldId: 'ramen_house', tier: 'tour', stageIdx: 0, name: 'Lantern Noodle Bar', archetype: 'open_pods', modifier: 'standard', description: 'Warm red-lantern floor to boil steaming Shoyu Ramen, crisp gyoza, and fizzy Ramune.' },
  { number: 22, worldId: 'ramen_house', tier: 'tour', stageIdx: 1, name: 'Midnight Broth Alley', archetype: 'center_bar', modifier: 'big_tippers', description: 'Dual-board broth counter where soft Ajitama Eggs bring generous late-night tips.' },
  { number: 23, worldId: 'ramen_house', tier: 'tour', stageIdx: 2, name: 'Gyoza Crossroad', archetype: 'zen_pillars', modifier: 'turbo_service', description: 'Lantern pillars frame a sizzling grill line as sliced Chashu Ramen joins the rush.' },
  { number: 24, worldId: 'ramen_house', tier: 'tour', stageIdx: 3, name: 'Tonkotsu Grand Hall', archetype: 'u_bar', modifier: 'showdown_crown', extraAppliance: true, description: 'U-shaped ramen hall with a 3rd soup pot built for loaded Tonkotsu Deluxe bowls.' },

  // World 7: Donut Bakery (25–28)
  { number: 25, worldId: 'donut_bakery', tier: 'tour', stageIdx: 0, name: 'Sugar Ring Shop', archetype: 'breezy_trio', modifier: 'standard', description: 'Pastel donut bar frying warm glazed rings, butter croissants, and brown sugar boba.' },
  { number: 26, worldId: 'donut_bakery', tier: 'tour', stageIdx: 1, name: 'Boba & Glaze Corner', archetype: 'center_bar', modifier: 'big_tippers', description: 'Sweet frosting island serving rich Choco Donuts alongside flaky croissants.' },
  { number: 27, worldId: 'donut_bakery', tier: 'tour', stageIdx: 2, name: 'Frosting Swirl Studio', archetype: 's_curve', modifier: 'express_combo', description: 'S-curve patisserie pass with sliced berry prep — hit 4x combos for Fever Express!' },
  { number: 28, worldId: 'donut_bakery', tier: 'tour', stageIdx: 3, name: 'Sprinkle Gala Bakery', archetype: 'cross_banquet', modifier: 'vip_gala', extraAppliance: true, description: 'Royal pastel cross-table with a 3rd fryer and Party Sprinkle Donuts for VIP guests.' },

  // World 8: BBQ Smokehouse (29–32)
  { number: 29, worldId: 'bbq_smokehouse', tier: 'tour', stageIdx: 0, name: 'Hickory Porch Pit', archetype: 'open_pods', modifier: 'standard', description: 'Open smokehouse floor serving tender smoked brisket, golden cornbread, and lemonade.' },
  { number: 30, worldId: 'bbq_smokehouse', tier: 'tour', stageIdx: 1, name: 'Brisket Barn', archetype: 'twin_columns', modifier: 'early_rush', description: 'Twin chopping columns feed an early dinner rush hungry for Glazed BBQ Ribs.' },
  { number: 31, worldId: 'bbq_smokehouse', tier: 'tour', stageIdx: 2, name: 'Rib Rack Express', archetype: 'split_express', modifier: 'double_heat', description: 'Super-heated split pass kitchen pumping out Pulled BBQ Sandwiches at top speed.' },
  { number: 32, worldId: 'bbq_smokehouse', tier: 'tour', stageIdx: 3, name: 'Pitmaster Rodeo', archetype: 'diamond_plaza', modifier: 'showdown_crown', extraAppliance: true, description: 'Barrel-framed diamond arena with a 3rd hickory smoker for full Pitmaster Platters.' },

  // World 9: Dim Sum Teahouse (33–36)
  { number: 33, worldId: 'dim_sum', tier: 'tour', stageIdx: 0, name: 'Bamboo Steamer Nook', archetype: 'breezy_trio', modifier: 'standard', description: 'Cozy steamer room rolling pillowy Pork Bao, crispy Egg Tarts, and hot Jasmine Tea.' },
  { number: 34, worldId: 'dim_sum', tier: 'tour', stageIdx: 1, name: 'Jade Teahouse', archetype: 'center_bar', modifier: 'big_tippers', description: 'Central dumpling bench where crispy Spring Rolls pair with generous brunch tippers.' },
  { number: 35, worldId: 'dim_sum', tier: 'tour', stageIdx: 2, name: 'Dumpling Courtyard', archetype: 'horseshoe_north', modifier: 'turbo_service', description: 'North horseshoe counter built for rapid shrimp mincing, Har Gow, and Jade Bao.' },
  { number: 36, worldId: 'dim_sum', tier: 'tour', stageIdx: 3, name: 'Imperial Dim Sum Hall', archetype: 'grand_pavilion', modifier: 'vip_gala', extraAppliance: true, description: 'Grand pavilion with a 3rd bamboo steamer serving VIP Imperial Dim Sum baskets.' },

  // World 10: Gelato Parlor (37–40)
  { number: 37, worldId: 'gelato_parlor', tier: 'tour', stageIdx: 0, name: 'Boardwalk Scoop Cart', archetype: 'open_pods', modifier: 'standard', description: 'Breezy seaside counter churning vanilla cones, berry gelato cups, and milkshakes.' },
  { number: 38, worldId: 'gelato_parlor', tier: 'tour', stageIdx: 1, name: 'Waffle Cone Bar', archetype: 'center_bar', modifier: 'big_tippers', description: 'Rainbow Sprinkle Cones fly off the central sundae island for sunny cash tips.' },
  { number: 39, worldId: 'gelato_parlor', tier: 'tour', stageIdx: 2, name: 'Sundae Carousel', archetype: 'pinwheel_plaza', modifier: 'express_combo', description: 'Swirling pinwheel plaza churning Choco Fudge Sundaes with 4x Fever Express streaks.' },
  { number: 40, worldId: 'gelato_parlor', tier: 'tour', stageIdx: 3, name: 'Venetian Gelateria', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Four gelato columns and 4 churners host the World Tour Finale with Grand Banana Splits!' },

  // ---------------------------------------------------------------------------
  // PRO CIRCUIT (Levels 41–80): 4 elevated arenas per world across ALL 10 worlds
  // ---------------------------------------------------------------------------
  // Pro World 1: Burger Diner (41–44)
  { number: 41, worldId: 'burger_diner', tier: 'pro', stageIdx: 0, name: 'Neon Drive-In', archetype: 'horseshoe_north', modifier: 'turbo_service', description: 'Pro Circuit opener! Sprint around the neon horseshoe pass with turbo grills.' },
  { number: 42, worldId: 'burger_diner', tier: 'pro', stageIdx: 1, name: 'Jukebox Diner', archetype: 'twin_islands', modifier: 'big_tippers', description: 'Twin diner islands built for high-tip cheeseburger and veggie burger combos.' },
  { number: 43, worldId: 'burger_diner', tier: 'pro', stageIdx: 2, name: 'Grease Lightning Grill', archetype: 'pinwheel_plaza', modifier: 'double_heat', description: 'Sizzling pinwheel aisles with super-charged fryers and deluxe stack tickets.' },
  { number: 44, worldId: 'burger_diner', tier: 'pro', stageIdx: 3, name: 'Route 66 Diner Cup', archetype: 'grand_pavilion', modifier: 'vip_gala', extraAppliance: true, description: '3-grill pavilion hosting VIP road-trip food critics and nonstop Deluxe orders.' },

  // Pro World 2: Sushi Bar (45–48)
  { number: 45, worldId: 'sushi_bar', tier: 'pro', stageIdx: 0, name: 'Shibuya Maki Bar', archetype: 'split_express', modifier: 'express_combo', description: 'Express center lane lets nimble chefs chain 4x Showtime Fever sushi streaks.' },
  { number: 46, worldId: 'sushi_bar', tier: 'pro', stageIdx: 1, name: 'Sakura Conveyor', archetype: 's_curve', modifier: 'turbo_service', description: 'Flowing S-curve bamboo pass engineered for rapid avocado & salmon slicing.' },
  { number: 47, worldId: 'sushi_bar', tier: 'pro', stageIdx: 2, name: 'Tsukiji Dawn Market', archetype: 'twin_islands', modifier: 'early_rush', description: 'Early fish-market rush across dual islands with Dragon Rolls flying nonstop.' },
  { number: 48, worldId: 'sushi_bar', tier: 'pro', stageIdx: 3, name: 'Kyoto Shogun Bar', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: '3 rice cookers and 3 chop boards anchor Kyoto’s elite Pro Omakase challenge.' },

  // Pro World 3: Waffle Bistro (49–52)
  { number: 49, worldId: 'waffle_bistro', tier: 'pro', stageIdx: 0, name: 'Brussels Courtyard', archetype: 'twin_columns', modifier: 'big_tippers', description: 'Sunlit Belgian courtyard packed with big-tipping weekend brunch squads.' },
  { number: 50, worldId: 'waffle_bistro', tier: 'pro', stageIdx: 1, name: 'Velvet Creperie', archetype: 'horseshoe_north', modifier: 'express_combo', description: 'Horseshoe pastry pass rewarding crisp 4x Fever Express berry waffle chains.' },
  { number: 51, worldId: 'waffle_bistro', tier: 'pro', stageIdx: 2, name: 'Caramel Conservatory', archetype: 'diamond_plaza', modifier: 'double_heat', description: 'Blazing waffle irons circle marble pillars as Royal Sundaes heat up brunch.' },
  { number: 52, worldId: 'waffle_bistro', tier: 'pro', stageIdx: 3, name: 'Champs Patisserie Cup', archetype: 'master_arena', modifier: 'vip_gala', extraAppliance: true, description: '4 waffle irons in a stately marble arena flooded with VIP brunch celebrities.' },

  // Pro World 4: Taco Cantina (53–56)
  { number: 53, worldId: 'taco_cantina', tier: 'pro', stageIdx: 0, name: 'Oaxaca Street Grill', archetype: 'u_bar', modifier: 'turbo_service', description: 'Wrap-around U-bar street grill with turbo carnitas and fresh chips.' },
  { number: 54, worldId: 'taco_cantina', tier: 'pro', stageIdx: 1, name: 'Cactus Courtyard', archetype: 'zen_pillars', modifier: 'big_tippers', description: 'Four terracotta pillars surround a central guac-and-salsa bar with huge tips.' },
  { number: 55, worldId: 'taco_cantina', tier: 'pro', stageIdx: 2, name: 'Habanero Express', archetype: 'diagonal_split', modifier: 'double_heat', description: 'Fast diagonal lane with roaring grills turning out Fiesta and Supreme Tacos.' },
  { number: 56, worldId: 'taco_cantina', tier: 'pro', stageIdx: 3, name: 'Zocalo Fiesta Bowl', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: 'Championship cantina pavilion with 3 grills and an unstoppable festival crowd.' },

  // Pro World 5: Pizzeria (57–60)
  { number: 57, worldId: 'pizzeria', tier: 'pro', stageIdx: 0, name: 'Napoli Alley Oven', archetype: 's_curve', modifier: 'double_heat', description: 'Blistering stone ovens along an S-curve dough pass for swift Pepperoni bakes.' },
  { number: 58, worldId: 'pizzeria', tier: 'pro', stageIdx: 1, name: 'Vesuvio Trattoria', archetype: 'cross_banquet', modifier: 'early_rush', description: 'Symmetrical pizza banquet hit by an early Italian dinner wave.' },
  { number: 59, worldId: 'pizzeria', tier: 'pro', stageIdx: 2, name: 'Piazza Margherita', archetype: 'pinwheel_plaza', modifier: 'express_combo', description: 'Pinwheel prep stations keep Garden Veggie & Supreme dough flowing into 4x Fever.' },
  { number: 60, worldId: 'pizzeria', tier: 'pro', stageIdx: 3, name: 'Roma Wood-Fire Cup', archetype: 'horseshoe_north', modifier: 'vip_gala', extraAppliance: true, description: '4 wood-fired ovens under a horseshoe arch serving Rome’s pickiest VIP diners.' },

  // Pro World 6: Ramen House (61–64)
  { number: 61, worldId: 'ramen_house', tier: 'pro', stageIdx: 0, name: 'Sapporo Miso Bar', archetype: 'twin_columns', modifier: 'turbo_service', description: 'Steam rises over twin columns as turbo soup pots boil fresh noodles non-stop.' },
  { number: 62, worldId: 'ramen_house', tier: 'pro', stageIdx: 1, name: 'Shinjuku Yokocho', archetype: 'split_express', modifier: 'early_rush', description: 'Bustling split-lane alley packed with hungry commuters ordering Egg & Chashu bowls.' },
  { number: 63, worldId: 'ramen_house', tier: 'pro', stageIdx: 2, name: 'Hakata Broth Lab', archetype: 'diagonal_split', modifier: 'double_heat', description: 'Blazing broth cauldrons and gyoza grills angled for high-speed assembly.' },
  { number: 64, worldId: 'ramen_house', tier: 'pro', stageIdx: 3, name: 'Golden Dragon Ramen', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Lantern-lit Pro finale with 3 soup pots and nonstop Tonkotsu Deluxe orders.' },

  // Pro World 7: Donut Bakery (65–68)
  { number: 65, worldId: 'donut_bakery', tier: 'pro', stageIdx: 0, name: 'Macaron Terrace', archetype: 'twin_islands', modifier: 'big_tippers', description: 'Dual pastel islands pouring brown sugar boba and chocolate donuts for big tippers.' },
  { number: 66, worldId: 'donut_bakery', tier: 'pro', stageIdx: 1, name: 'Glaze & Steam Cafe', archetype: 'u_bar', modifier: 'turbo_service', description: 'U-shaped bakery counter where turbo fryers and pastry ovens run side by side.' },
  { number: 67, worldId: 'donut_bakery', tier: 'pro', stageIdx: 2, name: 'Boba Boulevard', archetype: 'pinwheel_plaza', modifier: 'express_combo', description: 'Fast pinwheel aisles made for chaining 4x Showtime Fever berry & sprinkle rings.' },
  { number: 68, worldId: 'donut_bakery', tier: 'pro', stageIdx: 3, name: 'Confetti Crown Bakery', archetype: 'diamond_plaza', modifier: 'vip_gala', extraAppliance: true, description: '3 fryers surround a pastel diamond plaza hosting VIP dessert critics.' },

  // Pro World 8: BBQ Smokehouse (69–72)
  { number: 69, worldId: 'bbq_smokehouse', tier: 'pro', stageIdx: 0, name: 'Austin Brisket Yard', archetype: 'horseshoe_north', modifier: 'double_heat', description: 'Roaring hickory smokers turn out tender brisket and cornbread in record time.' },
  { number: 70, worldId: 'bbq_smokehouse', tier: 'pro', stageIdx: 1, name: 'Memphis Rib House', archetype: 'zen_pillars', modifier: 'big_tippers', description: 'Oak barrels anchor a busy rib shack where sauces and slaw earn hefty tips.' },
  { number: 71, worldId: 'bbq_smokehouse', tier: 'pro', stageIdx: 2, name: 'Smoky Trail Saloon', archetype: 's_curve', modifier: 'early_rush', description: 'Early stampede rush weaves through S-curve counters for BBQ Sandwiches & platters.' },
  { number: 72, worldId: 'bbq_smokehouse', tier: 'pro', stageIdx: 3, name: 'Lone Star Smoke Cup', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: '3 hickory smokers power Texas’s Pro Pitmaster Platter championship!' },

  // Pro World 9: Dim Sum Teahouse (73–76)
  { number: 73, worldId: 'dim_sum', tier: 'pro', stageIdx: 0, name: 'Kowloon Cart Hall', archetype: 'split_express', modifier: 'turbo_service', description: 'Zip down the center shortcut hauling steaming Pork Bao and hot Jasmine Tea.' },
  { number: 74, worldId: 'dim_sum', tier: 'pro', stageIdx: 1, name: 'Lotus Tea Pavilion', archetype: 'cross_banquet', modifier: 'express_combo', description: 'Cross-shaped banquet counter rewarding crisp 4x Fever Har Gow & Spring Roll chains.' },
  { number: 75, worldId: 'dim_sum', tier: 'pro', stageIdx: 2, name: 'Golden Basket Plaza', archetype: 'twin_islands', modifier: 'early_rush', description: 'Twin dumpling islands meet an early Yum Cha crowd craving Jade Bao & tarts.' },
  { number: 76, worldId: 'dim_sum', tier: 'pro', stageIdx: 3, name: 'Dynasty Dim Sum Cup', archetype: 'master_arena', modifier: 'vip_gala', extraAppliance: true, description: '3 bamboo steamers in an imperial lantern arena serving nonstop VIP baskets.' },

  // Pro World 10: Gelato Parlor (77–80)
  { number: 77, worldId: 'gelato_parlor', tier: 'pro', stageIdx: 0, name: 'Amalfi Scoop Pier', archetype: 'diagonal_split', modifier: 'big_tippers', description: 'Coastal diagonal pier dishing out chilled cones and berry cups for summer tippers.' },
  { number: 78, worldId: 'gelato_parlor', tier: 'pro', stageIdx: 1, name: 'Pistachio Promenade', archetype: 'u_bar', modifier: 'turbo_service', description: 'Turbo churners keep a U-shaped sundae bar overflowing with fudge & sprinkles.' },
  { number: 79, worldId: 'gelato_parlor', tier: 'pro', stageIdx: 2, name: 'Sorbetto Square', archetype: 'diamond_plaza', modifier: 'double_heat', description: 'Hyper-chilled churners spin fast around pastel columns for Banana Splits.' },
  { number: 80, worldId: 'gelato_parlor', tier: 'pro', stageIdx: 3, name: 'Pro Tour Grand Cup', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: '4 churners crown the Pro Circuit Champion in a dazzling Showdown finale!' },

  // ---------------------------------------------------------------------------
  // MASTER GAUNTLET (Levels 81–120): 4 championship arenas per world across ALL 10
  // ---------------------------------------------------------------------------
  // Master World 1: Burger Diner (81–84)
  { number: 81, worldId: 'burger_diner', tier: 'master', stageIdx: 1, name: 'Chrome Rocket Diner', archetype: 'split_express', modifier: 'early_rush', extraAppliance: true, description: 'Master Gauntlet begins! Early rush + 3 grills on a razor-fast split floor.' },
  { number: 82, worldId: 'burger_diner', tier: 'master', stageIdx: 2, name: 'Midnight Fry Blitz', archetype: 's_curve', modifier: 'double_heat', extraAppliance: true, description: 'Blazing S-curve kitchen pushing triple Deluxe Burger & crispy fries combos.' },
  { number: 83, worldId: 'burger_diner', tier: 'master', stageIdx: 3, name: 'All-Star Patty Arena', archetype: 'diamond_plaza', modifier: 'vip_gala', extraAppliance: true, description: 'Diamond diner packed with impatient VIP critics demanding flawless burgers.' },
  { number: 84, worldId: 'burger_diner', tier: 'master', stageIdx: 3, name: 'Burger Kingpin Crown', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Burger finale — keep 4x Showtime Fever blazing across all 3 grills!' },

  // Master World 2: Sushi Bar (85–88)
  { number: 85, worldId: 'sushi_bar', tier: 'master', stageIdx: 1, name: 'Ginza Blade Bar', archetype: 'horseshoe_north', modifier: 'turbo_service', extraAppliance: true, description: 'Lightning-fast horseshoe sushi bar with 3 rice cookers and nonstop fish prep.' },
  { number: 86, worldId: 'sushi_bar', tier: 'master', stageIdx: 2, name: 'Emerald Maki Lab', archetype: 'pinwheel_plaza', modifier: 'express_combo', extraAppliance: true, description: 'Precision pinwheel layout engineered for unbroken Showtime Fever maki streaks.' },
  { number: 87, worldId: 'sushi_bar', tier: 'master', stageIdx: 3, name: 'Osaka Night Omakase', archetype: 'cross_banquet', modifier: 'vip_gala', extraAppliance: true, description: 'Cross-table VIP banquet packed with Dragon Roll and Avocado Maki tickets.' },
  { number: 88, worldId: 'sushi_bar', tier: 'master', stageIdx: 3, name: 'Grandmaster Itamae', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Ultimate Sushi Gauntlet — bamboo pillars, 3 rice cookers, championship speed.' },

  // Master World 3: Waffle Bistro (89–92)
  { number: 89, worldId: 'waffle_bistro', tier: 'master', stageIdx: 1, name: 'Gilded Brunch Salon', archetype: 'diagonal_split', modifier: 'big_tippers', extraAppliance: true, description: '4 waffle irons fuel a high-roller brunch salon with huge speed tips.' },
  { number: 90, worldId: 'waffle_bistro', tier: 'master', stageIdx: 2, name: 'Meringue Mirage', archetype: 'twin_islands', modifier: 'double_heat', extraAppliance: true, description: 'Twin marble islands churning ultra-fast Berry, Choco-Banana & Royal Waffles.' },
  { number: 91, worldId: 'waffle_bistro', tier: 'master', stageIdx: 3, name: 'Versailles Tea Hall', archetype: 'u_bar', modifier: 'vip_gala', extraAppliance: true, description: 'VIP nobility flood the U-bar craving towering Royal Sundae Waffles & lattes.' },
  { number: 92, worldId: 'waffle_bistro', tier: 'master', stageIdx: 3, name: 'Sovereign Patisserie', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Waffle finale — command 4 irons under a glittering marble pavilion!' },

  // Master World 4: Taco Cantina (93–96)
  { number: 93, worldId: 'taco_cantina', tier: 'master', stageIdx: 1, name: 'Jalisco Fire Pit', archetype: 'pinwheel_plaza', modifier: 'double_heat', extraAppliance: true, description: 'Red-hot pinwheel cantina with 3 grills and fiery double-speed carnitas.' },
  { number: 94, worldId: 'taco_cantina', tier: 'master', stageIdx: 2, name: 'Mariachi Night Market', archetype: 'horseshoe_north', modifier: 'early_rush', extraAppliance: true, description: 'Festival crowd hits early around a horseshoe guac-and-taco pass.' },
  { number: 95, worldId: 'taco_cantina', tier: 'master', stageIdx: 3, name: 'El Dorado Cantina', archetype: 'twin_islands', modifier: 'vip_gala', extraAppliance: true, description: 'Golden VIP guests pack twin islands ordering Supreme Tacos and Chips & Guac.' },
  { number: 96, worldId: 'taco_cantina', tier: 'master', stageIdx: 3, name: 'Aztec Grill Showdown', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Cantina showdown — 3 grills, full 7-dish menu, maximum Showdown heat!' },

  // Master World 5: Pizzeria (97–100)
  { number: 97, worldId: 'pizzeria', tier: 'master', stageIdx: 1, name: 'Milanese Brick Oven', archetype: 'twin_islands', modifier: 'turbo_service', extraAppliance: true, description: '4 stone ovens and turbo chefs keep twin dough islands flying at warp speed.' },
  { number: 98, worldId: 'pizzeria', tier: 'master', stageIdx: 2, name: 'Florentine Hearth', archetype: 'diamond_plaza', modifier: 'double_heat', extraAppliance: true, description: 'Blistering hearth ovens frame a stone diamond plaza for Supreme & Veggie bakes.' },
  { number: 99, worldId: 'pizzeria', tier: 'master', stageIdx: 3, name: 'Venice Grand Pizzeria', archetype: 'u_bar', modifier: 'vip_gala', extraAppliance: true, description: 'VIP connoisseurs line the U-bar for wood-fired pizzas and Italian soda.' },
  { number: 100, worldId: 'pizzeria', tier: 'master', stageIdx: 3, name: 'Centennial Pizza Crown', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: 'Milestone Level 100! Conquer the 4-oven Grand Pavilion for legendary bragging rights.' },

  // Master World 6: Ramen House (101–104)
  { number: 101, worldId: 'ramen_house', tier: 'master', stageIdx: 1, name: 'Tokyo Neon Ramen', archetype: 's_curve', modifier: 'turbo_service', extraAppliance: true, description: '3 turbo soup pots boil nonstop through a neon S-curve noodle corridor.' },
  { number: 102, worldId: 'ramen_house', tier: 'master', stageIdx: 2, name: 'Volcano Broth Den', archetype: 'cross_banquet', modifier: 'double_heat', extraAppliance: true, description: 'High-heat cross banquet grilling gyoza while Tonkotsu broths bubble non-stop.' },
  { number: 103, worldId: 'ramen_house', tier: 'master', stageIdx: 3, name: 'Imperial Noodle Gala', archetype: 'pinwheel_plaza', modifier: 'vip_gala', extraAppliance: true, description: 'VIP ramen critics demand lightning-fast Tonkotsu Deluxe and crisp gyoza.' },
  { number: 104, worldId: 'ramen_house', tier: 'master', stageIdx: 3, name: 'Ramen Emperor Arena', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Ramen crown — keep 4x Showtime Fever surging across 3 pots & 2 grills!' },

  // Master World 7: Donut Bakery (105–108)
  { number: 105, worldId: 'donut_bakery', tier: 'master', stageIdx: 1, name: 'Sugar Rush Express', archetype: 'split_express', modifier: 'express_combo', extraAppliance: true, description: 'Split express runway with 3 fryers built for relentless 4x Fever donut chains.' },
  { number: 106, worldId: 'donut_bakery', tier: 'master', stageIdx: 2, name: 'Starlight Patisserie', archetype: 'horseshoe_north', modifier: 'early_rush', extraAppliance: true, description: 'Early pastry rush sweeps a pastel horseshoe counter pouring boba and glaze.' },
  { number: 107, worldId: 'donut_bakery', tier: 'master', stageIdx: 3, name: 'Diamond Glaze Gala', archetype: 'zen_pillars', modifier: 'vip_gala', extraAppliance: true, description: 'VIP sweet-tooths pack the pastel pillar lounge for Party Sprinkle Donuts.' },
  { number: 108, worldId: 'donut_bakery', tier: 'master', stageIdx: 3, name: 'Grand Confection Crown', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Bakery crown — juggle 3 fryers, 2 pastry ovens, and nonstop boba orders!' },

  // Master World 8: BBQ Smokehouse (109–112)
  { number: 109, worldId: 'bbq_smokehouse', tier: 'master', stageIdx: 1, name: 'Kansas City Smoke Pit', archetype: 'diagonal_split', modifier: 'double_heat', extraAppliance: true, description: '3 blazing smokers + 2 fryers slice diagonally across an intense BBQ floor.' },
  { number: 110, worldId: 'bbq_smokehouse', tier: 'master', stageIdx: 2, name: 'Iron Skillet Stampede', archetype: 'u_bar', modifier: 'early_rush', extraAppliance: true, description: 'Early dinner stampede hits a U-bar smokehouse craving ribs, slaw & cornbread.' },
  { number: 111, worldId: 'bbq_smokehouse', tier: 'master', stageIdx: 3, name: 'Golden Hickory Gala', archetype: 'pinwheel_plaza', modifier: 'vip_gala', extraAppliance: true, description: 'VIP barbecue judges grade every Pitmaster Platter around oak barrel columns.' },
  { number: 112, worldId: 'bbq_smokehouse', tier: 'master', stageIdx: 3, name: 'Supreme Pitmaster Bowl', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'Master BBQ finale — deliver nonstop platters under blazing Showdown Crown rules!' },

  // Master World 9: Dim Sum Teahouse (113–116)
  { number: 113, worldId: 'dim_sum', tier: 'master', stageIdx: 1, name: 'Jade Dragon Kitchen', archetype: 'twin_columns', modifier: 'turbo_service', extraAppliance: true, description: '3 bamboo steamers & twin chop columns power turbo bao and spring roll prep.' },
  { number: 114, worldId: 'dim_sum', tier: 'master', stageIdx: 2, name: 'Crimson Lantern Maze', archetype: 's_curve', modifier: 'express_combo', extraAppliance: true, description: 'S-curve teahouse engineered for unbroken 4x Showtime Fever dumpling combos.' },
  { number: 115, worldId: 'dim_sum', tier: 'master', stageIdx: 3, name: 'Emperor Yum Cha Gala', archetype: 'diamond_plaza', modifier: 'vip_gala', extraAppliance: true, description: 'Royal VIP banquet hungry for Imperial Dim Sum, Har Gow, and Golden Egg Tarts.' },
  { number: 116, worldId: 'dim_sum', tier: 'master', stageIdx: 3, name: 'Celestial Teahouse', archetype: 'grand_pavilion', modifier: 'showdown_crown', extraAppliance: true, description: 'Master Dim Sum finale — all 7 teahouse classics under golden lantern light!' },

  // Master World 10: Gelato Parlor (117–120)
  { number: 117, worldId: 'gelato_parlor', tier: 'master', stageIdx: 1, name: 'Capri Freeze Blitz', archetype: 'split_express', modifier: 'turbo_service', extraAppliance: true, description: '4 gelato churners sprint at turbo pace down a breezy split sundae runway.' },
  { number: 118, worldId: 'gelato_parlor', tier: 'master', stageIdx: 2, name: 'Milanese Sundae Bar', archetype: 'cross_banquet', modifier: 'early_rush', extraAppliance: true, description: 'Early heatwave rush demands flawless Choco Fudge & Banana Split plating.' },
  { number: 119, worldId: 'gelato_parlor', tier: 'master', stageIdx: 3, name: 'Aurora Gelato Palace', archetype: 'twin_islands', modifier: 'vip_gala', extraAppliance: true, description: 'Penultimate VIP showdown across twin icy islands with 4 high-speed churners.' },
  { number: 120, worldId: 'gelato_parlor', tier: 'master', stageIdx: 3, name: 'Grand Discord Showdown', archetype: 'master_arena', modifier: 'showdown_crown', extraAppliance: true, description: 'LEVEL 120 CHAMPIONSHIP! Prove you are the #1 Top Chef across all 10 culinary worlds!' },
];

export const LEVELS = [
  ...ORIGINAL_LEVELS,
  ...NEW_LEVEL_BLUEPRINTS.map((bp) => buildCampaignLevel(bp)),
  {
    id: 'lv121_lantern_night_market', number: 121, worldIndex: 2, tier: 'festival',
    restaurantId: 'sushi_bar', setting: 'night_market', modifier: 'early_rush',
    name: 'Lantern Night Market', mapTag: 'Lantern Pass',
    description: 'Cut fish at the side counter and serve nigiri and maki from the lantern-lit pass.',
    menuItems: ['salmon_nigiri','tuna_nigiri','matcha_tea','kappa_maki','dragon_roll'],
    starThresholds: [390, 750, 1150], spawnPace: .98, vipChance: .16, rushHourAt: 40,
    layout: { compactService: true, rails: {
      left: ['tea_brewer','raw_salmon','chopping_board','raw_tuna'],
      right: ['raw_rice','rice_cooker','cucumber','rice_cooker'],
      front: ['nori','counter','trash','avocado','extinguisher_stand'],
    } },
  },
  {
    id: 'lv122_sunset_grill', number: 122, worldIndex: 1, tier: 'festival',
    restaurantId: 'burger_diner', setting: 'sunset_grill', modifier: 'express_combo',
    name: 'Sunset Grill', mapTag: 'Double Fry Line',
    description: 'Work the double fryer opposite the open grill and keep the dinner orders moving through four windows.',
    menuItems: ['classic_burger','cheeseburger','crispy_fries','soda'],
    starThresholds: [370, 720, 1120], spawnPace: .96, vipChance: .12, rushHourAt: 35,
    layout: { compactService: true, rails: {
      left: ['grill','raw_patty','grill','bun'], right: ['fryer','raw_fries','fryer','soda_machine'],
      front: ['cheese','counter','trash','chopping_board','extinguisher_stand'],
    } },
  },
].map(level => {
  if (!['tour','pro'].includes(level.tier) || level.layout.compactService) return level;
  const dish = ITEMS[level.menuItems.at(-1)].name;
  return { ...level, layout: { ...level.layout, perimeterOnly: true }, mapTag: 'Open Kitchen',
    description: 'Prepare ' + dish + ' along the perimeter and serve guests across the open aisle.' };
});

export const MAX_CAMPAIGN_STARS = LEVELS.length * 3;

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

export function getLevelsByFilter({ worldId = 'all', tier = 'all', search = '' } = {}) {
  let list = LEVELS;
  if (worldId && worldId !== 'all') {
    list = list.filter((l) => l.restaurantId === worldId);
  }
  if (tier && tier !== 'all') {
    list = list.filter((l) => l.tier === tier);
  }
  const q = String(search || '').trim().toLowerCase();
  if (q) {
    list = list.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.mapTag.toLowerCase().includes(q) ||
        String(l.number) === q ||
        `lv ${l.number}` === q ||
        `lv${l.number}` === q,
    );
  }
  return list;
}

export function getLevelModifier(modifierId) {
  return LEVEL_MODIFIERS[modifierId] || LEVEL_MODIFIERS.standard;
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
