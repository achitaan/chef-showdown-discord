import '@fontsource/bungee';
import '@fontsource/lilita-one';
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
  tour: { label: 'NORMAL', color: '#e6007a', border: '#ff2b95' },
  pro: { label: 'PRO', color: '#7c3aed', border: '#9b6bff' },
  master: { label: 'MASTER', color: '#00a3b4', border: '#2de2e6' },
  festival: { label: 'CHILL', color: '#00b4c6', border: '#5cf1ff' },
};

const SHORT_MODES = {
  showdown_classic: 'Score Attack',
  versus_shared: 'Versus',
  coop_rush: 'Overcooked',
  endless: 'Upgrades',
  versus: 'PvP',
};

// Compact single-weight glyphs for the top-right utility buttons (white on dark discs)
const TOP_ICONS = {
  recipes: '<path d="M5 5.5C7.5 4.2 10 4.4 12 6c2-1.6 4.5-1.8 7-.5v13c-2.5-1.3-5-1.1-7 .5-2-1.6-4.5-1.8-7-.5z"/><path d="M12 6v13"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  discord: '<path d="M7 7.5c3-1.4 7-1.4 10 0l1.6 7.2c-1.4 1.2-3 1.9-4.6 2.3l-.9-1.6M7 7.5 5.4 14.7c1.4 1.2 3 1.9 4.6 2.3l.9-1.6M8.4 14c2.4 1 4.8 1 7.2 0"/><circle cx="9.6" cy="11.4" r=".9" fill="currentColor"/><circle cx="14.4" cy="11.4" r=".9" fill="currentColor"/>',
  music: '<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  musicOff: '<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/><path d="M4 4l16 16"/>',
  sfx: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  sfxOff: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  crew: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3.2 2.6-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.5 14.2c2.6-.3 4.4 1.3 5 4.3"/>',
  unlocks: '<path d="M12 3l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.3 6.7 19.1l1-5.8-4.2-4.1 5.9-.9z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};

const STANDBY_CHEF_SVG = `<svg class="standby-chef-svg" viewBox="0 0 112 224" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M46 37c-10-4-12-16-2-20 4-9 17-12 25-6 9-4 21 3 21 13 0 8-7 13-15 15l-2 9c10 7 15 19 14 31-1 9-5 17-11 22 10 8 15 21 17 37 1 11 4 21 5 28 1 6-3 10-8 10l-7-4-2 27 5 9c2 4 0 9-6 9H64c-4 0-6-3-6-7l2-11-3-18-8 19 2 10c1 4-2 7-7 7H29c-6 0-8-4-6-8l7-9 1-27-8 4c-5 0-9-4-8-10 2-15 6-34 11-48 4-11 10-19 17-24-7-6-11-15-11-26 0-12 6-22 14-27z" fill="rgba(22, 6, 16, 0.36)" stroke="rgba(166, 232, 255, 0.72)" stroke-width="2" stroke-dasharray="6 4" stroke-linejoin="round"/><path d="M57 109v20M47 119h20" fill="none" stroke="rgba(230, 248, 255, 0.9)" stroke-width="4.4" stroke-linecap="round"/></svg>`;

function topIcon(name) {
  return `<svg class="top-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TOP_ICONS[name]}</svg>`;
}

function splitWorldTitle(name) {
  const words = String(name || 'BURGER DINER').trim().split(/\s+/);
  if (words.length <= 1) return [words[0] || 'CHEF', 'KITCHEN'];
  if (words.length === 2) return [words[0], words[1]];
  return [words.slice(0, -1).join(' '), words[words.length - 1]];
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
    // Allows browsing locked Showdown sub-modes (e.g. Versus at 0 XP) without sending an invalid setting to the server
    this.browseShowdownMode = null;
    this.lastCtx = null;

    this.stage3D = new LobbyStage3D();
    this.stage3D.onPilotsReady = () => {
      if (this.visible) this._rerender();
    };
  }

  show() {
    this.visible = true;
    this.root.style.display = 'flex';
    const host = this.root.querySelector('.chefs-3d-host');
    if (host) this.stage3D.mount(host);
  }

  hide() {
    this.visible = false;
    this.root.style.display = 'none';
    this.drawer = null;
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

    const pass = resolveServerPass(ctx);
    const player = resolvePlayerProgress(ctx);
    const unlockedIds = [...pass.track.free, ...pass.track.gold];

    // Section: Chef Showdown (showdown_classic / versus_shared) vs Overcooked (coop_rush / endless / versus)
    const settingsIsShowdown = isShowdownMode(settings.mode);
    if (!settingsIsShowdown) this.browseShowdownMode = null;
    const inShowdown = settingsIsShowdown;
    const displayMode = inShowdown ? (this.browseShowdownMode || settings.mode) : settings.mode;
    if (inShowdown) this.lastShowdownMode = settings.mode;
    else this.lastOvercookedMode = settings.mode;

    // Showdown stage selection (6 Score Attack or 4 Versus)
    const showdownStages = inShowdown ? getShowdownStagesForMode(displayMode) : [];
    const activeStage = inShowdown
      ? (showdownStages.find((s) => s.id === settings.stageId)
        || showdownStages.find((s) => isStageUnlocked(s.id, pass.xp, pass))
        || showdownStages[0])
      : null;
    const activeStageUnlocked = activeStage ? isStageUnlocked(activeStage.id, pass.xp, pass) : false;
    const activeKitchen = activeStage ? getKitchenInfo(activeStage.kitchen) : null;
    const activeDiff = activeStage ? (DIFFICULTY_STYLES[activeStage.difficulty] || DIFFICULTY_STYLES.normal) : null;

    // Overcooked campaign level selection (122 levels)
    const activeLevel = !inShowdown ? (getLevelById(settings.levelId) || LEVELS[0]) : null;
    const activeRest = !inShowdown ? (RESTAURANTS[activeLevel?.restaurantId] || RESTAURANTS.burger_diner) : null;
    const activeWorld = !inShowdown ? (WORLDS.find((w) => w.id === activeLevel?.restaurantId) || WORLDS[0]) : null;
    const activeWorldLevels = activeWorld ? getLevelsByWorld(activeWorld.id) : [];
    const stageInWorld = activeWorld ? Math.max(1, activeWorldLevels.findIndex((l) => l.id === activeLevel?.id) + 1) : 1;
    const stageCode = inShowdown
      ? (activeDiff?.label || 'NORMAL')
      : `#${activeWorld?.index || 1}-${stageInWorld}`;

    const [leftLine1, leftLine2] = splitWorldTitle(
      inShowdown
        ? (activeKitchen?.name || 'Burger Diner')
        : (activeRest?.name || activeWorld?.name || 'Burger Diner')
    );

    // Overcooked pagination
    const visibleLevels = !inShowdown ? getLevelsByFilter({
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
    const isVersus = displayMode === 'versus' || displayMode === 'versus_shared';
    const teamColor = (m) => (m.team === 'blue' && isVersus ? '#2d8cf0' : m.team === 'red' && isVersus ? '#e6493a' : m.apronColor);

    const teammate = inRoom ? lobby.members.find((m) => m.id !== ctx.myPlayerId && m.role === 'chef') : null;
    const isRival = Boolean(isVersus && teammate && myMember && teammate.team !== myMember.team);
    // Chef Showdown never has an AI sous-chef or AI standby slot
    const aiStandby = !inShowdown && !teammate && !isVersus && !settings.aiHelper;
    const previewRestId = inShowdown
      ? (activeStage?.restaurantId || 'burger_diner')
      : (activeLevel?.restaurantId || 'burger_diner');

    const chefSpecs = [
      {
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
      },
    ];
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
    } else if (!inShowdown && !aiStandby) {
      chefSpecs.push({
        name: 'Sous-Chef',
        species: 'cat',
        hat: 'toque',
        apronColor: '#2d8cf0',
        avatarUrl: null,
        isAI: true,
        isRival: isVersus,
        pose: isVersus ? 'home_rival' : 'home_ai_active',
        restaurantId: previewRestId,
        muted: false,
      });
    }

    const medallion = (cls = '') => `
      <span class="dc-medallion ${cls}">
        ${curAvatar
          ? `<img class="dc-avatar" src="${esc(curAvatar)}" alt="" referrerpolicy="no-referrer" />`
          : `<span class="dc-avatar fallback">${getSpeciesFaceSvg(curSpeciesObj)}</span>`}
        <span class="dc-gloss" aria-hidden="true"></span>
      </span>`;

    const isUntimed = displayMode === 'showdown_classic' || displayMode === 'endless';
    const fixedSeconds = GAME_MODES[displayMode]?.fixedDuration ? GAME_MODES[displayMode].defaultDuration : 0;
    const durLabel = fixedSeconds
      ? `${Math.floor(fixedSeconds / 60)}:${String(fixedSeconds % 60).padStart(2, '0')}`
      : isUntimed
      ? '<svg viewBox="0 0 38 20" width="28" height="15" aria-label="Endless" style="display:block"><path d="M10.5 4.2C6.8 4.2 4 6.7 4 10s2.8 5.8 6.5 5.8c4.6 0 7.2-5.8 8.5-5.8s3.9-5.8 8.5-5.8c3.7 0 6.5 2.5 6.5 5.8s-2.8 5.8-6.5 5.8c-4.6 0-7.2-5.8-8.5-5.8s-3.9-5.8-8.5-5.8z" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : settings.duration === 90 ? '1:30' : settings.duration === 150 ? '2:30' : '3:00';

    const lockedCta = inShowdown && activeStage && !activeStageUnlocked;
    const startText = discord.isDiscord && !inRoom
      ? (connected ? 'JOIN ACTIVITY KITCHEN' : 'CONNECTING…')
      : !isHost
        ? `WAITING FOR ${esc((lobby.members.find((m) => m.id === lobby.hostId)?.name || 'HOST').toUpperCase())}…`
        : lockedCta
          ? (activeStage.mode === 'versus_shared' && !isStageUnlocked('vs_burger', pass.xp, pass)
            ? '🔒 PLAY SCORE ATTACK'
            : `🔒 ${activeStage.unlock.xp.toLocaleString()} XP`)
          : inShowdown
            ? `${inRoom ? 'START' : 'PLAY'} ${esc((activeKitchen?.name || 'STAGE').toUpperCase())}`
            : `${inRoom ? 'START' : 'PLAY'} LV ${activeLevel?.number || 1}`;

    const startAction = discord.isDiscord && !inRoom ? 'join-activity' : 'start-game';
    const startDisabled = (discord.isDiscord && !inRoom && !connected) || (inRoom && !isHost) || lockedCta;

    // Server Unlocks home card data
    const nextFree = getNextTrackReward(pass.xp, 'free');
    const nextGold = getNextTrackReward(pass.xp, 'gold');
    const prog = getNextMilestoneProgress(pass);
    const unlockedPreview = unlockedIds.slice(-4).map(describeReward);

    const homeUnlocksHtml = inShowdown ? `
      <aside class="home-unlocks-area" aria-label="Server Unlocks">
        <div class="hu-card">
          <div class="hu-head">
            <span class="hu-title">SERVER UNLOCKS</span>
            <span class="hu-xp-pill" title="Current Server XP">${pass.xp.toLocaleString()} XP</span>
            <button class="hu-view-btn" data-action="open-unlocks">View</button>
          </div>
          <div class="hu-body">
            <div class="hu-tiles">
              <div class="hu-tile free" title="${esc(nextFree ? `Free at ${nextFree.xp.toLocaleString()} XP: ${nextFree.name}` : 'All Free rewards unlocked!')}">
                <span class="hu-tile-ic">${nextFree ? nextFree.iconSvg : getFoodIconSvg('classic_burger')}</span>
                <span class="hu-tile-meta">
                  <span class="hu-tile-tag">FREE</span>
                  <span class="hu-tile-name">${esc(nextFree ? nextFree.shortName : 'All Done!')}</span>
                </span>
              </div>
              <div class="hu-tile gold" title="${esc(nextGold ? `Gold (earned at ${nextGold.xp.toLocaleString()} XP): ${nextGold.name}` : 'All Gold rewards unlocked!')}">
                <span class="hu-tile-ic">${nextGold ? nextGold.iconSvg : getFoodIconSvg('maple_waffle')}</span>
                <span class="hu-tile-meta">
                  <span class="hu-tile-tag">GOLD</span>
                  <span class="hu-tile-name">${esc(nextGold ? nextGold.shortName : 'All Done!')}</span>
                </span>
              </div>
            </div>
            <div class="hu-foot">
              <div class="hu-bar" role="progressbar" aria-label="Server XP to next unlock" aria-valuenow="${Math.round(prog.pct)}" aria-valuemax="100">
                <i style="width:${prog.pct.toFixed(1)}%"></i>
                <span>${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to go` : `Maxed (${pass.xp.toLocaleString()} XP)`}</span>
              </div>
              <div class="hu-unlocked-row" title="Unlocked stages &amp; skins (${unlockedIds.length} of ${TOTAL_PASS_REWARDS})">
                <span class="hu-unlocked-cnt">${unlockedIds.length}/${TOTAL_PASS_REWARDS}</span>
                <span class="hu-unlocked-dots">
                  ${unlockedPreview.map((item) => `<span class="hu-mini-ic" title="${esc(item.name)}">${item.iconSvg}</span>`).join('')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    ` : '';

    // ---------- DRAWER MODAL (CHEF OR CREW) ----------
    let drawerHtml = '';
    if (this.drawer === 'chef') {
      drawerHtml = `
        <div class="stage-drawer-backdrop" data-close-drawer="1">
          <div class="stage-drawer-card">
            <div class="modal-head">
              <h2>👨‍🍳 Customize Chef</h2>
              <button class="round-btn coral mini" data-close-drawer="1" aria-label="Close">✕</button>
            </div>
            <div class="discord-profile-card ${discord.isDiscord ? 'connected' : ''}">
              <div class="dc-avatar-wrap">
                ${medallion('lg')}
                ${curAvatar ? `<span class="dc-species-badge" title="${esc(curSpeciesObj.name)}">${getSpeciesFaceSvg(curSpeciesObj)}</span>` : ''}
              </div>
              <div class="dc-profile-meta">
                <div class="dc-profile-handle">
                  <span class="dc-lv-tag">LV ${player.level} · ${player.xp} XP</span>
                  ${discord.isDiscord
                    ? `<span class="dc-tag">DISCORD</span> ${curUsername ? `@${esc(curUsername)}` : esc(discord.guildName)}`
                    : `${curUsername ? `@${esc(curUsername)} • ` : ''}${esc(curSpeciesObj.name)}`}
                </div>
                <input id="chef-name-input" class="text-input" maxlength="22" value="${esc(curName)}" placeholder="Chef display name" aria-label="Chef display name" />
              </div>
            </div>
            <div class="picker-block">
              <div class="picker-label">Chef badge</div>
              <div class="species-grid">
                ${CHEF_SPECIES.map((sp) => `
                  <button class="species-btn ${curSpecies === sp.id ? 'active' : ''}" data-species="${sp.id}" title="${esc(sp.name)}">
                    ${getSpeciesFaceSvg(sp)}
                    <span class="species-name">${esc(sp.name.split(' ')[0])}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="picker-block">
              <div class="picker-label">Chef hat</div>
              <div class="hat-row">
                ${CHEF_HATS.map((h) => `
                  <button class="hat-btn ${curHat === h.id ? 'active' : ''}" data-hat="${h.id}">${esc(h.short || h.name)}</button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (this.drawer === 'crew') {
      drawerHtml = `
        <div class="stage-drawer-backdrop" data-close-drawer="1">
          <div class="stage-drawer-card">
            <div class="modal-head">
              <h2>${inRoom ? (lobby.isDiscord ? '🎧 Discord Voice Crew' : '👥 Kitchen Room') : '👥 Play With Friends'}</h2>
              <button class="round-btn coral mini" data-close-drawer="1" aria-label="Close">✕</button>
            </div>
            ${inRoom && lobby.isDiscord ? `<button class="pill-btn teal wide sm" data-action="invite-activity">📨 Invite Discord Friends</button>` : ''}
            ${inRoom && !lobby.isDiscord ? `
              <div class="room-code-pill">
                <span>ROOM CODE <strong>${esc(lobby.roomCode)}</strong></span>
                <button class="mini-copy" data-action="copy-invite" title="Copy Invite Link">📋 Copy Invite</button>
              </div>
            ` : ''}
            ${!inRoom && discord.isDiscord ? `
              <button class="pill-btn teal wide" data-action="join-activity" ${connected ? '' : 'disabled'}>
                ${connected ? 'Join this Activity kitchen' : 'Connecting to the kitchen…'}
              </button>
            ` : !inRoom ? `
              <div class="room-actions-box">
                <button class="pill-btn teal wide" data-action="create-room" ${!connected ? 'disabled' : ''}>➕ Create Friends Room</button>
                <div class="join-row">
                  <input id="join-code-input" class="text-input code-input" maxlength="6" placeholder="ROOM CODE" value="${esc(this.joinCodeDraft)}" />
                  <button class="pill-btn gold" data-action="join-room" ${!connected ? 'disabled' : ''}>Join</button>
                </div>
              </div>
              <p class="helper-note">Play instant <strong>Solo</strong> right from the stage picker, or create a room and share the code (up to 8 chefs + 7 spectators).</p>
            ` : `
              <div class="roster-list">
                ${lobby.members.map((m) => `
                  <div class="roster-item ${m.id === ctx.myPlayerId ? 'is-me' : ''}" title="${esc(m.name)}${m.role === 'spectator' ? ' (watching)' : ''}">
                    ${m.avatarUrl
                      ? `<img class="roster-avatar" src="${esc(m.avatarUrl)}" alt="" referrerpolicy="no-referrer" style="border-color:${teamColor(m)}" />`
                      : `<span class="apron-dot" style="background:${teamColor(m)}"></span>`}
                    <span class="roster-name">${m.id === lobby.hostId ? '👑 ' : ''}${esc(m.name)}</span>
                    ${isVersus && m.role === 'chef' ? `<span class="team-chip ${m.team}">${m.team === 'red' ? 'CHILI' : 'BERRY'}</span>` : ''}
                    <span class="role-chip ${m.role}">${m.role === 'spectator' ? '👀' : '👨‍🍳'}</span>
                  </div>
                `).join('')}
              </div>
              <div class="squad-controls">
                ${isVersus && myMember?.role === 'chef' ? `
                  <button class="pill-btn teal sm" data-action="switch-team">🔄 Team ${myMember.team === 'red' ? 'Chili' : 'Berry'}</button>
                ` : ''}
                <button class="pill-btn teal sm" data-action="toggle-role">
                  ${myMember?.role === 'spectator' ? '👨‍🍳 Join Kitchen' : '👀 Spectate'}
                </button>
                ${!lobby.isDiscord ? `<button class="pill-btn coral sm" data-action="leave-room">Leave</button>` : ''}
              </div>
            `}
          </div>
        </div>
      `;
    }

    // ---------- SHOWDOWN VS OVERCOOKED STAGE CARDS ----------
    let dockHtml = '';
    if (inShowdown) {
      const cols = showdownStages.length === 4 ? 4 : 6;
      dockHtml = `
        <footer class="stage-cards-dock sd-dock">
          <div class="stage-cards-row sd-cards-row ${cols === 4 ? 'cols-4' : 'cols-6'}">
            ${showdownStages.map((st) => {
              const kitchen = getKitchenInfo(st.kitchen);
              const diff = DIFFICULTY_STYLES[st.difficulty] || DIFFICULTY_STYLES.normal;
              const vis = getStageVisual(st.id);
              const unlocked = isStageUnlocked(st.id, pass.xp, pass);
              const byOverride = unlocked && !isStageUnlocked(st.id, pass.xp);
              const xpToGo = Math.max(0, st.unlock.xp - pass.xp);
              const isSelected = unlocked && activeStage?.id === st.id;
              const thumbUrl = this.stage3D.getStageThumb(vis.thumbTheme, vis.mainDish, { sideId: vis.sideDish, variant: vis.variant });
              const emblemUrl = this.stage3D.getFoodSprite(vis.emblem, vis.thumbTheme, 96);
              const trackTag = st.unlock.track === 'gold' ? 'GOLD' : 'FREE';
              const lockSub = st.id === 'vs_burger' && pass.xp < st.unlock.xp
                ? 'Play 1 Score Attack'
                : `${xpToGo.toLocaleString()} to go`;
              const tip = unlocked
                ? `${kitchen.name} · ${diff.label} (${byOverride ? 'Unlocked by Ice Cream' : 'Unlocked'})`
                : st.id === 'vs_burger'
                  ? `${kitchen.name} · ${diff.label} — Play a Score Attack to unlock Versus (${st.unlock.xp} Server XP)`
                  : `${kitchen.name} · ${diff.label} — Locked: ${st.unlock.xp.toLocaleString()} Server XP (${xpToGo.toLocaleString()} XP to go)`;
              return `
                <button class="stage-card sd-card ${isSelected ? 'active' : ''} ${unlocked ? 'unlocked' : 'locked'} diff-${st.difficulty}"
                  data-stage="${st.id}"
                  data-locked="${unlocked ? '0' : '1'}"
                  aria-disabled="${unlocked && isHost ? 'false' : 'true'}"
                  title="${esc(tip)}"
                  style="--card-col:${diff.color};--card-hi:${diff.border}"
                  ${!isHost && unlocked ? 'disabled' : ''}>
                  <span class="sc-art">
                    <img class="sc-3d-thumb" src="${thumbUrl}" alt="" draggable="false" />
                    <span class="sd-track-pill ${st.unlock.track}">${trackTag}</span>
                    ${unlocked
                      ? `<span class="sd-state-pill open">✓ OPEN</span>`
                      : `<span class="sd-lock-veil">
                          <span class="sd-lock-ic">${topIcon('lock')}</span>
                          <span class="sd-lock-xp">${st.unlock.xp.toLocaleString()} XP</span>
                          <span class="sd-lock-left">${esc(lockSub)}</span>
                        </span>`}
                    ${byOverride ? `<span class="sd-override-hint">Unlocked by Ice Cream</span>` : ''}
                  </span>
                  <span class="sc-tier-strip">
                    <span class="sc-tier-lbl">${esc(diff.label)}</span>
                    <span class="sc-world-badge"><img src="${emblemUrl}" alt="" draggable="false" /></span>
                  </span>
                  <span class="sc-nameplate">
                    <span class="sc-name-txt">${esc(kitchen.name)}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </footer>
      `;
    } else {
      dockHtml = `
        <footer class="stage-cards-dock">
          <button class="stage-arrow" data-page="-1" aria-label="Previous stages" ${this.levelPage <= 0 ? 'disabled' : ''}>‹</button>
          <div class="stage-cards-row">
            ${pageLevels.length === 0 ? `<div class="stage-empty">No stages match — try clearing filters!</div>` : pageLevels.map((lv, idx) => {
              const rest = RESTAURANTS[lv.restaurantId] || RESTAURANTS.burger_diner;
              const world = WORLDS.find((w) => w.id === lv.restaurantId) || WORLDS[0];
              const progLv = levelProgress[lv.id] || { stars: 0, bestScore: 0 };
              const isSelected = activeLevel?.id === lv.id;
              const mod = lv.modifier && lv.modifier !== 'standard' ? getLevelModifier(lv.modifier) : null;
              const tierStyle = TIER_STYLES[lv.tier] || TIER_STYLES.tour;
              const menu = lv.menuItems?.length ? lv.menuItems : [world?.icon || 'classic_burger'];
              const mainDish = menu[(lv.number - 1) % menu.length] || menu[0];
              const fullMenu = (rest.menu || []).map((m) => m.item);
              const sidePool = [...new Set([...menu, ...fullMenu])].filter((id) => id !== mainDish);
              const sideDish = sidePool.length ? sidePool[(lv.number * 7 + idx) % sidePool.length] : null;
              const thumbUrl = this.stage3D.getStageThumb(lv.restaurantId, mainDish, { sideId: sideDish, variant: lv.number });
              const emblemUrl = this.stage3D.getFoodSprite(world?.icon || mainDish, lv.restaurantId, 96);
              const tip = `LV ${lv.number} ${lv.name} • ${rest.name} • ${lv.mapTag}${mod ? ` • ${mod.badge}` : ''}`;
              return `
                <button class="stage-card ${isSelected ? 'active' : ''} tier-${lv.tier}" data-level="${lv.id}" title="${esc(tip)}" style="--card-col:${tierStyle.color};--card-hi:${tierStyle.border}" ${!isHost ? 'disabled' : ''}>
                  <span class="sc-art">
                    <img class="sc-3d-thumb" src="${thumbUrl}" alt="" draggable="false" />
                    <span class="sc-lv-pill">LV ${lv.number}</span>
                    <span class="sc-stars ${progLv.stars > 0 ? 'earned' : ''}" aria-label="${progLv.stars} of 3 stars">${'★'.repeat(progLv.stars)}<span class="sc-stars-off">${'★'.repeat(3 - progLv.stars)}</span></span>
                  </span>
                  <span class="sc-tier-strip">
                    <span class="sc-tier-lbl">${esc(mod ? mod.badge : tierStyle.label)}</span>
                    <span class="sc-world-badge"><img src="${emblemUrl}" alt="" draggable="false" /></span>
                  </span>
                  <span class="sc-nameplate">
                    <span class="sc-name-txt">${esc(lv.name)}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
          <button class="stage-arrow" data-page="1" aria-label="Next stages" ${this.levelPage >= pageCount - 1 ? 'disabled' : ''}>›</button>
        </footer>
      `;
    }

    const unlockedStageCount = showdownStages.filter((s) => isStageUnlocked(s.id, pass.xp, pass)).length;
    const versusUnlocked = getShowdownStagesForMode('versus_shared').some((s) => isStageUnlocked(s.id, pass.xp, pass));
    const versusLockedHint = 'Play a Score Attack to unlock Versus';

    this.root.innerHTML = `
      <div class="stage-lobby ${inShowdown ? 'section-showdown' : 'section-overcooked'}" data-lobby-section="${inShowdown ? 'showdown' : 'overcooked'}">
        <header class="stage-top">
          <div class="stage-top-left">
            <button class="arcade-chip chef-chip" data-action="open-chef" title="${esc(`${curName} · Level ${player.level} (${player.xp} XP)`)}">
              ${medallion('xs')}
              <span class="ac-name">${esc(curName)}</span>
              <span class="ac-lv" aria-label="Player Level ${player.level}">LV ${player.level}</span>
            </button>
            <button class="arcade-chip crew-chip ${inRoom ? 'in-room' : ''}" data-action="open-crew" title="Friends &amp; Discord crew">
              ${topIcon('crew')}
              <span class="ac-lbl">${inRoom ? `Crew ${lobby.members.length}` : (discord.isDiscord ? 'Activity' : 'Friends')}</span>
              <span class="ac-dot ${connected ? 'on' : ''}"></span>
            </button>
            ${inShowdown ? `
              <button class="arcade-chip xp-chip" data-action="open-unlocks" title="Server Unlocks (${pass.xp.toLocaleString()} Server XP)">
                <span class="xp-spark">⚡</span>
                <span class="ac-lbl">${pass.xp.toLocaleString()} XP</span>
              </button>
            ` : `
              <span class="arcade-stars" title="Campaign Stars Earned"><span class="as-star">★</span>${totalStars}<span class="as-max">/${MAX_CAMPAIGN_STARS}</span></span>
            `}
          </div>

          <div class="pick-banner" aria-label="Pick a stage">
            <img class="pick-burger" src="${this.stage3D.getFoodSprite('deluxe_burger', 'burger_diner', 176)}" alt="" draggable="false" />
            <span class="pick-ribbon"><span class="pick-ribbon-txt">PICK A STAGE</span></span>
          </div>

          <div class="stage-top-right">
            <button class="top-icon" data-action="open-unlocks" title="Server Unlocks" aria-label="Server Unlocks">${topIcon('unlocks')}</button>
            <button class="top-icon" data-action="open-recipes" title="${inShowdown ? 'Chef Showdown Rules & Menus' : 'Recipes & Controls'}" aria-label="Help and recipes">${topIcon('recipes')}</button>
            <button class="top-icon" data-action="open-leaderboard" title="Leaderboards" aria-label="Leaderboard">${topIcon('trophy')}</button>
            ${!discord.isDiscord ? `<button class="top-icon discord" data-action="open-discord-guide" title="Add to Discord" aria-label="Discord setup">${topIcon('discord')}</button>` : ''}
            <button class="top-icon ${audio.musicEnabled ? '' : 'muted'}" data-action="toggle-music" title="Toggle Music" aria-label="Music" aria-pressed="${audio.musicEnabled ? 'true' : 'false'}">${topIcon(audio.musicEnabled ? 'music' : 'musicOff')}</button>
            <button class="top-icon ${audio.sfxEnabled ? '' : 'muted'}" data-action="toggle-sfx" title="Toggle Sound Effects" aria-label="Sound effects" aria-pressed="${audio.sfxEnabled ? 'true' : 'false'}">${topIcon(audio.sfxEnabled ? 'sfx' : 'sfxOff')}</button>
          </div>
        </header>

        <section class="stage-hero">
          <div class="hero-grid ${inShowdown ? 'has-pass' : ''}">
          <div class="neon-left">
            <div class="marquee cyan" style="--mq-chars:${Math.max(5, leftLine1.length, leftLine2.length)}">
              <div class="neon-cyan">${esc(leftLine1.toUpperCase())}</div>
              <div class="neon-cyan">${esc(leftLine2.toUpperCase())}</div>
            </div>
            ${inShowdown && activeStage ? `
              <div class="neon-sub">
                <span class="ns-level">${displayMode === 'versus_shared' ? 'VERSUS · 99s SHARED KITCHEN' : `SCORE ATTACK · ${activeDiff.label}`}</span>
                ${activeStageUnlocked
                  ? `<span class="neon-goals">${esc(activeStage.menu.map((m) => getShowdownDishLabel(m.item)).slice(0, 4).join(' · '))}</span>`
                  : `<span class="neon-goals locked-note">🔒 ${activeStage.mode === 'versus_shared' && !versusUnlocked ? `${versusLockedHint} (${activeStage.unlock.xp} XP)` : `Unlocks at ${activeStage.unlock.xp.toLocaleString()} Server XP (${Math.max(0, activeStage.unlock.xp - pass.xp).toLocaleString()} to go)`}</span>`}
              </div>
            ` : activeLevel ? `
              <div class="neon-sub">
                <span class="ns-level">LV ${activeLevel.number} · ${esc(activeLevel.name)}</span>
                <span class="neon-goals"><b>★</b>$${activeLevel.starThresholds[0]} <b>★★</b>$${activeLevel.starThresholds[1]} <b>★★★</b>$${activeLevel.starThresholds[2]}</span>
              </div>
            ` : ''}
          </div>

          ${homeUnlocksHtml}

          <div class="chefs-stage ${aiStandby ? 'has-standby' : ''}">
            <div class="chefs-3d-host"></div>
            <div class="chefs-hit-row ${inShowdown && !teammate ? 'single' : ''}">
              <button type="button" class="chef-hit" data-action="open-chef" title="Click to customize ${esc(curName)}" aria-label="Customize chef"></button>
              ${inShowdown && !teammate ? '' : `
                <button type="button" class="chef-hit ${aiStandby ? 'standby-slot' : ''}" data-action="${teammate ? 'open-crew' : (!isVersus && !inShowdown ? 'toggle-ai-quick' : 'open-crew')}" title="${teammate ? esc(teammate.name) : (settings.aiHelper ? 'AI Sous-Chef ON (click to toggle)' : 'AI Sous-Chef OFF (click to enable)')}" aria-label="${aiStandby ? 'Enable AI Sous-Chef' : 'Partner chef'}">
                  ${aiStandby ? `${STANDBY_CHEF_SVG}<span class="standby-label">AI OFF · +</span>` : ''}
                </button>
              `}
            </div>
          </div>

          <div class="neon-right">
            <div class="marquee sunset">
              <div class="neon-sunset sm">${inShowdown ? 'CHEF' : 'OVER'}</div>
              <div class="neon-sunset lg">${inShowdown ? 'SHOW DOWN' : 'COOKED'}</div>
              <div class="neon-sunset code">${esc(stageCode)}</div>
            </div>
          </div>

          <div class="start-cta-area">
            <div class="start-ribbon-wrap">
              <button class="start-ribbon-btn ${!isHost && inRoom ? 'waiting' : ''} ${lockedCta ? 'locked' : ''}" data-action="${startAction}" ${startDisabled ? 'disabled' : ''}>
                <span class="start-ribbon-txt">${startText}</span>
              </button>
              <button class="stopwatch-badge" data-action="cycle-duration" title="${fixedSeconds ? `Fixed ${fixedSeconds}-second match` : displayMode === 'showdown_classic' ? 'Endless escalating rounds (3 Lives)' : displayMode === 'endless' ? 'Endless wave shift' : 'Click to cycle shift time (1:30 / 2:30 / 3:00)'}" ${!isHost || isUntimed || fixedSeconds || inShowdown ? 'disabled' : ''}>
                <span class="sw-crown" aria-hidden="true"></span>
                <span class="sw-val">${durLabel}</span>
              </button>
            </div>
          </div>
          </div>
        </section>

        <div class="stage-controls ${inShowdown ? 'sd-controls' : 'oc-controls'}">
          <div class="sc-sections" role="tablist" aria-label="Game Section">
            <button class="sc-sec-btn showdown ${inShowdown ? 'active' : ''}" role="tab" aria-selected="${inShowdown}" data-section="showdown" ${!isHost ? 'disabled' : ''}>Chef Showdown</button>
            <button class="sc-sec-btn overcooked ${!inShowdown ? 'active' : ''}" role="tab" aria-selected="${!inShowdown}" data-section="overcooked" ${!isHost ? 'disabled' : ''}>Overcooked</button>
          </div>

          <span class="sc-divider" aria-hidden="true"></span>

          ${inShowdown ? `
            <div class="sc-modes sd-modes" role="tablist" aria-label="Chef Showdown Mode">
              <button class="sc-mode-btn ${displayMode === 'showdown_classic' ? 'active' : ''}" role="tab" aria-selected="${displayMode === 'showdown_classic'}" data-sd-mode="showdown_classic" title="Endless rounds, 3 lives, 6 original stages" ${!isHost ? 'disabled' : ''}>
                Score Attack
              </button>
              <button class="sc-mode-btn ${displayMode === 'versus_shared' ? 'active' : ''} ${!versusUnlocked ? 'is-locked' : ''}" role="tab" aria-selected="${displayMode === 'versus_shared'}" data-sd-mode="versus_shared" title="${versusUnlocked ? '99s shared-kitchen team battle, 4 original stages' : `${versusLockedHint} (5 Server XP)`}" ${!isHost ? 'disabled' : ''}>
                ${!versusUnlocked ? `<span class="sc-mode-lock" aria-hidden="true">${topIcon('lock')}</span>` : ''}Versus
              </button>
            </div>
            <div class="sc-sd-meta">
              ${displayMode === 'versus_shared' && !versusUnlocked ? `
                <span class="sc-sd-lock-hint">🔒 ${versusLockedHint}</span>
              ` : `
                <span class="sc-sd-count">${unlockedStageCount}/${showdownStages.length} Unlocked</span>
                <span class="sc-sd-note">${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to next` : 'All unlocked!'}</span>
              `}
            </div>
          ` : `
            <div class="sc-modes" role="tablist" aria-label="Overcooked Mode">
              ${OVERCOOKED_MODES.map((modeId) => {
                const gm = GAME_MODES[modeId];
                if (!gm) return '';
                return `
                  <button class="sc-mode-btn ${settings.mode === gm.id ? 'active' : ''}" role="tab" aria-selected="${settings.mode === gm.id}" data-mode="${gm.id}" title="${esc(gm.description)}" ${!isHost ? 'disabled' : ''}>
                    ${esc(SHORT_MODES[gm.id] || gm.name)}
                  </button>
                `;
              }).join('')}
            </div>

            <div class="sc-filters">
              <select id="world-select" class="sc-select" aria-label="Cuisine world">
                <option value="all" ${this.worldFilter === 'all' ? 'selected' : ''}>All Worlds (${LEVELS.length})</option>
                ${WORLDS.map((w) => {
                  const wl = getLevelsByWorld(w.id);
                  const ws = wl.reduce((sum, l) => sum + (levelProgress[l.id]?.stars || 0), 0);
                  return `<option value="${w.id}" ${this.worldFilter === w.id ? 'selected' : ''}>${esc(w.shortName)} ${ws}/${wl.length * 3}★</option>`;
                }).join('')}
              </select>
              <select id="tier-select" class="sc-select" aria-label="Campaign tier">
                <option value="all" ${this.tierFilter === 'all' ? 'selected' : ''}>All Tiers</option>
                ${Object.values(LEVEL_TIERS).map((t) => `<option value="${t.id}" ${this.tierFilter === t.id ? 'selected' : ''}>${esc(t.badge)} ${esc(t.range)}</option>`).join('')}
              </select>
              <input id="level-search-input" class="sc-search" type="search" maxlength="28" placeholder="Search stages" aria-label="Search stages" value="${esc(this.levelSearch)}" />
            </div>

            <div class="sc-extras">
              ${settings.mode !== 'versus' ? `
                <label class="sc-toggle ${!isHost ? 'disabled' : ''}" title="Add an AI Sous-Chef partner">
                  <input type="checkbox" id="ai-helper-toggle" ${settings.aiHelper ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                  <span>AI Chef</span>
                </label>
              ` : `
                <label class="sc-toggle ${!isHost ? 'disabled' : ''}" title="Enable Versus Power-Ups">
                  <input type="checkbox" id="powerups-toggle" ${settings.enablePowerups ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                  <span>Boosts</span>
                </label>
              `}
              <span class="sc-page-ind">${this.levelPage + 1}/${pageCount}</span>
            </div>
          `}
        </div>

        ${dockHtml}

        ${drawerHtml}
      </div>
    `;

    // Mount the live 3D chef stage canvas into .chefs-3d-host
    const hostEl = this.root.querySelector('.chefs-3d-host');
    this.stage3D.setChefs(chefSpecs, { mode: 'lobby', hasStandbySlot: aiStandby });
    this.stage3D.mount(hostEl);

    this._bindEvents(ctx, isHost, pass);
  }

  _bindEvents(ctx, isHost, pass) {
    const settings = ctx.lobby ? ctx.lobby.settings : ctx.localSettings;
    const inShowdown = isShowdownMode(settings.mode);

    this.root.querySelectorAll('[data-close-drawer]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) {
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
        this._rerender();
      });
    });

    this.root.querySelectorAll('[data-species]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ species: btn.dataset.species }));
    });
    this.root.querySelectorAll('[data-hat]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ hat: btn.dataset.hat }));
    });

    // Locked Showdown stage cards show a friendly toast explaining the XP needed and never start.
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
        this.browseShowdownMode = null;
        this.h.onUpdateSettings?.({
          mode: st.mode,
          stageId: st.id,
          restaurantId: st.restaurantId,
        });
      });
    });

    if (isHost) {
      // Top-level section switcher: Chef Showdown vs Overcooked
      this.root.querySelectorAll('.sc-sec-btn[data-section]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sec = btn.dataset.section;
          if (sec === 'showdown') {
            if (inShowdown) return;
            this.browseShowdownMode = null;
            const preferredMode = this.lastShowdownMode || 'showdown_classic';
            const candidates = getShowdownStagesForMode(preferredMode);
            const unlocked = candidates.find((s) => isStageUnlocked(s.id, pass.xp, pass));
            const target = unlocked || getShowdownStagesForMode('showdown_classic')[0];
            if (!unlocked && preferredMode === 'versus_shared') {
              this.browseShowdownMode = 'versus_shared';
            }
            this.h.onUpdateSettings?.({
              mode: target.mode,
              stageId: target.id,
              restaurantId: target.restaurantId,
            });
          } else if (sec === 'overcooked') {
            if (!inShowdown) return;
            this.browseShowdownMode = null;
            const mode = OVERCOOKED_MODES.includes(this.lastOvercookedMode) ? this.lastOvercookedMode : 'coop_rush';
            const lv = getLevelById(settings.levelId) || LEVELS[0];
            this.h.onUpdateSettings?.({
              mode,
              levelId: lv.id,
              restaurantId: lv.restaurantId,
            });
          }
        });
      });

      // Chef Showdown sub-mode toggle (Score Attack / Versus)
      this.root.querySelectorAll('[data-sd-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.sdMode;
          const stages = getShowdownStagesForMode(mode);
          const unlocked = stages.find((s) => s.id === settings.stageId && isStageUnlocked(s.id, pass.xp, pass))
            || stages.find((s) => isStageUnlocked(s.id, pass.xp, pass));
          if (unlocked) {
            this.browseShowdownMode = null;
            this.h.onUpdateSettings?.({
              mode,
              stageId: unlocked.id,
              restaurantId: unlocked.restaurantId,
            });
          } else {
            // Let the player browse locked Versus stages at 0 XP while clearly explaining how to unlock Versus
            this.browseShowdownMode = mode;
            if (mode === 'versus_shared') {
              this.h.onNotify?.('Play a Score Attack to unlock Versus (5 Server XP needed).');
            }
            this._rerender();
          }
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
            this.h.onUpdateSettings?.({ levelId: lv.id, restaurantId: lv.restaurantId });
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
        } else if (act === 'open-crew') {
          this.drawer = this.drawer === 'crew' ? null : 'crew';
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
        } else if (act === 'create-room') this.h.onCreateRoom?.();
        else if (act === 'join-room' && this.joinCodeDraft.trim()) this.h.onJoinRoom?.(this.joinCodeDraft.trim());
        else if (act === 'leave-room') this.h.onLeaveRoom?.();
        else if (act === 'invite-activity') this.h.onInviteActivity?.();
        else if (act === 'join-activity') this.h.onJoinActivity?.();
        else if (act === 'copy-invite') this.h.onCopyInvite?.();
        else if (act === 'switch-team') this.h.onSwitchTeam?.();
        else if (act === 'toggle-role') this.h.onToggleRole?.();
        else if (act === 'start-game') this.h.onStartGame?.();
        else if (act === 'toggle-music') this.h.onToggleMusic?.();
        else if (act === 'toggle-sfx') this.h.onToggleSfx?.();
        else if (act === 'open-recipes') {
          const curMode = settings.mode;
          this.openRecipesModal(settings.restaurantId, curMode);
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
            <span class="su-cell-state">${unlocked ? '✓' : '🔒'}</span>
          </div>
        `;
      }).join('');
    };

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide su-modal" role="dialog" aria-label="Server Unlocks">
          <div class="modal-head">
            <h2>⭐ Server Unlocks</h2>
            <button class="round-btn coral mini" data-close="1" aria-label="Close">✕</button>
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
            <h2>${isShowdownHelp ? '🔥 Chef Showdown Help' : '📖 Overcooked Recipe Book'}</h2>
            <button class="round-btn coral mini" data-close="1" aria-label="Close">✕</button>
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
              <button class="seg-btn ${tips ? 'active' : ''}" data-rview="tips">💡 Tips</button>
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
    const rank = (i) => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1);

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>🏆 Leaderboards</h2>
            <button class="round-btn coral mini" data-close="1" aria-label="Close">✕</button>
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
            <h2>🎮 Launch Inside Discord</h2>
            <button class="round-btn coral mini" data-close="1" aria-label="Close">✕</button>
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
