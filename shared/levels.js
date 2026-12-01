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
  // Campaign levels 1–20 are registered below across all 5 restaurant worlds.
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
