export const TICK_RATE = 30;
export const TICK_DT = 1 / TICK_RATE;

export const MAX_PARTICIPANTS = 15;
export const MAX_ACTIVE_CHEFS = 8;
export const MAX_ACTION_QUEUE = 4;

export const CHEF_BASE_SPEED = 4.6; // tiles per second
export const CHEF_DASH_MULTIPLIER = 1.68;
export const CHEF_DASH_DURATION = 0.28;
export const CHEF_DASH_COOLDOWN = 1.15;
export const CHEF_INTERACT_RANGE = 1.55;

// Mode rules are data: `combos` (combo multiplier + Showtime Fever), `teams` (red vs
// blue), `sharedKitchen` (both teams cook in one kitchen and serve one customer line),
// `powerups` and `fixedDuration` (the match length cannot be changed in the lobby).
export const GAME_MODES = {
  showdown_classic: {
    id: 'showdown_classic',
    name: 'Endless Showdown',
    badge: 'ENDLESS ROUNDS',
    description: 'Authentic Discord Chef Showdown! Play endless escalating rounds (Round 1, 2, 3...) as orders speed up — 3 angry walkouts and the kitchen closes!',
    defaultDuration: null,
    endlessRounds: true,
    rushHourThreshold: 45,
    maxHearts: 3,
    combos: false,
  },
  coop_rush: {
    id: 'coop_rush',
    name: 'Overcooked Mode',
    badge: 'TIMED SHIFT',
    description: 'Beat the clock solo or with friends! Chain Showtime Fever combos, survive Rush Hour 2x Tips, and chase 3★ scores.',
    defaultDuration: 150,
    rushHourThreshold: 40,
    maxHearts: null,
    combos: true,
  },
  endless: {
    id: 'endless',
    name: 'Upgrade Shift',
    badge: 'UPGRADE SHOP',
    description: 'Survive escalating kitchen waves with 3 Hearts! Spend earned Cash between waves to upgrade appliances and speed.',
    waveDuration: 55,
    maxHearts: 3,
    combos: true,
  },
  versus: {
    id: 'versus',
    name: 'Showdown PvP',
    badge: 'TEAM BATTLE',
    description: 'Two kitchens go head-to-head! Identical orders, live Tug-of-War Cash bar, and earnable Showdown sabotage boosts.',
    defaultDuration: 120,
    rushHourThreshold: 30,
    maxHearts: null,
    combos: true,
    teams: true,
    powerups: true,
  },
  versus_shared: {
    id: 'versus_shared',
    name: 'Versus',
    badge: 'SHARED KITCHEN',
    description: 'The original Versus! Two teams squeeze into ONE kitchen with one line of customers for 99 seconds — serve the last dish on a ticket to steal the whole order!',
    defaultDuration: 99,
    fixedDuration: true,
    rushHourThreshold: 30,
    maxHearts: null,
    combos: false,
    teams: true,
    sharedKitchen: true,
    powerups: false,
  },
};

export const CHEF_SPECIES = [
  { id: 'raccoon', name: 'Ricky Raccoon', primary: '#7a828e', secondary: '#e4e7ec', accent: '#2c3038', nose: '#1f2329', badge: 'Mascot' },
  { id: 'fox',     name: 'Felix Fox',     primary: '#e87431', secondary: '#fff2e2', accent: '#3c2519', nose: '#241711', badge: 'Speedy' },
  { id: 'cat',     name: 'Mochi Cat',     primary: '#f2b866', secondary: '#fff8ec', accent: '#c97c34', nose: '#e88b9a', badge: 'Cozy' },
  { id: 'dog',     name: 'Biscuit Pup',   primary: '#c98e54', secondary: '#f7e5cc', accent: '#754822', nose: '#2a1d14', badge: 'Loyal' },
  { id: 'bear',    name: 'Barnaby Bear',  primary: '#8a5a3c', secondary: '#d9b595', accent: '#54331f', nose: '#26170f', badge: 'Hearty' },
  { id: 'bunny',   name: 'Pip Bunny',     primary: '#f2ede6', secondary: '#ffd8df', accent: '#d9cfc2', nose: '#ec899b', badge: 'Nimble' },
  { id: 'frog',    name: 'Wasabi Frog',   primary: '#59b563', secondary: '#c8f0a8', accent: '#2d7a3c', nose: '#2b5e34', badge: 'Zesty' },
  { id: 'panda',   name: 'Bao Panda',     primary: '#f5f6f8', secondary: '#262b33', accent: '#1d2128', nose: '#16191f', badge: 'Zen' },
];

export const CHEF_HATS = [
  { id: 'toque',    name: 'Chef Toque',    short: 'Toque', color: '#ffffff' },
  { id: 'crown',    name: 'Head Crown',    short: 'Crown', color: '#ffd147' },
  { id: 'headband', name: 'Sushi Band',    short: 'Band',  color: '#e0423f' },
  { id: 'beret',    name: 'Bistro Beret',  short: 'Beret', color: '#c93855' },
  { id: 'party',    name: 'Party Hat',     short: 'Party', color: '#34b6e8' },
];

export const APRON_COLORS = [
  '#e6493a', // Tomato Red
  '#2d8cf0', // Berry Blue
  '#27ae60', // Mint Basil
  '#f39c12', // Cheddar Gold
  '#e85d9e', // Berry Pink
  '#14a6a6', // Teal
  '#f07138', // Tangerine
  '#7cb342', // Lime
];

export const TEAM_COLORS = {
  red: { name: 'Team Chili', hex: '#e6493a', soft: '#ffe6e3' },
  blue: { name: 'Team Berry', hex: '#2d8cf0', soft: '#e3f1ff' },
};

export const CALLOUTS = [
  { id: 'on_it',   key: '1', text: 'ON IT!',    emoji: '🏃' },
  { id: 'help',    key: '2', text: 'HELP!',     emoji: '🆘' },
  { id: 'burning', key: '3', text: 'BURNING!',  emoji: '🔥' },
  { id: 'serve',   key: '4', text: 'ORDER UP!', emoji: '🔔' },
  { id: 'nice',    key: '5', text: 'NICE!',     emoji: '⭐' },
  { id: 'oops',    key: '6', text: 'OOPS!',     emoji: '😅' },
];

export const CHEER_EMOTES = ['🔥', '👨‍🍳', '🍔', '👏', '⭐', '😱', '🏆', '💥'];

export const UPGRADES = [
  {
    id: 'speed',
    name: 'Turbo Sneakers',
    icon: '👟',
    description: '+16% chef running speed',
    maxLevel: 3,
    costs: [160, 320, 520],
  },
  {
    id: 'cook',
    name: 'Pro Appliances',
    icon: '🔥',
    description: '+20% faster grills, fryers & ovens',
    maxLevel: 3,
    costs: [180, 360, 560],
  },
  {
    id: 'chop',
    name: 'Razor Knives',
    icon: '🔪',
    description: '+30% faster chopping & prep',
    maxLevel: 3,
    costs: [140, 280, 440],
  },
  {
    id: 'nonstick',
    name: 'Non-Stick Coating',
    icon: '🛡️',
    description: '+40% longer before food burns',
    maxLevel: 3,
    costs: [150, 300, 480],
  },
  {
    id: 'patience',
    name: 'Cozy Music',
    icon: '🎵',
    description: '+22% customer patience',
    maxLevel: 3,
    costs: [170, 340, 540],
  },
  {
    id: 'tips',
    name: 'Golden Tip Jar',
    icon: '💰',
    description: '+25% bonus tips & coins',
    maxLevel: 3,
    costs: [200, 400, 620],
  },
  {
    id: 'heart',
    name: 'VIP Apology Cake',
    icon: '❤️',
    description: 'Restore +1 lost Kitchen Heart',
    maxLevel: 99,
    costs: [240],
    consumable: true,
  },
];

export const PVP_POWERUPS = {
  speed_rush: {
    id: 'speed_rush',
    name: 'Turbo Rush',
    icon: '⚡',
    target: 'self',
    duration: 8,
    description: '+35% move & chop speed for 8s!',
  },
  flash_cook: {
    id: 'flash_cook',
    name: 'Flash Cook',
    icon: '✨',
    target: 'self',
    duration: 0,
    description: 'Instantly finishes all cooking appliances!',
  },
  spicy_vip: {
    id: 'spicy_vip',
    name: 'Impatient VIP',
    icon: '🌶️',
    target: 'rival',
    duration: 0,
    description: 'Sends an impatient double-order VIP to rival kitchen!',
  },
  chili_smoke: {
    id: 'chili_smoke',
    name: 'Chili Smoke',
    icon: '💨',
    target: 'rival',
    duration: 5.5,
    description: 'Rival appliances cook 25% slower for 5.5s!',
  },
};

export const COMBO_THRESHOLDS = [
  { streak: 0,  mult: 1.0, label: 'x1' },
  { streak: 3,  mult: 1.5, label: 'x1.5' },
  { streak: 5,  mult: 2.0, label: 'x2' },
  { streak: 8,  mult: 3.0, label: 'x3' },
  { streak: 12, mult: 4.0, label: 'x4 FEVER!' },
];

export function getComboInfo(streak) {
  let active = COMBO_THRESHOLDS[0];
  for (const t of COMBO_THRESHOLDS) {
    if (streak >= t.streak) active = t;
  }
  return active;
}

export const STAR_THRESHOLDS = {
  burger_diner:   [550, 1100, 1750],
  sushi_bar:      [600, 1200, 1900],
  waffle_bistro:  [580, 1150, 1850],
  taco_cantina:   [580, 1150, 1850],
  pizzeria:       [620, 1250, 1950],
  ramen_house:    [600, 1200, 1900],
  donut_bakery:   [560, 1120, 1800],
  bbq_smokehouse: [620, 1240, 1950],
  dim_sum:        [620, 1240, 1950],
  gelato_parlor:  [580, 1150, 1850],
};
