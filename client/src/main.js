import { CALLOUTS, CHEF_SPECIES, APRON_COLORS } from '@shared/constants.js';
import { ITEMS, APPLIANCE_RECIPES, DRINK_STATIONS, CHOP_RECIPES } from '@shared/recipes.js';
import { buildKitchenLayout } from '@shared/kitchens.js';
import { LEVELS, getLevelById } from '@shared/levels.js';
import {
  initDiscordContext,
  saveProfile,
  getInviteRoomFromUrl,
  loadLevelProgress,
  saveLevelResult,
  getTotalCampaignStars,
} from './discord.js';
import { NetworkClient } from './net.js';
import { AudioEngine } from './audio.js';
import { RoundMood } from './roundMood.js';
import { SceneManager } from './renderer/SceneManager.js';
import { pilotModelsReady, preloadPilotModels } from './renderer/PilotModels.js';
import { LobbyUI } from './ui/LobbyUI.js';
import { HudUI } from './ui/HudUI.js';
import { ResultsUI } from './ui/ResultsUI.js';
import { VersusIntro } from './ui/VersusIntro.js';
import {
  isShowdownMode,
  isStageUnlocked,
  getShowdownStage,
  resolveServerPass,
  matchXp,
  computeNewlyUnlocked,
} from './ui/showdownData.js';

const appState = {
  screen: 'lobby', // lobby | playing | results
  discord: null,
  connected: false,
  myPlayerId: null,
  lobby: null,
  gameState: null,
  lastPhase: null,
  lastCountdownNum: null,
  levelProgress: loadLevelProgress(),
  preMatchServerXp: null,
  lastMatchXp: 0,
  lastGuildXp: 0,
  lastNewlyUnlocked: [],
  localProfile: {
    name: 'Chef Ricky',
    species: 'raccoon',
    hat: 'toque',
    avatarUrl: null,
  },
  localSettings: {
    stageId: 'sa_burger_normal',
    restaurantId: 'burger_diner',
    mode: 'showdown_classic',
    duration: 180,
    aiHelper: false,
    enablePowerups: false,
  },
};

function currentProgress() {
  if (appState.lobby?.serverPass) {
    return {
      serverPass: appState.lobby.serverPass,
      playerXp: appState.lobby.playerXp ?? 0,
      playerLevel: appState.lobby.playerLevel ?? 1,
    };
  }
  return net.getLocalProgress?.() || { serverPass: resolveServerPass({}), playerXp: 0, playerLevel: 1 };
}

function resultsContext() {
  const prog = currentProgress();
  return {
    profile: appState.localProfile,
    discord: appState.discord,
    totalStars: getTotalCampaignStars(appState.levelProgress),
    serverPass: prog.serverPass,
    playerXp: prog.playerXp,
    playerLevel: prog.playerLevel,
    preMatchServerXp: appState.preMatchServerXp,
    xpEarned: appState.lastMatchXp,
    guildXpEarned: appState.lastGuildXp,
    newlyUnlocked: appState.lastNewlyUnlocked,
    audio,
    lobby: appState.lobby,
    myPlayerId: net.playerId || appState.myPlayerId,
  };
}

const toastContainer = document.getElementById('toast-container');
function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

const audio = new AudioEngine();
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

// Chef Showdown stage machines: what each one is called and what it makes, so the hover
// label names the actual machine instead of "Counter".
const STAGE_MACHINES = {
  gen_soda: ['Soda Fountain', 'soda'], soda_dispenser: ['Soda Fountain', 'soda'],
  gen_milkshake: ['Milkshake Blender', 'milkshake'], gen_rootbeer: ['Root Beer Keg', 'root_beer'],
  gen_coffee: ['Coffee Machine', 'coffee'], gen_drink: ['Soft Drink Dispenser', 'soft_drink'],
  gen_aguafresca: ['Agua Fresca Dispenser', 'agua_fresca'], tea_pot: ['Matcha Teapot', 'matcha_tea'],
  choc_heater: ['Hot Chocolate Pot', 'hot_chocolate'],
};
const STAGE_BOARDS = {
  bun_station: ['Bun Station', 'cooked_patty', 'classic_burger'],
  salad_transform: ['Salad Station', 'classic_burger', 'salad_burger'],
  salmon_board: ['Salmon Board', 'sushi_rice', 'salmon_nigiri'],
  omelette_board: ['Omelette Board', 'sushi_rice', 'omelette_rice'],
  nori_board: ['Nori Board', 'omelette_rice', 'omelette_sushi'],
  topping_station: ['Whipped Cream & Sprinkles', 'plain_waffle', 'waffle_cream'],
  syrup_station: ['Maple Syrup', 'plain_waffle', 'maple_waffle'],
  marshmallow_station: ['Marshmallows', 'hot_chocolate', 'marshmallow_chocolate'],
};
const itemName = (id) => ITEMS[id]?.name || ITEMS[id]?.short || id;

// Compute smart context tooltip for whatever 3D station the player hovers over
function describeHoverTarget(hit) {
  const st = appState.gameState;
  if (!hit || !st) return null;
  if (hit.type === 'customer') {
    for (const t of Object.values(st.teams || {})) {
      const cust = t.customers?.find((c) => c.id === hit.id);
      if (cust) {
        return { label: `Serve ${cust.name}`, x: cust.x, y: cust.y + 0.35 };
      }
    }
    return null;
  }

  const station = st.stations.find((s) => s.id === hit.id);
  if (!station) return null;

  let label = 'Counter';
  if (station.onFire) label = '🧯 Extinguish Fire!';
  else if (station.type === 'crate') label = `Grab ${station.label || ITEMS[station.item]?.short}`;
  else if (station.type === 'serve_window') label = '🔔 Serve Order';
  else if (station.type === 'trash') label = '🗑️ Trash Item';
  else if (station.type === 'extinguisher_stand') label = '🧯 Fire Extinguisher';
  else if (STAGE_MACHINES[station.type]) {
    const [name, makes] = STAGE_MACHINES[station.type];
    if (station.state === 'done' && station.item) label = `✓ Grab ${itemName(station.item)}`;
    else if (station.state === 'brewing' || station.state === 'cooking') label = `${name}: making ${itemName(makes)}…`;
    else if (station.state === 'burnt' || station.state === 'awaiting_trash') label = `💀 ${name}: clear it`;
    else label = `${name} · makes ${itemName(makes)}`;
  } else if (STAGE_BOARDS[station.type]) {
    const [name, input, output] = STAGE_BOARDS[station.type];
    label = `${name} · ${itemName(input)} → ${itemName(output)}`;
  } else if (station.type === 'patty_source') label = 'Grab Raw Patty';
  else if (station.type === 'salad_station') label = 'Grab Salad';
  else if (station.type === 'hotplate') {
    label = station.item ? `Hot Plate · ${itemName(station.item)}` : 'Hot Plate · set food down to keep it warm';
  }
  else if (station.type === 'chopping_board') {
    label = station.item ? `🔪 ${ITEMS[station.item]?.short} (2x Boost!)` : '🔪 Auto-Prep Board';
  } else if (DRINK_STATIONS[station.type]) {
    label = station.state === 'done'
      ? `Grab ${ITEMS[station.item]?.short}`
      : station.state === 'brewing'
        ? 'Brewing…'
        : `Brew ${station.label || 'Drink'}`;
  } else if (APPLIANCE_RECIPES[station.type]) {
    const names = {
      grill: 'Grill',
      fryer: 'Deep Fryer',
      rice_cooker: 'Rice Cooker',
      waffle_iron: 'Waffle Iron',
      pizza_oven: 'Brick Oven',
      soup_pot: 'Soup Pot',
      pastry_oven: 'Pastry Oven',
      smoker_grill: 'Hickory Smoker',
      bamboo_steamer: 'Bamboo Steamer',
      gelato_churner: 'Gelato Churner',
    };
    if (station.state === 'done') label = `✓ Grab ${ITEMS[station.item]?.short}`;
    else if (station.state === 'burnt') label = '💀 Clear Burnt Food';
    else if (station.state === 'cooking') label = `Cooking ${ITEMS[station.item]?.short}…`;
    else label = names[station.type] || 'Cook';
  } else if (station.item) {
    label = `${ITEMS[station.item]?.name}`;
  }

  return { label, x: station.x + 0.5, y: station.y + 0.5 };
}

const sceneManager = new SceneManager(document.getElementById('game-canvas'), {
  onHoverTarget: (hit) => {
    hudUI.setHoverTooltip(describeHoverTarget(hit));
  },
  onClickTarget: (hit, shiftKey) => {
    if (appState.screen !== 'playing' || !appState.gameState) return;
    audio.unlock();
    if (hit.type === 'station') {
      net.send({ type: 'queue_station', stationId: hit.id, replace: shiftKey });
      hudUI.setTargetedCustomer(null);
    } else if (hit.type === 'customer') {
      net.send({ type: 'queue_customer', customerId: hit.id, replace: shiftKey });
      hudUI.setTargetedCustomer(hit.id);
    } else if (hit.type === 'floor') {
      net.send({ type: 'walk_tile', x: hit.x, y: hit.y, replace: shiftKey });
      hudUI.setTargetedCustomer(null);
    }
  },
  onRightClick: () => {
    if (appState.screen !== 'playing') return;
    net.send({ type: 'clear_queue' });
    hudUI.setTargetedCustomer(null);
  },
});

const roundMood = new RoundMood();
const versusIntro = new VersusIntro();

const net = new NetworkClient({
  onConnectionChange: (connected) => {
    appState.connected = connected;
    if (appState.screen === 'lobby') renderLobby();
  },
  onWelcome: (pid) => {
    if (!appState.myPlayerId) appState.myPlayerId = pid;
  },
  onJoinedRoom: (msg) => {
    appState.myPlayerId = msg.playerId;
    appState.lobby = msg.lobby;
    showToast(msg.lobby.isDiscord ? 'Connected to Discord Kitchen!' : `Joined room ${msg.roomCode}!`);
    renderLobby();
    updateLobbyPreview();
  },
  onLeftRoom: () => {
    appState.lobby = null;
    appState.lastPhase = null;
    appState.gameState = null;
    appState.screen = 'lobby';
    hudUI.hide();
    resultsUI.hide();
    lobbyUI.show();
    audio.stopMusic();
    renderLobby();
    updateLobbyPreview();
  },
  onLobbyState: (lobby) => {
    appState.lobby = lobby;
    if (appState.screen === 'results' && lobby.status === 'playing') {
      resultsUI.show(appState.gameState, lobby.hostId === net.playerId, resultsContext());
    }
    if (lobby.status === 'lobby' && appState.screen !== 'lobby') {
      appState.screen = 'lobby';
      hudUI.hide();
      resultsUI.hide();
      lobbyUI.show();
      audio.stopMusic();
    }
    renderLobby();
    updateLobbyPreview();
  },
  onGameStarted: (msg) => {
    roundMood.reset();
    versusIntro.reset(true);
    appState.screen = 'playing';
    appState.lastPhase = null;
    appState.lastCountdownNum = null;
    lobbyUI.hide();
    resultsUI.hide();
    hudUI.show();
    audio.unlock();
    audio.startMusic(msg.settings?.restaurantId || appState.localSettings.restaurantId, false);
  },
  onGameState: (state) => {
    appState.gameState = state;
    if (appState.screen === 'lobby' && state.phase !== 'finished') {
      // Joined mid-game as spectator!
      appState.screen = 'playing';
      lobbyUI.hide();
      resultsUI.hide();
      hudUI.show();
      audio.startMusic(state.restaurantId, state.rushHourActive);
    }

    sceneManager.syncState(state, net.playerId || appState.myPlayerId);
    roundMood.update(sceneManager, state);

    // Handle countdown audio cues
    if (state.phase === 'countdown') {
      const s = state.hasTeams ? 1.25 : 1;
      const n = state.countdownTimer > 1.6 * s ? 3 : state.countdownTimer > 0.8 * s ? 2 : state.countdownTimer > 0.15 ? 1 : 0;
      if (n !== appState.lastCountdownNum) {
        appState.lastCountdownNum = n;
        audio.playCountdown(n === 0);
      }
    }

    // Handle transient events -> SFX + 3D particles + floating HUD popups!
    if (state.events?.length) {
      sceneManager.handleEvents(state.events);
      hudUI.handleEvents(state.events);
      playEventSounds(state.events);
    }

    const anyFever = Object.values(state.teams || {}).some((t) => t.feverActive);
    audio.setRushHour(Boolean(state.rushHourActive || anyFever));

    if (state.phase === 'finished' && appState.lastPhase !== 'finished') {
      appState.screen = 'results';
      audio.stopMusic();
      audio.playVictory();
      const myId = net.playerId || appState.myPlayerId;
      if (isShowdownMode(state.mode)) {
        const myChef = (state.chefs || []).find((c) => c.id === myId);
        const earned = myChef ? matchXp(state, myChef) : 0;
        const guildEarned = (state.chefs || []).reduce((sum, c) => sum + matchXp(state, c), 0);
        const curPass = currentProgress().serverPass;
        const prevXp = appState.preMatchServerXp ?? curPass.xp;
        const nextXp = curPass.xp > prevXp ? curPass.xp : prevXp + guildEarned;
        appState.lastMatchXp = earned;
        appState.lastGuildXp = guildEarned;
        appState.lastNewlyUnlocked = computeNewlyUnlocked(prevXp, nextXp);
      } else {
        appState.lastMatchXp = 0;
        appState.lastGuildXp = 0;
        appState.lastNewlyUnlocked = [];
        if (!state.isVersus && !state.hasTeams && state.levelId) {
          appState.levelProgress = saveLevelResult(
            state.levelId,
            state.starsEarned || 0,
            state.teams.coop?.score || 0
          );
        }
      }
      const isHost = !appState.lobby || appState.lobby.hostId === myId;
      lobbyUI.hide();
      resultsUI.show(state, isHost, resultsContext());
    }
    appState.lastPhase = state.phase;

    hudUI.renderHud(state, net.playerId || appState.myPlayerId, audio);
    versusIntro.update(state, net.playerId || appState.myPlayerId);
  },
  onCheerEmote: (msg) => {
    hudUI.spawnCheerEmote(msg.from, msg.emote);
  },
  onError: (message) => {
    showToast(message || 'Could not complete that action.');
  },
});

function playEventSounds(events) {
  for (const ev of events) {
    if (ev.type === 'pickup') audio.playPickup();
    else if (ev.type === 'place') audio.playPlace();
    else if (ev.type === 'item_combined') audio.playCombine();
    else if (ev.type === 'chop_start' || ev.type === 'chop_done') audio.playChop();
    else if (ev.type === 'cook_start' || ev.type === 'brew_start') audio.playSizzle();
    else if (ev.type === 'cook_done') audio.playCookDone();
    else if (ev.type === 'dish_served') audio.playServe(1);
    else if (ev.type === 'order_completed') {
      audio.playServe(ev.streak || 1);
      audio.playCashRegister?.();
    } else if (ev.type === 'double_serve') audio.playCashRegister?.();
    else if (ev.type === 'showtime_fever') audio.playShowtimeFever?.();
    else if (ev.type === 'food_burnt') audio.playBurnt();
    else if (ev.type === 'kitchen_fire') audio.playFireAlarm();
    else if (ev.type === 'fire_extinguished') audio.playExtinguish();
    else if (ev.type === 'customer_left') audio.playCustomerAngry();
    else if (ev.type === 'trash') audio.playTrash();
    else if (ev.type === 'chef_dash') audio.playDash();
    else if (ev.type === 'rush_hour') audio.playRushHour();
    else if (ev.type === 'round_started' && !ev.rush) audio.playCountdown(true);
    else if (ev.type === 'powerup_used') audio.playPowerup();
  }
}

const lobbyUI = new LobbyUI(
  document.getElementById('lobby-root'),
  document.getElementById('modal-root'),
  {
    onUpdateProfile: (patch) => {
      appState.localProfile = { ...appState.localProfile, ...patch };
      saveProfile(patch);
      if (appState.lobby) {
        net.send({ type: 'update_profile', profile: patch });
      } else {
        renderLobby();
        updateLobbyPreview();
      }
    },
    onNotify: (msg) => showToast(msg),
    onUpdateSettings: (patch) => {
      const nextMode = patch.mode ?? (appState.lobby?.settings?.mode || appState.localSettings.mode);
      const showdown = isShowdownMode(nextMode);
      const nextLocal = { ...appState.localSettings, ...patch };
      if (showdown) {
        delete nextLocal.levelId;
        nextLocal.aiHelper = false;
        nextLocal.enablePowerups = false;
      } else {
        delete nextLocal.stageId;
      }
      appState.localSettings = nextLocal;
      if (appState.lobby) {
        const cleanPatch = { ...patch };
        if (showdown) {
          delete cleanPatch.levelId;
          delete cleanPatch.aiHelper;
          delete cleanPatch.enablePowerups;
        } else {
          delete cleanPatch.stageId;
        }
        net.send({ type: 'update_settings', settings: cleanPatch });
      } else {
        renderLobby();
        updateLobbyPreview();
      }
    },
    onJoinActivity: () => net.joinDiscordRoom(appState.discord),
    onInviteActivity: async () => {
      const sdk = appState.discord?.sdk;
      if (sdk?.guildId) {
        try {
          await sdk.commands.openInviteDialog();
          return;
        } catch {
          // The native invite dialog requires Create Invite permission.
        }
      }
      showToast('Ask your friend to open this call and select Join Activity.');
    },
    onCreateRoom: () => {
      net.createRoom({
        name: appState.localProfile.name,
        avatarUrl: appState.localProfile.avatarUrl,
        species: appState.localProfile.species,
        hat: appState.localProfile.hat,
        guildId: appState.discord?.guildId || 'global',
        guildName: appState.discord?.guildName || `${appState.localProfile.name}'s Kitchen`,
      });
    },
    onJoinRoom: (code) => {
      net.joinRoom(code, {
        name: appState.localProfile.name,
        avatarUrl: appState.localProfile.avatarUrl,
        species: appState.localProfile.species,
        hat: appState.localProfile.hat,
      });
    },
    onLeaveRoom: () => {
      net.leaveRoom();
      appState.lobby = null;
      renderLobby();
      updateLobbyPreview();
    },
    onCopyInvite: () => {
      if (!appState.lobby?.roomCode) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${appState.lobby.roomCode}`;
      navigator.clipboard?.writeText(url).then(
        () => showToast(`Invite link copied! Room ${appState.lobby.roomCode}`),
        () => showToast(`Share room code: ${appState.lobby.roomCode}`)
      );
    },
    onSwitchTeam: () => {
      const me = appState.lobby?.members.find((m) => m.id === (net.playerId || appState.myPlayerId));
      if (!me) return;
      net.send({ type: 'update_profile', profile: { team: me.team === 'red' ? 'blue' : 'red' } });
    },
    onToggleRole: () => {
      const me = appState.lobby?.members.find((m) => m.id === (net.playerId || appState.myPlayerId));
      if (!me) return;
      net.send({ type: 'update_profile', profile: { role: me.role === 'spectator' ? 'chef' : 'spectator' } });
    },
    onStartGame: () => {
      if (appState.discord?.isDiscord && !appState.lobby) return;
      const activeSettings = appState.lobby?.settings || appState.localSettings;
      const pass = currentProgress().serverPass;
      const showdown = isShowdownMode(activeSettings.mode);
      if (showdown) {
        const st = getShowdownStage(activeSettings.stageId);
        if (!st || !isStageUnlocked(st.id, pass.xp, pass)) {
          const req = st ? st.unlock.xp : 0;
          showToast(st ? `${st.name} unlocks at ${req.toLocaleString()} Server XP.` : 'Pick an unlocked stage to start.');
          return;
        }
      }
      appState.preMatchServerXp = pass.xp;
      audio.unlock();
      if (appState.lobby) {
        if (showdown) {
          net.send({ type: 'start_game', stageId: activeSettings.stageId });
        } else {
          net.send({ type: 'start_game', levelId: activeSettings.levelId });
        }
      } else {
        const { stageId: _s, levelId: _l, ...restSettings } = appState.localSettings;
        const runSettings = showdown
          ? {
              ...restSettings,
              stageId: activeSettings.stageId,
              aiHelper: false,
              enablePowerups: false,
            }
          : {
              ...restSettings,
              levelId: activeSettings.levelId || LEVELS[0].id,
            };
        net.startLocalGame(runSettings, {
          playerId: appState.discord?.user?.id || 'local_chef',
          name: appState.localProfile.name,
          avatarUrl: appState.localProfile.avatarUrl,
          species: appState.localProfile.species,
          hat: appState.localProfile.hat,
          guildId: appState.discord?.guildId || 'global',
          guildName: appState.discord?.guildName || 'Solo Kitchen',
        });
      }
    },
    onToggleMusic: () => {
      audio.unlock();
      audio.setMusicEnabled(!audio.musicEnabled);
      renderLobby();
    },
    onToggleSfx: () => {
      audio.unlock();
      audio.setSfxEnabled(!audio.sfxEnabled);
      renderLobby();
    },
    onFetchLeaderboard: (params) => net.fetchLeaderboard(params),
  }
);

const hudUI = new HudUI(
  document.getElementById('hud-root'),
  document.getElementById('world-overlay'),
  document.getElementById('cheer-layer'),
  {
    onClickCustomerTicket: (custId) => net.send({ type: 'queue_customer', customerId: custId, replace: false }),
    onOpenRecipes: (restId, mode) => lobbyUI.openRecipesModal(restId, mode),
    onToggleMusic: () => {
      audio.unlock();
      audio.setMusicEnabled(!audio.musicEnabled);
      if (audio.musicEnabled && appState.gameState) {
        audio.startMusic(appState.gameState.restaurantId, appState.gameState.rushHourActive);
      } else {
        audio.stopMusic();
      }
      hudUI.lastRenderKey = '';
    },
    onToggleSfx: () => {
      audio.unlock();
      audio.setSfxEnabled(!audio.sfxEnabled);
      hudUI.lastRenderKey = '';
    },
    onLeaveGame: () => {
      audio.stopMusic();
      if (appState.lobby) {
        if (appState.lobby.hostId === (net.playerId || appState.myPlayerId)) {
          net.send({ type: 'return_lobby' });
        } else {
          net.leaveRoom();
        }
      } else {
        net.stopLocalSim();
        appState.screen = 'lobby';
        hudUI.hide();
        resultsUI.hide();
        lobbyUI.show();
        renderLobby();
        updateLobbyPreview();
      }
    },
    onCombineHands: () => net.send({ type: 'combine_hands' }),
    onSwapHands: () => net.send({ type: 'swap_hands' }),
    onDash: () => net.send({ type: 'dash' }),
    onClearQueue: () => net.send({ type: 'clear_queue' }),
    onActivatePowerup: () => net.send({ type: 'powerup' }),
    onCallout: (text, emoji) => net.send({ type: 'callout', text, emoji }),
    onCheer: (emote) => net.send({ type: 'cheer', emote }),
    onBuyUpgrade: (upgradeId) => net.send({ type: 'buy_upgrade', upgradeId }),
    onShopReady: () => net.send({ type: 'shop_ready' }),
  }
);

const resultsUI = new ResultsUI(document.getElementById('results-root'), {
  onNextLevel: (nextLevel) => {
    if (!nextLevel) return;
    resultsUI.hide();
    const { stageId: _s, ...restSettings } = appState.localSettings;
    appState.localSettings = {
      ...restSettings,
      levelId: nextLevel.id,
      restaurantId: nextLevel.restaurantId,
    };
    if (appState.lobby) {
      net.send({ type: 'start_game', levelId: nextLevel.id });
    } else {
      net.startLocalGame(appState.localSettings, {
        playerId: appState.discord?.user?.id || 'local_chef',
        name: appState.localProfile.name,
        avatarUrl: appState.localProfile.avatarUrl,
        species: appState.localProfile.species,
        hat: appState.localProfile.hat,
        guildId: appState.discord?.guildId || 'global',
        guildName: appState.discord?.guildName || 'Solo Kitchen',
      });
    }
  },
  onPlayAgain: () => {
    resultsUI.hide();
    const activeSettings = appState.lobby?.settings || appState.localSettings;
    const pass = currentProgress().serverPass;
    const showdown = isShowdownMode(activeSettings.mode);
    appState.preMatchServerXp = pass.xp;
    if (appState.lobby) {
      if (showdown) net.send({ type: 'start_game', stageId: activeSettings.stageId });
      else net.send({ type: 'start_game', levelId: activeSettings.levelId });
    } else {
      const { stageId: _s, levelId: _l, ...restSettings } = appState.localSettings;
      const runSettings = showdown
        ? { ...restSettings, stageId: activeSettings.stageId, aiHelper: false, enablePowerups: false }
        : { ...restSettings, levelId: activeSettings.levelId || LEVELS[0].id };
      net.startLocalGame(runSettings, {
        playerId: appState.discord?.user?.id || 'local_chef',
        name: appState.localProfile.name,
        avatarUrl: appState.localProfile.avatarUrl,
        species: appState.localProfile.species,
        hat: appState.localProfile.hat,
        guildId: appState.discord?.guildId || 'global',
        guildName: appState.discord?.guildName || 'Solo Kitchen',
      });
    }
  },
  onBackToLobby: () => {
    resultsUI.hide();
    hudUI.hide();
    if (appState.lobby && appState.lobby.hostId === (net.playerId || appState.myPlayerId)) {
      net.send({ type: 'return_lobby' });
    } else if (appState.lobby) {
      net.leaveRoom();
    } else {
      net.stopLocalSim();
      appState.screen = 'lobby';
      lobbyUI.show();
      renderLobby();
      updateLobbyPreview();
    }
  },
  onOpenLeaderboard: () => lobbyUI.openLeaderboardModal(),
  onOpenUnlocks: () => lobbyUI.openServerUnlocksModal(resultsContext()),
  onFetchLeaderboard: (params) => net.fetchLeaderboard(params),
  onOpenHelp: (restaurantId, mode) => lobbyUI.openRecipesModal(restaurantId || appState.localSettings.restaurantId, mode),
  onToggleSfx: () => {
    audio.unlock();
    audio.setSfxEnabled(!audio.sfxEnabled);
  },
  onInviteCrew: async () => {
    const sdk = appState.discord?.sdk;
    if (appState.discord?.isDiscord) {
      if (sdk?.guildId) {
        try {
          await sdk.commands.openInviteDialog();
          return;
        } catch {
          // The native dialog requires Create Invite permission.
        }
      }
      showToast('Ask your friend to open this call and select Join Activity.');
    } else if (appState.lobby?.roomCode) {
      const code = appState.lobby.roomCode;
      const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
      try {
        await navigator.clipboard.writeText(url);
        showToast(`Invite link copied! Room ${code}`);
      } catch {
        showToast(`Share room code: ${code}`);
      }
    } else if (isShowdownMode(appState.gameState?.mode || appState.localSettings.mode)) {
      resultsUI.h.onBackToLobby?.();
      lobbyUI.drawer = 'crew';
      renderLobby();
    } else {
      appState.localSettings = { ...appState.localSettings, aiHelper: true };
      resultsUI.h.onBackToLobby?.();
      showToast('AI Sous-Chef added to your crew!');
    }
  },
});

function renderLobby() {
  const prog = currentProgress();
  lobbyUI.render({
    discord: appState.discord || { isDiscord: false, guildName: 'Kitchen Crew' },
    connected: appState.connected,
    lobby: appState.lobby,
    myPlayerId: net.playerId || appState.myPlayerId,
    localProfile: appState.localProfile,
    localSettings: appState.localSettings,
    levelProgress: appState.levelProgress,
    totalStars: getTotalCampaignStars(appState.levelProgress),
    serverPass: prog.serverPass,
    playerXp: prog.playerXp,
    playerLevel: prog.playerLevel,
    audio,
  });
}

function updateLobbyPreview() {
  if (appState.screen !== 'lobby') return;
  roundMood.reset(); // every return to the lobby passes through here
  versusIntro.reset();
  const activeSettings = appState.lobby?.settings || appState.localSettings;
  const showdown = isShowdownMode(activeSettings.mode);
  const activeStage = showdown ? getShowdownStage(activeSettings.stageId) : null;
  const activeLevel = !showdown ? (getLevelById(activeSettings.levelId) || LEVELS[0]) : null;
  const rawRestId = showdown
    ? (activeStage?.restaurantId || 'burger_diner')
    : (activeLevel?.restaurantId || activeSettings.restaurantId);
  const restId = rawRestId === 'happy_hour' ? 'burger_diner' : (rawRestId || 'burger_diner');
  const layout = buildKitchenLayout(restId, false, activeStage?.layout || activeLevel?.layout || null);
  const spawns = layout.spawns.coop;

  const sigDishes = {
    burger_diner: ['cheeseburger', 'crispy_fries'],
    sushi_bar: ['salmon_nigiri', 'dragon_roll'],
    waffle_bistro: ['berry_waffle', 'caramel_latte'],
    taco_cantina: ['supreme_taco', 'guac_chips'],
    pizzeria: ['pepperoni_pizza', 'italian_soda'],
    ramen_house: ['tonkotsu_deluxe', 'crispy_gyoza'],
    donut_bakery: ['party_sprinkle_donut', 'boba_tea'],
    bbq_smokehouse: ['pitmaster_platter', 'sweet_lemonade'],
    dim_sum: ['imperial_dim_sum', 'pork_bao'],
    gelato_parlor: ['grand_banana_split', 'berry_milkshake'],
  }[restId] || ['cheeseburger', 'crispy_fries'];

  const sp0 = spawns[0] || { x: 2, y: 2 };
  const sp1 = spawns[1] || { x: 8, y: 2 };

  const previewChefs = appState.lobby
    ? appState.lobby.members.filter((m) => m.role === 'chef').slice(0, 6).map((m, i) => ({
        id: m.id,
        name: m.name,
        species: m.species,
        hat: m.hat,
        avatarUrl: m.avatarUrl,
        apronColor: m.apronColor,
        x: spawns[i % spawns.length].x + 0.5,
        y: spawns[i % spawns.length].y + 0.5,
        facing: 0,
        hands: [i === 0 ? sigDishes[0] : null, null],
      }))
    : [
        {
          id: 'preview_me',
          avatarUrl: appState.localProfile.avatarUrl,
          name: appState.localProfile.name,
          species: appState.localProfile.species,
          hat: appState.localProfile.hat,
          apronColor: APRON_COLORS[0],
          x: sp0.x + 0.5,
          y: sp0.y + 0.5,
          facing: 0.25,
          hands: [sigDishes[0], null],
        },
        {
          id: 'preview_friend',
          name: 'Sous-Chef Mochi',
          species: appState.localProfile.species === 'cat' ? 'fox' : 'cat',
          hat: 'crown',
          apronColor: APRON_COLORS[2],
          x: sp1.x + 0.5,
          y: sp1.y + 0.5,
          facing: -0.25,
          hands: [null, sigDishes[1]],
        },
      ];

  sceneManager.setPreviewRestaurant(restId, layout, previewChefs, activeLevel?.id || null);
}

// ==================== KEYBOARD CONTROLS ====================
const keysHeld = new Set();
let lastSentDx = 0;
let lastSentDy = 0;

function syncKeyboardMovement() {
  if (appState.screen !== 'playing' || appState.gameState?.phase !== 'playing') return;
  let dx = 0;
  let dy = 0;
  if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) dy -= 1;
  if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) dy += 1;
  if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) dx -= 1;
  if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) dx += 1;

  if (dx !== lastSentDx || dy !== lastSentDy) {
    lastSentDx = dx;
    lastSentDy = dy;
    net.send({ type: 'move_input', dx, dy });
  }
}

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (appState.screen !== 'playing') return;

  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
    keysHeld.add(e.code);
    syncKeyboardMovement();
  } else if (e.code === 'Space' || e.code === 'KeyE') {
    e.preventDefault();
    net.send({ type: 'interact' });
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    net.send({ type: 'dash' });
  } else if (e.code === 'KeyQ') {
    net.send({ type: 'swap_hands' });
  } else if (e.code === 'KeyC' || e.code === 'KeyF') {
    net.send({ type: 'combine_hands' });
  } else if (e.code === 'KeyR') {
    net.send({ type: 'powerup' });
  } else if (e.code === 'Escape') {
    net.send({ type: 'clear_queue' });
    hudUI.setTargetedCustomer(null);
    lobbyUI.closeModal();
  } else if (e.key >= '1' && e.key <= '6') {
    const c = CALLOUTS[Number(e.key) - 1];
    if (c) net.send({ type: 'callout', text: c.text, emoji: c.emoji });
  }
});

window.addEventListener('keyup', (e) => {
  if (keysHeld.delete(e.code)) {
    syncKeyboardMovement();
  }
});

window.addEventListener('blur', () => {
  if (keysHeld.size > 0) {
    keysHeld.clear();
    syncKeyboardMovement();
  }
});

// ==================== MAIN RENDER LOOP ====================
let lastFrame = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  sceneManager.render(dt);
  if (appState.screen === 'playing' && appState.gameState) {
    hudUI.updateWorldOverlay(appState.gameState, net.playerId || appState.myPlayerId, sceneManager, dt);
  }
}

// ==================== BOOTSTRAP ====================
async function boot() {
  const modelLoad = preloadPilotModels();
  const discordCtx = await initDiscordContext();
  appState.discord = discordCtx;
  appState.myPlayerId = discordCtx.user.id;
  appState.localProfile = {
    name: discordCtx.user.name,
    username: discordCtx.user.username || null,
    species: discordCtx.species || 'raccoon',
    hat: discordCtx.hat || 'toque',
    avatarUrl: discordCtx.user.avatarUrl || null,
  };

  // Let the first kitchen use the pack without holding up a slow Activity connection.
  let timeoutId;
  await Promise.race([modelLoad, new Promise((resolve) => { timeoutId = setTimeout(resolve, 2500); })]);
  clearTimeout(timeoutId);
  renderLobby();
  updateLobbyPreview();
  if (!pilotModelsReady()) {
    modelLoad.then(() => {
      if (pilotModelsReady() && appState.screen === 'lobby') updateLobbyPreview();
    });
  }
  requestAnimationFrame(animate);

  net.connect();

  // Auto-join Discord Activity instance room or URL ?room=XXXX invite!
  if (discordCtx.isDiscord && discordCtx.instanceId) {
    net.joinDiscordRoom(discordCtx);
  } else {
    const inviteCode = getInviteRoomFromUrl();
    if (inviteCode) {
      net.joinRoom(inviteCode, {
        name: appState.localProfile.name,
        avatarUrl: appState.localProfile.avatarUrl,
        species: appState.localProfile.species,
        hat: appState.localProfile.hat,
      });
    }
  }
}

boot();
