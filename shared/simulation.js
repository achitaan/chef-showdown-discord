import {
  TICK_DT,
  CHEF_BASE_SPEED,
  CHEF_DASH_MULTIPLIER,
  CHEF_DASH_DURATION,
  CHEF_DASH_COOLDOWN,
  CHEF_INTERACT_RANGE,
  MAX_ACTION_QUEUE,
  GAME_MODES,
  UPGRADES,
  PVP_POWERUPS,
  getComboInfo,
  STAR_THRESHOLDS,
  CHEF_SPECIES,
  APRON_COLORS,
} from './constants.js';
import {
  ITEMS,
  CHOP_RECIPES,
  APPLIANCE_RECIPES,
  DRINK_STATIONS,
  RESTAURANTS,
  COMBO_PAIRS,
  combineItems,
} from './recipes.js';
import { buildKitchenLayout } from './kitchens.js';
import { SHOWDOWN_KITCHENS, getShowdownStage, isShowdownMode, roundRules } from './showdownStages.js';
import { initStageStation, tickStageStation, useStageStation, disposeStageBurnt } from './showdownStations.js';
import { getLevelById, getDefaultLevelForRestaurant, computeStarsForLevel, getLevelModifier } from './levels.js';

const CUSTOMER_SPECIES = ['cat', 'dog', 'bear', 'bunny', 'fox', 'panda', 'frog', 'raccoon'];
const CUSTOMER_NAMES = [
  'Boba', 'Miso', 'Noodle', 'Pickles', 'Waffles', 'Cheddar', 'Mochi', 'Peanut',
  'Tofu', 'Olive', 'Pepper', 'Maple', 'Biscuit', 'Dumpling', 'Cinnamon', 'Pretzel',
];

// Classic special rounds: round 6, 16, 26... and round 11, 21, 31...
export const SPECIAL_ROUNDS = {
  anything_goes: { id: 'anything_goes', name: 'ANYTHING GOES', first: 6 },
  delivery: { id: 'delivery', name: 'DELIVERY ORDER', first: 11 },
};

// === AI ITEM GRAPH ===
// item -> items it can turn into by one combine, chop or cook step; partner -> [[other, result]]
const AI_NEXT = new Map();
const AI_PARTNERS = new Map();
const aiLink = (from, to) => {
  if (!AI_NEXT.has(from)) AI_NEXT.set(from, new Set());
  AI_NEXT.get(from).add(to);
};
for (const [a, b, result] of COMBO_PAIRS) {
  aiLink(a, result);
  aiLink(b, result);
  if (!AI_PARTNERS.has(a)) AI_PARTNERS.set(a, []);
  if (!AI_PARTNERS.has(b)) AI_PARTNERS.set(b, []);
  AI_PARTNERS.get(a).push([b, result]);
  AI_PARTNERS.get(b).push([a, result]);
}
for (const [raw, def] of Object.entries(CHOP_RECIPES)) aiLink(raw, def.output);
for (const recipes of Object.values(APPLIANCE_RECIPES)) {
  for (const [raw, def] of Object.entries(recipes)) aiLink(raw, def.output);
}
const AI_REACH = new Map();
// Every item `item` can still become (not counting itself)
function aiReachable(item) {
  let reach = AI_REACH.get(item);
  if (reach) return reach;
  reach = new Set();
  const stack = [...(AI_NEXT.get(item) || [])];
  while (stack.length > 0) {
    const next = stack.pop();
    if (reach.has(next) || next === item) continue;
    reach.add(next);
    for (const n of AI_NEXT.get(next) || []) stack.push(n);
  }
  AI_REACH.set(item, reach);
  return reach;
}
function aiLeadsTo(item, goal) {
  return Boolean(item) && (item === goal || aiReachable(item).has(goal));
}
// An AI chef with no dish served on its line for this long clears a hand to break a stall
const AI_STALL_SECONDS = 24;

const KITCHEN_TEAM = 'coop'; // team id the single-kitchen layout gives its stations and serving slots
export const WILDCARD_ITEM = 'wildcard'; // order item any active-menu dish fulfils

const ROUND_CLEAR_TIME = 1.5;           // WELL DONE banner
const ROUND_INTRO_TIME = 2.4;           // GET READY / ROUND N banner

// Deterministic PRNG (Mulberry32) so PvP teams receive identical fair order streams
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ChefShowdownSim {
  constructor(options = {}) {
    this.mode = options.mode || 'showdown_classic';
    if (!Object.hasOwn(GAME_MODES,this.mode)) throw new Error('Unknown game mode');
    const showdown = isShowdownMode(this.mode);
    this.stage = showdown ? getShowdownStage(options.stageId ?? (this.mode === 'versus_shared' ? 'vs_burger' : 'sa_burger_normal')) : null;
    if (showdown ? options.levelId != null || this.stage?.mode !== this.mode : options.stageId != null)
      throw new Error('Choose a stage or campaign level that belongs to this mode');
    if (!showdown && RESTAURANTS[options.restaurantId]?.showdownOnly)
      throw new Error('Choose a campaign restaurant for Overcooked');
    const requestedLevel = options.levelId ? getLevelById(options.levelId) : null;
    if (options.levelId && requestedLevel?.id !== options.levelId && requestedLevel?.number !== options.levelId)
      throw new Error('Unknown campaign level');
    const baseRestId = requestedLevel?.restaurantId
      || (options.restaurantId && RESTAURANTS[options.restaurantId] ? options.restaurantId : 'burger_diner');
    this.level = this.stage ? null : requestedLevel || getDefaultLevelForRestaurant(baseRestId);
    this.levelId = this.level?.id || null;
    this.levelNumber = this.level?.number ?? null;
    this.levelName = this.stage?.name || this.level?.name || RESTAURANTS[baseRestId].name;
    this.levelTier = this.level?.tier || 'tour';
    this.levelModifier = getLevelModifier(this.level?.modifier);
    this.restaurantId = this.stage?.restaurantId || this.level?.restaurantId || baseRestId;
    const modeDef = GAME_MODES[this.mode];
    this.isVersus = this.mode === 'versus';                // two mirrored kitchens with a divider
    this.hasTeams = Boolean(modeDef.teams);                // red vs blue
    this.sharedKitchen = Boolean(modeDef.sharedKitchen);   // both teams in one kitchen, one customer line
    this.combosEnabled = modeDef.combos !== false;         // combo multiplier + Showtime Fever
    this.isClassicEndless = this.mode === 'showdown_classic';
    this.isTimed = !this.isClassicEndless;
    this.enablePowerups = !showdown && modeDef.powerups !== false && options.enablePowerups !== false;
    this.duration = modeDef.fixedDuration
      ? modeDef.defaultDuration
      : (options.duration || modeDef.defaultDuration || GAME_MODES.endless.waveDuration);
    this.seed = options.seed || Math.floor(Math.random() * 1e9);
    this.rng = createRng(this.seed);

    this.restaurant = RESTAURANTS[this.restaurantId];
    if (this.stage) {
      this.activeMenu = this.stage.menu;
    } else if (this.level?.menuItems && this.level.menuItems.length > 0) {
      const allowed = new Set(this.level.menuItems);
      const filtered = this.restaurant.menu.filter((m) => allowed.has(m.item));
      this.activeMenu = filtered.length > 0 ? filtered : this.restaurant.menu;
    } else {
      this.activeMenu = this.restaurant.menu;
    }
    this.layout = buildKitchenLayout(this.restaurantId, this.isVersus, this.stage?.layout || this.level?.layout || null);

    // Classic order helpers, all derived from the level's active menu
    this.stagePrices = Object.fromEntries(this.stage?.menu.map(m => [m.item,m.price]) || []);
    this.activeMenuItems = new Set(this.activeMenu.map((m) => m.item));
    this.wildcardValue = 10;
    this.wildcardGoalItem = this.activeMenu[0].item;

    this.phase = 'countdown'; // countdown | playing | shop | finished
    // Team modes (versus, versus_shared) hold 3.0 s so the Versus intro can play out
    this.countdownTimer = this.isClassicEndless ? 2.0 : this.hasTeams ? 3.0 : 2.4;
    this.timeRemaining = this.isClassicEndless ? 0 : (this.mode === 'endless' ? GAME_MODES.endless.waveDuration : this.duration);
    this.elapsedTime = 0;
    this.round = 1;
    this.wave = this.round;
    this.roundBannerTimer = 0;
    this.roundClearTimer = 0;
    this.shopTimer = 0;
    this.rushHourActive = false;

    this.nextCustomerId = 1;
    this.nextEventId = 1;
    this.events = []; // Transient events flushed each broadcast tick

    // Stations map & spatial lookup
    this.stations = new Map();
    this.tileGrid = new Map(); // "x,y" -> station
    for (const st of this.layout.stations) {
      const runtimeStation = {
        ...st,
        item: st.type === 'crate' ? st.item : null,
        state: 'idle', // idle | cooking | done | burnt | brewing | chopping
        progress: 0,   // 0..1 for cook/chop/brew
        cookElapsed: 0,
        burnProgress: 0, // 0..1 from done -> burnt
        fireProgress: 0, // 0..1 from burnt -> fire
        onFire: false,
        extinguishProgress: 0,
        reservedBy: null,
      };
      if (this.stage) initStageStation(runtimeStation);
      this.stations.set(runtimeStation.id, runtimeStation);
      this.tileGrid.set(`${runtimeStation.x},${runtimeStation.y}`, runtimeStation);
    }

    // Teams state
    this.teams = {};
    // A shared kitchen keeps its stations and customer line on the neutral kitchen team;
    // red and blue only hold the scores.
    const teamIds = this.sharedKitchen ? [KITCHEN_TEAM, 'red', 'blue'] : this.isVersus ? ['red', 'blue'] : ['coop'];
    const modeMaxHearts = GAME_MODES[this.mode]?.maxHearts ?? null;
    for (const tid of teamIds) {
      this.teams[tid] = {
        id: tid,
        score: 0,
        coins: 0,
        streak: 0,
        maxStreak: 0,
        feverActive: false,
        feverTriggers: 0,
        dishesServed: 0,
        ordersCompleted: 0,
        customersLost: 0,
        burntCount: 0,
        firesExtinguished: 0,
        hearts: modeMaxHearts,
        maxHearts: modeMaxHearts,
        upgrades: { speed: 0, cook: 0, chop: 0, nonstick: 0, patience: 0, tips: 0 },
        customers: [],
        spawnCooldown: 1.0,
        orderIndex: 0,
        powerupCharge: 0,
        heldPowerup: null,
        speedRushTimer: 0,
        chiliSmokeTimer: 0,
        roundOrdersCompleted: 0,
        roundIssued: 0, deliveryCompleted: false, recovery: 0,
        roundOrdersTarget: this.isClassicEndless ? this._ordersForRound(1) : null,
      };
    }

    // Pre-generate a fair synchronized order deck for Versus / Co-op
    this.orderDeck = [];
    this._extendOrderDeck(60);

    // Chefs (keyed by playerId)
    this.chefs = new Map();
    this.shopReady = new Set();

    // Populate initial players
    const players = options.players || [];
    const teamCounts = { coop: 0, red: 0, blue: 0 };
    for (const p of players) {
      this.addChef(p, teamCounts);
    }

    // Spawn AI Sous-Chef if requested in solo/coop, or AI rival in solo Versus!
    if (!this.stage && options.aiHelper && !this.hasTeams) {
      this.addChef({
        id: 'ai_sous_chef',
        name: 'Chef Bot Mochi',
        species: 'cat',
        hat: 'toque',
        apronColor: '#14a6a6',
        team: 'coop',
        isAI: true,
      }, teamCounts);
    }
    if (this.isVersus) {
      const redCount = [...this.chefs.values()].filter((c) => c.team === 'red').length;
      const blueCount = [...this.chefs.values()].filter((c) => c.team === 'blue').length;
      if (redCount === 0) {
        this.addChef({
          id: 'ai_red_1',
          name: 'Bot Chili',
          species: 'fox',
          hat: 'headband',
          apronColor: '#e6493a',
          team: 'red',
          isAI: true,
        }, teamCounts);
      }
      if (blueCount === 0) {
        this.addChef({
          id: 'ai_blue_1',
          name: 'Bot Berry',
          species: 'panda',
          hat: 'crown',
          apronColor: '#2d8cf0',
          team: 'blue',
          isAI: true,
        }, teamCounts);
      }
    }

    this.winner = null;
    this.mvpAwards = [];
  }

  addChef(p, teamCounts = null) {
    const team = this.hasTeams
      ? (p.team === 'blue' ? 'blue' : 'red')
      : 'coop';
    const existingOnTeam = teamCounts
      ? teamCounts[team]++
      : [...this.chefs.values()].filter((c) => c.team === team).length;
    // In a shared kitchen both teams take turns on the same spawn tiles
    const spawns = this.layout.spawns[this._kitchenTeamId(team)];
    const spawn = spawns[(this.sharedKitchen ? this.chefs.size : existingOnTeam) % spawns.length];

    const chef = {
      id: p.id,
      name: p.name || 'Chef',
      avatarUrl: p.avatarUrl || null,
      species: p.species || CHEF_SPECIES[existingOnTeam % CHEF_SPECIES.length].id,
      hat: p.hat || 'toque',
      apronColor: this.hasTeams
        ? (team === 'red' ? '#e6493a' : '#2d8cf0')
        : (p.apronColor || APRON_COLORS[existingOnTeam % APRON_COLORS.length]),
      team,
      isAI: Boolean(p.isAI),
      x: spawn.x + 0.5,
      y: spawn.y + 0.5,
      vx: 0,
      vy: 0,
      facing: this.level?.layout?.compactService ? (existingOnTeam % 2 ? -.42 : .28) : Math.PI,
      hands: [null, null],
      activeHand: 0,
      dashTimer: 0,
      dashCooldown: 0,
      input: { dx: 0, dy: 0 },
      actionQueue: [], // [{ stationId, customerId, path: [{x,y}], targetTile: {x,y} }]
      workingStationId: null, // currently chopping or extinguishing
      workType: null,         // 'chop' | 'extinguish'
      callout: null,          // { text, emoji, timer }
      aiThinkTimer: 0.4 + Math.random() * 0.4,
      stats: {
        dishesServed: 0,
        cashEarned: 0,
        doubleServes: 0,
        chopsDone: 0,
        itemsCooked: 0,
        firesPutOut: 0,
        burntItems: 0,
        distanceMoved: 0,
      },
    };
    this.chefs.set(chef.id, chef);
    return chef;
  }

  removeChef(playerId) {
    const chef = this.chefs.get(playerId);
    if (!chef) return;
    this._cancelWork(chef);
    while (chef.burntStations?.length) disposeStageBurnt(this,chef);
    // Drop held items safely onto nearest empty counter so team doesn't lose progress
    for (let i = 0; i < 2; i++) {
      if (chef.hands[i] && chef.hands[i] !== 'extinguisher') {
        const counter = this._findNearestEmptyCounter(chef.team, chef.x, chef.y);
        if (counter) counter.item = chef.hands[i];
      }
    }
    this.chefs.delete(playerId);
    this.shopReady.delete(playerId);
  }

  // Team that owns the stations and the customer line a chef works with
  _kitchenTeamId(teamId) {
    return this.sharedKitchen ? KITCHEN_TEAM : teamId;
  }

  _kitchenTeam(teamId) {
    return this.teams[this._kitchenTeamId(teamId)];
  }

  emitEvent(type, payload = {}) {
    this.events.push({
      id: this.nextEventId++,
      type,
      ...payload,
    });
  }

  flushEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // 'anything_goes' | 'delivery' | null for the round being played
  get roundSpecial() {
    return this._roundSpecial(this.round);
  }

  // Classic special round for a round number, or null
  _roundSpecial(round) {
    return this.isClassicEndless ? roundRules(this.stage,round).special : null;
  }

  // Orders needed to clear a Classic round: 4, 5, ... capped at 11 from Round 8.
  // DELIVERY ORDER is one big ticket; ANYTHING GOES is 6, 8, then 10 wildcard tickets.
  _ordersForRound(round) {
    return roundRules(this.stage,round).count;
  }

  // Customer positions open in a Classic round: 2, 3, then all 4
  _classicPositions(round) {
    return roundRules(this.stage,round).slots;
  }

  // Serving slots a Classic round may use, centre positions first
  _classicSlots(teamId) {
    const slots = this.layout.servingSlots[teamId];
    const mid = slots.reduce((sum, s) => sum + s.x, 0) / Math.max(1, slots.length);
    return [...slots]
      .sort((a, b) => (Math.abs(a.x - mid) - Math.abs(b.x - mid)) || (a.slotIndex - b.slotIndex))
      .slice(0, this._classicPositions(this.round));
  }

  // Stage tickets use the deck for customer identity, never campaign VIP/prices.
  _stageOrderSpec(deckSpec, team) {
    const menu = this.activeMenu;
    const pick = () => menu[Math.floor(this.rng()*menu.length)].item;
    const base = { species: deckSpec.species, name: deckSpec.name, vip: false };
    const issued = team.roundIssued++;
    const delivery = patience => ({ ...base, items:[...this.stage.delivery], special:'delivery', valueMult:5, basePatience:patience });
    const wildcard = patience => ({ ...base, items:[WILDCARD_ITEM], special:'anything_goes', fixedValue:10, basePatience:patience });
    if (this.sharedKitchen) {
      const vs = this.stage.versus;
      // Deterministic cadence so short 99s matches include all four order types.
      if (issued % 9 === 5) return delivery(vs.deliveryPatience);
      if (issued % 9 === 2) return wildcard(20);
      const tier = issued < 2 ? 0 : Math.floor(this.rng()*4);
      return { ...base, items:Array.from({length:[1,2,2,3][tier]},pick), basePatience:vs.patience[tier] };
    }
    const rules = roundRules(this.stage,this.round);
    const [low,high] = rules.patience;
    if (rules.special === 'anything_goes') return wildcard(Math.round(high-(high-low)*Math.min(issued,5)/5));
    if (rules.special === 'delivery') {
      if (!team.deliveryCompleted && !team.customers.some(c => c.special === 'delivery')) return delivery(high);
      if (issued%3 === 1) return wildcard(low);
    }
    if (this.round === 1 && this.stage.difficulty !== 'pro')
      return { ...base, items:[menu[issued % menu.length].item], basePatience:40 };
    const max = this.round >= 5 || this.stage.difficulty === 'pro' ? 3 : 2;
    const count = 1+Math.floor(this.rng()*max);
    return { ...base, items:Array.from({length:count},pick), basePatience:low+Math.floor(this.rng()*(high-low+1)) };
  }

  _isWildItem(orderItem) {
    return Boolean(orderItem?.wild);
  }

  // Does a held dish satisfy this order item? Wildcards take any servable dish on the active menu.
  _itemFulfils(orderItem, held) {
    if (!held) return false;
    if (this._isWildItem(orderItem)) return this.activeMenuItems.has(held);
    return orderItem.itemId === held;
  }

  // The dish an AI chef should cook for an order item
  _orderItemGoal(orderItem) {
    return this._isWildItem(orderItem) ? this.wildcardGoalItem : orderItem.itemId;
  }

  // === ORDER DECK GENERATION ===
  _extendOrderDeck(count) {
    const menu = this.activeMenu || this.restaurant.menu;
    const tier1 = menu.filter((m) => m.tier === 1);
    const all = menu;
    const vipChance = Math.min(0.55, (this.level?.vipChance ?? 0.08) + (this.levelModifier?.vipBonus || 0));

    for (let i = 0; i < count; i++) {
      const idx = this.orderDeck.length;
      const difficultyWave = Math.floor(idx / 6) + 1;
      const pool = (idx < 3 && tier1.length > 0) ? tier1 : all;

      // Determine how many items on this customer's ticket (1 -> 2 -> 3 as intensity grows)
      let numItems = 1;
      const r = this.rng();
      if (idx >= 3 && idx < 10) {
        numItems = r < 0.45 ? 2 : 1;
      } else if (idx >= 10) {
        numItems = r < 0.25 ? 3 : r < 0.78 ? 2 : 1;
      }

      const items = [];
      for (let k = 0; k < numItems; k++) {
        const pick = pool[Math.floor(this.rng() * pool.length)];
        items.push(pick.item);
      }

      // Base patience scaled by item complexity
      let basePatience = 34;
      for (const itemId of items) {
        const pts = ITEMS[itemId]?.points || 100;
        basePatience += pts >= 180 ? 11 : pts >= 120 ? 7 : 4;
      }
      basePatience = Math.max(28, basePatience - Math.min(8, difficultyWave * 1.1));

      const isVip = idx >= 4 && this.rng() < vipChance;
      this.orderDeck.push({
        items,
        basePatience,
        species: CUSTOMER_SPECIES[Math.floor(this.rng() * CUSTOMER_SPECIES.length)],
        name: CUSTOMER_NAMES[Math.floor(this.rng() * CUSTOMER_NAMES.length)],
        vip: isVip,
      });
    }
  }

  _spawnCustomerForTeam(teamId, forcedSpec = null) {
    const team = this.teams[teamId];
    if (!team) return null;
    let slots = this.isClassicEndless ? this._classicSlots(teamId) : this.layout.servingSlots[teamId];
    if (this.sharedKitchen && !forcedSpec) slots = slots.filter((_,i) => this.elapsedTime >= this.stage.versus.slotDelays[i]);
    const usedSlots = new Set(team.customers.map((c) => c.slotIndex));
    const freeSlots = slots.filter((s) => !usedSlots.has(s.slotIndex));
    if (freeSlots.length === 0) return null;

    const slot = freeSlots[Math.floor(this.rng() * freeSlots.length)];
    let spec = forcedSpec;
    if (!spec) {
      if (team.orderIndex >= this.orderDeck.length) {
        this._extendOrderDeck(30);
      }
      spec = this.orderDeck[team.orderIndex++];
    }

    // Classic builds each ticket for the current round; the deck only supplies the first dish and the customer.
    if (!forcedSpec && this.stage) spec = this._stageOrderSpec(spec,team);

    const patienceMult = (1 + team.upgrades.patience * 0.22) * (this.levelModifier?.patienceMult || 1.0);
    const waveScale = this.mode === 'endless' ? Math.max(0.72, 1 - (this.wave - 1) * 0.05) : 1;
    const vipScale = spec.vip ? 0.78 : 1;
    let maxPatience = Math.round(spec.basePatience * patienceMult * waveScale * vipScale);
    if (this.stage) maxPatience = spec.basePatience;

    const customer = {
      id: this.nextCustomerId++,
      team: teamId,
      slotIndex: slot.slotIndex,
      x: slot.buyerX ?? slot.x + 0.5,
      y: slot.buyerZ ?? slot.y - 0.65,
      species: spec.species,
      name: spec.name,
      vip: Boolean(spec.vip),
      items: spec.items.map((itemId) => (itemId === WILDCARD_ITEM
        ? { itemId, wild: true, served: false }
        : { itemId, served: false })),
      patience: maxPatience,
      maxPatience,
      spawnedAt: this.elapsedTime,
    };
    if (spec.special) customer.special = spec.special;
    if (spec.fixedValue) customer.fixedValue = spec.fixedValue; // order value regardless of the dish served
    if (spec.valueMult) customer.valueMult = spec.valueMult;

    team.customers.push(customer);
    this.emitEvent('customer_arrived', {
      team: teamId,
      customerId: customer.id,
      x: customer.x,
      y: customer.y,
      vip: customer.vip,
    });
    return customer;
  }

  // === INPUT & COMMANDS ===
  setMoveInput(playerId, dx, dy) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return;
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      chef.input.dx = dx / Math.max(1, len);
      chef.input.dy = dy / Math.max(1, len);
      // Direct keyboard input overrides queued path & breaks active chopping
      chef.actionQueue = [];
      this._cancelWork(chef);
    } else {
      chef.input.dx = 0;
      chef.input.dy = 0;
    }
  }

  triggerDash(playerId) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return;
    if (chef.dashCooldown <= 0) {
      chef.dashTimer = CHEF_DASH_DURATION;
      chef.dashCooldown = CHEF_DASH_COOLDOWN;
      this.emitEvent('chef_dash', { playerId, x: chef.x, y: chef.y });
    }
  }

  swapHands(playerId) {
    const chef = this.chefs.get(playerId);
    if (!chef) return;
    const tmp = chef.hands[0];
    chef.hands[0] = chef.hands[1];
    chef.hands[1] = tmp;
  }

  combineHands(playerId) {
    if (this.stage) return false;
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return false;
    const [a, b] = chef.hands;
    const merged = combineItems(a, b);
    if (merged) {
      chef.hands[0] = merged;
      chef.hands[1] = null;
      this.emitEvent('item_combined', { playerId, item: merged, x: chef.x, y: chef.y });
      return true;
    }
    return false;
  }

  triggerCallout(playerId, text, emoji) {
    const chef = this.chefs.get(playerId);
    if (!chef) return;
    chef.callout = { text: String(text).slice(0, 18), emoji: String(emoji || ''), timer: 2.6 };
    this.emitEvent('callout', { playerId, text: chef.callout.text, emoji: chef.callout.emoji });
  }

  activatePowerup(playerId) {
    if (!this.isVersus || !this.enablePowerups || this.phase !== 'playing') return false;
    const chef = this.chefs.get(playerId);
    if (!chef) return false;
    const team = this.teams[chef.team];
    if (!team || !team.heldPowerup) return false;

    const powerupId = team.heldPowerup;
    const def = PVP_POWERUPS[powerupId];
    if (!def) return false;
    team.heldPowerup = null;

    const rivalId = chef.team === 'red' ? 'blue' : 'red';
    const rival = this.teams[rivalId];

    if (powerupId === 'speed_rush') {
      team.speedRushTimer = def.duration;
    } else if (powerupId === 'flash_cook') {
      for (const st of this.stations.values()) {
        if (st.team === chef.team && (st.state === 'cooking' || st.state === 'brewing')) {
          this._finishAppliance(st);
        }
      }
    } else if (powerupId === 'spicy_vip' && rival) {
      const pool = this.restaurant.menu;
      const a = pool[Math.floor(this.rng() * pool.length)].item;
      const b = pool[Math.floor(this.rng() * pool.length)].item;
      this._spawnCustomerForTeam(rivalId, {
        items: [a, b],
        basePatience: 28,
        species: 'fox',
        name: 'VIP Critic',
        vip: true,
      });
    } else if (powerupId === 'chili_smoke' && rival) {
      rival.chiliSmokeTimer = def.duration;
    }

    this.emitEvent('powerup_used', {
      playerId,
      team: chef.team,
      rivalTeam: rivalId,
      powerupId,
      name: def.name,
      icon: def.icon,
    });
    return true;
  }

  clearQueue(playerId) {
    const chef = this.chefs.get(playerId);
    if (!chef) return;
    chef.actionQueue = [];
  }

  queueStationAction(playerId, stationId, replace = false) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return false;
    const station = this.stations.get(stationId);
    if (!station || station.type === 'divider' || station.type === 'pillar') return false;
    if (this.isVersus && station.team !== chef.team) return false;

    if (replace) {
      this._cancelWork(chef);
      chef.actionQueue = [];
    }
    if (chef.actionQueue.length >= MAX_ACTION_QUEUE) {
      return false;
    }

    // Determine starting tile for pathfinding (end of existing queue, or chef's current tile)
    const lastAction = chef.actionQueue[chef.actionQueue.length - 1];
    const startX = lastAction ? lastAction.targetTile.x : Math.floor(chef.x);
    const startY = lastAction ? lastAction.targetTile.y : Math.floor(chef.y);

    // Find best walkable tile adjacent to station
    const adj = this._findBestAdjacentTile(station.x, station.y, startX, startY, chef.team);
    if (!adj) return false;

    const path = this._findPath(startX, startY, adj.x, adj.y, chef.team);
    if (!path) return false;

    // If chef was walking via keyboard, clear keyboard velocity
    chef.input.dx = 0;
    chef.input.dy = 0;

    chef.actionQueue.push({
      stationId: station.id,
      stationX: station.x,
      stationY: station.y,
      targetTile: adj,
      path,
    });

    return true;
  }

  queueWalkTile(playerId, gx, gy, replace = false) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return false;
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    if (!this._isTileWalkable(tx, ty, chef.team)) return false;

    if (!replace && chef.actionQueue.length >= MAX_ACTION_QUEUE) return false;
    const previous = replace ? null : chef.actionQueue.at(-1);
    const startX = previous?.targetTile.x ?? Math.floor(chef.x);
    const startY = previous?.targetTile.y ?? Math.floor(chef.y);
    const path = this._findPath(startX, startY, tx, ty, chef.team);
    if (!path) return false;

    this._cancelWork(chef);
    chef.input.dx = 0;
    chef.input.dy = 0;
    if (replace) chef.actionQueue.length = 0;
    chef.actionQueue.push({
      stationId: null,
      walkOnly: true,
      stationX: tx,
      stationY: ty,
      targetTile: { x: tx, y: ty },
      path,
    });
    return true;
  }

  queueCustomerAction(playerId, customerId, replace = false) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return false;
    const kitchenId = this._kitchenTeamId(chef.team);
    const customer = this.teams[kitchenId]?.customers.find((c) => c.id === customerId);
    if (!customer) return false;

    // Find the serve_window station matching this customer's slotIndex
    for (const st of this.stations.values()) {
      if (st.team === kitchenId && st.type === 'serve_window' && st.slotIndex === customer.slotIndex) {
        return this.queueStationAction(playerId, st.id, replace);
      }
    }
    return false;
  }

  // Keyboard Space/E interact with nearest facing station
  interactNearest(playerId) {
    const chef = this.chefs.get(playerId);
    if (!chef || this.phase !== 'playing') return false;

    const fx = Math.sin(chef.facing);
    const fy = Math.cos(chef.facing);
    let best = null;
    let bestScore = Infinity;

    for (const st of this.stations.values()) {
      if (st.type === 'divider' || st.type === 'pillar') continue;
      if (this.isVersus && st.team !== chef.team) continue;
      const sx = st.x + 0.5;
      const sy = st.y + 0.5;
      const dist = Math.hypot(sx - chef.x, sy - chef.y);
      if (dist > CHEF_INTERACT_RANGE) continue;
      const dot = ((sx - chef.x) * fx + (sy - chef.y) * fy) / Math.max(0.01, dist);
      // Prefer station chef is facing, fall back to closest reachable
      const score = dist - dot * 0.55;
      if (score < bestScore) {
        bestScore = score;
        best = st;
      }
    }

    if (best) {
      return this._interactWithStation(chef, best);
    }
    return false;
  }

  // Upgrade shop actions (Endless Shift mode)
  buyUpgrade(playerId, upgradeId) {
    if (this.phase !== 'shop') return false;
    const chef = this.chefs.get(playerId);
    const team = chef ? this.teams[chef.team] : this.teams.coop;
    if (!team) return false;

    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;

    if (def.consumable && upgradeId === 'heart') {
      if (team.hearts >= team.maxHearts) return false;
      const cost = def.costs[0];
      if (team.coins < cost) return false;
      team.coins -= cost;
      team.hearts = Math.min(team.maxHearts, team.hearts + 1);
      this.emitEvent('upgrade_bought', { playerId, upgradeId, level: team.hearts, name: def.name });
      return true;
    }

    const curLvl = team.upgrades[upgradeId] || 0;
    if (curLvl >= def.maxLevel) return false;
    const cost = def.costs[curLvl];
    if (team.coins < cost) return false;

    team.coins -= cost;
    team.upgrades[upgradeId] = curLvl + 1;
    this.emitEvent('upgrade_bought', { playerId, upgradeId, level: curLvl + 1, name: def.name });
    return true;
  }

  markShopReady(playerId) {
    if (this.phase !== 'shop') return;
    this.shopReady.add(playerId);
    const humanIds = [...this.chefs.values()].filter((c) => !c.isAI).map((c) => c.id);
    if (humanIds.length === 0 || humanIds.every((id) => this.shopReady.has(id))) {
      this._startNextWave();
    }
  }

  _startNextWave() {
    this.wave += 1;
    this.phase = 'countdown';
    this.countdownTimer = 2.0;
    this.timeRemaining = GAME_MODES.endless.waveDuration + Math.min(20, (this.wave - 1) * 4);
    this.rushHourActive = false;
    this.shopReady.clear();
    // Clear leftover customers between shifts cleanly
    for (const team of Object.values(this.teams)) {
      team.customers = [];
      team.spawnCooldown = 0.8;
    }
    this.emitEvent('wave_started', { wave: this.wave });
  }

  // === CORE SIMULATION TICK ===
  step(dt = TICK_DT) {
    if (this.phase === 'finished') return;

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.countdownTimer = 0;
        // Round 1 banner lingers while the first customer walks up
        if (this.isClassicEndless) this.roundBannerTimer = 1.4;
        this.emitEvent('shift_started', { wave: this.wave, round: this.round });
        // Immediately spawn 1-2 welcoming customers so action starts on second 1!
        for (const tid of Object.keys(this.teams)) {
          if (this._kitchenTeamId(tid) !== tid) continue; // scoring-only team in a shared kitchen
          this._spawnCustomerForTeam(tid);
          this.teams[tid].spawnCooldown = 3.5;
        }
      }
      return;
    }

    if (this.phase === 'shop') {
      this.shopTimer -= dt;
      if (this.shopTimer <= 0) {
        this._startNextWave();
      }
      return;
    }

    // === PLAYING PHASE ===
    this.elapsedTime += dt;
    if (this.roundBannerTimer > 0) this.roundBannerTimer = Math.max(0, this.roundBannerTimer - dt);
    if (this.roundClearTimer > 0) this.roundClearTimer = Math.max(0, this.roundClearTimer - dt);

    // Classic is untimed: its Rush Rounds are triggered by round progression instead
    if (this.isTimed) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);

      // Check Rush Hour transition
      const rushThreshold = this.mode === 'endless'
        ? 16
        : (this.level?.rushHourAt || GAME_MODES[this.mode].rushHourThreshold || 35);
      if (!this.rushHourActive && this.timeRemaining <= rushThreshold && this.timeRemaining > 0) {
        this.rushHourActive = true;
        this.emitEvent('rush_hour', { wave: this.wave });
      }
    }

    // Update team buffs & customer spawning / patience
    const levelPace = this.level?.spawnPace || 1.0;
    for (const team of Object.values(this.teams)) {
      if (team.speedRushTimer > 0) team.speedRushTimer = Math.max(0, team.speedRushTimer - dt);
      if (team.chiliSmokeTimer > 0) team.chiliSmokeTimer = Math.max(0, team.chiliSmokeTimer - dt);

      // In a shared kitchen only the kitchen team has a customer line
      if (this._kitchenTeamId(team.id) !== team.id) continue;

      // Customer spawning
      const activeChefsOnTeam = Math.max(1, this.sharedKitchen
        ? this.chefs.size
        : [...this.chefs.values()].filter((c) => c.team === team.id).length);
      const baseInterval = (this.rushHourActive ? 5.6 : 8.5) * levelPace;
      const teamScale = 1 / (1 + (activeChefsOnTeam - 1) * 0.28);
      const waveScale = this.mode === 'endless' ? Math.max(0.55, 1 - (this.wave - 1) * 0.08) : 1;
      let spawnInterval = Math.max(3.0, baseInterval * teamScale * waveScale);
      let maxCustomers = 4;
      if (this.isClassicEndless) {
        const roundSpawnScale = Math.max(0.36, Math.pow(0.89, this.round - 1));
        const classicInterval = (this.rushHourActive ? 5.2 : 7.8) * levelPace;
        // ANYTHING GOES tickets are short-fused, so they never arrive faster than every 3 s
        const minInterval = this.roundSpecial === 'anything_goes' ? 3.0 : 1.8;
        spawnInterval = Math.max(minInterval, classicInterval * teamScale * roundSpawnScale);
        maxCustomers = Math.min(this._classicPositions(this.round),team.roundOrdersTarget-team.roundOrdersCompleted);
      }
      if (this.sharedKitchen && team.roundIssued < 4) spawnInterval = 3;
      if (team.recovery > 0) { team.recovery = Math.max(0,team.recovery-dt); continue; }

      team.spawnCooldown -= dt;
      // The WELL DONE pause between rounds is the one time the dining room may sit empty
      if (team.customers.length === 0 && team.spawnCooldown > 1.2 && this.roundClearTimer <= 0) {
        team.spawnCooldown = 1.2; // Never leave an empty dining room!
      }
      if (team.spawnCooldown <= 0 && team.customers.length < maxCustomers) {
        this._spawnCustomerForTeam(team.id);
        team.spawnCooldown = spawnInterval;
      }

      // Customer patience decay
      for (let i = team.customers.length - 1; i >= 0; i--) {
        const cust = team.customers[i];
        cust.patience -= dt;
        if (cust.patience <= 0) {
          team.customers.splice(i, 1);
          team.customersLost += 1;
          team.streak = 0;
          team.feverActive = false;
          // A walkout from a shared line costs neither team anything
          let penalty = 0;
          if (team.hearts !== null) {
            team.hearts = Math.max(0, team.hearts - 1);
          } else if (!this.sharedKitchen) {
            penalty = 50;
            team.score = Math.max(0, team.score - penalty);
          }
          this.emitEvent('customer_left', {
            team: team.id,
            customerId: cust.id,
            x: cust.x,
            y: cust.y,
            heartsRemaining: team.hearts,
            penalty,
          });
          if (team.hearts !== null && team.hearts <= 0) {
            this._finishMatch('hearts_depleted');
            return;
          }
          if (this.isClassicEndless) { team.recovery = 5; break; }
        }
      }
    }

    // Update stations (cooking, burning, fire, drink brewing, auto-prep chopping)
    this._updateStations(dt);

    // Update chefs (movement, pathfinding, chopping, extinguishing, AI)
    for (const chef of this.chefs.values()) {
      if (chef.callout) {
        chef.callout.timer -= dt;
        if (chef.callout.timer <= 0) chef.callout = null;
      }
      if (chef.dashTimer > 0) chef.dashTimer = Math.max(0, chef.dashTimer - dt);
      if (chef.dashCooldown > 0) chef.dashCooldown = Math.max(0, chef.dashCooldown - dt);

      if (chef.isAI) {
        this._updateAiChef(chef, dt);
      }

      this._updateChefMovementAndWork(chef, dt);
    }

    // Check timer expiry
    if (this.isTimed && this.timeRemaining <= 0) {
      if (this.mode === 'endless') {
        // Wave cleared! Enter Upgrade Shop!
        this.phase = 'shop';
        this.shopTimer = 25;
        this.shopReady.clear();
        // Extinguish any active fires gracefully at wave end
        for (const st of this.stations.values()) {
          if (st.onFire) {
            st.onFire = false;
            st.item = null;
            st.state = 'idle';
          }
        }
        this.emitEvent('wave_cleared', { wave: this.wave, coins: this.teams.coop.coins });
      } else {
        this._finishMatch('time_up');
      }
    }
  }

  _updateStations(dt) {
    const modCookMult = this.levelModifier?.cookMult || 1.0;
    for (const st of this.stations.values()) {
      if (this.stage) { tickStageStation(this,st,dt); continue; }
      const team = this.teams[st.team];
      if (!team) continue;

      const cookUpgrade = 1 + team.upgrades.cook * 0.2;
      const smokePenalty = team.chiliSmokeTimer > 0 ? 0.75 : 1.0;
      const cookSpeed = cookUpgrade * smokePenalty * modCookMult;
      const nonstickMult = 1 + team.upgrades.nonstick * 0.4;

      // Discord Chef Showdown Auto-Prep: chopping boards keep chopping passively (0.65x) even after chef sprints away!
      if (st.type === 'chopping_board' && st.state === 'chopping' && st.item && !st.reservedBy) {
        const rec = CHOP_RECIPES[st.item];
        if (rec) {
          const passiveChopSpeed = 0.65 * (1 + team.upgrades.chop * 0.3) * modCookMult;
          st.cookElapsed += dt * passiveChopSpeed;
          st.progress = Math.min(1, st.cookElapsed / rec.time);
          if (st.progress >= 1) {
            st.item = rec.output;
            st.state = 'idle';
            st.progress = 0;
            st.cookElapsed = 0;
            this.emitEvent('chop_done', {
              playerId: null,
              stationId: st.id,
              item: rec.output,
              autoPrep: true,
              x: st.x + 0.5,
              y: st.y + 0.5,
            });
          }
        } else {
          st.state = 'idle';
          st.progress = 0;
          st.cookElapsed = 0;
        }
        continue;
      }

      // Drink brewing
      if (DRINK_STATIONS[st.type] && st.state === 'brewing') {
        const def = DRINK_STATIONS[st.type];
        st.cookElapsed += dt * cookSpeed;
        st.progress = Math.min(1, st.cookElapsed / def.brewTime);
        if (st.progress >= 1) {
          this._finishAppliance(st);
        }
        continue;
      }

      // Cooking appliances
      const appRecipes = APPLIANCE_RECIPES[st.type];
      if (!appRecipes || !st.item) continue;

      if (st.state === 'cooking') {
        const rec = appRecipes[st.item];
        if (!rec) continue;
        st.cookElapsed += dt * cookSpeed;
        st.progress = Math.min(1, st.cookElapsed / rec.cookTime);
        if (st.progress >= 1) {
          this._finishAppliance(st);
        }
      } else if (st.state === 'done') {
        // Find recipe that produced st.item to know burn time
        const rec = Object.values(appRecipes).find((r) => r.output === st.item);
        if (rec) {
          const burnWindow = rec.burnTime * nonstickMult;
          st.cookElapsed += dt;
          st.burnProgress = Math.min(1, st.cookElapsed / burnWindow);
          if (st.burnProgress >= 1) {
            st.item = 'burnt';
            st.state = 'burnt';
            st.cookElapsed = 0;
            st.fireProgress = 0;
            team.burntCount += 1;
            this.emitEvent('food_burnt', {
              team: st.team,
              stationId: st.id,
              x: st.x + 0.5,
              y: st.y + 0.5,
            });
          }
        }
      } else if (st.state === 'burnt' && !st.onFire) {
        const fireDelay = 4.2 * nonstickMult;
        st.cookElapsed += dt;
        st.fireProgress = Math.min(1, st.cookElapsed / fireDelay);
        if (st.fireProgress >= 1) {
          st.onFire = true;
          st.extinguishProgress = 0;
          this.emitEvent('kitchen_fire', {
            team: st.team,
            stationId: st.id,
            x: st.x + 0.5,
            y: st.y + 0.5,
          });
        }
      }
    }
  }

  _finishAppliance(st) {
    if (DRINK_STATIONS[st.type]) {
      st.item = DRINK_STATIONS[st.type].output;
      st.state = 'done';
      st.progress = 1;
      st.cookElapsed = 0;
      st.burnProgress = 0;
      this.emitEvent('cook_done', {
        team: st.team,
        stationId: st.id,
        item: st.item,
        x: st.x + 0.5,
        y: st.y + 0.5,
      });
      return;
    }

    const appRecipes = APPLIANCE_RECIPES[st.type];
    const rec = appRecipes?.[st.item];
    if (rec) {
      st.item = rec.output;
      st.state = 'done';
      st.progress = 1;
      st.cookElapsed = 0;
      st.burnProgress = 0;
      this.emitEvent('cook_done', {
        team: st.team,
        stationId: st.id,
        item: st.item,
        x: st.x + 0.5,
        y: st.y + 0.5,
      });
    }
  }

  _cancelWork(chef) {
    if (chef.workingStationId) {
      const st = this.stations.get(chef.workingStationId);
      if (st && st.reservedBy === chef.id) {
        st.reservedBy = null;
        // Keep chopping boards in 'chopping' state so Auto-Prep continues passively when chef multitasks!
        if (st.state === 'chopping' && (!st.item || !CHOP_RECIPES[st.item])) {
          st.state = 'idle';
        }
      }
      chef.workingStationId = null;
      chef.workType = null;
    }
  }

  // Helper: Give item to chef with Discord Chef Showdown Instant Auto-Combine!
  _giveItemToChef(chef, item, x, y) {
    if (!item) return false;
    // 1. Instant Auto-Combine if either hand combines cleanly with the picked-up item!
    for (const idx of [0, 1]) {
      const merged = combineItems(chef.hands[idx], item);
      if (merged) {
        chef.hands[idx] = merged;
        this.emitEvent('item_combined', { playerId: chef.id, item: merged, x, y });
        return true;
      }
    }
    // 2. Otherwise place into first free hand
    const slot = chef.hands[0] === null ? 0 : chef.hands[1] === null ? 1 : -1;
    if (slot !== -1) {
      chef.hands[slot] = item;
      this.emitEvent('pickup', { playerId: chef.id, item, x, y });
      return true;
    }
    return false;
  }

  _updateChefMovementAndWork(chef, dt) {
    const team = this.teams[chef.team];
    const speedUpgrade = 1 + (team?.upgrades.speed || 0) * 0.16;
    const rushBuff = (team?.speedRushTimer || 0) > 0 ? 1.35 : 1.0;
    const feverBuff = team?.feverActive ? 1.22 : 1.0;
    const modSpeed = this.levelModifier?.speedMult || 1.0;
    const dashMult = chef.dashTimer > 0 ? CHEF_DASH_MULTIPLIER : 1.0;
    const speed = CHEF_BASE_SPEED * speedUpgrade * rushBuff * feverBuff * modSpeed * dashMult;

    // 1. Continue active work (chopping with 2x Chef Boost, or extinguishing)
    if (chef.workingStationId) {
      const st = this.stations.get(chef.workingStationId);
      if (!st) {
        this._cancelWork(chef);
      } else if (chef.workType === 'chop') {
        const rec = CHOP_RECIPES[st.item];
        if (!rec) {
          this._cancelWork(chef);
        } else {
          // Active chef standing at chopping board chops over 2x faster (1.45x vs 0.65x auto-prep)!
          const chopSpeed = 1.45 * (1 + (team?.upgrades.chop || 0) * 0.3) * rushBuff * feverBuff;
          st.state = 'chopping';
          st.cookElapsed += dt * chopSpeed;
          st.progress = Math.min(1, st.cookElapsed / rec.time);
          chef.facing = Math.atan2((st.x + 0.5) - chef.x, (st.y + 0.5) - chef.y);
          if (st.progress >= 1) {
            st.item = rec.output;
            st.state = 'idle';
            st.progress = 0;
            st.cookElapsed = 0;
            st.reservedBy = null;
            chef.workingStationId = null;
            chef.workType = null;
            chef.stats.chopsDone += 1;
            // Snappy QoL: auto-pick (and auto-combine!) chopped item right into chef's hands!
            if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
              st.item = null;
            }
            this.emitEvent('chop_done', {
              playerId: chef.id,
              stationId: st.id,
              item: rec.output,
              x: st.x + 0.5,
              y: st.y + 0.5,
            });
          }
          chef.vx = 0;
          chef.vy = 0;
          return;
        }
      } else if (chef.workType === 'extinguish') {
        if (!st.onFire || !chef.hands.includes('extinguisher')) {
          this._cancelWork(chef);
        } else {
          st.extinguishProgress = Math.min(1, st.extinguishProgress + dt / 1.15);
          chef.facing = Math.atan2((st.x + 0.5) - chef.x, (st.y + 0.5) - chef.y);
          if (st.extinguishProgress >= 1) {
            st.onFire = false;
            st.item = null;
            st.state = 'idle';
            st.progress = 0;
            st.cookElapsed = 0;
            st.burnProgress = 0;
            st.fireProgress = 0;
            st.extinguishProgress = 0;
            st.reservedBy = null;
            chef.workingStationId = null;
            chef.workType = null;
            chef.stats.firesPutOut += 1;
            if (team) team.firesExtinguished += 1;
            this.emitEvent('fire_extinguished', {
              playerId: chef.id,
              stationId: st.id,
              x: st.x + 0.5,
              y: st.y + 0.5,
            });
          }
          chef.vx = 0;
          chef.vy = 0;
          return;
        }
      }
    }

    // 2. Direct keyboard movement
    if (Math.abs(chef.input.dx) > 0.01 || Math.abs(chef.input.dy) > 0.01) {
      const mx = chef.input.dx * speed * dt;
      const my = chef.input.dy * speed * dt;
      this._moveChefWithCollision(chef, mx, my);
      chef.vx = chef.input.dx * speed;
      chef.vy = chef.input.dy * speed;
      chef.facing = Math.atan2(chef.input.dx, chef.input.dy);
      chef.stats.distanceMoved += Math.hypot(mx, my);
      return;
    }

    // 3. Action Queue movement (station taps + floor walk taps!)
    if (chef.actionQueue.length > 0) {
      const current = chef.actionQueue[0];
      const st = current.stationId ? this.stations.get(current.stationId) : null;
      if (!current.walkOnly && !st) {
        chef.actionQueue.shift();
        return;
      }

      // Check if we have waypoints left
      while (current.path.length > 0) {
        const wp = current.path[0];
        const tx = wp.x + 0.5;
        const ty = wp.y + 0.5;
        const dist = Math.hypot(tx - chef.x, ty - chef.y);
        if (dist <= 0.14) {
          chef.x = tx;
          chef.y = ty;
          current.path.shift();
        } else {
          const stepDist = Math.min(dist, speed * dt);
          const nx = (tx - chef.x) / dist;
          const ny = (ty - chef.y) / dist;
          this._moveChefWithCollision(chef, nx * stepDist, ny * stepDist);
          chef.vx = nx * speed;
          chef.vy = ny * speed;
          chef.facing = Math.atan2(nx, ny);
          chef.stats.distanceMoved += stepDist;
          return;
        }
      }

      // Arrived at target tile!
      chef.vx = 0;
      chef.vy = 0;
      chef.actionQueue.shift();
      if (!current.walkOnly && st) {
        chef.facing = Math.atan2((st.x + 0.5) - chef.x, (st.y + 0.5) - chef.y);
        this._interactWithStation(chef, st);
      }
      return;
    }

    chef.vx = 0;
    chef.vy = 0;
  }

  _moveChefWithCollision(chef, dx, dy) {
    const r = 0.30;
    const divider = Math.floor(this.layout.width / 2);
    const minX = this.isVersus && chef.team === 'blue' ? divider + 1 + r : r;
    const maxX = this.isVersus && chef.team === 'red' ? divider - r : this.layout.width - r;
    const minY = r;
    const maxY = this.layout.height - r;

    // Try X then Y independently for buttery wall-sliding
    const nx = Math.max(minX, Math.min(maxX, chef.x + dx));
    if (!this._collidesStation(nx, chef.y, r)) {
      chef.x = nx;
    }
    const ny = Math.max(minY, Math.min(maxY, chef.y + dy));
    if (!this._collidesStation(chef.x, ny, r)) {
      chef.y = ny;
    }
  }

  _collidesStation(cx, cy, r) {
    const x0 = Math.floor(cx - r);
    const x1 = Math.floor(cx + r);
    const y0 = Math.floor(cy - r);
    const y1 = Math.floor(cy + r);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        if (this.tileGrid.has(`${gx},${gy}`)) {
          return true;
        }
      }
    }
    return false;
  }

  // === SMART STATION INTERACTION ===
  _interactWithStation(chef, st) {
    const team = this.teams[chef.team];
    const freeHand = () => (chef.hands[0] === null ? 0 : chef.hands[1] === null ? 1 : -1);

    // 1. Fire handling first!
    if (this.stage && st.type !== 'trash' && st.type !== 'serve_window') return useStageStation(this,chef,st);
    if (st.onFire) {
      if (chef.hands.includes('extinguisher')) {
        chef.workingStationId = st.id;
        chef.workType = 'extinguish';
        st.reservedBy = chef.id;
        this.emitEvent('extinguish_start', { playerId: chef.id, x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      } else {
        this.emitEvent('hint', { playerId: chef.id, text: 'Grab Fire Extinguisher!', x: st.x + 0.5, y: st.y + 0.5 });
        return false;
      }
    }

    // 2. Fire Extinguisher Stand
    if (st.type === 'extinguisher_stand') {
      const extIdx = chef.hands.indexOf('extinguisher');
      if (extIdx !== -1) {
        chef.hands[extIdx] = null;
        this.emitEvent('pickup', { playerId: chef.id, item: null, x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      }
      const slot = freeHand();
      if (slot !== -1) {
        chef.hands[slot] = 'extinguisher';
        this.emitEvent('pickup', { playerId: chef.id, item: 'extinguisher', x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      }
      return false;
    }

    // 3. Trash Bin
    if (st.type === 'trash') {
      // Prioritize trashing burnt item first!
      const burntIdx = chef.hands.indexOf('burnt');
      if (burntIdx !== -1) {
        if (this.stage) disposeStageBurnt(this,chef);
        chef.hands[burntIdx] = null;
        this.emitEvent('trash', { playerId: chef.id, x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      }
      for (const idx of [0, 1]) {
        if (chef.hands[idx] && chef.hands[idx] !== 'extinguisher') {
          chef.hands[idx] = null;
          this.emitEvent('trash', { playerId: chef.id, x: st.x + 0.5, y: st.y + 0.5 });
          return true;
        }
      }
      return false;
    }

    // 4. Serving Window -> Serve Customer(s)!
    if (st.type === 'serve_window') {
      return this._tryServeAtWindow(chef, st);
    }

    // 5. Ingredient Crate (Discord Chef Showdown Instant Auto-Combine on Pickup!)
    if (st.type === 'crate') {
      if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
        return true;
      }
      this.emitEvent('hint', { playerId: chef.id, text: 'Hands full!', x: chef.x, y: chef.y });
      return false;
    }

    // 6. Drink Dispensers (Soda / Matcha / Latte / Italian Soda / Ramune / Boba / etc.)
    if (DRINK_STATIONS[st.type]) {
      if (st.state === 'idle') {
        st.state = 'brewing';
        st.cookElapsed = 0;
        st.progress = 0;
        this.emitEvent('brew_start', { playerId: chef.id, stationId: st.id, x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      }
      if (st.state === 'done' && st.item) {
        if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
          st.item = null;
          st.state = 'idle';
          st.progress = 0;
          st.cookElapsed = 0;
          return true;
        }
        this.emitEvent('hint', { playerId: chef.id, text: 'Need a free hand!', x: chef.x, y: chef.y });
      }
      return false;
    }

    // 7. Chopping Board (Auto-Prep + 2x Chef Boost + Instant Auto-Combine pickup!)
    if (st.type === 'chopping_board') {
      if (!st.item) {
        // Put choppable item down & start chopping immediately (keeps auto-prepping even if you sprint away!)
        for (const idx of [0, 1]) {
          if (chef.hands[idx] && CHOP_RECIPES[chef.hands[idx]]) {
            st.item = chef.hands[idx];
            chef.hands[idx] = null;
            st.cookElapsed = 0;
            st.progress = 0;
            st.state = 'chopping';
            st.reservedBy = chef.id;
            chef.workingStationId = st.id;
            chef.workType = 'chop';
            this.emitEvent('chop_start', { playerId: chef.id, stationId: st.id, x: st.x + 0.5, y: st.y + 0.5 });
            return true;
          }
        }
        return false;
      }
      // Board already has an unchopped item -> boost chopping at 2x speed!
      if (CHOP_RECIPES[st.item]) {
        st.reservedBy = chef.id;
        st.state = 'chopping';
        chef.workingStationId = st.id;
        chef.workType = 'chop';
        this.emitEvent('chop_start', { playerId: chef.id, stationId: st.id, x: st.x + 0.5, y: st.y + 0.5 });
        return true;
      }
      // Board has finished item -> instant auto-combine or pick up straight into hand!
      if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
        st.item = null;
        return true;
      }
      this.emitEvent('hint', { playerId: chef.id, text: 'Hands full!', x: chef.x, y: chef.y });
      return false;
    }

    // 8. Cooking Appliances (Grill / Fryer / Rice Cooker / Waffle Iron / Pizza Oven / Pot / Smoker / Steamer / Churner)
    if (APPLIANCE_RECIPES[st.type]) {
      const appRecipes = APPLIANCE_RECIPES[st.type];
      // Empty appliance -> put valid cookable item in
      if (!st.item) {
        for (const idx of [0, 1]) {
          const h = chef.hands[idx];
          if (h && appRecipes[h]) {
            st.item = h;
            chef.hands[idx] = null;
            st.state = 'cooking';
            st.progress = 0;
            st.cookElapsed = 0;
            st.burnProgress = 0;
            st.fireProgress = 0;
            chef.stats.itemsCooked += 1;
            this.emitEvent('cook_start', { playerId: chef.id, stationId: st.id, item: h, x: st.x + 0.5, y: st.y + 0.5 });
            return true;
          }
        }
        return false;
      }

      // Done cooking -> Smart swap with raw item, OR instant auto-combine, OR pick up!
      if (st.state === 'done') {
        // Check if chef holds a raw cookable item for instant 1-tap swap!
        const rawIdx = chef.hands.findIndex((h) => h && appRecipes[h]);
        if (rawIdx !== -1) {
          const cooked = st.item;
          const raw = chef.hands[rawIdx];
          chef.hands[rawIdx] = null;
          // Auto-combine cooked item with chef's other hand if compatible, else place in rawIdx!
          const otherIdx = rawIdx === 0 ? 1 : 0;
          const merged = combineItems(chef.hands[otherIdx], cooked);
          if (merged) {
            chef.hands[otherIdx] = merged;
            this.emitEvent('item_combined', { playerId: chef.id, item: merged, x: st.x + 0.5, y: st.y + 0.5 });
          } else {
            chef.hands[rawIdx] = cooked;
          }
          st.item = raw;
          st.state = 'cooking';
          st.progress = 0;
          st.cookElapsed = 0;
          st.burnProgress = 0;
          st.fireProgress = 0;
          chef.stats.itemsCooked += 1;
          this.emitEvent('cook_start', { playerId: chef.id, stationId: st.id, item: raw, x: st.x + 0.5, y: st.y + 0.5 });
          return true;
        }
        // Auto-combine or pick up straight into hand!
        if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
          st.item = null;
          st.state = 'idle';
          st.progress = 0;
          st.cookElapsed = 0;
          st.burnProgress = 0;
          return true;
        }
        this.emitEvent('hint', { playerId: chef.id, text: 'Hands full!', x: chef.x, y: chef.y });
        return false;
      }

      // Burnt item -> pick up to trash!
      if (st.state === 'burnt') {
        const slot = freeHand();
        if (slot !== -1) {
          chef.hands[slot] = 'burnt';
          st.item = null;
          st.state = 'idle';
          st.progress = 0;
          st.cookElapsed = 0;
          st.burnProgress = 0;
          st.fireProgress = 0;
          chef.stats.burntItems += 1;
          this.emitEvent('pickup', { playerId: chef.id, item: 'burnt', x: st.x + 0.5, y: st.y + 0.5 });
          return true;
        }
      }
      return false;
    }

    // 9. Prep / Assembly Counter
    if (st.type === 'counter') {
      if (st.item) {
        // Instant Auto-Combine straight into chef's hand OR pick up!
        if (this._giveItemToChef(chef, st.item, st.x + 0.5, st.y + 0.5)) {
          st.item = null;
          return true;
        }
        // Otherwise swap with hand 0 (don't drop extinguisher on counter if possible)
        const swapIdx = chef.hands[0] !== 'extinguisher' ? 0 : 1;
        if (chef.hands[swapIdx] !== 'extinguisher') {
          const tmp = st.item;
          st.item = chef.hands[swapIdx];
          chef.hands[swapIdx] = tmp;
          this.emitEvent('place', { playerId: chef.id, item: st.item, x: st.x + 0.5, y: st.y + 0.5 });
          return true;
        }
        return false;
      } else {
        // Empty counter: if chef holds 2 combinable items, merge them onto counter!
        const handMerge = combineItems(chef.hands[0], chef.hands[1]);
        if (handMerge) {
          st.item = handMerge;
          chef.hands[0] = null;
          chef.hands[1] = null;
          this.emitEvent('item_combined', { playerId: chef.id, item: handMerge, x: st.x + 0.5, y: st.y + 0.5 });
          return true;
        }
        // Place first non-empty non-extinguisher item
        for (const idx of [0, 1]) {
          if (chef.hands[idx] && chef.hands[idx] !== 'extinguisher') {
            st.item = chef.hands[idx];
            chef.hands[idx] = null;
            this.emitEvent('place', { playerId: chef.id, item: st.item, x: st.x + 0.5, y: st.y + 0.5 });
            return true;
          }
        }
      }
    }

    return false;
  }

  _tryServeAtWindow(chef, st) {
    const team = this.teams[chef.team];
    if (!team) return false;

    // Prioritize customer standing at this exact window, else check any waiting customer on team
    // (in a shared kitchen that is the one line both teams serve)
    const line = this._kitchenTeam(team.id);
    const directCust = line.customers.find((c) => c.slotIndex === st.slotIndex);
    const candidates = directCust
      ? [directCust, ...line.customers.filter((c) => c.id !== directCust.id)]
      : [...line.customers];

    if (candidates.length === 0) {
      this.emitEvent('hint', { playerId: chef.id, text: 'No customer here!', x: st.x + 0.5, y: st.y + 0.5 });
      return false;
    }

    let servedCount = 0;
    for (const cust of candidates) {
      // A round-clearing order sends the remaining customers home mid-loop
      if (!line.customers.includes(cust)) continue;
      let servedToThisCust = false;
      for (const idx of [0, 1]) {
        const held = chef.hands[idx];
        if (!held || !(this.stage ? this.activeMenuItems.has(held) : ITEMS[held]?.servable)) continue;
        const needed = cust.items.find((it) => !it.served && this._itemFulfils(it, held));
        if (needed) {
          needed.served = true;
          needed.servedBy = chef.id;
          if (this.sharedKitchen) needed.servedTeam = chef.team;
          if (needed.wild) needed.servedItem = held;
          chef.hands[idx] = null;
          chef.stats.dishesServed += 1;
          team.dishesServed += 1;
          servedCount += 1;
          servedToThisCust = true;
          // Refresh customer patience slightly on partial combo serve!
          if (!this.stage || cust.items.some(it => !it.served))
            cust.patience = Math.min(cust.maxPatience, cust.patience + (this.stage ? cust.maxPatience*this.stage.timeExtensionBonus : 6));
          this.emitEvent('dish_served', {
            playerId: chef.id,
            team: chef.team,
            customerId: cust.id,
            item: held,
            x: cust.x,
            y: cust.y + 0.5,
          });
        }
      }

      if (servedToThisCust && cust.items.every((it) => it.served)) {
        this._completeCustomerOrder(chef, team, cust);
      }

      if (!chef.hands[0] && !chef.hands[1]) break;
    }

    // Discord Chef Showdown Double-Serve Bonus: delivering 2 dishes in one stop awards +$35!
    if (servedCount >= 2 && !this.stage) {
      const bonus = 35;
      team.score += bonus;
      team.coins += 20;
      chef.stats.cashEarned += bonus;
      chef.stats.doubleServes += 1;
      this.emitEvent('double_serve', {
        playerId: chef.id,
        team: chef.team,
        bonus,
        x: st.x + 0.5,
        y: st.y + 0.5,
      });
    }

    if (servedCount === 0) {
      this.emitEvent('hint', { playerId: chef.id, text: 'Wrong dish for order!', x: st.x + 0.5, y: st.y + 0.5 });
    }
    return servedCount > 0;
  }

  // `team` is the team of the chef who served the last missing dish: it takes the whole order
  _completeCustomerOrder(chef, team, cust) {
    const line = this._kitchenTeam(team.id);
    const idx = line.customers.findIndex((c) => c.id === cust.id);
    if (idx !== -1) line.customers.splice(idx, 1);

    team.ordersCompleted += 1;

    // Modes without combos keep no streak at all: no multiplier and no Showtime Fever
    if (this.combosEnabled) {
      team.streak += 1;
      if (team.streak > team.maxStreak) team.maxStreak = team.streak;

      // Trigger Discord Chef Showdown SHOWTIME FEVER on streak threshold!
      const feverAt = this.levelModifier?.feverAt || 5;
      if (team.streak >= feverAt && !team.feverActive) {
        team.feverActive = true;
        team.feverTriggers += 1;
        this.emitEvent('showtime_fever', {
          playerId: chef.id,
          team: team.id,
          streak: team.streak,
        });
      }
    }

    const patienceRatio = Math.max(0, cust.patience / cust.maxPatience);
    // Wildcard tickets pay a fixed value; a DELIVERY ORDER pays 5x its dishes
    const basePoints = Math.round(
      (cust.fixedValue || cust.items.reduce((sum, it) => sum + (this.stagePrices[it.itemId] ?? ITEMS[it.itemId]?.points ?? 100), 0))
      * (cust.valueMult || 1) * (this.isClassicEndless ? roundRules(this.stage,this.round).multiplier : 1)
    );
    const comboBonus = cust.items.length >= 3 ? 60 : cust.items.length === 2 ? 25 : 0;

    let speedTipMult = 0;
    let rating = 'ON TIME';
    if (patienceRatio >= 0.62) {
      speedTipMult = 0.5;
      rating = 'FAST!';
    } else if (patienceRatio >= 0.3) {
      speedTipMult = 0.25;
      rating = 'GOOD!';
    }

    const rushTipMult = this.rushHourActive ? 2.0 : 1.0;
    const tipUpgradeMult = 1 + team.upgrades.tips * 0.25;
    const modTipMult = this.levelModifier?.tipMult || 1.0;
    const feverCashMult = team.feverActive ? 1.25 : 1.0;
    const tipPoints = this.stage ? (patienceRatio >= 2/3 ? 4 : patienceRatio >= 1/3 ? 2 : 0)
      : Math.round((basePoints * speedTipMult + comboBonus) * rushTipMult * tipUpgradeMult * modTipMult);
    if (this.stage) rating = tipPoints === 4 ? 'FAST!' : tipPoints === 2 ? 'GOOD!' : 'ON TIME';

    const comboInfo = getComboInfo(this.combosEnabled ? team.streak : 0);
    const totalPoints = Math.round((basePoints + tipPoints) * comboInfo.mult * feverCashMult);
    const coinsEarned = Math.round((basePoints * 0.45 + tipPoints * 0.7) * tipUpgradeMult);

    team.score += totalPoints;
    team.coins += coinsEarned;

    // Shared kitchen: a rival team that served earlier dishes on this ticket just lost it
    const stolenFrom = this.sharedKitchen
      ? (cust.items.find((it) => it.servedTeam && it.servedTeam !== team.id)?.servedTeam || null)
      : null;

    // Attribute earned Cash ($) fairly across contributing chefs for live #1 Crown & End Podium!
    // Dishes a rival team put on a stolen ticket are credited to the chef who took it.
    const contributors = cust.items.map((it) => (
      (stolenFrom && it.servedTeam !== team.id) ? chef.id : (it.servedBy || chef.id)
    ));
    const sharePerDish = Math.round(totalPoints / Math.max(1, contributors.length));
    for (const cid of contributors) {
      const c = this.chefs.get(cid);
      if (c) c.stats.cashEarned += sharePerDish;
    }

    // PvP Showdown Power-up charging (every 3 completed orders grants a boost!)
    let earnedPowerup = null;
    if (this.isVersus && this.enablePowerups && !team.heldPowerup) {
      team.powerupCharge += 1;
      if (team.powerupCharge >= 3) {
        team.powerupCharge = 0;
        const keys = Object.keys(PVP_POWERUPS);
        earnedPowerup = keys[Math.floor(this.rng() * keys.length)];
        team.heldPowerup = earnedPowerup;
      }
    }

    this.emitEvent('order_completed', {
      playerId: chef.id,
      team: team.id,
      customerId: cust.id,
      x: cust.x,
      y: cust.y + 0.5,
      points: totalPoints,
      basePoints,
      special: cust.special || null,
      tip: tipPoints,
      coins: coinsEarned,
      streak: team.streak,
      comboLabel: comboInfo.label,
      feverActive: team.feverActive,
      rating,
      earnedPowerup,
      stolenFrom,
    });
    if (stolenFrom) {
      this.emitEvent('order_stolen', {
        playerId: chef.id,
        team: team.id,
        fromTeam: stolenFrom,
        customerId: cust.id,
        x: cust.x,
        y: cust.y + 0.5,
        points: totalPoints,
      });
    }

    // Advance after scoring so the round-clearing order is paid at the round it was served in
    if (this.isClassicEndless) {
      if (cust.special === 'delivery') team.deliveryCompleted = true;
      this._advanceRoundProgress(team);
    }
  }

  _advanceRoundProgress(team) {
    team.roundOrdersCompleted += 1;
    if (team.roundOrdersCompleted < team.roundOrdersTarget) return;

    const clearedRound = this.round;
    this.round += 1;
    this.wave = this.round;
    team.roundOrdersCompleted = 0;
    team.roundIssued = 0;
    team.deliveryCompleted = false;
    team.roundOrdersTarget = this._ordersForRound(this.round);

    // Round over: anyone still waiting leaves without costing a heart, then
    // WELL DONE shows before GET READY / ROUND N and the next customers.
    team.customers = [];
    this.roundClearTimer = ROUND_CLEAR_TIME;
    this.roundBannerTimer = ROUND_CLEAR_TIME + ROUND_INTRO_TIME;
    team.spawnCooldown = ROUND_CLEAR_TIME + 0.9;
    this.emitEvent('round_cleared', { round: clearedRound, team: team.id });

    // Special rounds are never Rush Rounds
    const wasRush = this.rushHourActive;
    this.rushHourActive = !this.roundSpecial && this.round >= 3 && this.round % 3 === 0;
    if (this.rushHourActive && !wasRush) this.emitEvent('rush_hour', { wave: this.wave, round: this.round });
    this.emitEvent('round_started', {
      round: this.round,
      wave: this.wave,
      rush: this.rushHourActive,
      special: this.roundSpecial,
      specialName: this.roundSpecial ? SPECIAL_ROUNDS[this.roundSpecial].name : null,
    });
  }

  // === PATHFINDING (BFS on 2D kitchen grid) ===
  _isTileWalkable(x, y, teamId) {
    if (x < 0 || y < 0 || x >= this.layout.width || y >= this.layout.height) return false;
    if (this.isVersus) {
      const divider = Math.floor(this.layout.width / 2);
      if (teamId === 'red' && x >= divider) return false;
      if (teamId === 'blue' && x <= divider) return false;
    }
    return !this.tileGrid.has(`${x},${y}`);
  }

  _findBestAdjacentTile(sx, sy, fromX, fromY, teamId) {
    const cardinal = [
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
    ];
    const diagonal = [
      { dx: 1, dy: 1 },
      { dx: 1, dy: -1 },
      { dx: -1, dy: 1 },
      { dx: -1, dy: -1 },
    ];
    for (const dirs of [cardinal, diagonal]) {
      let best = null;
      let bestDist = Infinity;
      for (const d of dirs) {
        const tx = sx + d.dx;
        const ty = sy + d.dy;
        if (!this._isTileWalkable(tx, ty, teamId)) continue;
        const dist = Math.hypot(tx - fromX, ty - fromY);
        if (dist < bestDist) {
          bestDist = dist;
          best = { x: tx, y: ty };
        }
      }
      if (best) return best;
    }
    return null;
  }

  _findPath(startX, startY, goalX, goalY, teamId) {
    if (startX === goalX && startY === goalY) return [{ x: goalX, y: goalY }];
    // Clamp start if chef slightly overlaps border
    const sx = Math.max(0, Math.min(this.layout.width - 1, startX));
    const sy = Math.max(0, Math.min(this.layout.height - 1, startY));
    const queue = [{ x: sx, y: sy }];
    const visited = new Set([`${sx},${sy}`]);
    const parent = new Map();

    const dirs = [
      [0, 1], [0, -1], [1, 0], [-1, 0],
    ];

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === goalX && cur.y === goalY) {
        const path = [];
        let node = cur;
        while (node) {
          path.push(node);
          node = parent.get(`${node.x},${node.y}`);
        }
        path.reverse();
        return path.slice(1); // omit current tile
      }
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (!this._isTileWalkable(nx, ny, teamId)) continue;
        visited.add(key);
        parent.set(key, cur);
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  _findNearestEmptyCounter(teamId, x, y) {
    const kitchenId = this._kitchenTeamId(teamId);
    let best = null;
    let bestDist = Infinity;
    for (const st of this.stations.values()) {
      if (st.team === kitchenId && st.type === 'counter' && !st.item) {
        const d = Math.hypot(st.x + 0.5 - x, st.y + 0.5 - y);
        if (d < bestDist) {
          bestDist = d;
          best = st;
        }
      }
    }
    return best;
  }

  // === SMART AI SOUS-CHEF / AI RIVAL ===
  _updateAiChef(chef, dt) {
    if (chef.workingStationId || chef.actionQueue.length > 0) return;
    chef.aiThinkTimer -= dt;
    if (chef.aiThinkTimer > 0) return;
    chef.aiThinkTimer = 0.42;

    const team = this.teams[chef.team];
    if (!team) return;

    // In a shared kitchen every chef uses the same stations and the same customer line
    const kitchenId = this._kitchenTeamId(chef.team);
    const customers = this.teams[kitchenId].customers;
    const teamStations = [...this.stations.values()].filter((s) => s.team === kitchenId);
    const trash = teamStations.find((s) => s.type === 'trash');
    const goTo = (st) => {
      if (st) this.queueStationAction(chef.id, st.id, true);
    };
    // Trash one specific hand (the bin empties hand 0 first unless it is the extinguisher)
    const trashHand = (idx) => {
      if (!trash) return false;
      if (idx === 1 && chef.hands[0] && chef.hands[0] !== 'extinguisher') this.swapHands(chef.id);
      goTo(trash);
      return true;
    };

    // Activate earned PvP powerup automatically!
    if (this.isVersus && team.heldPowerup) {
      this.activatePowerup(chef.id);
    }

    // 1. Extinguish fire!
    const burning = teamStations.find((s) => s.onFire);
    if (burning) {
      if (chef.hands.includes('extinguisher')) {
        this.queueStationAction(chef.id, burning.id, true);
      } else {
        const stand = teamStations.find((s) => s.type === 'extinguisher_stand');
        if (stand) this.queueStationAction(chef.id, stand.id, true);
      }
      return;
    }

    // Put back extinguisher if no fire
    if (chef.hands.includes('extinguisher')) {
      const stand = teamStations.find((s) => s.type === 'extinguisher_stand');
      if (stand) this.queueStationAction(chef.id, stand.id, true);
      return;
    }

    // 2. Trash burnt food in hands
    if (chef.hands.includes('burnt')) {
      if (trash) this.queueStationAction(chef.id, trash.id, true);
      return;
    }

    // Dishes the open orders want, most impatient customer first
    const byUrgency = [...customers].sort((a, b) => a.patience - b.patience);
    const orderGoals = byUrgency.flatMap((c) => c.items.filter((it) => !it.served).map((it) => this._orderItemGoal(it)));
    const acceptGoals = new Set(orderGoals);
    if (byUrgency.some((c) => c.items.some((it) => !it.served && this._isWildItem(it)))) {
      for (const id of this.activeMenuItems) acceptGoals.add(id); // a wildcard takes any menu dish
    }
    // Can this item still end up in a dish somebody ordered?
    const isUseful = (item) => {
      if (!item || item === 'extinguisher' || item === 'burnt') return false;
      for (const g of acceptGoals) if (aiLeadsTo(item, g)) return true;
      return false;
    };
    // Determine active unfulfilled dishes & ingredients currently needed by customers
    const neededSet = new Set(orderGoals);
    for (const orderId of orderGoals) {
      const m = this.restaurant.menu.find((x) => x.item === orderId);
      if (m) m.recipe.forEach((r) => neededSet.add(r));
    }
    const shouldCookItem = (itemId, appType) => {
      const out = APPLIANCE_RECIPES[appType]?.[itemId]?.output;
      if (!out) return false;
      // Don't prematurely bake a partial dish (e.g., raw_margherita) if nobody wants its baked form
      if (ITEMS[out]?.servable && !neededSet.has(out)) return false;
      return isUseful(out);
    };
    // Taking food out of a finished appliance swaps in a held raw item it accepts: only allow wanted swaps
    const swapOk = (st) => orderGoals.length === 0
      || chef.hands.every((h) => !h || !APPLIANCE_RECIPES[st.type]?.[h] || shouldCookItem(h, st.type));

    // 3. Rescue cooked/done food from appliances before it burns!
    const hasFreeHand = chef.hands.includes(null);
    if (hasFreeHand) {
      const doneApp = teamStations.find(
        (s) => APPLIANCE_RECIPES[s.type] && s.state === 'done' && s.burnProgress > 0.3 && swapOk(s)
      );
      if (doneApp) {
        this.queueStationAction(chef.id, doneApp.id, true);
        return;
      }
    }

    // 4. Serve any matching finished dish in hand!
    for (const cust of byUrgency) {
      for (const h of chef.hands) {
        if (h && ITEMS[h]?.servable && cust.items.some((it) => !it.served && this._itemFulfils(it, h))) {
          const win = teamStations.find((s) => s.type === 'serve_window' && s.slotIndex === cust.slotIndex);
          if (win) {
            this.queueStationAction(chef.id, win.id, true);
            return;
          }
        }
      }
    }

    if (orderGoals.length === 0) return;
    // What picking `item` up would leave in hand (pickups auto-combine with a held item first)
    const pickResult = (item) => {
      for (const h of chef.hands) {
        const merged = combineItems(h, item);
        if (merged) return merged;
      }
      return hasFreeHand ? item : null;
    };
    const pickOk = (item) => isUseful(pickResult(item));
    const emptyCounters = teamStations.filter((s) => s.type === 'counter' && !s.item);
    const findEmptyCounter = () => this._findNearestEmptyCounter(chef.team, chef.x, chef.y);

    // Stall watchdog: no dish served on this line for a while -> free a hand or a counter
    const servedMark = this.sharedKitchen
      ? Object.values(this.teams).reduce((sum, t) => sum + t.dishesServed, 0)
      : team.dishesServed;
    if (chef.aiServedMark !== servedMark || chef.aiProgressAt === undefined) {
      chef.aiServedMark = servedMark;
      chef.aiProgressAt = this.elapsedTime;
      chef.aiStallStrikes = 0;
    }
    const stalled = this.elapsedTime - chef.aiProgressAt > AI_STALL_SECONDS;
    if (stalled) {
      chef.aiProgressAt = this.elapsedTime; // at most one recovery per window
      chef.aiStallStrikes = (chef.aiStallStrikes || 0) + 1;
      // Least useful first: nobody needs it < not for the most urgent order < needed right now
      const rank = (h) => (!isUseful(h) ? 0 : aiLeadsTo(h, orderGoals[0]) ? 2 : 1);
      const held = [0, 1].filter((i) => chef.hands[i]).sort((a, b) => rank(chef.hands[a]) - rank(chef.hands[b]));
      if (held.length > 0 && (rank(chef.hands[held[0]]) < 2 || chef.aiStallStrikes >= 2)) {
        if (trashHand(held[0])) return;
      }
    }

    // 4b. Never carry food nobody ordered: bin it so both hands stay usable
    const uselessIdx = [0, 1].find((i) => chef.hands[i] && !isUseful(chef.hands[i]));
    if (uselessIdx !== undefined && trashHand(uselessIdx)) return;

    // 5. Combine items in own hands if useful!
    const handMerge = combineItems(chef.hands[0], chef.hands[1]);
    if (handMerge && isUseful(handMerge)) {
      this.combineHands(chef.id);
      return;
    }

    // 6. If holding choppable item -> take to empty chopping board
    if (chef.hands.some((h) => h && CHOP_RECIPES[h])) {
      const distance = s => Math.abs(s.x + .5 - chef.x) + Math.abs(s.y + .5 - chef.y);
      const board = teamStations.filter(s => s.type === 'chopping_board' && !s.item)
        .sort((a, b) => distance(a) - distance(b))[0];
      if (board) {
        this.queueStationAction(chef.id, board.id, true);
        return;
      }
    }

    // 7. If holding raw cookable item -> take to empty appliance (unless it's a partial assembly awaiting more toppings!)
    for (const h of chef.hands) {
      if (!h) continue;
      const app = teamStations.find((s) => shouldCookItem(h, s.type) && !s.item);
      if (app) {
        this.queueStationAction(chef.id, app.id, true);
        return;
      }
    }

    // 7b. If a counter holds a cookable dish ready for an appliance and an appliance is free -> grab it!
    if (hasFreeHand) {
      const rawCounter = teamStations.find((s) => {
        if (s.type !== 'counter' || !s.item || pickResult(s.item) !== s.item) return false;
        return teamStations.some((app) => !app.item && shouldCookItem(s.item, app.type));
      });
      if (rawCounter) {
        this.queueStationAction(chef.id, rawCounter.id, true);
        return;
      }
    }

    // 8. If holding item that combines with something on a counter into a wanted dish -> combine!
    for (const h of chef.hands) {
      if (!h) continue;
      const counter = teamStations.find((s) => s.type === 'counter' && s.item && isUseful(combineItems(s.item, h))
        && pickOk(s.item));
      if (counter) {
        this.queueStationAction(chef.id, counter.id, true);
        return;
      }
    }

    // 8b. Counters filling up (or a stall) -> clear food nobody ordered so there is room to work
    if (hasFreeHand && (emptyCounters.length <= 1 || stalled)) {
      const junk = teamStations.find((s) => s.type === 'counter' && s.item && !isUseful(s.item)
        && chef.hands.every((h) => !combineItems(h, s.item)));
      if (junk && trash) {
        this.queueStationAction(chef.id, junk.id, true); // picked up now, binned on the next think
        return;
      }
    }

    // 9. Work on the most urgent order nobody is already covering, but finish what is in hand first
    // Can a station hand this item over right now?
    const takeable = (s, item) => {
      if (s.item !== item || s.type === 'crate') return false;
      if (s.type === 'counter') return true;
      if (s.type === 'chopping_board') return !CHOP_RECIPES[s.item];
      return s.state === 'done' && (!APPLIANCE_RECIPES[s.type] || swapOk(s));
    };
    // Carry a finished dish someone ordered from wherever it waits
    if (hasFreeHand) {
      for (const g of orderGoals) {
        const ready = teamStations.find((s) => takeable(s, g));
        if (ready && pickOk(g)) {
          this.queueStationAction(chef.id, ready.id, true);
          return;
        }
      }
    }
    // Dishes already on their way: cooking, brewing, waiting on a station, or carried by a chef
    const kitchenChefs = [...this.chefs.values()].filter((c) => this._kitchenTeamId(c.team) === kitchenId);
    const supplyCache = new Map();
    const supplyOf = (item) => {
      if (!supplyCache.has(item)) {
        const onStations = teamStations.filter((s) => (s.item === item && s.type !== 'crate' && s.state !== 'burnt')
          || (s.state === 'cooking' && APPLIANCE_RECIPES[s.type]?.[s.item]?.output === item)
          || (s.state === 'brewing' && DRINK_STATIONS[s.type]?.output === item)).length;
        const carried = kitchenChefs.reduce((n, c) => n + c.hands.filter((h) => h === item).length, 0);
        supplyCache.set(item, onStations + carried);
      }
      return supplyCache.get(item);
    };
    const claimed = new Map();
    const uncovered = orderGoals.filter((g) => {
      const n = (claimed.get(g) || 0) + 1;
      claimed.set(g, n);
      return n > supplyOf(g);
    });
    const held = chef.hands.filter(Boolean);
    const buildsTo = (g) => held.some((h) => h !== g && aiLeadsTo(h, g));
    const goalId = uncovered.find(buildsTo) || orderGoals.find(buildsTo) || uncovered[0];
    if (!goalId) return; // every order is already cooking or waiting to be carried out

    // Is goal already ready on a counter or appliance or drink dispenser?
    const readySt = teamStations.find((s) => s.item === goalId && s.state !== 'cooking' && s.state !== 'brewing'
      && s.state !== 'chopping' && (!APPLIANCE_RECIPES[s.type] || swapOk(s)));
    if (readySt && pickOk(goalId)) {
      this.queueStationAction(chef.id, readySt.id, true);
      return;
    }

    // Drink order?
    const drinkSt = teamStations.find((s) => DRINK_STATIONS[s.type]?.output === goalId && s.state === 'idle');
    if (drinkSt) {
      this.queueStationAction(chef.id, drinkSt.id, true);
      return;
    }

    // Find recipe entry and grab/prep a missing ingredient
    const menuEntry = this.restaurant.menu.find((m) => m.item === goalId);
    if (!menuEntry) return;

    const isInProgress = (item) => teamStations.some((s) => {
      if (s.state === 'cooking' && APPLIANCE_RECIPES[s.type]?.[s.item]?.output === item) return true;
      if (s.state === 'brewing' && DRINK_STATIONS[s.type]?.output === item) return true;
      if (CHOP_RECIPES[s.item]?.output === item && s.type === 'chopping_board') return true;
      return false;
    });
    // Where to get `item`: a crate of it, or the raw form that chops or cooks into it.
    // A raw form already parked on a counter is reused before opening a new crate.
    const sourceCrate = (item) => {
      const direct = teamStations.find((s) => s.type === 'crate' && s.item === item);
      if (direct) return direct;
      const raws = Object.keys(CHOP_RECIPES).filter((k) => CHOP_RECIPES[k].output === item);
      for (const recipes of Object.values(APPLIANCE_RECIPES)) {
        raws.push(...Object.keys(recipes).filter((k) => recipes[k].output === item));
      }
      const parked = teamStations.find((s) => s.type === 'counter' && raws.includes(s.item));
      if (parked) return parked;
      for (const raw of raws) {
        const crate = teamStations.find((s) => s.type === 'crate' && s.item === raw);
        if (crate) return crate;
      }
      return null;
    };
    // Free a hand: park the spare item on a counter, or bin it when the counters are full
    const freeOneHand = (keepIdx) => {
      const dropIdx = keepIdx === 0 ? 1 : 0;
      const spare = chef.hands[dropIdx];
      const counter = findEmptyCounter();
      if (counter && isUseful(spare) && !combineItems(chef.hands[0], chef.hands[1])) {
        if (dropIdx === 1) this.swapHands(chef.id); // counters take hand 0 first
        this.queueStationAction(chef.id, counter.id, true);
        return true;
      }
      return trashHand(dropIdx);
    };

    // 9a. Building on a held partial: fetch only what combines with it toward the goal
    const nextFor = (item) => (AI_PARTNERS.get(item) || [])
      .filter(([, result]) => aiLeadsTo(result, goalId))
      .map(([other]) => other)
      .sort((a, b) => (menuEntry.recipe.includes(a) ? 0 : 1) - (menuEntry.recipe.includes(b) ? 0 : 1));
    const builders = [0, 1].filter((i) => chef.hands[i] && chef.hands[i] !== goalId
      && aiLeadsTo(chef.hands[i], goalId) && nextFor(chef.hands[i]).length > 0)
      .sort((a, b) => (menuEntry.recipe.includes(chef.hands[a]) ? 1 : 0) - (menuEntry.recipe.includes(chef.hands[b]) ? 1 : 0));
    let waiting = false;
    let needsHandFor;
    for (const baseIdx of builders) {
      const base = chef.hands[baseIdx];
      for (const x of nextFor(base)) {
        const ready = teamStations.find((s) => takeable(s, x));
        if (ready && pickOk(x)) {
          this.queueStationAction(chef.id, ready.id, true);
          return;
        }
        if (isInProgress(x)) {
          waiting = true;
          continue;
        }
        const crate = sourceCrate(x);
        if (!crate) continue; // a sub-assembly: built from scratch below
        if (crate.item === x && combineItems(base, x) && pickOk(x)) {
          this.queueStationAction(chef.id, crate.id, true); // combines straight into the held partial
          return;
        }
        if (!hasFreeHand) {
          needsHandFor ??= baseIdx;
          continue;
        }
        if (pickOk(crate.item)) {
          this.queueStationAction(chef.id, crate.id, true);
          return;
        }
      }
    }
    if (needsHandFor !== undefined) {
      freeOneHand(needsHandFor);
      return;
    }
    if (waiting) return; // what the held partial needs next is cooking or chopping

    // 9b. Starting fresh: reuse a partial assembly someone left on a counter
    if (hasFreeHand) {
      const partial = teamStations.find((s) => s.type === 'counter' && s.item && s.item !== goalId
        && !menuEntry.recipe.includes(s.item) && aiLeadsTo(s.item, goalId) && pickOk(s.item));
      if (partial) {
        this.queueStationAction(chef.id, partial.id, true);
        return;
      }
    }

    // If chef's hands are both full and nothing matched above, park one item on an empty counter
    if (!hasFreeHand) {
      const emptyCounter = findEmptyCounter();
      if (emptyCounter && !combineItems(chef.hands[0], chef.hands[1])) {
        this.queueStationAction(chef.id, emptyCounter.id, true);
      }
      return;
    }

    // Pick first required ingredient not yet held or on a counter/cooking
    for (const reqItem of menuEntry.recipe) {
      if (chef.hands.includes(reqItem)) continue;
      // Already ready on a counter/appliance? Grab it!
      const existing = teamStations.find((s) => takeable(s, reqItem));
      if (existing && pickOk(reqItem)) {
        this.queueStationAction(chef.id, existing.id, true);
        return;
      }
      // Already being cooked/chopped? Skip to next ingredient
      if (isInProgress(reqItem)) continue;

      const crate = sourceCrate(reqItem);
      if (crate && !chef.hands.includes(crate.item) && pickOk(crate.item)) {
        this.queueStationAction(chef.id, crate.id, true);
        return;
      }
    }
  }

  // === MATCH FINISH & AWARDS ===
  _finishMatch(reason) {
    this.phase = 'finished';
    this.finishReason = reason;

    if (this.hasTeams) {
      const r = this.teams.red.score;
      const b = this.teams.blue.score;
      this.winner = r > b ? 'red' : b > r ? 'blue' : 'tie';
    } else {
      const score = this.teams.coop.score;
      this.starsEarned = this.stage ? 0 : this.level
        ? computeStarsForLevel(score, this.level)
        : (() => {
            const thresholds = STAR_THRESHOLDS[this.restaurantId] || [550, 1100, 1750];
            return score >= thresholds[2] ? 3 : score >= thresholds[1] ? 2 : score >= thresholds[0] ? 1 : 0;
          })();
      this.winner = 'coop';
    }

    // Compute fun Chef Showdown MVP Awards & Top Chef Podium!
    const chefs = [...this.chefs.values()];
    const awards = [];
    if (chefs.length > 0) {
      const topEarner = [...chefs].sort((a, b) => b.stats.cashEarned - a.stats.cashEarned)[0];
      if (topEarner.stats.cashEarned > 0) {
        awards.push({ title: 'Top Earner', icon: '👑', chefName: topEarner.name, value: `$${topEarner.stats.cashEarned.toLocaleString()}` });
      }
      const topServer = [...chefs].sort((a, b) => b.stats.dishesServed - a.stats.dishesServed)[0];
      if (topServer.stats.dishesServed > 0) {
        awards.push({ title: 'Order Machine', icon: '🍽️', chefName: topServer.name, value: `${topServer.stats.dishesServed} dishes` });
      }
      const topCook = [...chefs].sort((a, b) => b.stats.itemsCooked - a.stats.itemsCooked)[0];
      if (topCook.stats.itemsCooked > 0) {
        awards.push({ title: 'Grill Master', icon: '🔥', chefName: topCook.name, value: `${topCook.stats.itemsCooked} cooked` });
      }
      const topChopper = [...chefs].sort((a, b) => b.stats.chopsDone - a.stats.chopsDone)[0];
      if (topChopper.stats.chopsDone > 0) {
        awards.push({ title: 'Knife Ninja', icon: '🔪', chefName: topChopper.name, value: `${topChopper.stats.chopsDone} prepped` });
      }
      const topFire = [...chefs].sort((a, b) => b.stats.firesPutOut - a.stats.firesPutOut)[0];
      if (topFire.stats.firesPutOut > 0) {
        awards.push({ title: 'Firefighter', icon: '🧯', chefName: topFire.name, value: `${topFire.stats.firesPutOut} saved` });
      }
      const topRunner = [...chefs].sort((a, b) => b.stats.distanceMoved - a.stats.distanceMoved)[0];
      if (topRunner.stats.distanceMoved > 5) {
        awards.push({ title: 'Speed Demon', icon: '👟', chefName: topRunner.name, value: `${Math.round(topRunner.stats.distanceMoved)}m` });
      }
    }
    this.mvpAwards = awards.slice(0, 4);

    this.emitEvent('match_finished', {
      reason,
      winner: this.winner,
      stars: this.starsEarned || 0,
    });
  }

  _buildPodium() {
    return [...this.chefs.values()]
      .sort((a, b) => (b.stats.cashEarned - a.stats.cashEarned) || (b.stats.dishesServed - a.stats.dishesServed))
      .map((c, idx) => ({
        rank: idx + 1,
        id: c.id,
        name: c.name,
        avatarUrl: c.avatarUrl || null,
        species: c.species,
        hat: c.hat,
        apronColor: c.apronColor,
        team: c.team,
        isAI: c.isAI,
        cashEarned: c.stats.cashEarned,
        dishesServed: c.stats.dishesServed,
        doubleServes: c.stats.doubleServes,
      }));
  }

  // === SERIALIZABLE SNAPSHOT FOR NETWORK SYNC ===
  getSnapshot({ consumeEvents = true } = {}) {
    const stations = [];
    for (const st of this.stations.values()) {
      stations.push({
        id: st.id,
        x: st.x,
        y: st.y,
        type: st.type,
        style: st.style || null,
        team: st.team,
        item: st.item,
        label: st.label || null,
        slotIndex: st.slotIndex ?? null,
        ...(st.supportXYZ && {supportXYZ:st.supportXYZ, frontTowardAisle:st.frontTowardAisle}),
        state: st.state,
        portions: st.portions,
        progress: Number(st.progress.toFixed(3)),
        burnProgress: Number(st.burnProgress.toFixed(3)),
        fireProgress: Number(st.fireProgress.toFixed(3)),
        onFire: st.onFire,
        extinguishProgress: Number(st.extinguishProgress.toFixed(3)),
      });
    }

    const chefs = [];
    for (const c of this.chefs.values()) {
      chefs.push({
        id: c.id,
        name: c.name,
        avatarUrl: c.avatarUrl,
        species: c.species,
        hat: c.hat,
        apronColor: c.apronColor,
        team: c.team,
        isAI: c.isAI,
        x: Number(c.x.toFixed(3)),
        y: Number(c.y.toFixed(3)),
        vx: Number(c.vx.toFixed(2)),
        vy: Number(c.vy.toFixed(2)),
        facing: Number(c.facing.toFixed(3)),
        hands: [c.hands[0], c.hands[1]],
        dashTimer: Number(c.dashTimer.toFixed(2)),
        workingStationId: c.workingStationId,
        workType: c.workType,
        callout: c.callout ? { text: c.callout.text, emoji: c.callout.emoji } : null,
        queue: c.actionQueue.map((q) => ({
          stationId: q.stationId,
          walkOnly: Boolean(q.walkOnly),
          x: q.stationX,
          y: q.stationY,
          path: q.path,
        })),
        stats: c.stats,
      });
    }

    const podium = this._buildPodium();
    const topChefId = podium.length > 0 && podium[0].cashEarned > 0 ? podium[0].id : null;

    return {
      stageId: this.stage?.id ?? null,
      mapKey: this.stage ? SHOWDOWN_KITCHENS[this.stage.kitchen].mapKey : null,
      difficulty: this.stage?.difficulty ?? null,
      restaurantId: this.restaurantId,
      levelId: this.levelId,
      levelNumber: this.levelNumber,
      levelName: this.levelName,
      levelTier: this.levelTier,
      levelMapTag: this.level?.mapTag || null,
      levelModifier: {
        id: this.levelModifier.id,
        name: this.levelModifier.name,
        badge: this.levelModifier.badge,
        icon: this.levelModifier.icon,
        color: this.levelModifier.color,
        desc: this.levelModifier.desc,
      },
      feverThreshold: this.levelModifier.feverAt || 5,
      starThresholds: this.level?.starThresholds || STAR_THRESHOLDS[this.restaurantId] || [550, 1100, 1750],
      mode: this.mode,
      // isVersus means the two mirrored kitchens; a shared-kitchen Versus is hasTeams + sharedKitchen
      isVersus: this.isVersus,
      hasTeams: this.hasTeams,
      sharedKitchen: this.sharedKitchen,
      combos: this.combosEnabled,
      width: this.layout.width,
      height: this.layout.height,
      phase: this.phase,
      finishReason: this.finishReason || null,
      countdownTimer: Number(this.countdownTimer.toFixed(2)),
      timeRemaining: Number(this.timeRemaining.toFixed(2)),
      elapsedTime: Number(this.elapsedTime.toFixed(2)),
      wave: this.wave,
      isTimed: this.isTimed,
      round: this.round,
      roundBannerTimer: Number(this.roundBannerTimer.toFixed(2)),
      roundClearTimer: Number(this.roundClearTimer.toFixed(2)),
      roundSpecial: this.roundSpecial,
      roundSpecialName: this.roundSpecial ? SPECIAL_ROUNDS[this.roundSpecial].name : null,
      roundOrdersCompleted: this.hasTeams ? 0 : (this.teams.coop?.roundOrdersCompleted ?? 0),
      roundOrdersTarget: this.hasTeams ? null : (this.teams.coop?.roundOrdersTarget ?? null),
      shopTimer: Number(this.shopTimer.toFixed(1)),
      shopReady: [...this.shopReady],
      rushHourActive: this.rushHourActive,
      teams: this.teams,
      stations,
      chefs,
      topChefId,
      podium,
      winner: this.winner,
      starsEarned: this.starsEarned || 0,
      mvpAwards: this.mvpAwards,
      events: consumeEvents ? this.flushEvents() : [],
    };
  }
}
