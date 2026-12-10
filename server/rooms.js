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
import { SHOWDOWN_STAGES, getShowdownStage, isStageUnlocked, isShowdownMode } from '../shared/showdownStages.js';
import { ProgressStore } from './progression.js';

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
  constructor(code, { isDiscord = false, guildId = null, guildName = null, leaderboard = null, progress = new ProgressStore(null) } = {}) {
    this.code = code;
    this.isDiscord = isDiscord;
    // Web rooms share the 'global' pass. A Discord room's guild comes only from Discord (server/discordAuth.js);
    // null means no guild: no server XP, no unlocks beyond the free ladder, no admin overrides.
    this.guildId = isDiscord ? (guildId || null) : (guildId || 'global');
    this.guildName = guildName || (isDiscord ? 'Discord Server' : 'Web Kitchen');
    this.leaderboard = leaderboard;
    this.progress = progress;

    this.hostId = null;
    this.status = 'lobby'; // lobby | playing
    this.settings = {
      levelId: null, stageId: 'sa_burger_normal',
      restaurantId: 'burger_diner',
      mode: 'showdown_classic',
      duration: 180,
      aiHelper: false,
      enablePowerups: false,
    };

    // Map<playerId, { id, ws, name, avatarUrl, species, hat, apronColor, team, role, ready }>
    this.members = new Map();
    this.sim = null;
    this.interval = null;
    this.recordedScore = false;
    this.unlockBypass = false; // the running match's stage is open only through an admin override
    this.lastActivity = Date.now();
  }

  addMember(ws, info) {
    if (this.members.size >= MAX_PARTICIPANTS) {
      return { error: 'Kitchen room is full (max 15 participants).' };
    }

    const activeCount = [...this.members.values()].filter((m) => m.role === 'chef').length;
    const limit = this.settings.mode === 'showdown_classic' ? 10 : MAX_ACTIVE_CHEFS;
    const role = (this.status === 'playing' || activeCount >= limit) ? 'spectator' : 'chef';
    const idx = this.members.size;

    const redCount = [...this.members.values()].filter((m) => m.role === 'chef' && m.team === 'red').length;
    const blueCount = [...this.members.values()].filter((m) => m.role === 'chef' && m.team === 'blue').length;

    const member = {
      id: info.id,
      playerKey: String(info.playerKey || info.id).slice(0,100),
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
      this.status = 'lobby';
      this.sim = null;
      this.stopGameLoop();
    } else if (this.sim && this.sim.phase !== 'finished' && ![...this.sim.chefs.values()].some((c) => !c.isAI)) {
      this.returnToLobby(this.hostId);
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
        if (activeCount < (this.settings.mode === 'showdown_classic' ? 10 : MAX_ACTIVE_CHEFS)) m.role = 'chef';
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
    const mode = patch.mode ?? this.settings.mode;
    if (!Object.hasOwn(GAME_MODES,mode)) return this.reject(playerId,'Unknown game mode.');
    const showdown = isShowdownMode(mode);
    if (showdown) {
      const stage = getShowdownStage(patch.stageId ?? (mode === this.settings.mode ? this.settings.stageId : SHOWDOWN_STAGES.find(s => s.mode === mode).id));
      if (patch.levelId != null || stage?.mode !== mode || (patch.restaurantId && patch.restaurantId !== stage.restaurantId))
        return this.reject(playerId,'Choose an original stage for this mode.');
      const pass = this.progress.state(this.guildId).serverPass;
      if (!isStageUnlocked(stage.id,pass.xp,pass))
        return this.reject(playerId,`This stage unlocks at ${stage.unlock.xp} server XP.`);
      if (patch.aiHelper || patch.enablePowerups) return this.reject(playerId,'Helpers and boosts belong to Overcooked.');
      Object.assign(this.settings,{ levelId:null, stageId:stage.id, restaurantId:stage.restaurantId, aiHelper:false, enablePowerups:false });
    } else {
      if (patch.stageId != null) return this.reject(playerId,'Choose a campaign level for Overcooked.');
      if (patch.levelId != null && !LEVELS.some(l => l.id === patch.levelId || l.number === patch.levelId))
        return this.reject(playerId,'Unknown campaign level.');
      if (patch.restaurantId && !LEVELS.some(l => l.restaurantId === patch.restaurantId)) return this.reject(playerId,'Unknown campaign restaurant.');
      if (!this.settings.levelId) Object.assign(this.settings,{ levelId:LEVELS[0].id, restaurantId:LEVELS[0].restaurantId, enablePowerups:true });
      this.settings.stageId = null;
    }
    if (!showdown && patch.levelId) {
      const lvl = getLevelById(patch.levelId);
      if (lvl) {
        this.settings.levelId = lvl.id;
        this.settings.restaurantId = lvl.restaurantId;
      }
    } else if (!showdown && patch.restaurantId && RESTAURANTS[patch.restaurantId]) {
      this.settings.restaurantId = patch.restaurantId;
      const curLvl = getLevelById(this.settings.levelId);
      if (!curLvl || curLvl.restaurantId !== patch.restaurantId) {
        const defLvl = getDefaultLevelForRestaurant(patch.restaurantId);
        if (defLvl) this.settings.levelId = defLvl.id;
      }
    }
    this.settings.mode = mode;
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

  reject(playerId,message) {
    const ws = this.members.get(playerId)?.ws;
    if (ws?.readyState === 1) ws.send(JSON.stringify({ type:'error', message }));
    return false;
  }

  startGame(playerId, overrideLevelId = null, stageId = null) {
    if (playerId !== this.hostId) return;
    if (this.status === 'playing' && this.sim?.phase !== 'finished') return;
    let selection, unlockBypass = false;
    if (isShowdownMode(this.settings.mode)) {
      const stage = getShowdownStage(stageId ?? this.settings.stageId);
      if (overrideLevelId != null || this.settings.levelId != null || stage?.mode !== this.settings.mode)
        return this.reject(playerId,'Invalid mode and stage combination.');
      const pass = this.progress.state(this.guildId).serverPass;
      if (!isStageUnlocked(stage.id,pass.xp,pass))
        return this.reject(playerId,`This stage unlocks at ${stage.unlock.xp} server XP.`);
      unlockBypass = !isStageUnlocked(stage.id,pass.xp); // decided now: this match's own XP must not clear it
      selection = {stageId:stage.id, restaurantId:stage.restaurantId};
    } else {
      const lvl = LEVELS.find(l => l.id === (overrideLevelId ?? this.settings.levelId) || l.number === overrideLevelId);
      if (!lvl || stageId != null || this.settings.stageId != null) return this.reject(playerId,'Invalid campaign level.');
      selection = {levelId:lvl.id, restaurantId:lvl.restaurantId};
    }
    const activeChefs = [...this.members.values()].filter((m) => m.role === 'chef');
    if (this.settings.mode === 'versus_shared' && ['red','blue'].some(t => {
      const count = activeChefs.filter(m => m.team === t).length;
      return count < 1 || count > 4;
    })) return this.reject(playerId,'Versus needs 1–4 human chefs on each team.');
    if (this.settings.mode !== 'showdown_classic' && activeChefs.length > MAX_ACTIVE_CHEFS)
      return this.reject(playerId,'This mode supports up to eight active chefs.');
    Object.assign(this.settings,selection);
    // Ensure at least 1 chef if host was spectating
    if (activeChefs.length === 0 && this.members.has(playerId)) {
      const host = this.members.get(playerId);
      host.role = 'chef';
      activeChefs.push(host);
    }

    this.stopGameLoop();
    this.status = 'playing';
    this.recordedScore = false;
    this.unlockBypass = unlockBypass;

    this.sim = new ChefShowdownSim({
      stageId: this.settings.stageId,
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
        this.stopGameLoop();
        this.progress.award(this.guildId,snap,c => this.members.get(c.id)?.playerKey || c.id);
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
        this.sim.queueWalkTile(playerId, Number(msg.x), Number(msg.y), Boolean(msg.replace));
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

    // Team modes (mirrored Showdown PvP and shared-kitchen Versus) score red and blue separately:
    // one entry per team that had a human on it. Everything else records the single co-op kitchen.
    const teamsMode = snap.hasTeams ?? snap.isVersus;
    if (!teamsMode) {
      const t = snap.teams.coop;
      if (t && t.score > 0) {
        this.leaderboard.recordScore({
          restaurantId: snap.restaurantId,
          stageId: snap.stageId,
          levelId: snap.levelId,
          levelNumber: snap.levelNumber,
          mode: snap.mode,
          score: t.score,
          dishesServed: t.dishesServed,
          maxStreak: t.maxStreak,
          wave: snap.wave,
          teamSize: snap.chefs.length,
          players: snap.chefs.map((c) => c.name),
          unlockBypass: this.unlockBypass,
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
            stageId: snap.stageId,
            levelId: snap.levelId,
            levelNumber: snap.levelNumber,
            mode: snap.isVersus ? 'versus' : snap.mode,
            team: tid,
            score: t.score,
            dishesServed: t.dishesServed,
            maxStreak: t.maxStreak,
            wave: 1,
            teamSize: tHumans.length,
            players: tHumans.map((c) => c.name),
            unlockBypass: this.unlockBypass,
            guildId: this.guildId,
            guildName: this.guildName,
          });
        }
      }
    }
  }

  getLobbyState(playerId = this.hostId) {
    return {
      ...this.progress.state(this.guildId,this.members.get(playerId)?.playerKey),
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
    for (const m of this.members.values()) if (m.ws?.readyState === 1)
      m.ws.send(JSON.stringify({ type:'lobby_state', lobby:this.getLobbyState(m.id) }));
  }

  broadcast(payload) {
    const str = JSON.stringify(payload);
    for (const m of this.members.values()) {
      if (m.ws && m.ws.readyState === 1) {
        m.ws.send(str);
      }
    }
  }
}

export class RoomManager {
  constructor(leaderboard,progress = new ProgressStore(null)) {
    this.leaderboard = leaderboard;
    this.progress = progress;
    this.rooms = new Map(); // code -> Room
  }

  createRoom(options = {}) {
    const code = options.forcedCode || generateRoomCode(this.rooms);
    const room = new Room(code, { ...options, leaderboard: this.leaderboard, progress:this.progress });
    this.rooms.set(code, room);
    return room;
  }

  // `verified` and `guildId` come from Discord, never from the client. Sessions Discord did not vouch for get
  // their own no-guild room for the instance, so they can neither join nor feed a verified guild's room.
  getOrCreateDiscordRoom(instanceId, { verified = false, guildId = null, guildName = null } = {}) {
    const key = `${verified ? 'DC' : 'DCU'}_${instanceId}`;
    let room = this.rooms.get(key);
    if (!room) {
      room = this.createRoom({
        forcedCode: key,
        isDiscord: true,
        guildId: verified ? guildId : null,
        guildName,
      });
    }
    return room;
  }

  broadcastGuild(guildId) {
    for (const room of this.rooms.values()) if (room.guildId === guildId) room.broadcastLobby();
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
