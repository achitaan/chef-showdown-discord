import {
  TICK_RATE,
  TICK_DT,
  MAX_PARTICIPANTS,
  MAX_ACTIVE_CHEFS,
  CHEF_SPECIES,
  CHEF_HATS,
  APRON_COLORS,
  GAME_MODES,
} from '../shared/constants.js';
import { RESTAURANTS } from '../shared/recipes.js';
import { LEVELS, getLevelById, getDefaultLevelForRestaurant } from '../shared/levels.js';
import { ChefShowdownSim } from '../shared/simulation.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing) {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

export class Room {
  constructor(code, { isDiscord = false, guildId = null, guildName = null, leaderboard = null } = {}) {
    this.code = code;
    this.isDiscord = isDiscord;
    this.guildId = guildId || 'global';
    this.guildName = guildName || (isDiscord ? 'Discord Server' : 'Web Kitchen');
    this.leaderboard = leaderboard;

    this.hostId = null;
    this.status = 'lobby'; // lobby | playing
    this.settings = {
      levelId: LEVELS[0]?.id || 'lv1_diner_opening',
      restaurantId: LEVELS[0]?.restaurantId || 'burger_diner',
      mode: 'showdown_classic',
      duration: 180,
      aiHelper: false,
      enablePowerups: true,
    };

    // Map<playerId, { id, ws, name, avatarUrl, species, hat, apronColor, team, role, ready }>
    this.members = new Map();
    this.sim = null;
    this.interval = null;
    this.recordedScore = false;
    this.lastActivity = Date.now();
  }

  addMember(ws, info) {
    if (this.members.size >= MAX_PARTICIPANTS) {
      return { error: 'Kitchen room is full (max 15 participants).' };
    }

    const activeCount = [...this.members.values()].filter((m) => m.role === 'chef').length;
    const role = (this.status === 'playing' || activeCount >= MAX_ACTIVE_CHEFS) ? 'spectator' : 'chef';
    const idx = this.members.size;

    const redCount = [...this.members.values()].filter((m) => m.role === 'chef' && m.team === 'red').length;
    const blueCount = [...this.members.values()].filter((m) => m.role === 'chef' && m.team === 'blue').length;

    const member = {
      id: info.id,
      ws,
      name: String(info.name || `Chef ${idx + 1}`).slice(0, 22),
      avatarUrl: info.avatarUrl || null,
      species: CHEF_SPECIES.some((s) => s.id === info.species)
        ? info.species
        : CHEF_SPECIES[idx % CHEF_SPECIES.length].id,
      hat: CHEF_HATS.some((h) => h.id === info.hat) ? info.hat : 'toque',
      apronColor: APRON_COLORS[idx % APRON_COLORS.length],
      team: redCount <= blueCount ? 'red' : 'blue',
      role,
      ready: false,
    };

    this.members.set(member.id, member);
    if (!this.hostId || !this.members.has(this.hostId)) {
      this.hostId = member.id;
    }
    this.lastActivity = Date.now();

    this.broadcastLobby();
    // If match already running, send current snapshot right away so spectator/late joiner sees live kitchen!
    if (this.status === 'playing' && this.sim) {
      this._send(member.ws, { type: 'game_state', state: this.sim.getSnapshot() });
    }
    return { member };
  }

  removeMember(playerId) {
    this.members.delete(playerId);
    if (this.sim) {
      this.sim.removeChef(playerId);
    }
    if (this.hostId === playerId) {
      const next = this.members.keys().next().value || null;
      this.hostId = next;
    }
    if (this.members.size === 0) {
      this.stopGameLoop();
    } else {
      this.broadcastLobby();
    }
  }

  updateMemberProfile(playerId, patch) {
    const m = this.members.get(playerId);
    if (!m) return;
    if (patch.name) m.name = String(patch.name).trim().slice(0, 22) || m.name;
    if (patch.species && CHEF_SPECIES.some((s) => s.id === patch.species)) m.species = patch.species;
    if (patch.hat && CHEF_HATS.some((h) => h.id === patch.hat)) m.hat = patch.hat;
    if (patch.team === 'red' || patch.team === 'blue') m.team = patch.team;
    if (patch.role === 'chef' || patch.role === 'spectator') {
      if (patch.role === 'chef') {
        const activeCount = [...this.members.values()].filter((x) => x.role === 'chef' && x.id !== playerId).length;
        if (activeCount < MAX_ACTIVE_CHEFS) m.role = 'chef';
      } else {
        m.role = 'spectator';
      }
    }
    if (typeof patch.ready === 'boolean') m.ready = patch.ready;
    this.lastActivity = Date.now();
    this.broadcastLobby();
  }

  updateSettings(playerId, patch) {
    if (playerId !== this.hostId) return;
    if (this.status !== 'lobby' && this.sim?.phase !== 'finished') return;
    if (patch.levelId) {
      const lvl = getLevelById(patch.levelId);
      if (lvl) {
        this.settings.levelId = lvl.id;
        this.settings.restaurantId = lvl.restaurantId;
      }
    } else if (patch.restaurantId && RESTAURANTS[patch.restaurantId]) {
      this.settings.restaurantId = patch.restaurantId;
      const curLvl = getLevelById(this.settings.levelId);
      if (!curLvl || curLvl.restaurantId !== patch.restaurantId) {
        const defLvl = getDefaultLevelForRestaurant(patch.restaurantId);
        if (defLvl) this.settings.levelId = defLvl.id;
      }
    }
    if (patch.mode && GAME_MODES[patch.mode]) {
      this.settings.mode = patch.mode;
    }
    if ([90, 120, 150, 180].includes(Number(patch.duration))) {
      this.settings.duration = Number(patch.duration);
    }
    if (typeof patch.aiHelper === 'boolean') {
      this.settings.aiHelper = patch.aiHelper;
    }
    if (typeof patch.enablePowerups === 'boolean') {
      this.settings.enablePowerups = patch.enablePowerups;
    }
    if (patch.guildName) {
      this.guildName = String(patch.guildName).slice(0, 32);
    }
    this.lastActivity = Date.now();
    this.broadcastLobby();
  }

  startGame(playerId, overrideLevelId = null) {
    if (playerId !== this.hostId) return;
    if (overrideLevelId) {
      const lvl = getLevelById(overrideLevelId);
      if (lvl) {
        this.settings.levelId = lvl.id;
        this.settings.restaurantId = lvl.restaurantId;
      }
    }
    const activeChefs = [...this.members.values()].filter((m) => m.role === 'chef');
    // Ensure at least 1 chef if host was spectating
    if (activeChefs.length === 0 && this.members.has(playerId)) {
      const host = this.members.get(playerId);
      host.role = 'chef';
      activeChefs.push(host);
    }

    this.stopGameLoop();
    this.status = 'playing';
    this.recordedScore = false;

    this.sim = new ChefShowdownSim({
      levelId: this.settings.levelId,
      restaurantId: this.settings.restaurantId,
      mode: this.settings.mode,
      duration: this.settings.duration,
      aiHelper: this.settings.aiHelper,
      enablePowerups: this.settings.enablePowerups,
      players: activeChefs.map((m) => ({
        id: m.id,
        name: m.name,
        avatarUrl: m.avatarUrl,
        species: m.species,
        hat: m.hat,
        apronColor: m.apronColor,
        team: m.team,
      })),
    });

    this.broadcast({ type: 'game_started', settings: this.settings, roomCode: this.code });
    this.broadcast({ type: 'game_state', state: this.sim.getSnapshot() });

    this.interval = setInterval(() => {
      if (!this.sim) return;
      this.sim.step(TICK_DT);
      const snap = this.sim.getSnapshot();
      this.broadcast({ type: 'game_state', state: snap });

      if (snap.phase === 'finished' && !this.recordedScore) {
        this.recordedScore = true;
        this._recordMatchLeaderboard(snap);
      }
    }, Math.round(1000 / TICK_RATE));
  }

  returnToLobby(playerId) {
    if (playerId !== this.hostId) return;
    this.stopGameLoop();
    this.status = 'lobby';
    this.sim = null;
    for (const m of this.members.values()) {
      m.ready = false;
    }
    this.broadcastLobby();
  }

  stopGameLoop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  handleGameCommand(playerId, msg) {
    this.lastActivity = Date.now();

    // Cheer emotes work for both spectators & chefs!
    if (msg.type === 'cheer') {
      const m = this.members.get(playerId);
      if (m && msg.emote) {
        this.broadcast({
          type: 'cheer_emote',
          from: m.name,
          emote: String(msg.emote).slice(0, 6),
        });
      }
      return;
    }

    if (!this.sim) return;

    switch (msg.type) {
      case 'move_input':
        this.sim.setMoveInput(playerId, Number(msg.dx) || 0, Number(msg.dy) || 0);
        break;
      case 'queue_station':
        this.sim.queueStationAction(playerId, msg.stationId, Boolean(msg.replace));
        break;
      case 'queue_customer':
        this.sim.queueCustomerAction(playerId, Number(msg.customerId), Boolean(msg.replace));
        break;
      case 'walk_tile':
        this.sim.queueWalkTile(playerId, Number(msg.x), Number(msg.y));
        break;
      case 'clear_queue':
        this.sim.clearQueue(playerId);
        break;
      case 'interact':
        this.sim.interactNearest(playerId);
        break;
      case 'dash':
        this.sim.triggerDash(playerId);
        break;
      case 'swap_hands':
        this.sim.swapHands(playerId);
        break;
      case 'combine_hands':
        this.sim.combineHands(playerId);
        break;
      case 'callout':
        this.sim.triggerCallout(playerId, msg.text, msg.emoji);
        break;
      case 'powerup':
        this.sim.activatePowerup(playerId);
        break;
      case 'buy_upgrade':
        this.sim.buyUpgrade(playerId, msg.upgradeId);
        break;
      case 'shop_ready':
        this.sim.markShopReady(playerId);
        break;
    }
  }

  _recordMatchLeaderboard(snap) {
    if (!this.leaderboard) return;
    const humanChefs = snap.chefs.filter((c) => !c.isAI);
    if (humanChefs.length === 0) return;

    if (!snap.isVersus) {
      const t = snap.teams.coop;
      if (t && t.score > 0) {
        this.leaderboard.recordScore({
          restaurantId: snap.restaurantId,
          levelId: snap.levelId,
          levelNumber: snap.levelNumber,
          mode: snap.mode,
          score: t.score,
          dishesServed: t.dishesServed,
          maxStreak: t.maxStreak,
          wave: snap.wave,
          teamSize: snap.chefs.length,
          players: snap.chefs.map((c) => c.name),
          guildId: this.guildId,
          guildName: this.guildName,
        });
      }
    } else {
      for (const tid of ['red', 'blue']) {
        const t = snap.teams[tid];
        const tHumans = humanChefs.filter((c) => c.team === tid);
        if (t && t.score > 0 && tHumans.length > 0) {
          this.leaderboard.recordScore({
            restaurantId: snap.restaurantId,
            levelId: snap.levelId,
            levelNumber: snap.levelNumber,
            mode: 'versus',
            score: t.score,
            dishesServed: t.dishesServed,
            maxStreak: t.maxStreak,
            wave: 1,
            teamSize: tHumans.length,
            players: tHumans.map((c) => c.name),
            guildId: this.guildId,
            guildName: this.guildName,
          });
        }
      }
    }
  }

  getLobbyState() {
    return {
      roomCode: this.code,
      isDiscord: this.isDiscord,
      guildName: this.guildName,
      hostId: this.hostId,
      status: this.status,
      settings: this.settings,
      members: [...this.members.values()].map((m) => ({
        id: m.id,
        name: m.name,
        avatarUrl: m.avatarUrl,
        species: m.species,
        hat: m.hat,
        apronColor: m.apronColor,
        team: m.team,
        role: m.role,
        ready: m.ready,
      })),
    };
  }

  broadcastLobby() {
    this.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
  }

  broadcast(payload) {
    const str = JSON.stringify(payload);
    for (const m of this.members.values()) {
      if (m.ws && m.ws.readyState === 1) {
        m.ws.send(str);
      }
    }
  }

  _send(ws, payload) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }
}

export class RoomManager {
  constructor(leaderboard) {
    this.leaderboard = leaderboard;
    this.rooms = new Map(); // code -> Room
  }

  createRoom(options = {}) {
    const code = options.forcedCode || generateRoomCode(this.rooms);
    const room = new Room(code, { ...options, leaderboard: this.leaderboard });
    this.rooms.set(code, room);
    return room;
  }

  getOrCreateDiscordRoom(instanceId, guildId, guildName) {
    const key = `DC_${String(instanceId).slice(0, 24)}`;
    let room = this.rooms.get(key);
    if (!room) {
      room = this.createRoom({
        forcedCode: key,
        isDiscord: true,
        guildId,
        guildName,
      });
    }
    return room;
  }

  getRoom(code) {
    if (!code) return null;
    const upper = String(code).trim().toUpperCase();
    return this.rooms.get(upper) || this.rooms.get(code) || null;
  }

  cleanupEmptyRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (room.members.size === 0 && now - room.lastActivity > 30000) {
        room.stopGameLoop();
        this.rooms.delete(code);
      }
    }
  }
}
