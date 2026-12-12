import {
  APPLIANCE_RECIPES, CHOP_RECIPES, COMBO_PAIRS, DRINK_STATIONS, ITEMS, RESTAURANTS, combineItems,
} from '../../../shared/recipes.js';
import { getShowdownStage, isShowdownMode } from '../../../shared/showdownStages.js';

// Showdown boards transform one held item; their toppings aren't crate pickups.
// Mirror the private station transitions in shared/showdownStations.js, not the
// campaign recipes for similarly named dishes. Each entry ends at its output.
const stageSteps = {
  raw_patty: ['patty_source', 'Raw patty'],
  cooked_patty: ['grill', null, 'raw_patty'],
  classic_burger: ['bun_station', 'Bun', 'cooked_patty'],
  salad_burger: ['salad_transform', 'Salad', 'classic_burger'],
  salad: ['salad_station', 'Salad'],
  crispy_fries: ['fryer', 'Fries'],
  soda: ['soda_dispenser', 'Soda'],
  sushi_rice: ['rice_cooker', 'Rice'],
  salmon_nigiri: ['salmon_board', 'Salmon', 'sushi_rice'],
  omelette_rice: ['omelette_board', 'Omelette', 'sushi_rice'],
  omelette_sushi: ['nori_board', 'Nori', 'omelette_rice'],
  matcha_tea: ['tea_pot', 'Matcha'],
  milkshake: ['gen_milkshake', 'Milkshake'],
  root_beer: ['gen_rootbeer', 'Root beer'],
  coffee: ['gen_coffee', 'Coffee'],
  soft_drink: ['gen_drink', 'Soft drink'],
  agua_fresca: ['gen_aguafresca', 'Agua fresca'],
  plain_waffle: ['waffle_iron', 'Waffle'],
  hot_chocolate: ['choc_heater', 'Hot chocolate'],
  waffle_cream: ['topping_station', 'Cream', 'plain_waffle'],
  sprinkle_chocolate: ['topping_station', 'Sprinkles', 'hot_chocolate'],
  maple_waffle: ['syrup_station', 'Syrup', 'plain_waffle'],
  marshmallow_chocolate: ['marshmallow_station', 'Marshmallows', 'hot_chocolate'],
};

const labels = {
  patty_source: 'Patty source', salad_transform: 'Salad station', gen_soda: 'Soda fountain',
  gen_milkshake: 'Blender', gen_rootbeer: 'Root beer keg', gen_coffee: 'Coffee machine',
  gen_drink: 'Drink dispenser', gen_aguafresca: 'Agua fresca tap', choc_heater: 'Chocolate pot',
  hotplate: 'Hot plate', crate: 'Crate',
};
const stationName = type => labels[type] || type.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

function stageGuide(dish, hands, stations, chef) {
  // The snapshot stores hands in swap order (active slot 0). A reserved dish
  // is unavailable as an ingredient but still participates in board priority.
  const active = chef.hands[chef.activeHand ?? 0];
  const remaining = [];
  let hint = '';
  for (let id = dish; id && !hands.includes(id);) {
    if (!stageSteps[id]) return null;
    let [type, ingredient, input] = stageSteps[id];
    if (ingredient) remaining.unshift(ingredient);
    if (id === 'soda' && stations.some(s => s.type === 'gen_soda')) type = 'gen_soda';
    if (id === 'salad' && stations.some(s => s.type === 'salad_transform')) {
      // With a burger in hand this board would transform it instead.
      if (chef.hands.includes('classic_burger')) return { remaining, hint: 'Set burger down first' };
      type = 'salad_transform';
    }
    const pickup = stations.find(s => s.item === id && (s.state === 'done' || s.type === 'hotplate'));
    if (pickup) {
      if (ingredient) remaining.shift();
      remaining.unshift(ITEMS[id].short);
      hint = `Pick up · ${stationName(pickup.type)}`;
      break;
    }
    const machine = stations.find(s => s.type === type && s.state === 'idle' && !s.item);
    if (!machine && stations.some(s => s.type === type && ['brewing', 'cooking'].includes(s.state))) {
      if (!ingredient) remaining.unshift(ITEMS[id].short);
      hint = `In progress · ${stationName(type)}`;
      break;
    }
    hint = machine ? stationName(type) : '';
    if (machine && input && hands.includes(input) && active && active !== input &&
        Object.values(stageSteps).some(([board, , from]) => board === type && from === active)) {
      hint = `Swap hands → ${hint}`;
    }
    id = input;
  }
  return { remaining, hint };
}

const prep = new Map();
for (const [type, inputs] of Object.entries({ ...APPLIANCE_RECIPES, chopping_board: CHOP_RECIPES })) {
  for (const [raw, { output }] of Object.entries(inputs)) prep.set(output, { type, raw });
}
for (const [type, { output }] of Object.entries(DRINK_STATIONS)) prep.set(output, { type });

// All campaign builds grow one ingredient at a time. Keep alternative orders
// (e.g. bun + cheese first), but only if their leaves match the menu recipe.
function builds(id, recipe) {
  if (recipe.length === 1) return recipe[0] === id ? [[id]] : [];
  const paths = [];
  for (const [base, extra, output] of COMBO_PAIRS) {
    if (output !== id || !recipe.includes(extra) || combineItems(base, extra) !== id) continue;
    for (const path of builds(base, recipe.filter(x => x !== extra))) {
      paths.push([...path, extra, id]);
    }
  }
  return paths;
}

const pathsByDish = new Map();
for (const restaurant of Object.values(RESTAURANTS)) {
  for (const { item, recipe } of restaurant.menu || []) {
    if (!recipe) continue;
    const base = prep.get(item)?.raw || item;
    pathsByDish.set(item, builds(base, recipe));
  }
}

function campaignProgress(item, stations) {
  if (!item) return '';
  const rule = prep.get(item);
  const pickup = stations.find(s => s.item === item && (
    (s.type === 'counter' && s.state === 'idle') ||
    (s.type === rule?.type && s.state === (s.type === 'chopping_board' ? 'idle' : 'done'))
  ));
  if (pickup) return `Pick up · ${stationName(pickup.type)}`;
  if (!rule) return '';
  const state = !rule.raw ? 'brewing' : rule.type === 'chopping_board' ? 'chopping' : 'cooking';
  const busy = stations.some(s => s.type === rule.type && s.state === state &&
    (rule.raw ? s.item === rule.raw : s.item == null));
  return busy ? `In progress · ${stationName(rule.type)}` : '';
}

function campaignGuide(dish, hands, stations, chef) {
  // A matching final batch outranks an empty machine or a new ingredient path.
  // It isn't counted as ready in hand until the chef actually picks it up.
  const batch = campaignProgress(dish, stations);
  if (batch) return { remaining: [], hint: batch };
  let best = null;
  for (const path of pathsByDish.get(dish) || []) {
    // Even indices are the successive assembled items, odd ones the additions.
    let start = path.length - 1;
    while (start >= 0 && !hands.includes(path[start])) start -= 2;
    const needs = start < 0 ? [path[0]] : [];
    for (let i = Math.max(1, start + 1); i < path.length; i += 2) {
      if (!hands.includes(path[i])) needs.push(path[i]);
    }
    if (!best || needs.length < best.needs.length) best = { needs, path };
  }
  if (!best) return null;
  const { needs, path } = best;
  const remaining = needs.filter(id => !hands.includes(prep.get(id)?.raw)).map(id => ITEMS[id].short);
  const merged = combineItems(...hands);
  if (merged && path.includes(merged)) return { remaining, hint: 'Combine hands' };
  const raw = path[path.length - 1];
  // If both inputs are useful, follow hand order rather than asking for a
  // needless swap just to follow the ingredient order printed on the menu.
  const heldInput = hands.find(item => needs.some(id => prep.get(id)?.raw === item));
  const next = (heldInput && needs.find(id => prep.get(id)?.raw === heldInput))
    || needs.find(id => prep.has(id) && stations.some(s => s.type === prep.get(id).type))
    || needs[0];
  const target = (next === raw || !next) && prep.get(dish)?.raw === raw ? dish : next;
  const rule = prep.get(target);
  const progress = campaignProgress(target, stations);
  if (progress) return { remaining, hint: progress };
  let hint = '';
  if (rule && stations.some(s => s.type === rule.type && s.state === 'idle' && !s.item)) {
    hint = stationName(rule.type);
    if (rule.raw) {
      // Campaign stations scan physical slots 0, 1, including reserved food.
      // Only recommend swapping if the desired input is actually held.
      const inputs = rule.type === 'chopping_board' ? CHOP_RECIPES : APPLIANCE_RECIPES[rule.type];
      const first = chef.hands.find(item => item && inputs[item]);
      if (!hands.includes(rule.raw)) {
        // Don't promise a direct route through an occupied compatible hand.
        hint = first ? `Need ${ITEMS[rule.raw].short}` : `${ITEMS[rule.raw].short} → ${hint}`;
      } else if (first && first !== rule.raw) hint = `Swap hands → ${hint}`;
    }
  } else if (next && stations.some(s => s.type === 'crate' && s.item === next)) {
    hint = `${ITEMS[next].short} crate`;
  }
  return { remaining, hint };
}

// A read-only snapshot, one unfinished dish at a time. Reserve each held
// finished dish once before considering either hand as an ingredient.
export function getOrderGuide(state, chef, customerId) {
  if (!chef || state.phase !== 'playing' || customerId == null) return null;
  const team = state.sharedKitchen ? 'coop' : chef.team;
  const ticket = state.teams[team]?.customers?.find(c => c.id === customerId);
  const open = ticket?.items?.filter(it => !it.served);
  if (!open?.length) return null;
  const stage = isShowdownMode(state.mode) ? getShowdownStage(state.stageId) : null;
  if (isShowdownMode(state.mode) && !stage) return null;
  const menu = stage ? stage.menu : RESTAURANTS[state.restaurantId]?.menu;
  const onMenu = id => menu?.some(entry => entry.item === id);
  const hands = chef.hands.filter(Boolean);
  const ready = [];
  const pending = open.filter(it => {
    const i = hands.findIndex(id => onMenu(id) && (it.wild || it.itemId === id));
    if (i < 0) return true;
    ready.push(...hands.splice(i, 1));
    return false;
  });
  if (!pending.length) return { ready, dish: null, remaining: [], hint: 'Ready to serve' };
  const { itemId: dish, wild } = pending[0];
  if (wild) return { ready, dish: null, remaining: [], hint: 'Any menu dish' };
  if (!onMenu(dish)) return null;
  const stations = (state.stations || []).filter(s => s.team === team && !s.onFire && !['burnt', 'awaiting_trash'].includes(s.state));
  const guide = (stage ? stageGuide : campaignGuide)(dish, hands, stations, chef);
  return guide && { dish, ready, ...guide };
}
