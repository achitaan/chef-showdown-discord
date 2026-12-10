import { apiBasePath } from './discord.js';
import { TICK_RATE, TICK_DT } from '@shared/constants.js';
import { ChefShowdownSim } from '@shared/simulation.js';
import { isShowdownMode, isStageUnlocked, matchXp, playerLevel, serverPass } from '@shared/showdownStages.js';

// This is an offline practice pass, not a way to submit XP to a Discord guild.
const practiceKey = 'chef-showdown:practice-xp';
function webPlayerKey() {
  let id = localStorage.getItem('chef-showdown:player');
  if (!id) {
    id = `web:${crypto.randomUUID()}`;
    localStorage.setItem('chef-showdown:player',id);
  }
  return id;
}

export class NetworkClient {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.ws = null;
    this.connected = false;
    this.playerId = null;
    this.roomCode = null;
    this.mode = 'remote'; // remote | local

    // Local solo simulation (used when playing instant local solo or if server unreachable)
    this.localSim = null;
    this.localTimer = null;
    this.localRecorded = false;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.connectTimer = null;
    this.joinRequest = null;
  }

  _stopTimers() {
    clearInterval(this.pingTimer);
    this.pingTimer = null;
    clearTimeout(this.connectTimer);
    this.connectTimer = null;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}${apiBasePath()}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      this.connected = false;
      this.cb.onConnectionChange?.(false);
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connect(), 2000);
      return;
    }

    const ws = this.ws;
    clearTimeout(this.connectTimer);
    // Don't stay stuck in CONNECTING forever if a Cloudflare tunnel edge blips
    this.connectTimer = setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) {
        try { ws.close(); } catch {}
      }
    }, 8000);

    ws.onopen = () => {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
      this.connected = true;
      this.cb.onConnectionChange?.(true);
      if (this.joinRequest) this.send(this.joinRequest);
      // Keep the WebSocket warm through Cloudflare HTTP/2 tunnels
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        }
      }, 20000);
    };

    this.ws.onmessage = (evt) => {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }

      if (msg.type === 'welcome') {
        if (!this.playerId) this.playerId = msg.playerId;
        this.cb.onWelcome?.(msg.playerId);
      } else if (msg.type === 'joined_room') {
        this.mode = 'remote';
        this.stopLocalSim();
        this.playerId = msg.playerId;
        this.roomCode = msg.roomCode;
        if (this.joinRequest?.type === 'create_room') {
          this.joinRequest = { ...this.joinRequest, type: 'join_room', roomCode: msg.roomCode };
        }
        this.cb.onJoinedRoom?.(msg);
      } else if (msg.type === 'left_room') {
        this.roomCode = null;
        this.cb.onLeftRoom?.();
      } else if (msg.type === 'lobby_state') {
        this.cb.onLobbyState?.(msg.lobby);
      } else if (msg.type === 'game_started') {
        this.mode = 'remote';
        this.cb.onGameStarted?.(msg);
      } else if (msg.type === 'game_state') {
        this.cb.onGameState?.(msg.state);
      } else if (msg.type === 'cheer_emote') {
        this.cb.onCheerEmote?.(msg);
      } else if (msg.type === 'error') {
        this.cb.onError?.(msg.message);
      }
    };

    ws.onclose = () => {
      this._stopTimers();
      if (this.ws === ws) this.ws = null;
      this.connected = false;
      if (this.roomCode) {
        this.roomCode = null;
        this.cb.onLeftRoom?.();
      }
      this.cb.onConnectionChange?.(false);
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connect(), 1500);
    };

    ws.onerror = () => {
      // handled in onclose
    };
  }

  send(payload) {
    if (this.mode === 'local' && this.localSim) {
      this._handleLocalCommand(payload);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  createRoom(profile) {
    this.stopLocalSim();
    this.mode = 'remote';
    this.joinRequest = { type: 'create_room', ...profile, playerKey:webPlayerKey() };
    this.send(this.joinRequest);
  }

  joinRoom(roomCode, profile) {
    this.stopLocalSim();
    this.mode = 'remote';
    this.joinRequest = { type: 'join_room', roomCode, ...profile, playerKey:webPlayerKey() };
    this.send(this.joinRequest);
  }

  joinDiscordRoom(discordCtx) {
    this.stopLocalSim();
    this.mode = 'remote';
    this.joinRequest = {
      type: 'join_discord',
      playerKey: /^\d+$/.test(discordCtx.user.id) ? `discord:${discordCtx.user.id}` : webPlayerKey(),
      name: discordCtx.user.name,
      avatarUrl: discordCtx.user.avatarUrl,
      species: discordCtx.species,
      hat: discordCtx.hat,
      // The server resolves the guild from instanceId through Discord; it never takes a guild id from the client.
      instanceId: discordCtx.instanceId,
      session: discordCtx.session || null,
      guildName: discordCtx.guildName,
    };
    this.send(this.joinRequest);
  }

  leaveRoom() {
    this.joinRequest = null;
    this.stopLocalSim();
    if (this.roomCode) {
      this.mode = 'remote';
      this.send({ type: 'leave_room' });
      this.roomCode = null;
    }
  }

  // Instant 0ms Local Solo (or Solo + AI Helper / Solo vs AI Rival PvP)
  getLocalProgress() {
    const xp = Math.max(0,Number(localStorage.getItem(practiceKey)) || 0);
    return { serverPass:serverPass(xp), playerXp:xp, playerLevel:playerLevel(xp) };
  }

  startLocalGame(settings, profile) {
    if (isShowdownMode(settings.mode)) {
      if (!isStageUnlocked(settings.stageId,this.getLocalProgress().serverPass.xp)) {
        this.cb.onError?.('Choose an unlocked stage.');
        return;
      }
      if (settings.mode === 'versus_shared') {
        this.cb.onError?.('Open a room with a friend for shared-kitchen Versus.');
        return;
      }
    }
    this.joinRequest = null;
    this.stopLocalSim();
    this.mode = 'local';
    this.localRecorded = false;
    this.playerId = profile.playerId || 'local_chef';

    this.localSim = new ChefShowdownSim({
      stageId: settings.stageId,
      levelId: settings.levelId,
      restaurantId: settings.restaurantId,
      mode: settings.mode,
      duration: settings.duration,
      aiHelper: settings.aiHelper,
      enablePowerups: settings.enablePowerups,
      players: [
        {
          id: this.playerId,
          name: profile.name,
          avatarUrl: profile.avatarUrl,
          species: profile.species,
          hat: profile.hat,
          team: 'red',
        },
      ],
    });

    this.cb.onGameStarted?.({ settings, roomCode: null, local: true });
    this.cb.onGameState?.(this.localSim.getSnapshot());

    this.localTimer = setInterval(() => {
      if (!this.localSim) return;
      this.localSim.step(TICK_DT);
      const snap = this.localSim.getSnapshot();
      if (snap.phase === 'finished' && !this.localRecorded) {
        this.localRecorded = true;
        if (snap.stageId) {
          const xp = matchXp(snap,snap.chefs[0]);
          localStorage.setItem(practiceKey,String(this.getLocalProgress().playerXp+xp));
        }
        this._submitLocalScore(snap, profile);
      }
      this.cb.onGameState?.(snap);
    }, Math.round(1000 / TICK_RATE));
  }

  stopLocalSim() {
    if (this.localTimer) {
      clearInterval(this.localTimer);
      this.localTimer = null;
    }
    this.localSim = null;
  }

  _handleLocalCommand(msg) {
    const sim = this.localSim;
    if (!sim) return;
    const pid = this.playerId;
    switch (msg.type) {
      case 'move_input':
        sim.setMoveInput(pid, Number(msg.dx) || 0, Number(msg.dy) || 0);
        break;
      case 'queue_station':
        sim.queueStationAction(pid, msg.stationId, Boolean(msg.replace));
        break;
      case 'queue_customer':
        sim.queueCustomerAction(pid, Number(msg.customerId), Boolean(msg.replace));
        break;
      case 'walk_tile':
        sim.queueWalkTile(pid, Number(msg.x), Number(msg.y), Boolean(msg.replace));
        break;
      case 'clear_queue':
        sim.clearQueue(pid);
        break;
      case 'interact':
        sim.interactNearest(pid);
        break;
      case 'dash':
        sim.triggerDash(pid);
        break;
      case 'swap_hands':
        sim.swapHands(pid);
        break;
      case 'combine_hands':
        sim.combineHands(pid);
        break;
      case 'callout':
        sim.triggerCallout(pid, msg.text, msg.emoji);
        break;
      case 'powerup':
        sim.activatePowerup(pid);
        break;
      case 'buy_upgrade':
        sim.buyUpgrade(pid, msg.upgradeId);
        break;
      case 'shop_ready':
        sim.markShopReady(pid);
        break;
      case 'cheer':
        this.cb.onCheerEmote?.({ from: 'You', emote: msg.emote });
        break;
    }
  }

  async _submitLocalScore(snap, profile) {
    // Local team matches (mirrored PvP or shared-kitchen Versus) always put the player on red
    const teamsMode = snap.hasTeams ?? snap.isVersus;
    const t = teamsMode ? snap.teams.red : snap.teams.coop;
    if (!t || t.score <= 0) return;
    try {
      await fetch(`${apiBasePath()}/api/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: snap.restaurantId,
          levelId: snap.levelId,
          levelNumber: snap.levelNumber,
          mode: snap.mode,
          team: teamsMode ? 'red' : null,
          score: t.score,
          dishesServed: t.dishesServed,
          maxStreak: t.maxStreak,
          wave: snap.wave,
          teamSize: snap.chefs.filter((c) => !c.isAI).length || 1,
          players: [profile.name || 'Chef'],
          guildId: profile.guildId || 'global',
          guildName: profile.guildName || 'Solo Kitchen',
        }),
      });
    } catch {
      // Offline solo play still works seamlessly
    }
  }

  async fetchLeaderboard(params = {}) {
    const qs = new URLSearchParams();
    if (params.restaurantId) qs.set('restaurantId', params.restaurantId);
    if (params.stageId) qs.set('stageId',params.stageId);
    if (params.mode) qs.set('mode', params.mode);
    if (params.guildId) qs.set('guildId', params.guildId);
    if (params.solo) qs.set('solo', 'true');
    try {
      const res = await fetch(`${apiBasePath()}/api/leaderboard?${qs.toString()}`);
      if (res.ok) return await res.json();
    } catch {
      // fallback
    }
    return { entries: [], topServers: [] };
  }
}
