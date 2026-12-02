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
  combineItems,
} from './recipes.js';
import { buildKitchenLayout } from './kitchens.js';
import { getLevelById, getDefaultLevelForRestaurant, computeStarsForLevel, getLevelModifier } from './levels.js';

const CUSTOMER_SPECIES = ['cat', 'dog', 'bear', 'bunny', 'fox', 'panda', 'frog', 'raccoon'];
const CUSTOMER_NAMES = [
  'Boba', 'Miso', 'Noodle', 'Pickles', 'Waffles', 'Cheddar', 'Mochi', 'Peanut',
  'Tofu', 'Olive', 'Pepper', 'Maple', 'Biscuit', 'Dumpling', 'Cinnamon', 'Pretzel',
];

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
    const requestedLevel = options.levelId ? getLevelById(options.levelId) : null;
    const baseRestId = requestedLevel?.restaurantId
      || (options.restaurantId && RESTAURANTS[options.restaurantId] ? options.restaurantId : 'burger_diner');
    this.level = requestedLevel || getDefaultLevelForRestaurant(baseRestId);
    this.levelId = this.level?.id || null;
    this.levelNumber = this.level?.number || 1;
    this.levelName = this.level?.name || RESTAURANTS[baseRestId].name;
    this.levelTier = this.level?.tier || 'tour';
    this.levelModifier = getLevelModifier(this.level?.modifier);
    this.restaurantId = this.level?.restaurantId || baseRestId;
    this.mode = options.mode && GAME_MODES[options.mode] ? options.mode : 'showdown_classic';
    this.isVersus = this.mode === 'versus';
    this.enablePowerups = options.enablePowerups !== false;
    this.duration = options.duration || GAME_MODES[this.mode].defaultDuration || GAME_MODES.endless.waveDuration;
    this.seed = options.seed || Math.floor(Math.random() * 1e9);
    this.rng = createRng(this.seed);

    this.restaurant = RESTAURANTS[this.restaurantId];
    if (this.level?.menuItems && this.level.menuItems.length > 0) {
      const allowed = new Set(this.level.menuItems);
      const filtered = this.restaurant.menu.filter((m) => allowed.has(m.item));
      this.activeMenu = filtered.length > 0 ? filtered : this.restaurant.menu;
    } else {
      this.activeMenu = this.restaurant.menu;
    }
    this.layout = buildKitchenLayout(this.restaurantId, this.isVersus, this.level?.layout || null);

    this.phase = 'countdown'; // countdown | playing | shop | finished
    this.countdownTimer = 2.4;
    this.timeRemaining = this.mode === 'endless' ? GAME_MODES.endless.waveDuration : this.duration;
    this.elapsedTime = 0;
    this.wave = 1;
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
      this.stations.set(runtimeStation.id, runtimeStation);
      this.tileGrid.set(`${runtimeStation.x},${runtimeStation.y}`, runtimeStation);
    }

    // Teams state
    this.teams = {};
    const teamIds = this.isVersus ? ['red', 'blue'] : ['coop'];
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
    if (options.aiHelper && !this.isVersus) {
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
    const team = this.isVersus
      ? (p.team === 'blue' ? 'blue' : 'red')
      : 'coop';
    const existingOnTeam = teamCounts
      ? teamCounts[team]++
      : [...this.chefs.values()].filter((c) => c.team === team).length;
    const spawns = this.layout.spawns[team];
    const spawn = spawns[existingOnTeam % spawns.length];

    const chef = {
      id: p.id,
      name: p.name || 'Chef',
      avatarUrl: p.avatarUrl || null,
      species: p.species || CHEF_SPECIES[existingOnTeam % CHEF_SPECIES.length].id,
      hat: p.hat || 'toque',
      apronColor: this.isVersus
        ? (team === 'red' ? '#e6493a' : '#2d8cf0')
        : (p.apronColor || APRON_COLORS[existingOnTeam % APRON_COLORS.length]),
      team,
      isAI: Boolean(p.isAI),
      x: spawn.x + 0.5,
      y: spawn.y + 0.5,
      vx: 0,
      vy: 0,
      facing: Math.PI, // facing up/camera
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
    const slots = this.layout.servingSlots[teamId];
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

    const patienceMult = (1 + team.upgrades.patience * 0.22) * (this.levelModifier?.patienceMult || 1.0);
    const waveScale = this.mode === 'endless' ? Math.max(0.72, 1 - (this.wave - 1) * 0.05) : 1;
    const maxPatience = Math.round(spec.basePatience * patienceMult * waveScale * (spec.vip ? 0.78 : 1));

    const customer = {
      id: this.nextCustomerId++,
      team: teamId,
      slotIndex: slot.slotIndex,
      x: slot.x + 0.5,
      y: slot.y - 0.65,
      species: spec.species,
      name: spec.name,
      vip: Boolean(spec.vip),
      items: spec.items.map((itemId) => ({ itemId, served: false })),
      patience: maxPatience,
      maxPatience,
      spawnedAt: this.elapsedTime,
    };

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
    const team = this.teams[chef.team];
    const customer = team?.customers.find((c) => c.id === customerId);
    if (!customer) return false;

    // Find the serve_window station matching this customer's slotIndex
    for (const st of this.stations.values()) {
      if (st.team === chef.team && st.type === 'serve_window' && st.slotIndex === customer.slotIndex) {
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
        this.emitEvent('shift_started', { wave: this.wave });
        // Immediately spawn 1-2 welcoming customers so action starts on second 1!
        for (const tid of Object.keys(this.teams)) {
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
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    // Check Rush Hour transition
    const rushThreshold = this.mode === 'endless'
      ? 16
      : (this.level?.rushHourAt || GAME_MODES[this.mode].rushHourThreshold || 35);
    if (!this.rushHourActive && this.timeRemaining <= rushThreshold && this.timeRemaining > 0) {
      this.rushHourActive = true;
      this.emitEvent('rush_hour', { wave: this.wave });
    }

    // Update team buffs & customer spawning / patience
    const levelPace = this.level?.spawnPace || 1.0;
    for (const team of Object.values(this.teams)) {
      if (team.speedRushTimer > 0) team.speedRushTimer = Math.max(0, team.speedRushTimer - dt);
      if (team.chiliSmokeTimer > 0) team.chiliSmokeTimer = Math.max(0, team.chiliSmokeTimer - dt);

      // Customer spawning
      const activeChefsOnTeam = Math.max(1, [...this.chefs.values()].filter((c) => c.team === team.id).length);
      const baseInterval = (this.rushHourActive ? 5.6 : 8.5) * levelPace;
      const teamScale = 1 / (1 + (activeChefsOnTeam - 1) * 0.28);
      const waveScale = this.mode === 'endless' ? Math.max(0.55, 1 - (this.wave - 1) * 0.08) : 1;
      const spawnInterval = Math.max(3.0, baseInterval * teamScale * waveScale);

      team.spawnCooldown -= dt;
      if (team.customers.length === 0 && team.spawnCooldown > 1.2) {
        team.spawnCooldown = 1.2; // Never leave an empty dining room!
      }
      if (team.spawnCooldown <= 0 && team.customers.length < 4) {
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
          if (team.hearts !== null) {
            team.hearts = Math.max(0, team.hearts - 1);
          } else {
            team.score = Math.max(0, team.score - 50);
          }
          this.emitEvent('customer_left', {
            team: team.id,
            customerId: cust.id,
            x: cust.x,
            y: cust.y,
            heartsRemaining: team.hearts,
          });
          if (team.hearts !== null && team.hearts <= 0) {
            this._finishMatch('hearts_depleted');
            return;
          }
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
    if (this.timeRemaining <= 0) {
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
    const minX = this.isVersus && chef.team === 'blue' ? 12 + r : r;
    const maxX = this.isVersus && chef.team === 'red' ? 11 - r : this.layout.width - r;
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
    const directCust = team.customers.find((c) => c.slotIndex === st.slotIndex);
    const candidates = directCust
      ? [directCust, ...team.customers.filter((c) => c.id !== directCust.id)]
      : [...team.customers];

    if (candidates.length === 0) {
      this.emitEvent('hint', { playerId: chef.id, text: 'No customer here!', x: st.x + 0.5, y: st.y + 0.5 });
      return false;
    }

    let servedCount = 0;
    for (const cust of candidates) {
      let servedToThisCust = false;
      for (const idx of [0, 1]) {
        const held = chef.hands[idx];
        if (!held || !ITEMS[held]?.servable) continue;
        const needed = cust.items.find((it) => !it.served && it.itemId === held);
        if (needed) {
          needed.served = true;
          needed.servedBy = chef.id;
          chef.hands[idx] = null;
          chef.stats.dishesServed += 1;
          team.dishesServed += 1;
          servedCount += 1;
          servedToThisCust = true;
          // Refresh customer patience slightly on partial combo serve!
          cust.patience = Math.min(cust.maxPatience, cust.patience + 6);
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
    if (servedCount >= 2) {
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

  _completeCustomerOrder(chef, team, cust) {
    const idx = team.customers.findIndex((c) => c.id === cust.id);
    if (idx !== -1) team.customers.splice(idx, 1);

    team.ordersCompleted += 1;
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

    const patienceRatio = Math.max(0, cust.patience / cust.maxPatience);
    const basePoints = cust.items.reduce((sum, it) => sum + (ITEMS[it.itemId]?.points || 100), 0);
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
    const tipPoints = Math.round((basePoints * speedTipMult + comboBonus) * rushTipMult * tipUpgradeMult * modTipMult);

    const comboInfo = getComboInfo(team.streak);
    const totalPoints = Math.round((basePoints + tipPoints) * comboInfo.mult * feverCashMult);
    const coinsEarned = Math.round((basePoints * 0.45 + tipPoints * 0.7) * tipUpgradeMult);

    team.score += totalPoints;
    team.coins += coinsEarned;

    // Attribute earned Cash ($) fairly across contributing chefs for live #1 Crown & End Podium!
    const contributors = cust.items.map((it) => it.servedBy || chef.id);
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
      tip: tipPoints,
      coins: coinsEarned,
      streak: team.streak,
      comboLabel: comboInfo.label,
      feverActive: team.feverActive,
      rating,
      earnedPowerup,
    });
  }

  // === PATHFINDING (BFS on 2D kitchen grid) ===
  _isTileWalkable(x, y, teamId) {
    if (x < 0 || y < 0 || x >= this.layout.width || y >= this.layout.height) return false;
    if (this.isVersus) {
      if (teamId === 'red' && x >= 11) return false;
      if (teamId === 'blue' && x <= 11) return false;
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
    let best = null;
    let bestDist = Infinity;
    for (const st of this.stations.values()) {
      if (st.team === teamId && st.type === 'counter' && !st.item) {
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

    const teamStations = [...this.stations.values()].filter((s) => s.team === chef.team);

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
      const trash = teamStations.find((s) => s.type === 'trash');
      if (trash) this.queueStationAction(chef.id, trash.id, true);
      return;
    }

    // 3. Rescue cooked/done food from appliances before it burns!
    const hasFreeHand = chef.hands.includes(null);
    if (hasFreeHand) {
      const doneApp = teamStations.find(
        (s) => APPLIANCE_RECIPES[s.type] && s.state === 'done' && s.burnProgress > 0.3
      );
      if (doneApp) {
        this.queueStationAction(chef.id, doneApp.id, true);
        return;
      }
    }

    // 4. Serve any matching finished dish in hand!
    for (const cust of [...team.customers].sort((a, b) => a.patience - b.patience)) {
      for (const h of chef.hands) {
        if (h && cust.items.some((it) => !it.served && it.itemId === h)) {
          const win = teamStations.find((s) => s.type === 'serve_window' && s.slotIndex === cust.slotIndex);
          if (win) {
            this.queueStationAction(chef.id, win.id, true);
            return;
          }
        }
      }
    }

    // 5. Combine items in own hands if useful!
    if (combineItems(chef.hands[0], chef.hands[1])) {
      this.combineHands(chef.id);
      return;
    }

    // 6. If holding choppable item -> take to empty chopping board
    if (chef.hands.some((h) => h && CHOP_RECIPES[h])) {
      const board = teamStations.find((s) => s.type === 'chopping_board' && !s.item);
      if (board) {
        this.queueStationAction(chef.id, board.id, true);
        return;
      }
    }

    // Determine active unfulfilled dishes & ingredients currently needed by customers
    const activeOrders = team.customers.flatMap((c) => c.items.filter((it) => !it.served).map((it) => it.itemId));
    const neededSet = new Set(activeOrders);
    for (const orderId of activeOrders) {
      const m = this.restaurant.menu.find((x) => x.item === orderId);
      if (m) m.recipe.forEach((r) => neededSet.add(r));
    }
    const shouldCookItem = (itemId, appType) => {
      const out = APPLIANCE_RECIPES[appType]?.[itemId]?.output;
      if (!out) return false;
      // Don't prematurely bake a partial dish (e.g., raw_margherita) if nobody wants its baked form
      if (ITEMS[out]?.servable && !neededSet.has(out)) return false;
      return true;
    };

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
        if (s.type !== 'counter' || !s.item) return false;
        return teamStations.some((app) => !app.item && shouldCookItem(s.item, app.type));
      });
      if (rawCounter) {
        this.queueStationAction(chef.id, rawCounter.id, true);
        return;
      }
    }

    // 8. If holding item that combines with something on a counter -> combine!
    for (const h of chef.hands) {
      if (!h) continue;
      const counter = teamStations.find((s) => s.type === 'counter' && s.item && combineItems(s.item, h));
      if (counter) {
        this.queueStationAction(chef.id, counter.id, true);
        return;
      }
    }

    // 9. Work on the most urgent unfulfilled order item!
    const urgentCust = [...team.customers].sort((a, b) => a.patience - b.patience)[0];
    if (!urgentCust) return;
    const targetOrderItem = urgentCust.items.find((it) => !it.served);
    if (!targetOrderItem) return;
    const goalId = targetOrderItem.itemId;

    // Is goal already ready on a counter or appliance or drink dispenser?
    const readySt = teamStations.find((s) => s.item === goalId && s.state !== 'cooking' && s.state !== 'brewing');
    if (readySt && hasFreeHand) {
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

    // If chef's hands are both full and nothing matched above, drop one item on empty counter
    if (!hasFreeHand) {
      const emptyCounter = this._findNearestEmptyCounter(chef.team, chef.x, chef.y);
      if (emptyCounter) this.queueStationAction(chef.id, emptyCounter.id, true);
      return;
    }

    // Prioritize ingredients that directly combine with an already-held partial assembly (e.g. pepperoni onto raw_margherita!)
    const heldItems = chef.hands.filter(Boolean);
    const orderedRecipe = [...menuEntry.recipe].sort((a, b) => {
      const aComb = heldItems.some((h) => combineItems(h, a)) ? 0 : 1;
      const bComb = heldItems.some((h) => combineItems(h, b)) ? 0 : 1;
      return aComb - bComb;
    });

    // Pick first required ingredient not yet held or on a counter/cooking
    for (const reqItem of orderedRecipe) {
      if (chef.hands.includes(reqItem)) continue;
      // Already ready on a counter/appliance? Grab it!
      const existing = teamStations.find((s) => s.item === reqItem && (s.state === 'done' || s.state === 'idle'));
      if (existing) {
        this.queueStationAction(chef.id, existing.id, true);
        return;
      }
      // Already being cooked/chopped? Skip to next ingredient
      const inProgress = teamStations.find((s) => {
        if (s.state === 'cooking' && APPLIANCE_RECIPES[s.type]?.[s.item]?.output === reqItem) return true;
        if (s.state === 'chopping' && CHOP_RECIPES[s.item]?.output === reqItem) return true;
        return false;
      });
      if (inProgress) continue;

      // Direct crate?
      const directCrate = teamStations.find((s) => s.type === 'crate' && s.item === reqItem);
      if (directCrate) {
        this.queueStationAction(chef.id, directCrate.id, true);
        return;
      }

      // Needs chopping? Find raw crate for it
      const rawForChop = Object.keys(CHOP_RECIPES).find((k) => CHOP_RECIPES[k].output === reqItem);
      if (rawForChop && !chef.hands.includes(rawForChop)) {
        const crate = teamStations.find((s) => s.type === 'crate' && s.item === rawForChop);
        if (crate) {
          this.queueStationAction(chef.id, crate.id, true);
          return;
        }
      }

      // Needs cooking? Find raw crate for it
      for (const appType of Object.keys(APPLIANCE_RECIPES)) {
        const rawForCook = Object.keys(APPLIANCE_RECIPES[appType]).find(
          (k) => APPLIANCE_RECIPES[appType][k].output === reqItem
        );
        if (rawForCook && !chef.hands.includes(rawForCook)) {
          const crate = teamStations.find((s) => s.type === 'crate' && s.item === rawForCook);
          if (crate) {
            this.queueStationAction(chef.id, crate.id, true);
            return;
          }
        }
      }
    }
  }

  // === MATCH FINISH & AWARDS ===
  _finishMatch(reason) {
    this.phase = 'finished';
    this.finishReason = reason;

    if (this.isVersus) {
      const r = this.teams.red.score;
      const b = this.teams.blue.score;
      this.winner = r > b ? 'red' : b > r ? 'blue' : 'tie';
    } else {
      const score = this.teams.coop.score;
      this.starsEarned = this.level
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
        state: st.state,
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
      isVersus: this.isVersus,
      width: this.layout.width,
      height: this.layout.height,
      phase: this.phase,
      finishReason: this.finishReason || null,
      countdownTimer: Number(this.countdownTimer.toFixed(2)),
      timeRemaining: Number(this.timeRemaining.toFixed(2)),
      elapsedTime: Number(this.elapsedTime.toFixed(2)),
      wave: this.wave,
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
