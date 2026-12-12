import '@fontsource/lilita-one';
import '../styles/lobby-home.css';
import '../styles/versus-ready.css';
import { versusReady } from './versusReady.js';
import { captureLobbyFocus, restoreLobbyFocus } from './lobbyFocus.js';
import { CHEF_SPECIES, CHEF_HATS, GAME_MODES } from '@shared/constants.js';
import { RESTAURANT_LIST, RESTAURANTS, ITEMS } from '@shared/recipes.js';
import {
  LEVELS,
  WORLDS,
  LEVEL_TIERS,
  MAX_CAMPAIGN_STARS,
  getLevelById,
  getLevelsByWorld,
  getLevelsByFilter,
  getLevelModifier,
} from '@shared/levels.js';
import { getFoodIconSvg } from '../foodIcons.js';
import { LobbyStage3D } from './LobbyStage3D.js';
import {
  SHOWDOWN_KITCHENS,
  SHOWDOWN_STAGES,
  SERVER_PASS,
  OVERCOOKED_MODES,
  DIFFICULTY_STYLES,
  TOTAL_PASS_REWARDS,
  SHOWDOWN_HELP_RULES,
  getShowdownStage,
  getShowdownStagesForMode,
  getKitchenInfo,
  getStageVisual,
  isShowdownMode,
  isStageUnlocked,
  describeReward,
  resolveServerPass,
  resolvePlayerProgress,
  getNextTrackReward,
  getNextMilestoneProgress,
  getShowdownDishLabel,
  getShowdownDishIconSvg,
} from './showdownData.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSpeciesFaceSvg(sp) {
  const id = sp.id;
  let ears = `<circle cx="11" cy="11" r="5" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.4"/><circle cx="29" cy="11" r="5" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.4"/>`;
  if (id === 'fox' || id === 'cat') {
    ears = `<polygon points="7,16 11,4 17,13" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/><polygon points="33,16 29,4 23,13" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/>`;
  } else if (id === 'bunny') {
    ears = `<ellipse cx="14" cy="9" rx="3.4" ry="8" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/><ellipse cx="26" cy="9" rx="3.4" ry="8" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/>`;
  } else if (id === 'dog') {
    ears = `<ellipse cx="7" cy="21" rx="4" ry="7" fill="${sp.accent}"/><ellipse cx="33" cy="21" rx="4" ry="7" fill="${sp.accent}"/>`;
  } else if (id === 'frog') {
    ears = `<circle cx="13" cy="11" r="4.5" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/><circle cx="27" cy="11" r="4.5" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.3"/>`;
  } else if (id === 'panda') {
    ears = `<circle cx="11" cy="11" r="5" fill="#1d2128"/><circle cx="29" cy="11" r="5" fill="#1d2128"/>`;
  }

  let markings = '';
  if (id === 'raccoon') {
    markings = `<ellipse cx="14.5" cy="20" rx="4.8" ry="3.4" fill="#2c3038"/><ellipse cx="25.5" cy="20" rx="4.8" ry="3.4" fill="#2c3038"/>`;
  } else if (id === 'panda') {
    markings = `<ellipse cx="14.5" cy="20" rx="4.2" ry="4.6" fill="#1d2128"/><ellipse cx="25.5" cy="20" rx="4.2" ry="4.6" fill="#1d2128"/>`;
  }

  const eyeY = id === 'frog' ? 11 : 20;
  return `<svg viewBox="0 0 40 40" class="species-svg" aria-hidden="true">
    ${ears}
    <circle cx="20" cy="22" r="13" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.5"/>
    ${markings}
    <ellipse cx="20" cy="26" rx="6.2" ry="4.5" fill="${sp.secondary}"/>
    <circle cx="14.5" cy="${eyeY}" r="2.2" fill="#181a1f"/><circle cx="25.5" cy="${eyeY}" r="2.2" fill="#181a1f"/>
    <circle cx="15.2" cy="${eyeY - 0.7}" r="0.8" fill="#fff"/><circle cx="26.2" cy="${eyeY - 0.7}" r="0.8" fill="#fff"/>
    <ellipse cx="20" cy="24.5" rx="2.4" ry="1.7" fill="${sp.nose}"/>
  </svg>`;
}

const LEVELS_PER_PAGE = 6;

const TIER_STYLES = {
  tour: { label: 'NORMAL', color: '#dc0063' },
  pro: { label: 'PRO', color: '#8a3ed6' },
  master: { label: 'MASTER', color: '#00939b' },
  festival: { label: 'CHILL', color: '#00a3ad' },
};

// Band colour under each stage tile (the original keeps every band magenta; Pro and Chill get a hint of their own colour)
const DIFF_BAND = { normal: '#dc0063', pro: '#b0105e', chill: '#00939b', versus: '#dc0063' };

const SHORT_MODES = {
  showdown_classic: 'Score Attack',
  versus_shared: 'Versus',
  coop_rush: 'Overcooked',
  endless: 'Upgrades',
  versus: 'PvP',
};

const INK = '#4e1f09';

// Single-weight white glyphs for the round utility buttons
const ICONS = {
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  discord: '<path d="M7 7.5c3-1.4 7-1.4 10 0l1.6 7.2c-1.4 1.2-3 1.9-4.6 2.3l-.9-1.6M7 7.5 5.4 14.7c1.4 1.2 3 1.9 4.6 2.3l.9-1.6M8.4 14c2.4 1 4.8 1 7.2 0"/><circle cx="9.6" cy="11.4" r=".9" fill="currentColor"/><circle cx="14.4" cy="11.4" r=".9" fill="currentColor"/>',
  music: '<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  musicOff: '<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/><path d="M4 4l16 16"/>',
  sfx: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  sfxOff: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  crew: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3.2 2.6-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.5 14.2c2.6-.3 4.4 1.3 5 4.3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  back: '<path d="M14.5 5 7.5 12l7 7"/>',
  prev: '<path d="M14.5 5 7.5 12l7 7"/>',
  next: '<path d="M9.5 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  pan: '<path d="M3 11h12a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M15 12.5h6"/><path d="M7 8c0-1.5 1-1.5 1-3M10.5 8c0-1.5 1-1.5 1-3"/>',
  crown: '<path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
};

function icon(name, cls = '') {
  return `<svg class="lh-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

// Kawaii burger mascot for the logo (same drawing as the results screen wordmark)
const LOGO_BURGER = `<svg viewBox="0 0 64 66" aria-hidden="true"><path d="M16 30C7 18 23 14 22 4c5 1 9 7 8 12 5-4 6-9 9-14 1 8 14 16 11 27z" fill="#ff7735" stroke="#32101b" stroke-width="3" stroke-linejoin="round"/><path d="M21 28c-2-6 8-9 8-15 3 5 1 9 4 10 3-4 4-8 7-10 5 5 6 11 3 16z" fill="#ffdf55"/><path d="M7 40C7 26 17 20 32 20s25 6 25 20z" fill="#f6a93b" stroke="#32101b" stroke-width="3.5" stroke-linejoin="round"/><path d="m18 27 3 1m11-3h3m10 4 3-1" stroke="#fff3cf" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="33" r="2.4" fill="#32101b"/><circle cx="40" cy="33" r="2.4" fill="#32101b"/><path d="M27 35q5 5 10 0" fill="none" stroke="#32101b" stroke-width="2" stroke-linecap="round"/><path d="M6 43q4-4 9 0t9 0 9 0 9 0 9 0 7 0v3H6z" fill="#75ce4d" stroke="#32101b" stroke-width="2.5"/><rect x="7" y="46" width="50" height="8" rx="4" fill="#83502d" stroke="#32101b" stroke-width="3"/><path d="M9 54h46v3q0 7-9 7H18q-9 0-9-7z" fill="#f6a93b" stroke="#32101b" stroke-width="3.5"/></svg>`;

// Gold "#1" cup for the Score Attack cover
const TROPHY_SVG = `<svg viewBox="0 0 120 132" aria-hidden="true">
  <path d="M30 28H13c0 20 9 31 23 33M90 28h17c0 20-9 31-23 33" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
  <path d="M28 12h64v34c0 24-14 40-32 40S28 70 28 46z" fill="#f7b52c" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M38 20c-2 16 0 30 9 40" fill="none" stroke="#fff1b8" stroke-width="6" stroke-linecap="round"/>
  <path d="M51 86h18v15H51z" fill="#de8a22" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M32 124c0-13 12-22 28-22s28 9 28 22z" fill="#f7b52c" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M55 33h6v26M50 40h16M50 50h16" fill="none" stroke="#c9741c" stroke-width="5" stroke-linecap="round"/>
  <path d="M100 6l2.6 6.4L109 15l-6.4 2.6L100 24l-2.6-6.4L91 15l6.4-2.6z" fill="#fff"/>
  <path d="M16 76l1.8 4.2L22 82l-4.2 1.8L16 88l-1.8-4.2L10 82l4.2-1.8z" fill="#fff"/>
</svg>`;

// Padlock for locked stage tiles (gold or silver body)
function padlockSvg(track) {
  const body = track === 'gold' ? '#ffc93a' : '#d5dae3';
  const shine = track === 'gold' ? '#fff0a8' : '#ffffff';
  return `<svg viewBox="0 0 48 56" aria-hidden="true">
    <path d="M13 24v-7a11 11 0 0 1 22 0v7" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
    <path d="M13 24v-7a11 11 0 0 1 22 0v7" fill="none" stroke="${body}" stroke-width="4" stroke-linecap="round"/>
    <rect x="5" y="23" width="38" height="30" rx="8" fill="${body}" stroke="${INK}" stroke-width="4.5"/>
    <path d="M11 30v14" stroke="${shine}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="24" cy="36" r="4.5" fill="${INK}"/><path d="M24 38v8" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

// "Your friends will appear here": 30% black chef silhouette, white outline, big plus
const INVITE_SILHOUETTE = `<svg class="lh-silhouette" viewBox="0 0 112 232" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M48 36c-9-3-11-15-2-19 4-9 16-12 24-6 9-4 20 3 20 13 0 8-7 13-14 15l-2 9c10 7 14 18 13 30-1 9-5 17-10 22 9 7 14 19 16 34l3 27c1 6-3 10-8 10l-7-3-3 30 6 10c2 4 0 8-6 8H63c-5 0-7-3-6-7l2-10-4-23-7 23 2 10c1 4-2 7-7 7H29c-6 0-8-4-6-8l7-10 2-30-7 3c-5 0-8-4-7-10 2-15 5-32 10-45 4-11 9-19 16-24-7-6-11-15-11-26 0-11 6-21 15-26z" fill="rgba(0,0,0,0.3)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M56 104v28M42 118h28" fill="none" stroke="#581400" stroke-width="9" stroke-linecap="round" transform="translate(1.2 1.6)" opacity=".6"/><path d="M56 104v28M42 118h28" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`;

const EMBERS = [
  [31, 74, 5, 0.6, 0.0], [38, 63, 3, 0.5, 1.6], [46, 81, 4, 0.55, 2.8], [52, 69, 6, 0.6, 0.6],
  [58, 58, 3, 0.45, 3.4], [63, 77, 5, 0.6, 1.2], [70, 66, 4, 0.5, 2.2], [76, 84, 6, 0.55, 0.3],
  [83, 71, 3, 0.42, 3.9], [24, 86, 4, 0.5, 2.5], [90, 61, 4, 0.4, 1.8],
];

// Sunday 00:00 UTC weekly reset (same rule as server/leaderboard.js weeklyStart)
function boardResetLabel(now = new Date()) {
  const days = 7 - now.getUTCDay();
  return days >= 7 ? 'BOARD RESETS SUNDAY' : days === 1 ? 'BOARD RESETS TOMORROW' : `BOARD RESETS IN ${days} DAYS`;
}

export class LobbyUI {
  constructor(rootEl, modalEl, handlers = {}) {
    this.root = rootEl;
    this.modalRoot = modalEl;
    this.h = handlers;
    this.visible = true;
    this.joinCodeDraft = '';
    this.activeModal = null; // null | 'leaderboard' | 'recipes' | 'discord_guide' | 'unlocks'
    this.drawer = null; // null | 'chef' | 'crew'
    // Stage select step, like the original "PICK A STAGE" screen: null | { kind: 'showdown', mode } | { kind: 'overcooked' }
    this.picker = null;
    this.lbFilter = { restaurantId: 'all', mode: 'all', tab: 'chefs' };
    this.lbData = { entries: [], topServers: [] };
    this.lbPage = 0;
    this.recipeTab = 'burger_diner';
    this.recipeSection = 'showdown'; // showdown | overcooked
    this.recipeView = 'rules'; // showdown: rules | menus; overcooked: cards | tips
    this.worldFilter = 'all';
    this.tierFilter = 'all';
    this.levelSearch = '';
    this.levelPage = 0;
    this.lastShowdownMode = 'showdown_classic';
    this.lastOvercookedMode = 'coop_rush';
    this.lastCtx = null;
    this._introPending = true; // play the entrance once per visit, not on every state update
    this._pickerIntro = false;
    this._lastPickKey = null;
    this._pickAnimKey = null;

    this.stage3D = new LobbyStage3D();
    this.stage3D.onPilotsReady = () => {
      if (this.visible) this._rerender();
    };

    document.addEventListener('keydown', (e) => {
      if (!this.visible || e.key !== 'Escape' || this.activeModal) return;
      if (this.drawer) { this.drawer = null; this._rerender(); }
      else if (this.picker) { this.picker = null; this._rerender(); }
    });
  }

  show() {
    this.visible = true;
    this._introPending = true;
    this.root.style.display = 'flex';
    const host = this.root.querySelector('.chefs-3d-host');
    if (host) this.stage3D.mount(host);
  }

  hide() {
    this.visible = false;
    this.root.style.display = 'none';
    this.drawer = null;
    this.picker = null;
    this.stage3D.pause();
    this.closeModal();
  }

  closeModal() {
    this.activeModal = null;
    this.modalRoot.innerHTML = '';
  }

  _rerender() {
    if (this.lastCtx) this.render(this.lastCtx);
  }

  render(ctx) {
    this.lastCtx = ctx;
    if (!this.visible) return;
    const {
      discord,
      connected,
      lobby,
      localProfile,
      localSettings,
      levelProgress = {},
      totalStars = 0,
      audio,
    } = ctx;

    const inRoom = Boolean(lobby);
    const isHost = !inRoom || lobby.hostId === ctx.myPlayerId;
    const settings = inRoom ? lobby.settings : localSettings;
    const needsJoin = Boolean(discord.isDiscord && !inRoom);

    const pass = resolveServerPass(ctx);
    const player = resolvePlayerProgress(ctx);
    const unlockedIds = [...pass.track.free, ...pass.track.gold];

    const settingsIsShowdown = isShowdownMode(settings.mode);
    if (settingsIsShowdown) this.lastShowdownMode = settings.mode;
    else this.lastOvercookedMode = settings.mode;

    // Picker state can never outlive the join step
    if (needsJoin) this.picker = null;
    const picker = this.picker;
    const pickerShowdown = picker?.kind === 'showdown';
    const pickerOvercooked = picker?.kind === 'overcooked';

    // New web rooms default to Score Attack. Request the chosen stage once,
    // then wait for the room settings before enabling team management or start.
    if (inRoom && picker?.creatingVersus) {
      delete picker.creatingVersus;
      if (isHost) this._switchShowdownMode('versus_shared', settings, pass, localSettings.stageId);
    }

    // The mode whose stages are on screen: the host browses freely; guests follow the host's settings
    const showdownViewMode = pickerShowdown
      ? (isHost ? picker.mode : (settingsIsShowdown ? settings.mode : picker.mode))
      : (settingsIsShowdown ? settings.mode : this.lastShowdownMode);
    const showdownStages = getShowdownStagesForMode(showdownViewMode);
    const activeStage = showdownStages.find((s) => s.id === settings.stageId)
      || showdownStages.find((s) => isStageUnlocked(s.id, pass.xp, pass))
      || showdownStages[0];
    const activeStageUnlocked = activeStage ? isStageUnlocked(activeStage.id, pass.xp, pass) : false;
    const activeKitchen = activeStage ? getKitchenInfo(activeStage.kitchen) : null;
    const activeDiff = activeStage ? (DIFFICULTY_STYLES[activeStage.difficulty] || DIFFICULTY_STYLES.normal) : null;
    const homeStage = settingsIsShowdown ? (getShowdownStage(settings.stageId) || activeStage) : null;

    // Overcooked campaign level selection (120+ levels)
    const activeLevel = getLevelById(settings.levelId) || LEVELS[0];
    const activeRest = RESTAURANTS[activeLevel?.restaurantId] || RESTAURANTS.burger_diner;
    const activeWorld = WORLDS.find((w) => w.id === activeLevel?.restaurantId) || WORLDS[0];
    const activeWorldLevels = activeWorld ? getLevelsByWorld(activeWorld.id) : [];
    const stageInWorld = activeWorld ? Math.max(1, activeWorldLevels.findIndex((l) => l.id === activeLevel?.id) + 1) : 1;
    const overcookedMode = settingsIsShowdown ? this.lastOvercookedMode : settings.mode;

    const visibleLevels = pickerOvercooked ? getLevelsByFilter({
      worldId: this.worldFilter,
      tier: this.tierFilter,
      search: this.levelSearch,
    }) : [];
    const pageCount = Math.max(1, Math.ceil(visibleLevels.length / LEVELS_PER_PAGE));
    this.levelPage = Math.max(0, Math.min(pageCount - 1, this.levelPage));
    const pageLevels = visibleLevels.slice(this.levelPage * LEVELS_PER_PAGE, (this.levelPage + 1) * LEVELS_PER_PAGE);

    const myMember = inRoom ? lobby.members.find((m) => m.id === ctx.myPlayerId) : null;
    const curSpecies = myMember?.species || localProfile.species;
    const curHat = myMember?.hat || localProfile.hat;
    const curName = myMember?.name || localProfile.name;
    const curAvatar = myMember?.avatarUrl || localProfile.avatarUrl || discord?.user?.avatarUrl || null;
    const curUsername = localProfile.username || discord?.user?.username || null;
    const curSpeciesObj = CHEF_SPECIES.find((s) => s.id === curSpecies) || CHEF_SPECIES[0];
    const curApron = myMember?.apronColor || '#e6493a';
    const settingsVersus = settings.mode === 'versus' || settings.mode === 'versus_shared';
    const teamColor = (m) => (m.team === 'blue' && settingsVersus ? '#2d8cf0' : m.team === 'red' && settingsVersus ? '#e6493a' : m.apronColor);
    const hostName = inRoom ? (lobby.members.find((m) => m.id === lobby.hostId)?.name || 'host') : 'host';

    const teammate = inRoom ? lobby.members.find((m) => m.id !== ctx.myPlayerId && m.role === 'chef') : null;
    const isRival = Boolean(settingsVersus && teammate && myMember && teammate.team !== myMember.team);
    // Chef Showdown never has an AI sous-chef
    const aiStandby = !settingsIsShowdown && !teammate && !settingsVersus && !settings.aiHelper;
    const previewRestId = settingsIsShowdown
      ? (homeStage?.restaurantId || 'burger_diner')
      : (activeLevel?.restaurantId || 'burger_diner');

    const chefSpecs = [{
      name: curName,
      species: curSpecies,
      hat: curHat,
      apronColor: curApron,
      avatarUrl: curAvatar,
      isAI: false,
      isRival: false,
      pose: 'home_local',
      restaurantId: previewRestId,
      muted: false,
    }];
    if (teammate) {
      chefSpecs.push({
        name: teammate.name,
        species: teammate.species,
        hat: teammate.hat,
        apronColor: teamColor(teammate),
        avatarUrl: teammate.avatarUrl || null,
        isAI: false,
        isRival,
        pose: isRival ? 'home_rival' : 'home_teammate',
        restaurantId: previewRestId,
        muted: false,
      });
    } else if (!settingsIsShowdown && !aiStandby) {
      chefSpecs.push({
        name: 'Sous-Chef',
        species: 'cat',
        hat: 'toque',
        apronColor: '#2d8cf0',
        avatarUrl: null,
        isAI: true,
        isRival: settingsVersus,
        pose: settingsVersus ? 'home_rival' : 'home_ai_active',
        restaurantId: previewRestId,
        muted: false,
      });
    }

    const pfp = (cls = '') => `
      <span class="lh-pfp ${cls}">
        ${curAvatar
          ? `<img src="${esc(curAvatar)}" alt="" referrerpolicy="no-referrer" />`
          : `<span class="lh-pfp-face">${getSpeciesFaceSvg(curSpeciesObj)}</span>`}
      </span>`;

    // ---------- START BUTTON (inside the stage select step) ----------
    const pickerMode = pickerShowdown ? showdownViewMode : settings.mode;
    const isUntimed = pickerMode === 'showdown_classic' || pickerMode === 'endless';
    const fixedSeconds = GAME_MODES[pickerMode]?.fixedDuration ? GAME_MODES[pickerMode].defaultDuration : 0;
    const durLabel = fixedSeconds
      ? `${Math.floor(fixedSeconds / 60)}:${String(fixedSeconds % 60).padStart(2, '0')}`
      : isUntimed
        ? '<svg viewBox="0 0 38 20" aria-label="Endless" class="lh-inf"><path d="M10.5 4.2C6.8 4.2 4 6.7 4 10s2.8 5.8 6.5 5.8c4.6 0 7.2-5.8 8.5-5.8s3.9-5.8 8.5-5.8c3.7 0 6.5 2.5 6.5 5.8s-2.8 5.8-6.5 5.8c-4.6 0-7.2-5.8-8.5-5.8s-3.9-5.8-8.5-5.8z" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : settings.duration === 90 ? '1:30' : settings.duration === 150 ? '2:30' : '3:00';
    const durTitle = fixedSeconds
      ? `Fixed ${fixedSeconds}-second match`
      : pickerMode === 'showdown_classic' ? 'Endless escalating rounds (3 lives)'
        : pickerMode === 'endless' ? 'Endless wave shift'
          : 'Click to cycle shift time (1:30 / 2:30 / 3:00)';
    const durDisabled = !isHost || isUntimed || fixedSeconds || pickerShowdown;

    // A host switch that is still on its way to the server (rooms only)
    const pendingSwitch = isHost && inRoom && (
      (pickerShowdown && settings.mode !== showdownViewMode && showdownStages.some((s) => isStageUnlocked(s.id, pass.xp, pass)))
      || (pickerOvercooked && settingsIsShowdown)
    );
    const lockedCta = pickerShowdown && activeStage && !activeStageUnlocked;
    const versusUnlocked = getShowdownStagesForMode('versus_shared').some((s) => isStageUnlocked(s.id, pass.xp, pass));
    const readiness = versusReady({
      mode: pickerShowdown ? showdownViewMode : settings.mode,
      lobby, isHost, locked: !activeStageUnlocked, pending: pendingSwitch,
    });
    const teamSummary = readiness && inRoom ? `
      <div class="lh-versus-ready" role="status">
        <span class="lh-team red">Chili ${readiness.chili}/4</span>
        <span class="lh-team blue">Berry ${readiness.berry}/4</span>
        <span class="lh-versus-hint">${readiness.hint || '1–4 chefs per team'}</span>
      </div>` : '';
    const startAction = pickerShowdown && readiness ? readiness.action : 'start-game';
    let startText;
    if (inRoom && !isHost) startText = `Waiting for ${esc(hostName)}…`;
    else if (pendingSwitch) startText = 'Getting ready…';
    else if (lockedCta) {
      startText = activeStage.mode === 'versus_shared' && !versusUnlocked
        ? `${icon('lock')} Play Score Attack first`
        : `${icon('lock')} ${activeStage.unlock.xp.toLocaleString()} XP`;
    } else if (startAction === 'play-with-friends') startText = 'Play with Friends';
    else if (startAction === 'manage-teams') startText = 'Manage Teams';
    else if (pickerShowdown) startText = `${inRoom ? 'Start' : 'Play'} ${esc(activeKitchen?.name || 'stage')}`;
    else startText = `${inRoom ? 'Start' : 'Play'} LV ${activeLevel?.number || 1}`;
    const startDisabled = (inRoom && !isHost) || lockedCta || pendingSwitch || !startAction;

    // ---------- HOME: TOP LEFT PLAYER BADGE ----------
    const xpPct = Math.max(0, Math.min(100, (player.xpIntoLevel / player.xpPerLevel) * 100));
    const playerHtml = `
      <button class="lh-player" data-action="open-chef" title="${esc(`${curName} · Level ${player.level} (${player.xp} XP) · Customize chef`)}">
        <span class="lh-pfp-wrap">
          ${pfp()}
          <span class="lh-lvl" aria-label="Level ${player.level}"><i>Level</i><b>${player.level}</b></span>
        </span>
        <span class="lh-player-meta">
          <span class="lh-player-name">${esc(curName)}</span>
          ${curUsername ? `<span class="lh-player-handle">@${esc(curUsername)}</span>` : ''}
          <span class="lh-xpbar" role="progressbar" aria-label="Player XP" aria-valuenow="${Math.round(xpPct)}" aria-valuemax="100">
            <i style="width:${xpPct.toFixed(1)}%"></i>
            <span>${player.xpIntoLevel} / ${player.xpPerLevel} XP</span>
          </span>
        </span>
      </button>`;

    // ---------- HOME: TOP RIGHT SERVER UNLOCKS ----------
    const nextFree = getNextTrackReward(pass.xp, 'free');
    const nextGold = getNextTrackReward(pass.xp, 'gold');
    const prog = getNextMilestoneProgress(pass);
    const guildName = (inRoom ? lobby.guildName : null) || (discord.isDiscord ? discord.guildName : null) || 'This server';
    const unlocksHtml = `
      <aside class="lh-unlocks" aria-label="Server Unlocks">
        <div class="lh-unlocks-title">
          <span class="lh-guild-ic">${getFoodIconSvg('classic_burger')}</span>
          <span class="lh-unlocks-name"><b>SERVER UNLOCKS</b><small>${esc(guildName)}</small></span>
        </div>
        <div class="lh-unlocks-tiles">
          <div class="lh-ut free" title="${esc(nextFree ? `Free at ${nextFree.xp.toLocaleString()} XP: ${nextFree.name}` : 'All Free rewards unlocked!')}">
            <span class="lh-ut-art">${nextFree ? nextFree.iconSvg : getFoodIconSvg('classic_burger')}</span>
            <span class="lh-ut-name">${esc(nextFree ? nextFree.shortName : 'All done!')}</span>
            <span class="lh-ut-label">FREE</span>
          </div>
          <div class="lh-ut gold" title="${esc(nextGold ? `Gold (earned at ${nextGold.xp.toLocaleString()} XP): ${nextGold.name}` : 'All Gold rewards unlocked!')}">
            <span class="lh-ut-art">${nextGold ? nextGold.iconSvg : getFoodIconSvg('maple_waffle')}</span>
            <span class="lh-ut-name">${esc(nextGold ? nextGold.shortName : 'All done!')}</span>
            <span class="lh-ut-label">GOLD</span>
          </div>
        </div>
        <div class="lh-sbar" role="progressbar" aria-label="Server XP to next unlock" aria-valuenow="${Math.round(prog.pct)}" aria-valuemax="100" title="${pass.xp.toLocaleString()} Server XP">
          <i style="width:${prog.pct.toFixed(1)}%"></i>
          <span>${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to go` : 'Everything unlocked!'}</span>
        </div>
        <div class="lh-unlocks-foot">
          <span class="lh-unlocks-count" title="Unlocked stages and skins">${icon('bolt')}${pass.xp.toLocaleString()} XP<span class="lh-uc-n">&nbsp;· ${unlockedIds.length}/${TOTAL_PASS_REWARDS}</span></span>
          <button class="lh-btn teal xs" data-action="open-unlocks">View</button>
        </div>
      </aside>`;

    // ---------- HOME: GAME MODE PANELS (Score Attack, Versus, Overcooked campaign) ----------
    const joinLabel = connected ? 'Join' : 'Connecting…';
    const panelBtn = (variant, openKind, label) => {
      if (needsJoin) {
        return `<button class="lh-btn ${variant} lh-panel-btn" data-action="join-activity" ${connected ? '' : 'disabled'}>${joinLabel}</button>`;
      }
      return `<button class="lh-btn ${variant} lh-panel-btn" data-open-picker="${openKind}">${isHost ? label : 'View'}</button>`;
    };
    const saActive = settings.mode === 'showdown_classic';
    const vsActive = settings.mode === 'versus_shared';
    const ocActive = !settingsIsShowdown;
    const saStage = saActive ? homeStage : getShowdownStage('sa_burger_normal');
    const vsStage = vsActive ? homeStage : null;
    // "Burger Diner", "Burger Diner Pro", "Waffle Lodge Chill"
    const statusStage = (st) => {
      if (!st) return '';
      const kitchen = getKitchenInfo(st.kitchen).name;
      const diff = st.mode === 'versus_shared' || st.difficulty === 'normal' ? '' : ` ${(DIFFICULTY_STYLES[st.difficulty]?.label || '').toLowerCase()}`;
      return esc(`${kitchen}${diff}`);
    };
    const milkshake = this.stage3D.getFoodSprite('berry_milkshake', 'happy_hour', 192);
    const burger = this.stage3D.getFoodSprite('classic_burger', 'burger_diner', 192);
    const sushi = this.stage3D.getFoodSprite('salmon_nigiri', 'sushi_street', 192);
    const fries = this.stage3D.getFoodSprite('crispy_fries', 'burger_diner', 128);
    const campThumb = this.stage3D.getStageThumb(activeLevel.restaurantId, (activeLevel.menuItems?.[0] || activeWorld?.icon || 'classic_burger'), { variant: activeLevel.number });
    const myLevelStars = Object.values(levelProgress).reduce((n, p) => n + (p?.stars || 0), 0);
    const starsTotal = totalStars || myLevelStars;

    const modesHtml = `
      <section class="lh-modes" aria-label="Game modes">
        <div class="lh-panels">
          <article class="lh-panel sa ${saActive ? 'is-active' : ''}" data-section="showdown" aria-label="Score Attack">
            <div class="lh-cover sa">
              <span class="lh-rays" aria-hidden="true"></span>
              <span class="lh-trophy">${TROPHY_SVG}</span>
              <img class="lh-cover-hero" src="${milkshake}" alt="" draggable="false" />
              <img class="lh-cover-side" src="${fries}" alt="" draggable="false" />
              <button class="lh-cover-tag" data-action="open-leaderboard" title="Weekly leaderboard (resets Sunday 00:00 UTC)">${boardResetLabel()}</button>
              <span class="lh-status">
                <span class="lh-status-txt">${saActive ? `${statusStage(saStage)}` : '6 stages'}</span>
                <span class="lh-hearts" aria-label="3 lives">${icon('heart')}${icon('heart')}${icon('heart')}</span>
              </span>
            </div>
            <h3 class="lh-banner gold"><span>SCORE ATTACK</span></h3>
            <p class="lh-panel-copy">Go solo or team up to outscore the weekly leaderboard</p>
            ${panelBtn('gold', 'showdown_classic', 'Play')}
          </article>

          <article class="lh-panel vs ${vsActive ? 'is-active' : ''} ${versusUnlocked ? '' : 'is-locked'}" data-section="showdown" aria-label="Versus">
            <div class="lh-cover vs">
              <span class="lh-split" aria-hidden="true"></span>
              <img class="lh-vs-left" src="${burger}" alt="" draggable="false" />
              <img class="lh-vs-right" src="${sushi}" alt="" draggable="false" />
              <span class="lh-vs-word" aria-hidden="true">VS</span>
              <span class="lh-status">
                <span class="lh-status-txt">${vsActive ? `${statusStage(vsStage)} · 99s` : '99s · 4 stages'}</span>
                ${versusUnlocked ? '' : `<span class="lh-status-lock">${icon('lock')}</span>`}
              </span>
            </div>
            <h3 class="lh-banner magenta"><span>VERSUS</span></h3>
            <p class="lh-panel-copy">${versusUnlocked ? 'Fast head-to-head with friends' : 'Unlocked after first Score Attack'}</p>
            ${panelBtn('magenta', 'versus_shared', versusUnlocked ? 'Play' : 'Preview')}
          </article>
        </div>

        <article class="lh-camp ${ocActive ? 'is-active' : ''}" data-section="overcooked" aria-label="Overcooked campaign">
          <span class="lh-camp-thumb"><img src="${campThumb}" alt="" draggable="false" /></span>
          <span class="lh-camp-meta">
            <b>OVERCOOKED</b>
            <small>${ocActive
              ? `${esc(SHORT_MODES[overcookedMode] || 'Campaign')} · LV ${activeLevel.number} ${esc(activeLevel.name)}`
              : `${LEVELS.length}-level campaign`}</small>
          </span>
          <span class="lh-camp-stars" title="Campaign stars earned">★ ${starsTotal}<i>/${MAX_CAMPAIGN_STARS}</i></span>
          ${panelBtn('teal', 'overcooked', 'Play')}
        </article>
      </section>`;

    // ---------- HOME: PARTY (invite slot, roster) ----------
    const inviteAction = inRoom ? (lobby.isDiscord ? 'invite-activity' : 'open-crew') : (needsJoin ? 'join-activity' : 'open-crew');
    const others = inRoom ? lobby.members.filter((m) => m.id !== ctx.myPlayerId) : [];
    const partyHtml = `
      <section class="lh-party" aria-label="Friends">
        <button class="lh-invite-slot" data-action="${inviteAction}" ${needsJoin && !connected ? 'disabled' : ''} title="Your friends will appear here" aria-label="Invite friends">
          ${INVITE_SILHOUETTE}
        </button>
        <div class="lh-party-dock">
          <button class="lh-invite-btn" data-action="${inviteAction}" ${needsJoin && !connected ? 'disabled' : ''}><span>${inRoom ? 'Invite Friends' : needsJoin ? 'Join Friends' : 'Play with Friends'}</span></button>
          <button class="lh-crew-chip ${inRoom ? 'in-room' : ''}" data-action="open-crew" title="Friends &amp; crew">
            <span class="lh-crew-faces">
              ${pfp('xs')}
              ${others.slice(0, 4).map((m) => `<span class="lh-face" style="--ring:${teamColor(m) || '#f3a82a'}">${m.avatarUrl ? `<img src="${esc(m.avatarUrl)}" alt="" referrerpolicy="no-referrer" />` : `<b>${esc((m.name || '?').slice(0, 1).toUpperCase())}</b>`}</span>`).join('')}
            </span>
            <span class="lh-crew-lbl">${inRoom ? `Crew ${lobby.members.length}` : (discord.isDiscord ? 'Activity' : 'Solo')}</span>
            <span class="lh-dot ${connected ? 'on' : ''}" title="${connected ? 'Connected' : 'Offline'}"></span>
          </button>
        </div>
      </section>`;

    // ---------- HOME: UTILITY DOCK ----------
    const utilityHtml = `
      <nav class="lh-utility" aria-label="Help and settings">
        <button class="lh-btn teal" data-action="open-recipes" title="${settingsIsShowdown ? 'Chef Showdown rules & menus' : 'Recipes & controls'}">Help</button>
        <button class="lh-btn teal round" data-action="open-leaderboard" title="Leaderboards" aria-label="Leaderboards">${icon('trophy')}</button>
        <button class="lh-btn teal round ${audio.musicEnabled ? '' : 'off'}" data-action="toggle-music" title="Music" aria-label="Music" aria-pressed="${audio.musicEnabled ? 'true' : 'false'}">${icon(audio.musicEnabled ? 'music' : 'musicOff')}</button>
        <button class="lh-btn teal round ${audio.sfxEnabled ? '' : 'off'}" data-action="toggle-sfx" title="Sound effects" aria-label="Sound effects" aria-pressed="${audio.sfxEnabled ? 'true' : 'false'}">${icon(audio.sfxEnabled ? 'sfx' : 'sfxOff')}</button>
        ${!discord.isDiscord ? `<button class="lh-btn purple round" data-action="open-discord-guide" title="Add to Discord" aria-label="Discord setup">${icon('discord')}</button>` : ''}
      </nav>`;

    // ---------- STAGE SELECT STEP ----------
    let pickerHtml = '';
    if (pickerShowdown) {
      const cols = showdownStages.length;
      const unlockedStageCount = showdownStages.filter((s) => isStageUnlocked(s.id, pass.xp, pass)).length;
      const pickKey = `${activeStage?.id}`;
      const tiles = showdownStages.map((st, idx) => {
        const kitchen = getKitchenInfo(st.kitchen);
        const diff = DIFFICULTY_STYLES[st.difficulty] || DIFFICULTY_STYLES.normal;
        const vis = getStageVisual(st.id);
        const unlocked = isStageUnlocked(st.id, pass.xp, pass);
        const byOverride = unlocked && !isStageUnlocked(st.id, pass.xp);
        const xpToGo = Math.max(0, st.unlock.xp - pass.xp);
        const isSelected = unlocked && activeStage?.id === st.id && settings.stageId === st.id;
        const thumbUrl = this.stage3D.getStageThumb(vis.thumbTheme, vis.mainDish, { sideId: vis.sideDish, variant: vis.variant });
        const flairUrl = this.stage3D.getFoodSprite(vis.emblem, vis.thumbTheme, 96);
        const lockSub = st.id === 'vs_burger' && pass.xp < st.unlock.xp ? 'Play 1 Score Attack' : `${xpToGo.toLocaleString()} to go`;
        const tip = unlocked
          ? `${kitchen.name} · ${diff.label} (${byOverride ? 'Unlocked by Ice Cream' : 'Unlocked'})`
          : st.id === 'vs_burger'
            ? `${kitchen.name} · ${diff.label}: play a Score Attack to unlock Versus (${st.unlock.xp} Server XP)`
            : `${kitchen.name} · ${diff.label}: locked until ${st.unlock.xp.toLocaleString()} Server XP (${xpToGo.toLocaleString()} XP to go, ${st.unlock.track === 'gold' ? 'Gold' : 'Free'} track)`;
        return `
          <button class="lh-tile ${isSelected ? 'is-selected' : ''} ${isSelected && this._pickAnimKey === pickKey ? 'boing' : ''} ${unlocked ? 'is-open' : 'is-locked'} track-${st.unlock.track}"
            data-stage="${st.id}" data-locked="${unlocked ? '0' : '1'}"
            aria-disabled="${unlocked && isHost ? 'false' : 'true'}" aria-pressed="${isSelected}"
            title="${esc(tip)}" style="--i:${idx};--band:${DIFF_BAND[st.difficulty] || '#dc0063'}"
            ${!isHost && unlocked ? 'disabled' : ''}>
            <span class="lh-tile-card">
              <img class="lh-tile-img" src="${thumbUrl}" alt="" draggable="false" />
              ${unlocked ? '' : `<span class="lh-tile-veil"><b>${st.unlock.xp.toLocaleString()} XP</b><small>${esc(lockSub)}</small></span>`}
              <span class="lh-tile-band">${esc(diff.label)}</span>
            </span>
            <span class="lh-tile-name"><span>${esc(kitchen.name)}</span></span>
            <span class="lh-tile-flair"><img src="${flairUrl}" alt="" draggable="false" /></span>
            ${unlocked ? '' : `<span class="lh-tile-lock ${st.unlock.track}">${padlockSvg(st.unlock.track)}</span>`}
            ${byOverride ? '<span class="lh-tile-note">Unlocked by Ice Cream</span>' : ''}
          </button>`;
      }).join('');

      const infoLine = activeStage
        ? (activeStageUnlocked
          ? `<b>${esc(activeKitchen.name)}</b><span>${showdownViewMode === 'versus_shared' ? '99s shared kitchen' : `Score Attack · ${esc(activeDiff.label.toLowerCase())}`}</span><small>${esc(activeStage.menu.map((m) => getShowdownDishLabel(m.item)).slice(0, 5).join(' · '))}</small>`
          : `<b>${esc(activeKitchen.name)}</b><span>${activeStage.mode === 'versus_shared' && !versusUnlocked ? 'Unlocked after first Score Attack' : `Unlocks at ${activeStage.unlock.xp.toLocaleString()} Server XP`}</span><small>${activeStage.mode === 'versus_shared' && !versusUnlocked ? `${activeStage.unlock.xp} Server XP` : `${Math.max(0, activeStage.unlock.xp - pass.xp).toLocaleString()} XP to go`}</small>`)
        : '';

      pickerHtml = `
        <section class="lh-picker ${this._pickerIntro ? 'intro' : ''}" role="dialog" aria-label="Pick a stage">
          <header class="lh-picker-head">
            <button class="lh-btn teal round lh-back" data-action="close-picker" aria-label="Back to lobby" title="Back">${icon('back')}</button>
            <h2 class="lh-title-bar"><img src="${this.stage3D.getFoodSprite('deluxe_burger', 'burger_diner', 128)}" alt="" draggable="false" /><span>PICK A STAGE</span></h2>
            <div class="lh-seg" role="tablist" aria-label="Chef Showdown mode">
              <button class="lh-seg-btn ${showdownViewMode === 'showdown_classic' ? 'is-on' : ''}" role="tab" aria-selected="${showdownViewMode === 'showdown_classic'}" data-sd-mode="showdown_classic" title="Endless rounds, 3 lives, 6 original stages" ${!isHost ? 'disabled' : ''}>Score Attack</button>
              <button class="lh-seg-btn ${showdownViewMode === 'versus_shared' ? 'is-on' : ''} ${versusUnlocked ? '' : 'is-locked'}" role="tab" aria-selected="${showdownViewMode === 'versus_shared'}" data-sd-mode="versus_shared" title="${versusUnlocked ? '99s shared-kitchen team battle, 4 original stages' : 'Unlocked after first Score Attack (5 Server XP)'}" ${!isHost ? 'disabled' : ''}>${versusUnlocked ? '' : icon('lock')}Versus</button>
            </div>
          </header>
          <p class="lh-picker-meta">${showdownViewMode === 'versus_shared' && !versusUnlocked
            ? 'Versus opens after your first Score Attack'
            : `${unlockedStageCount}/${showdownStages.length} unlocked · ${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to the next unlock` : 'every stage unlocked'}`}</p>
          <div class="lh-tiles-wrap">
            <div class="lh-tiles cols-${cols}">${tiles}</div>
          </div>
          <footer class="lh-picker-foot">
            <div class="lh-pick-info">${infoLine}</div>
            <div class="lh-start-wrap">
              <button class="lh-start ${lockedCta ? 'is-locked' : ''} ${inRoom && !isHost ? 'is-waiting' : ''}" data-action="${startAction || 'start-game'}" ${startDisabled ? 'disabled' : ''}><span>${startText}</span></button>
              <button class="lh-watch" data-action="cycle-duration" title="${durTitle}" ${durDisabled ? 'disabled' : ''}><span>${durLabel}</span></button>
            </div>
            ${teamSummary}
          </footer>
        </section>`;
    } else if (pickerOvercooked) {
      const tiles = pageLevels.length === 0
        ? '<div class="lh-tiles-empty">No stages match. Try clearing the filters!</div>'
        : pageLevels.map((lv, idx) => {
          const rest = RESTAURANTS[lv.restaurantId] || RESTAURANTS.burger_diner;
          const world = WORLDS.find((w) => w.id === lv.restaurantId) || WORLDS[0];
          const progLv = levelProgress[lv.id] || { stars: 0, bestScore: 0 };
          const isSelected = activeLevel?.id === lv.id && !settingsIsShowdown;
          const mod = lv.modifier && lv.modifier !== 'standard' ? getLevelModifier(lv.modifier) : null;
          const tierStyle = TIER_STYLES[lv.tier] || TIER_STYLES.tour;
          const menu = lv.menuItems?.length ? lv.menuItems : [world?.icon || 'classic_burger'];
          const mainDish = menu[(lv.number - 1) % menu.length] || menu[0];
          const fullMenu = (rest.menu || []).map((m) => m.item);
          const sidePool = [...new Set([...menu, ...fullMenu])].filter((id) => id !== mainDish);
          const sideDish = sidePool.length ? sidePool[(lv.number * 7 + idx) % sidePool.length] : null;
          const thumbUrl = this.stage3D.getStageThumb(lv.restaurantId, mainDish, { sideId: sideDish, variant: lv.number });
          const flairUrl = this.stage3D.getFoodSprite(world?.icon || mainDish, lv.restaurantId, 96);
          const tip = `LV ${lv.number} ${lv.name} · ${rest.name} · ${lv.mapTag}${mod ? ` · ${mod.badge}` : ''}`;
          return `
            <button class="lh-tile is-open ${isSelected ? 'is-selected' : ''} ${isSelected && this._pickAnimKey === lv.id ? 'boing' : ''} tier-${lv.tier}" data-level="${lv.id}" title="${esc(tip)}" style="--i:${idx};--band:${tierStyle.color}" aria-pressed="${isSelected}" ${!isHost ? 'disabled' : ''}>
              <span class="lh-tile-card">
                <img class="lh-tile-img" src="${thumbUrl}" alt="" draggable="false" />
                <span class="lh-tile-lv">LV ${lv.number}</span>
                <span class="lh-tile-stars ${progLv.stars > 0 ? 'earned' : ''}" aria-label="${progLv.stars} of 3 stars">${'★'.repeat(progLv.stars)}<i>${'★'.repeat(3 - progLv.stars)}</i></span>
                <span class="lh-tile-band">${esc(mod ? mod.badge : tierStyle.label)}</span>
              </span>
              <span class="lh-tile-name"><span>${esc(lv.name)}</span></span>
              <span class="lh-tile-flair"><img src="${flairUrl}" alt="" draggable="false" /></span>
            </button>`;
        }).join('');

      pickerHtml = `
        <section class="lh-picker oc ${this._pickerIntro ? 'intro' : ''}" role="dialog" aria-label="Pick a level">
          <header class="lh-picker-head">
            <button class="lh-btn teal round lh-back" data-action="close-picker" aria-label="Back to lobby" title="Back">${icon('back')}</button>
            <h2 class="lh-title-bar teal"><img src="${this.stage3D.getFoodSprite(activeWorld?.icon || 'classic_burger', activeLevel.restaurantId, 128)}" alt="" draggable="false" /><span>PICK A LEVEL</span></h2>
            <div class="lh-seg" role="tablist" aria-label="Overcooked mode">
              ${OVERCOOKED_MODES.map((modeId) => {
                const gm = GAME_MODES[modeId];
                if (!gm) return '';
                const on = !settingsIsShowdown && settings.mode === gm.id;
                return `<button class="lh-seg-btn ${on ? 'is-on' : ''}" role="tab" aria-selected="${on}" data-mode="${gm.id}" title="${esc(gm.description)}" ${!isHost ? 'disabled' : ''}>${esc(SHORT_MODES[gm.id] || gm.name)}</button>`;
              }).join('')}
            </div>
          </header>
          <div class="lh-filters">
            <select id="world-select" class="lh-select" aria-label="Cuisine world">
              <option value="all" ${this.worldFilter === 'all' ? 'selected' : ''}>All worlds (${LEVELS.length})</option>
              ${WORLDS.map((w) => {
                const wl = getLevelsByWorld(w.id);
                const ws = wl.reduce((sum, l) => sum + (levelProgress[l.id]?.stars || 0), 0);
                return `<option value="${w.id}" ${this.worldFilter === w.id ? 'selected' : ''}>${esc(w.shortName)} ${ws}/${wl.length * 3}★</option>`;
              }).join('')}
            </select>
            <select id="tier-select" class="lh-select" aria-label="Campaign tier">
              <option value="all" ${this.tierFilter === 'all' ? 'selected' : ''}>All tiers</option>
              ${Object.values(LEVEL_TIERS).map((t) => `<option value="${t.id}" ${this.tierFilter === t.id ? 'selected' : ''}>${esc(t.badge)} ${esc(t.range)}</option>`).join('')}
            </select>
            <input id="level-search-input" class="lh-search" type="search" maxlength="28" placeholder="Search levels" aria-label="Search levels" value="${esc(this.levelSearch)}" />
            ${settings.mode !== 'versus' ? `
              <label class="lh-toggle ${!isHost ? 'disabled' : ''}" title="Add an AI Sous-Chef partner">
                <input type="checkbox" id="ai-helper-toggle" ${settings.aiHelper ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                <span>AI Sous-Chef</span>
              </label>
            ` : `
              <label class="lh-toggle ${!isHost ? 'disabled' : ''}" title="Enable Versus power-ups">
                <input type="checkbox" id="powerups-toggle" ${settings.enablePowerups ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                <span>Boosts</span>
              </label>
            `}
            <span class="lh-stars-pill" title="Campaign stars earned">★ ${totalStars}<i>/${MAX_CAMPAIGN_STARS}</i></span>
          </div>
          <div class="lh-tiles-wrap with-arrows">
            <button class="lh-btn teal round lh-page" data-page="-1" aria-label="Previous levels" ${this.levelPage <= 0 ? 'disabled' : ''}>${icon('prev')}</button>
            <div class="lh-tiles cols-6">${tiles}</div>
            <button class="lh-btn teal round lh-page" data-page="1" aria-label="Next levels" ${this.levelPage >= pageCount - 1 ? 'disabled' : ''}>${icon('next')}</button>
            <span class="lh-page-ind">${this.levelPage + 1} / ${pageCount}</span>
          </div>
          <footer class="lh-picker-foot">
            <div class="lh-pick-info">
              <b>LV ${activeLevel.number} · ${esc(activeLevel.name)}</b>
              <span>${esc(activeRest?.name || '')} · #${activeWorld?.index || 1}-${stageInWorld}</span>
              <small class="lh-goals"><em>★</em>$${activeLevel.starThresholds[0]} <em>★★</em>$${activeLevel.starThresholds[1]} <em>★★★</em>$${activeLevel.starThresholds[2]}</small>
            </div>
            <div class="lh-start-wrap">
              <button class="lh-start ${inRoom && !isHost ? 'is-waiting' : ''}" data-action="start-game" ${startDisabled ? 'disabled' : ''}><span>${startText}</span></button>
              <button class="lh-watch" data-action="cycle-duration" title="${durTitle}" ${durDisabled ? 'disabled' : ''}><span>${durLabel}</span></button>
            </div>
          </footer>
        </section>`;
    }

    // ---------- DRAWERS (CHEF OR CREW) ----------
    let drawerHtml = '';
    if (this.drawer === 'chef') {
      drawerHtml = `
        <div class="lh-drawer-backdrop" data-close-drawer="1">
          <div class="lh-drawer" role="dialog" aria-label="Customize chef">
            <div class="lh-drawer-head">
              <h2 class="lh-title-bar sm"><span>MY CHEF</span></h2>
              <button class="lh-btn magenta round sm" data-close-drawer="1" aria-label="Close">${icon('close')}</button>
            </div>
            <div class="lh-profile ${discord.isDiscord ? 'is-discord' : ''}">
              <span class="lh-pfp-wrap lg">
                ${pfp('lg')}
                <span class="lh-lvl"><i>Level</i><b>${player.level}</b></span>
                ${curAvatar ? `<span class="lh-badge-species" title="${esc(curSpeciesObj.name)}">${getSpeciesFaceSvg(curSpeciesObj)}</span>` : ''}
              </span>
              <div class="lh-profile-meta">
                <div class="lh-profile-handle">
                  ${discord.isDiscord ? '<span class="lh-tag discord">Discord</span>' : ''}
                  <span>${curUsername ? `@${esc(curUsername)}` : esc(discord.isDiscord ? discord.guildName : curSpeciesObj.name)}</span>
                  <span class="lh-tag">${player.xp.toLocaleString()} XP</span>
                </div>
                <input id="chef-name-input" class="lh-input" maxlength="22" value="${esc(curName)}" placeholder="Chef display name" aria-label="Chef display name" />
              </div>
            </div>
            <div class="lh-pick-block">
              <div class="lh-pick-label">Chef badge</div>
              <div class="lh-species">
                ${CHEF_SPECIES.map((sp) => `
                  <button class="lh-species-btn ${curSpecies === sp.id ? 'is-on' : ''}" data-species="${sp.id}" title="${esc(sp.name)}" aria-pressed="${curSpecies === sp.id}">
                    ${getSpeciesFaceSvg(sp)}
                    <span>${esc(sp.name.split(' ')[0])}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="lh-pick-block">
              <div class="lh-pick-label">Chef hat</div>
              <div class="lh-hats">
                ${CHEF_HATS.map((h) => `
                  <button class="lh-hat-btn ${curHat === h.id ? 'is-on' : ''}" data-hat="${h.id}" aria-pressed="${curHat === h.id}">${esc(h.short || h.name)}</button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>`;
    } else if (this.drawer === 'crew') {
      drawerHtml = `
        <div class="lh-drawer-backdrop" data-close-drawer="1">
          <div class="lh-drawer" role="dialog" aria-label="Friends">
            <div class="lh-drawer-head">
              <h2 class="lh-title-bar sm purple"><span>${inRoom ? (lobby.isDiscord ? 'VOICE CREW' : 'KITCHEN ROOM') : 'PLAY WITH FRIENDS'}</span></h2>
              <button class="lh-btn magenta round sm" data-close-drawer="1" aria-label="Close">${icon('close')}</button>
            </div>
            ${inRoom && lobby.isDiscord ? `<button class="lh-btn purple wide" data-action="invite-activity">Invite Discord Friends</button>` : ''}
            ${inRoom && !lobby.isDiscord ? `
              <div class="lh-room-code">
                <span>ROOM CODE <strong>${esc(lobby.roomCode)}</strong></span>
                <button class="lh-btn teal sm" data-action="copy-invite" title="Copy invite link">${icon('copy')} Copy invite</button>
              </div>
            ` : ''}
            ${!inRoom && discord.isDiscord ? `
              <button class="lh-btn gold wide" data-action="join-activity" ${connected ? '' : 'disabled'}>
                ${connected ? 'Join this Activity kitchen' : 'Connecting to the kitchen…'}
              </button>
            ` : !inRoom ? `
              <div class="lh-room-actions">
                <button class="lh-btn purple wide" data-action="create-room" ${!connected ? 'disabled' : ''}>Create friends room</button>
                <div class="lh-join-row">
                  <input id="join-code-input" class="lh-input code" maxlength="6" placeholder="ROOM CODE" value="${esc(this.joinCodeDraft)}" aria-label="Room code" />
                  <button class="lh-btn gold" data-action="join-room" ${!connected ? 'disabled' : ''}>Join</button>
                </div>
              </div>
              <p class="lh-note">${startAction === 'play-with-friends'
                ? 'Create a room and share the code, or join a friend. Versus needs 1–4 chefs on each team.'
                : 'Play solo straight from a mode, or create a room and share the code (up to 8 chefs and 7 spectators).'}</p>
            ` : `
              ${teamSummary}
              <div class="lh-roster">
                ${lobby.members.map((m) => `
                  <div class="lh-roster-item ${m.id === ctx.myPlayerId ? 'is-me' : ''}" title="${esc(m.name)}${m.role === 'spectator' ? ' (watching)' : ''}">
                    <span class="lh-face" style="--ring:${teamColor(m) || '#f3a82a'}">${m.avatarUrl ? `<img src="${esc(m.avatarUrl)}" alt="" referrerpolicy="no-referrer" />` : `<b>${esc((m.name || '?').slice(0, 1).toUpperCase())}</b>`}</span>
                    <span class="lh-roster-name">${m.id === lobby.hostId ? `<span class="lh-crown" title="Host">${icon('crown')}</span>` : ''}${esc(m.name)}</span>
                    ${settingsVersus && m.role === 'chef' ? `<span class="lh-team ${m.team}">${m.team === 'red' ? 'CHILI' : 'BERRY'}</span>` : ''}
                    <span class="lh-role ${m.role}" title="${m.role === 'spectator' ? 'Spectating' : 'Cooking'}">${icon(m.role === 'spectator' ? 'eye' : 'pan')}</span>
                  </div>
                `).join('')}
              </div>
              <div class="lh-squad">
                ${settingsVersus && myMember?.role === 'chef' ? `<button class="lh-btn teal sm" data-action="switch-team">${icon('swap')} Team ${myMember.team === 'red' ? 'Chili' : 'Berry'}</button>` : ''}
                <button class="lh-btn teal sm" data-action="toggle-role">${myMember?.role === 'spectator' ? `${icon('pan')} Join kitchen` : `${icon('eye')} Spectate`}</button>
                ${!lobby.isDiscord ? '<button class="lh-btn magenta sm" data-action="leave-room">Leave</button>' : ''}
              </div>
            `}
          </div>
        </div>`;
    }

    const intro = this._introPending;
    this._introPending = false;
    this._pickerIntro = false;
    this._pickAnimKey = null;

    const focusSnapshot = captureLobbyFocus(this.root);
    this.root.innerHTML = `
      <div class="lh ${intro ? 'intro' : ''} ${picker ? 'has-picker' : ''} ${settingsIsShowdown ? 'section-showdown' : 'section-overcooked'}" data-lobby-section="${settingsIsShowdown ? 'showdown' : 'overcooked'}">
        <div class="lh-embers" aria-hidden="true">${EMBERS.map(([x, y, s, o, d]) => `<i style="--ex:${x}%;--ey:${y}%;--es:${s}px;--eo:${o};--ed:${d}s"></i>`).join('')}</div>
        <div class="lh-stage">
          <div class="chefs-3d-host lh-chefs"></div>
          <button type="button" class="lh-chef-hit" data-action="open-chef" title="Customize ${esc(curName)}" aria-label="Customize chef"></button>
        </div>
        <div class="lh-player-area">${playerHtml}</div>
        <div class="lh-logo" aria-label="Chef Showdown">
          <span class="lh-logo-chef">chef<span class="lh-logo-mascot">${LOGO_BURGER}</span></span>
          <span class="lh-logo-showdown">SHOWDOWN</span>
        </div>
        <div class="lh-right">
          ${unlocksHtml}
          ${partyHtml}
        </div>
        ${modesHtml}
        ${utilityHtml}
        ${pickerHtml}
        ${drawerHtml}
      </div>
    `;

    // Mount the live 3D chef stage canvas
    const hostEl = this.root.querySelector('.chefs-3d-host');
    this.stage3D.setChefs(chefSpecs, { mode: 'lobby', hasStandbySlot: false });
    this.stage3D.mount(hostEl);

    this._bindEvents(ctx, isHost, pass);

    // Keyboard users land on the picker's Back button when the stage select step opens
    if (this._focusPicker && picker) {
      this._focusPicker = false;
      this.root.querySelector('.lh-back')?.focus({ preventScroll: true });
    }
    restoreLobbyFocus(this.root, focusSnapshot);
  }

  _switchToOvercooked(settings) {
    const mode = OVERCOOKED_MODES.includes(this.lastOvercookedMode) ? this.lastOvercookedMode : 'coop_rush';
    const lv = getLevelById(settings.levelId) || LEVELS[0];
    this.h.onUpdateSettings?.({ mode, levelId: lv.id, restaurantId: lv.restaurantId });
  }

  // Switch to a Chef Showdown mode; returns false when no stage of that mode is open yet (browse only).
  _switchShowdownMode(mode, settings, pass, preferredStageId = settings.stageId) {
    const stages = getShowdownStagesForMode(mode);
    const unlocked = stages.find((s) => s.id === preferredStageId && isStageUnlocked(s.id, pass.xp, pass))
      || stages.find((s) => isStageUnlocked(s.id, pass.xp, pass));
    if (!unlocked) {
      if (mode === 'versus_shared') this.h.onNotify?.('Play a Score Attack to unlock Versus (5 Server XP needed).');
      return false;
    }
    if (settings.mode !== mode || settings.stageId !== unlocked.id) {
      this.h.onUpdateSettings?.({ mode, stageId: unlocked.id, restaurantId: unlocked.restaurantId });
    }
    return true;
  }

  _bindEvents(ctx, isHost, pass) {
    const settings = ctx.lobby ? ctx.lobby.settings : ctx.localSettings;
    const inShowdown = isShowdownMode(settings.mode);

    this.root.querySelectorAll('[data-close-drawer]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el || el.tagName === 'BUTTON') {
          this.drawer = null;
          this._rerender();
        }
      });
    });

    const nameInput = this.root.querySelector('#chef-name-input');
    if (nameInput) {
      nameInput.addEventListener('change', (e) => {
        const val = e.target.value.trim();
        if (val) this.h.onUpdateProfile?.({ name: val });
      });
    }

    const joinInput = this.root.querySelector('#join-code-input');
    if (joinInput) {
      joinInput.addEventListener('input', (e) => {
        this.joinCodeDraft = e.target.value.toUpperCase();
        e.target.value = this.joinCodeDraft;
      });
      joinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && this.joinCodeDraft.trim()) {
          this.h.onJoinRoom?.(this.joinCodeDraft.trim());
        }
      });
    }

    const searchInput = this.root.querySelector('#level-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.levelSearch = e.target.value;
        this.levelPage = 0;
        const caret = e.target.selectionStart;
        if (this.lastCtx) {
          this.render(this.lastCtx);
          const next = this.root.querySelector('#level-search-input');
          if (next) {
            next.focus();
            try {
              if (typeof caret === 'number') next.setSelectionRange(caret, caret);
            } catch { /* search inputs may not support selection ranges */ }
          }
        }
      });
    }

    const worldSelect = this.root.querySelector('#world-select');
    if (worldSelect) {
      worldSelect.addEventListener('change', () => {
        this.worldFilter = worldSelect.value;
        this.levelPage = 0;
        this._rerender();
      });
    }
    const tierSelect = this.root.querySelector('#tier-select');
    if (tierSelect) {
      tierSelect.addEventListener('change', () => {
        this.tierFilter = tierSelect.value;
        this.levelPage = 0;
        this._rerender();
      });
    }

    this.root.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.levelPage += Number(btn.dataset.page);
        this._pickerIntro = true;
        this._rerender();
      });
    });

    this.root.querySelectorAll('[data-species]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ species: btn.dataset.species }));
    });
    this.root.querySelectorAll('[data-hat]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ hat: btn.dataset.hat }));
    });

    // Mode panels open the stage select step (the original lobby's "PICK A STAGE")
    this.root.querySelectorAll('[data-open-picker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.openPicker;
        this._pickerIntro = true;
        this._focusPicker = true;
        if (kind === 'overcooked') {
          this.picker = { kind: 'overcooked' };
          if (isHost && inShowdown) this._switchToOvercooked(settings);
        } else {
          this.picker = { kind: 'showdown', mode: kind };
          if (isHost) this._switchShowdownMode(kind, settings, pass);
        }
        this._rerender();
      });
    });

    // Locked stage tiles show a friendly toast explaining the XP needed and never start.
    this.root.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = getShowdownStage(btn.dataset.stage);
        if (!st) return;
        const unlocked = isStageUnlocked(st.id, pass.xp, pass);
        if (!unlocked) {
          if (st.id === 'vs_burger') {
            this.h.onNotify?.('Play a Score Attack to unlock Versus (5 Server XP needed).');
          } else {
            const left = Math.max(0, st.unlock.xp - pass.xp);
            const track = st.unlock.track === 'gold' ? 'Gold track' : 'Free track';
            this.h.onNotify?.(`${st.name} unlocks at ${st.unlock.xp.toLocaleString()} Server XP (${left.toLocaleString()} XP to go · ${track}).`);
          }
          return;
        }
        if (!isHost) return;
        if (this.picker?.kind === 'showdown') this.picker.mode = st.mode;
        this._pickAnimKey = st.id;
        this.h.onUpdateSettings?.({
          mode: st.mode,
          stageId: st.id,
          restaurantId: st.restaurantId,
        });
      });
    });

    if (isHost) {
      // Score Attack / Versus switch inside the stage select step
      this.root.querySelectorAll('[data-sd-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.sdMode;
          this.picker = { kind: 'showdown', mode };
          this._pickerIntro = true;
          this._switchShowdownMode(mode, settings, pass);
          this._rerender();
        });
      });

      // Overcooked sub-modes
      this.root.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lv = getLevelById(settings.levelId) || LEVELS[0];
          this.h.onUpdateSettings?.({ mode: btn.dataset.mode, levelId: lv.id, restaurantId: lv.restaurantId });
        });
      });

      this.root.querySelectorAll('[data-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lv = getLevelById(btn.dataset.level);
          if (lv) {
            this._pickAnimKey = lv.id;
            const patch = { levelId: lv.id, restaurantId: lv.restaurantId };
            if (inShowdown) patch.mode = OVERCOOKED_MODES.includes(this.lastOvercookedMode) ? this.lastOvercookedMode : 'coop_rush';
            this.h.onUpdateSettings?.(patch);
          }
        });
      });

      const aiToggle = this.root.querySelector('#ai-helper-toggle');
      if (aiToggle) {
        aiToggle.addEventListener('change', () => this.h.onUpdateSettings?.({ aiHelper: aiToggle.checked }));
      }
      const pwrToggle = this.root.querySelector('#powerups-toggle');
      if (pwrToggle) {
        pwrToggle.addEventListener('change', () => this.h.onUpdateSettings?.({ enablePowerups: pwrToggle.checked }));
      }
    }

    this.root.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.action;
        if (act === 'open-chef') {
          this.drawer = this.drawer === 'chef' ? null : 'chef';
          this._rerender();
        } else if (act === 'open-crew' || act === 'play-with-friends' || act === 'manage-teams') {
          this.drawer = this.drawer === 'crew' ? null : 'crew';
          this._rerender();
        } else if (act === 'close-picker') {
          this.picker = null;
          this._rerender();
        } else if (act === 'open-unlocks') {
          this.openServerUnlocksModal(ctx);
        } else if (act === 'toggle-ai-quick' && isHost && !inShowdown) {
          this.h.onUpdateSettings?.({ aiHelper: !settings.aiHelper });
        } else if (act === 'cycle-duration' && isHost && !inShowdown && settings.mode !== 'endless'
          && !GAME_MODES[settings.mode]?.fixedDuration) {
          const durs = [90, 150, 180];
          const next = durs[(durs.indexOf(settings.duration) + 1) % durs.length];
          this.h.onUpdateSettings?.({ duration: next });
        } else if (act === 'create-room') {
          if (this.picker?.mode === 'versus_shared') this.picker.creatingVersus = true;
          this.h.onCreateRoom?.();
        } else if (act === 'join-room' && this.joinCodeDraft.trim()) this.h.onJoinRoom?.(this.joinCodeDraft.trim());
        else if (act === 'leave-room') this.h.onLeaveRoom?.();
        else if (act === 'invite-activity') this.h.onInviteActivity?.();
        else if (act === 'join-activity') this.h.onJoinActivity?.();
        else if (act === 'copy-invite') this.h.onCopyInvite?.();
        else if (act === 'switch-team') this.h.onSwitchTeam?.();
        else if (act === 'toggle-role') this.h.onToggleRole?.();
        else if (act === 'start-game' && isHost && !btn.disabled) this.h.onStartGame?.();
        else if (act === 'toggle-music') this.h.onToggleMusic?.();
        else if (act === 'toggle-sfx') this.h.onToggleSfx?.();
        else if (act === 'open-recipes') {
          this.openRecipesModal(settings.restaurantId, settings.mode);
        } else if (act === 'open-leaderboard') this.openLeaderboardModal();
        else if (act === 'open-discord-guide') this.openDiscordGuideModal();
      });
    });
  }

  _bindModalClose() {
    this.modalRoot.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) this.closeModal();
      });
    });
  }

  // ==================== SERVER UNLOCKS MODAL ====================
  openServerUnlocksModal(overrideCtx = null) {
    const ctx = overrideCtx || this.lastCtx || {};
    this.activeModal = 'unlocks';
    const pass = resolveServerPass(ctx);
    const player = resolvePlayerProgress(ctx);
    const unlockedSet = new Set([...pass.track.free, ...pass.track.gold]);
    const unlockedItems = [...unlockedSet].map(describeReward);
    const prog = getNextMilestoneProgress(pass);
    const nextFree = getNextTrackReward(pass.xp, 'free');
    const nextGold = getNextTrackReward(pass.xp, 'gold');

    const renderCell = (ids, track, unlocked) => {
      if (!ids || ids.length === 0) return '<div class="su-cell empty">—</div>';
      return ids.map((id) => {
        const r = describeReward(id);
        return `
          <div class="su-cell ${track} ${unlocked ? 'earned' : 'locked'}" title="${esc(`${r.name} · ${r.sub}`)}">
            <span class="su-cell-ic">${r.iconSvg}</span>
            <div class="su-cell-info">
              <strong>${esc(r.shortName)}</strong>
              <small>${esc(r.sub)}</small>
            </div>
            <span class="su-cell-state">${unlocked ? '✓' : icon('lock')}</span>
          </div>
        `;
      }).join('');
    };

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide su-modal" role="dialog" aria-label="Server Unlocks">
          <div class="modal-head">
            <h2>Server Unlocks</h2>
            <button class="round-btn coral mini lh-modal-x" data-close="1" aria-label="Close">✕</button>
          </div>

          <div class="su-summary-grid">
            <div class="su-player-box">
              <div class="su-box-kicker">YOUR CHEF</div>
              <div class="su-player-row">
                <span class="su-lv-badge">Level ${player.level}</span>
                <span class="su-player-xp">${player.xp.toLocaleString()} Player XP</span>
              </div>
              <div class="su-mini-bar" title="${10 - player.xpIntoLevel} XP to Level ${player.level + 1}">
                <i style="width:${(player.xpIntoLevel / player.xpPerLevel) * 100}%"></i>
                <span>${player.xpIntoLevel}/${player.xpPerLevel} XP to Lv ${player.level + 1}</span>
              </div>
            </div>

            <div class="su-server-box">
              <div class="su-box-kicker">SERVER XP LADDER · GOLD EARNED WITH XP</div>
              <div class="su-server-row">
                <strong>${pass.xp.toLocaleString()} Server XP</strong>
                <span class="su-next-pill">${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to go` : 'All unlocked!'}</span>
              </div>
              <div class="su-mini-bar server">
                <i style="width:${prog.pct.toFixed(1)}%"></i>
                <span>${pass.next ? `Next tier at ${pass.next.xp.toLocaleString()} XP` : `${unlockedItems.length}/${TOTAL_PASS_REWARDS} unlocked`}</span>
              </div>
            </div>
          </div>

          <div class="su-next-pair">
            <div class="su-next-card free">
              <span class="su-track-tag free">NEXT FREE</span>
              ${nextFree ? `
                <span class="su-next-ic">${nextFree.iconSvg}</span>
                <div><strong>${esc(nextFree.name)}</strong><small>${nextFree.xp.toLocaleString()} XP (${nextFree.xpToGo.toLocaleString()} to go)</small></div>
              ` : `<div><strong>All Free rewards unlocked!</strong><small>${pass.track.free.length} collected</small></div>`}
            </div>
            <div class="su-next-card gold">
              <span class="su-track-tag gold">NEXT GOLD</span>
              ${nextGold ? `
                <span class="su-next-ic">${nextGold.iconSvg}</span>
                <div><strong>${esc(nextGold.name)}</strong><small>${nextGold.xp.toLocaleString()} XP (${nextGold.xpToGo.toLocaleString()} to go)</small></div>
              ` : `<div><strong>All Gold rewards unlocked!</strong><small>${pass.track.gold.length} collected</small></div>`}
            </div>
          </div>

          <div class="su-unlocked-strip">
            <span class="su-strip-lbl">Unlocked (${unlockedItems.length}/${TOTAL_PASS_REWARDS})</span>
            <div class="su-unlocked-pills">
              ${unlockedItems.map((r) => `<span class="su-u-pill ${r.track}">${r.iconSvg}<span>${esc(r.shortName)}</span></span>`).join('')}
            </div>
          </div>

          <div class="su-ladder-wrap">
            <div class="su-ladder-head">
              <span>SERVER XP</span>
              <span>FREE TRACK</span>
              <span>GOLD TRACK (EARNED)</span>
            </div>
            <div class="su-ladder-list">
              ${SERVER_PASS.map((row) => {
                const earned = pass.xp >= row.xp;
                const isNext = pass.next && pass.next.xp === row.xp;
                return `
                  <div class="su-row ${earned ? 'earned' : ''} ${isNext ? 'is-next' : ''}">
                    <div class="su-xp-col">
                      <strong>${row.xp.toLocaleString()} XP</strong>
                      <small>${earned ? 'Unlocked' : isNext ? `${(row.xp - pass.xp).toLocaleString()} XP to go` : 'Locked'}</small>
                    </div>
                    <div class="su-track-col">${renderCell(row.free, 'free', earned)}</div>
                    <div class="su-track-col">${renderCell(row.gold, 'gold', earned)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    this._bindModalClose();
  }

  // ==================== HELP & RECIPE BOOK MODAL ====================
  openRecipesModal(defaultRest = 'burger_diner', mode = null) {
    this.activeModal = 'recipes';
    const showdown = mode ? isShowdownMode(mode) : isShowdownMode(this.lastCtx?.lobby?.settings?.mode || this.lastCtx?.localSettings?.mode);
    this.recipeSection = showdown ? 'showdown' : 'overcooked';
    this.recipeTab = RESTAURANTS[defaultRest] ? defaultRest : 'burger_diner';
    this.recipeView = showdown ? 'rules' : 'cards';
    this._renderRecipesModal();
  }

  _renderRecipesModal() {
    const isShowdownHelp = this.recipeSection === 'showdown';
    const rest = RESTAURANTS[this.recipeTab] || RESTAURANTS.burger_diner;
    const tips = this.recipeView === 'tips';
    const sdMenus = this.recipeView === 'menus';

    // Collect canonical menus for the 4 original Chef Showdown kitchens
    const showdownMenus = Object.entries(SHOWDOWN_KITCHENS).map(([kitchenId, info]) => {
      const stages = SHOWDOWN_STAGES.filter((s) => s.kitchen === kitchenId && s.mode === 'showdown_classic');
      const proStage = stages.find((s) => s.difficulty === 'pro') || stages[0];
      const baseStage = stages.find((s) => s.difficulty !== 'pro') || stages[0];
      return { kitchenId, name: info.name, baseStage, proStage };
    });

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>${isShowdownHelp ? 'Chef Showdown Help' : 'Overcooked Recipe Book'}</h2>
            <button class="round-btn coral mini lh-modal-x" data-close="1" aria-label="Close">✕</button>
          </div>
          <div class="modal-tabs">
            <button class="seg-btn ${isShowdownHelp ? 'active' : ''}" data-rsec="showdown">Chef Showdown</button>
            <button class="seg-btn ${!isShowdownHelp ? 'active' : ''}" data-rsec="overcooked">Overcooked</button>
            ${isShowdownHelp ? `
              <button class="seg-btn ${!sdMenus ? 'active' : ''}" data-rview="rules">Rules</button>
              <button class="seg-btn ${sdMenus ? 'active' : ''}" data-rview="menus">Menus</button>
            ` : `
              <select id="recipe-rest-select" class="mini-select" aria-label="Restaurant" ${tips ? 'disabled' : ''}>
                ${RESTAURANT_LIST.map((r) => `<option value="${r.id}" ${this.recipeTab === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
              </select>
              <button class="seg-btn ${!tips ? 'active' : ''}" data-rview="cards">Recipes</button>
              <button class="seg-btn ${tips ? 'active' : ''}" data-rview="tips">Tips</button>
            `}
          </div>
          ${isShowdownHelp ? (sdMenus ? `
            <div class="sd-menus-grid">
              ${showdownMenus.map(({ name, proStage }) => `
                <div class="sd-menu-card">
                  <div class="sd-menu-title">${esc(name)}</div>
                  <div class="sd-menu-items">
                    ${(proStage?.menu || []).map((m) => `
                      <div class="sd-menu-dish">
                        <span class="sd-menu-ic">${getShowdownDishIconSvg(m.item)}</span>
                        <span class="sd-menu-name">${esc(getShowdownDishLabel(m.item))}</span>
                        <span class="sd-menu-price">$${m.price}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="tips-box showdown-rules">
              ${SHOWDOWN_HELP_RULES.map((r) => `
                <div><strong>${esc(r.title)}:</strong> ${esc(r.text)}</div>
              `).join('')}
            </div>
          `) : (tips ? `
            <div class="tips-box">
              <div><strong>Instant Auto-Combine:</strong> tap compatible ingredients in sequence (Bun → Cooked Patty → Cheese) and they combine in your hands.</div>
              <div><strong>Auto-Prep Chopping:</strong> drop veggies or fish on a board and walk away; stay at the board for <strong>⚡ 2x chop speed</strong>.</div>
              <div><strong>Double-Serve &amp; Fever:</strong> deliver 2 dishes in one stop for <strong>+$35</strong>, and chain 5 happy orders for <strong>⚡ Showtime Fever</strong> (+22% speed, bonus cash).</div>
              <div><strong>3 Strikes &amp; Fire:</strong> in Upgrades mode, don't let 3 customers walk out, and grab the red <strong>Fire Extinguisher</strong> if an appliance catches fire.</div>
              <div><strong>Controls:</strong> click stations and floor to queue up to 4 actions, or use WASD + Space. Shift dashes, Q swaps hands, C combines.</div>
            </div>
          ` : `
            <div class="recipe-cards">
              ${rest.menu.map((m) => `
                <div class="recipe-item" title="${esc(m.steps)}">
                  <div class="recipe-dish-icon">${getFoodIconSvg(m.item)}</div>
                  <div class="recipe-info">
                    <div class="recipe-name"><span>${esc(ITEMS[m.item]?.name)}</span> <span class="recipe-pts">+$${ITEMS[m.item]?.points}</span></div>
                    <div class="recipe-steps">${esc(m.steps)}</div>
                    <div class="recipe-ing-row">
                      ${m.recipe.map((ing) => `<span class="ing-pill" title="${esc(ITEMS[ing]?.name)}">${getFoodIconSvg(ing)}</span>`).join('<span class="plus-sign">+</span>')}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          `)}
        </div>
      </div>
    `;

    this._bindModalClose();
    this.modalRoot.querySelectorAll('[data-rsec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.recipeSection = btn.dataset.rsec;
        this.recipeView = this.recipeSection === 'showdown' ? 'rules' : 'cards';
        this._renderRecipesModal();
      });
    });
    const sel = this.modalRoot.querySelector('#recipe-rest-select');
    if (sel) {
      sel.addEventListener('change', () => {
        this.recipeTab = sel.value;
        this._renderRecipesModal();
      });
    }
    this.modalRoot.querySelectorAll('[data-rview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.recipeView = btn.dataset.rview;
        this._renderRecipesModal();
      });
    });
  }

  async openLeaderboardModal() {
    this.activeModal = 'leaderboard';
    this.lbData = await this.h.onFetchLeaderboard?.({
      restaurantId: this.lbFilter.restaurantId,
      mode: this.lbFilter.mode || 'all',
      solo: this.lbFilter.tab === 'solo',
    }) || { entries: [], topServers: [] };
    this._renderLeaderboardModal();
  }

  // "Versus · Team Berry" for team runs, the short mode name otherwise
  _lbModeLabel(entry) {
    const name = SHORT_MODES[entry.mode] || '';
    if (!name) return '';
    const team = entry.team === 'red' ? 'Team Chili' : entry.team === 'blue' ? 'Team Berry' : '';
    return team ? `${name} · ${team}` : name;
  }

  _renderLeaderboardModal() {
    const { entries = [], topServers = [] } = this.lbData;
    const servers = this.lbFilter.tab === 'servers';
    const rows = servers ? topServers : entries;
    const vh = window.innerHeight || 720;
    const perPage = vh < 440 ? 3 : vh < 560 ? 4 : vh < 760 ? 6 : 8;
    const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
    this.lbPage = Math.max(0, Math.min(pageCount - 1, this.lbPage));
    const start = this.lbPage * perPage;
    const pageRows = rows.slice(start, start + perPage);
    const rank = (i) => `<span class="lb-medal m${i + 1}">#${i + 1}</span>`;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>Leaderboards</h2>
            <button class="round-btn coral mini lh-modal-x" data-close="1" aria-label="Close">✕</button>
          </div>
          <div class="modal-tabs">
            <button class="seg-btn ${this.lbFilter.tab === 'chefs' ? 'active' : ''}" data-lbtab="chefs">All Runs</button>
            <button class="seg-btn ${this.lbFilter.tab === 'solo' ? 'active' : ''}" data-lbtab="solo">Solo</button>
            <button class="seg-btn ${servers ? 'active' : ''}" data-lbtab="servers">Servers</button>
            ${!servers ? `
              <select id="lb-rest-select" class="mini-select" aria-label="Kitchen">
                <option value="all" ${this.lbFilter.restaurantId === 'all' ? 'selected' : ''}>All Kitchens</option>
                ${RESTAURANT_LIST.map((r) => `<option value="${r.id}" ${this.lbFilter.restaurantId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
              </select>
              <select id="lb-mode-select" class="mini-select" aria-label="Mode">
                <option value="all" ${(this.lbFilter.mode || 'all') === 'all' ? 'selected' : ''}>All Modes</option>
                ${Object.entries(SHORT_MODES).map(([id, label]) => `<option value="${id}" ${this.lbFilter.mode === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}
              </select>
            ` : ''}
          </div>
          <div class="lb-table-wrap">
            <table class="lb-table ${servers ? 'servers' : ''}">
              ${servers ? `
                <thead><tr><th>#</th><th>Server / Crew</th><th>Best Cash</th><th>Dishes</th></tr></thead>
                <tbody>
                  ${pageRows.length === 0 ? `<tr><td colspan="4" class="lb-empty">No servers yet. Be the first!</td></tr>` : pageRows.map((s, i) => `
                    <tr>
                      <td class="lb-rank">${rank(start + i)}</td>
                      <td><strong>${esc(s.guildName)}</strong></td>
                      <td class="lb-score">$${s.bestScore.toLocaleString()}</td>
                      <td>${s.totalDishes}</td>
                    </tr>
                  `).join('')}
                </tbody>
              ` : `
                <thead><tr><th>#</th><th>Chefs</th><th class="lb-opt">Kitchen</th><th>Cash</th><th class="lb-opt">Streak</th></tr></thead>
                <tbody>
                  ${pageRows.length === 0 ? `<tr><td colspan="5" class="lb-empty">No scores yet. Open the kitchen and claim #1!</td></tr>` : pageRows.map((e, i) => `
                    <tr>
                      <td class="lb-rank">${rank(start + i)}</td>
                      <td title="${esc(e.players.join(', '))} • ${esc(e.guildName)}"><strong>${esc(e.players.join(', '))}</strong><div class="lb-guild">${esc(e.guildName)}</div></td>
                      <td class="lb-opt">${esc(getShowdownStage(e.stageId)?.name || RESTAURANTS[e.restaurantId]?.name || e.restaurantId)}${e.levelNumber ? ` <span class="lb-lv-badge">LV ${e.levelNumber}</span>` : ''}${this._lbModeLabel(e) ? `<div class="lb-guild">${esc(this._lbModeLabel(e))}</div>` : ''}</td>
                      <td class="lb-score">$${e.score.toLocaleString()}</td>
                      <td class="lb-opt">${e.maxStreak}x</td>
                    </tr>
                  `).join('')}
                </tbody>
              `}
            </table>
          </div>
          <div class="lb-pager">
            <button class="round-btn teal mini" data-lbpage="-1" aria-label="Previous page" ${this.lbPage <= 0 ? 'disabled' : ''}>‹</button>
            <span>${this.lbPage + 1} / ${pageCount}</span>
            <button class="round-btn teal mini" data-lbpage="1" aria-label="Next page" ${this.lbPage >= pageCount - 1 ? 'disabled' : ''}>›</button>
          </div>
        </div>
      </div>
    `;

    this._bindModalClose();
    this.modalRoot.querySelectorAll('[data-lbtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbFilter.tab = btn.dataset.lbtab;
        this.lbPage = 0;
        this.openLeaderboardModal();
      });
    });
    const sel = this.modalRoot.querySelector('#lb-rest-select');
    if (sel) {
      sel.addEventListener('change', () => {
        this.lbFilter.restaurantId = sel.value;
        this.lbPage = 0;
        this.openLeaderboardModal();
      });
    }
    const modeSel = this.modalRoot.querySelector('#lb-mode-select');
    if (modeSel) {
      modeSel.addEventListener('change', () => {
        this.lbFilter.mode = modeSel.value;
        this.lbPage = 0;
        this.openLeaderboardModal();
      });
    }
    this.modalRoot.querySelectorAll('[data-lbpage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbPage += Number(btn.dataset.lbpage);
        this._renderLeaderboardModal();
      });
    });
  }

  openDiscordGuideModal() {
    this.activeModal = 'discord_guide';
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>Launch Inside Discord</h2>
            <button class="round-btn coral mini lh-modal-x" data-close="1" aria-label="Close">✕</button>
          </div>
          <div class="guide-steps">
            <div class="guide-step"><span>1</span><div><strong>Create a Discord App</strong> at <code>discord.com/developers/applications</code> and enable <strong>Activities</strong>.</div></div>
            <div class="guide-step"><span>2</span><div><strong>Add credentials to <code>.env</code></strong>: <code>VITE_DISCORD_CLIENT_ID</code> and <code>DISCORD_CLIENT_SECRET</code>, then <code>npm run build &amp;&amp; npm start</code>.</div></div>
            <div class="guide-step"><span>3</span><div><strong>Set URL Mapping</strong>: in <em>Activities → URL Mappings</em>, map prefix <code>/</code> to your HTTPS host. <code>/api</code>, <code>/.proxy/api</code>, <code>/ws</code> and <code>/.proxy/ws</code> all work.</div></div>
            <div class="guide-step"><span>4</span><div><strong>Join voice &amp; cook!</strong> Click the Rocket icon in a voice channel, launch the app, and have friends pick <em>Join Activity</em>.</div></div>
          </div>
        </div>
      </div>
    `;
    this._bindModalClose();
  }
}
