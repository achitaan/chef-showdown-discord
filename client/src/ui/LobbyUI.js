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

export class LobbyUI {
  constructor(rootEl, modalEl, handlers = {}) {
    this.root = rootEl;
    this.modalRoot = modalEl;
    this.h = handlers;
    this.visible = true;
    this.joinCodeDraft = '';
    this.activeModal = null; // null | 'leaderboard' | 'recipes' | 'discord_guide'
    this.lbFilter = { restaurantId: 'all', tab: 'chefs' };
    this.lbData = { entries: [], topServers: [] };
    this.recipeTab = 'burger_diner';
    this.worldFilter = 'all';
    this.tierFilter = 'all';
    this.levelSearch = '';
    this.lastCtx = null;
  }

  show() {
    this.visible = true;
    this.root.style.display = 'flex';
  }

  hide() {
    this.visible = false;
    this.root.style.display = 'none';
    this.closeModal();
  }

  closeModal() {
    this.activeModal = null;
    this.modalRoot.innerHTML = '';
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
    const activeLevel = getLevelById(settings.levelId) || LEVELS[0];
    const activeMod = activeLevel ? getLevelModifier(activeLevel.modifier) : null;
    const visibleLevels = getLevelsByFilter({
      worldId: this.worldFilter,
      tier: this.tierFilter,
      search: this.levelSearch,
    });
    const myMember = inRoom ? lobby.members.find((m) => m.id === ctx.myPlayerId) : null;
    const curSpecies = myMember?.species || localProfile.species;
    const curHat = myMember?.hat || localProfile.hat;
    const curName = myMember?.name || localProfile.name;
    const curAvatar = myMember?.avatarUrl || localProfile.avatarUrl || discord?.user?.avatarUrl || null;
    const curUsername = localProfile.username || discord?.user?.username || null;
    const curSpeciesObj = CHEF_SPECIES.find((s) => s.id === curSpecies) || CHEF_SPECIES[0];

    this.root.innerHTML = `
      <div class="lobby-shell">
        <header class="lobby-topbar">
          <div class="brand-lockup">
            <div class="brand-emblem">🍳</div>
            <div>
              <h1 class="brand-title">CHEF SHOWDOWN</h1>
              <div class="brand-sub">
                ${discord.isDiscord
                  ? `<span class="status-pill discord">Discord Activity • ${esc(discord.guildName)}</span>`
                  : `<span class="status-pill ${connected ? 'online' : 'offline'}">${connected ? 'Multiplayer Ready' : 'Offline Solo Mode'}</span>`}
                <span class="star-counter-pill" title="Campaign Stars Earned across all ${LEVELS.length} Levels">★ ${totalStars} / ${MAX_CAMPAIGN_STARS}</span>
              </div>
            </div>
          </div>

          <div class="topbar-actions">
            <button class="btn-chip" data-action="open-recipes" title="Recipes &amp; Controls">📖 Recipes</button>
            <button class="btn-chip" data-action="open-leaderboard" title="Server &amp; Global Leaderboard">🏆 Leaderboard</button>
            ${!discord.isDiscord ? `<button class="btn-chip" data-action="open-discord-guide" title="Add to your Discord server">🎮 Discord Setup</button>` : ''}
            <button class="btn-icon" data-action="toggle-music" title="Toggle Music">${audio.musicEnabled ? '🎵' : '🔇'}</button>
            <button class="btn-icon" data-action="toggle-sfx" title="Toggle Sound Effects">${audio.sfxEnabled ? '🔊' : '🔈'}</button>
          </div>
        </header>

        <main class="lobby-grid">
          <!-- LEFT COLUMN: DISCORD PROFILE + CHEF + FRIENDS / ROOM -->
          <section class="panel-card chef-panel">
            <div class="discord-profile-card ${discord.isDiscord ? 'connected' : ''}">
              <div class="dc-avatar-wrap">
                ${curAvatar
                  ? `<img class="dc-avatar" src="${esc(curAvatar)}" alt="${esc(curName)}" referrerpolicy="no-referrer" />`
                  : `<div class="dc-avatar fallback">${getSpeciesFaceSvg(curSpeciesObj)}</div>`}
                <span class="dc-online-dot" title="Online"></span>
              </div>
              <div class="dc-profile-meta">
                <div class="dc-profile-name">${esc(curName)}</div>
                <div class="dc-profile-handle">
                  ${discord.isDiscord
                    ? `<span class="dc-tag">DISCORD</span> ${curUsername ? `@${esc(curUsername)}` : esc(discord.guildName)}`
                    : `${curUsername ? `@${esc(curUsername)} • ` : ''}${esc(curSpeciesObj.name)}`}
                </div>
              </div>
            </div>

            <div class="field-row">
              <label for="chef-name-input">Chef Display Name</label>
              <input id="chef-name-input" class="text-input" maxlength="22" value="${esc(curName)}" placeholder="Enter your name" />
            </div>

            <div class="picker-block">
              <div class="picker-label">Choose Animal Chef</div>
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
              <div class="picker-label">Chef Hat</div>
              <div class="hat-row">
                ${CHEF_HATS.map((h) => `
                  <button class="hat-btn ${curHat === h.id ? 'active' : ''}" data-hat="${h.id}">
                    ${esc(h.short || h.name)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="divider-line"></div>

            <!-- MULTIPLAYER / DISCORD SQUAD -->
            <div class="panel-heading">
              <h2>${inRoom ? (lobby.isDiscord ? 'Discord Voice Crew' : `Kitchen Room`) : 'Play With Friends'}</h2>
              ${inRoom && lobby.isDiscord ? `<button class="btn-chip" data-action="invite-activity">Invite friends</button>` : ''}
              ${inRoom && !lobby.isDiscord ? `
                <div class="room-code-pill">
                  <span>CODE: <strong>${esc(lobby.roomCode)}</strong></span>
                  <button class="mini-copy" data-action="copy-invite" title="Copy Invite Link">📋 Invite</button>
                </div>
              ` : ''}
            </div>

            ${!inRoom && discord.isDiscord ? `
              <button class="btn-secondary" data-action="join-activity" ${connected ? '' : 'disabled'}>
                ${connected ? 'Join this Activity kitchen' : 'Connecting to the kitchen…'}
              </button>
            ` : !inRoom ? `
              <div class="room-actions-box">
                <button class="btn-secondary" data-action="create-room" ${!connected ? 'disabled' : ''}>
                  ➕ Create Friends Room
                </button>
                <div class="join-row">
                  <input id="join-code-input" class="text-input code-input" maxlength="6" placeholder="ROOM CODE" value="${esc(this.joinCodeDraft)}" />
                  <button class="btn-accent" data-action="join-room" ${!connected ? 'disabled' : ''}>Join</button>
                </div>
              </div>
              <p class="helper-note">Play instant <strong>Solo</strong> on the right, or create a room and share the link / code with friends (up to 8 chefs + 7 spectators)!</p>
            ` : `
              <div class="roster-list">
                ${lobby.members.map((m) => `
                  <div class="roster-item ${m.id === ctx.myPlayerId ? 'is-me' : ''}">
                    <div class="roster-left">
                      ${m.avatarUrl
                        ? `<img class="roster-avatar" src="${esc(m.avatarUrl)}" alt="" referrerpolicy="no-referrer" style="border-color:${m.team === 'blue' && settings.mode === 'versus' ? '#2d8cf0' : m.team === 'red' && settings.mode === 'versus' ? '#e6493a' : m.apronColor}" />`
                        : `<span class="apron-dot" style="background:${m.team === 'blue' && settings.mode === 'versus' ? '#2d8cf0' : m.team === 'red' && settings.mode === 'versus' ? '#e6493a' : m.apronColor}"></span>`}
                      <span class="roster-name">${esc(m.name)} ${m.id === lobby.hostId ? '👑' : ''}</span>
                    </div>
                    <div class="roster-right">
                      ${settings.mode === 'versus' && m.role === 'chef' ? `
                        <span class="team-chip ${m.team}">${m.team === 'red' ? 'CHILI' : 'BERRY'}</span>
                      ` : ''}
                      <span class="role-chip ${m.role}">${m.role === 'spectator' ? '👀 Watching' : '👨‍🍳 Chef'}</span>
                    </div>
                  </div>
                `).join('')}
              </div>

              <div class="squad-controls">
                ${settings.mode === 'versus' && myMember?.role === 'chef' ? `
                  <button class="btn-chip" data-action="switch-team">🔄 Switch Team (${myMember.team === 'red' ? 'Team Chili' : 'Team Berry'})</button>
                ` : ''}
                <button class="btn-chip" data-action="toggle-role">
                  ${myMember?.role === 'spectator' ? '👨‍🍳 Join Kitchen' : '👀 Spectate & Cheer'}
                </button>
                ${!lobby.isDiscord ? `<button class="btn-chip danger" data-action="leave-room">Leave</button>` : ''}
              </div>
            `}
          </section>

          <!-- RIGHT COLUMN: MODE + 120-LEVEL 10-WORLD MAP SELECTOR + START -->
          <section class="panel-card kitchen-panel">
            <div class="panel-heading">
              <h2>Choose Mode &amp; Level <span class="lv-count-tag">${LEVELS.length} Maps • ${WORLDS.length} Worlds</span></h2>
              ${inRoom && !isHost ? `<span class="mini-tag">Host picks settings</span>` : ''}
            </div>

            <div class="mode-tabs">
              ${Object.values(GAME_MODES).map((gm) => `
                <button class="mode-card ${settings.mode === gm.id ? 'active' : ''}" data-mode="${gm.id}" title="${esc(gm.description)}" ${!isHost ? 'disabled' : ''}>
                  <span class="mode-badge">${esc(gm.badge)}</span>
                  <strong>${esc(gm.name)}</strong>
                </button>
              `).join('')}
            </div>

            <!-- TIER FILTER + QUICK SEARCH -->
            <div class="tier-filter-bar">
              <div class="tier-pills" role="tablist" aria-label="Campaign Tiers">
                <button class="tier-pill ${this.tierFilter === 'all' ? 'active' : ''}" data-tier="all">All (${LEVELS.length})</button>
                ${Object.values(LEVEL_TIERS).map((t) => `
                  <button class="tier-pill ${this.tierFilter === t.id ? 'active' : ''}" data-tier="${t.id}" style="--t-accent:${t.accent}">
                    ${esc(t.badge)} <small>${esc(t.range)}</small>
                  </button>
                `).join('')}
              </div>
              <input id="level-search-input" class="lv-search-input" type="search" maxlength="28" placeholder="🔍 Level # or name…" value="${esc(this.levelSearch)}" />
            </div>

            <!-- 10 WORLD FILTER TABS -->
            <div class="world-tabs" role="tablist" aria-label="Cuisine Worlds">
              <button class="world-tab ${this.worldFilter === 'all' ? 'active' : ''}" data-world="all">
                <span>All (${LEVELS.length})</span>
              </button>
              ${WORLDS.map((w) => {
                const worldLevels = getLevelsByWorld(w.id);
                const wStars = worldLevels.reduce((sum, l) => sum + (levelProgress[l.id]?.stars || 0), 0);
                const maxWStars = worldLevels.length * 3;
                return `
                  <button class="world-tab ${this.worldFilter === w.id ? 'active' : ''}" data-world="${w.id}" style="--w-accent:${w.accent}">
                    <span class="world-tab-ic">${getFoodIconSvg(w.icon)}</span>
                    <span>${esc(w.shortName)}</span>
                    <span class="world-tab-st">${wStars}/${maxWStars}★</span>
                  </button>
                `;
              }).join('')}
            </div>

            <!-- 120-LEVEL SCROLLABLE GRID -->
            <div class="level-grid">
              ${visibleLevels.length === 0 ? `<div class="lv-empty-msg">No levels match "${esc(this.levelSearch)}" — try clearing filters!</div>` : visibleLevels.map((lv) => {
                const rest = RESTAURANTS[lv.restaurantId];
                const prog = levelProgress[lv.id] || { stars: 0, bestScore: 0 };
                const isSelected = activeLevel?.id === lv.id;
                const mod = lv.modifier && lv.modifier !== 'standard' ? getLevelModifier(lv.modifier) : null;
                const tierDef = LEVEL_TIERS[lv.tier] || LEVEL_TIERS.tour;
                return `
                  <button class="level-card ${isSelected ? 'active' : ''}" data-level="${lv.id}" style="--lv-accent:${rest?.accent || '#e6493a'}" ${!isHost ? 'disabled' : ''}>
                    <div class="lv-top">
                      <span class="lv-num">LV ${lv.number}</span>
                      ${lv.tier !== 'tour' ? `<span class="lv-tier-chip" style="background:${tierDef.accent}">${tierDef.badge}</span>` : ''}
                      <span class="lv-map-tag">${esc(lv.mapTag)}</span>
                      <span class="lv-stars ${prog.stars > 0 ? 'earned' : ''}">${'★'.repeat(prog.stars)}${'☆'.repeat(3 - prog.stars)}</span>
                    </div>
                    <div class="lv-name">${esc(lv.name)}</div>
                    <div class="lv-foot">
                      <span class="lv-world-lbl">
                        ${esc(rest?.name || lv.restaurantId)}
                        ${mod ? `<em class="lv-mod-chip" style="color:${mod.color}">${esc(mod.badge)}</em>` : ''}
                      </span>
                      <div class="lv-dishes">
                        ${lv.menuItems.slice(0, 3).map((itemId) => `<span class="mini-dish sm" title="${esc(ITEMS[itemId]?.name)}">${getFoodIconSvg(itemId)}</span>`).join('')}
                      </div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>

            <!-- ACTIVE LEVEL BRIEFING STRIP -->
            ${activeLevel ? `
              <div class="level-brief">
                <div class="lb-brief-main">
                  <span class="brief-lv-pill">LV ${activeLevel.number}</span>
                  <strong>${esc(activeLevel.name)}</strong>
                  ${activeMod && activeMod.id !== 'standard' ? `<span class="brief-mod-pill" style="background:${activeMod.color}">${esc(activeMod.badge)}</span>` : ''}
                  <span class="brief-sep">—</span>
                  <span class="brief-desc">${esc(activeLevel.description)}</span>
                </div>
                <div class="brief-goals">
                  <span>★ $${activeLevel.starThresholds[0]}</span>
                  <span>★★ $${activeLevel.starThresholds[1]}</span>
                  <span>★★★ $${activeLevel.starThresholds[2]}</span>
                </div>
              </div>
            ` : ''}

            <div class="options-bar">
              ${settings.mode !== 'endless' ? `
                <div class="opt-group">
                  <span class="opt-label">Shift Time</span>
                  <div class="seg-btns">
                    ${[90, 150, 180].map((sec) => `
                      <button class="seg-btn ${settings.duration === sec ? 'active' : ''}" data-duration="${sec}" ${!isHost ? 'disabled' : ''}>${sec === 90 ? '1:30' : sec === 150 ? '2:30' : '3:00'}</button>
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              ${settings.mode !== 'versus' ? `
                <label class="toggle-pill ${!isHost ? 'disabled' : ''}">
                  <input type="checkbox" id="ai-helper-toggle" ${settings.aiHelper ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                  <span>🤖 AI Sous-Chef Helper</span>
                </label>
              ` : `
                <label class="toggle-pill ${!isHost ? 'disabled' : ''}">
                  <input type="checkbox" id="powerups-toggle" ${settings.enablePowerups ? 'checked' : ''} ${!isHost ? 'disabled' : ''} />
                  <span>⚡ Showdown Power-Ups</span>
                </label>
              `}
            </div>

            <div class="launch-row">
              ${isHost ? `
                <button class="btn-primary-launch" data-action="start-game" ${discord.isDiscord && !inRoom ? 'disabled' : ''}>
                  🔥 ${discord.isDiscord && !inRoom ? 'Waiting for kitchen' : inRoom ? `START LV ${activeLevel?.number || 1}: ${esc((activeLevel?.name || 'SHOWDOWN').toUpperCase())}!` : `PLAY LV ${activeLevel?.number || 1}: ${esc((activeLevel?.name || 'SHIFT').toUpperCase())}!`}
                </button>
              ` : `
                <div class="waiting-banner">⏳ Waiting for <strong>${esc(lobby.members.find((m) => m.id === lobby.hostId)?.name || 'Host')}</strong> to open LV ${activeLevel?.number || 1}…</div>
              `}
            </div>

            <div class="controls-strip">
              <span><strong>Tap Stations &amp; Floor</strong> Queue 4 Actions</span>
              <span>•</span>
              <span><strong>Auto-Combine</strong> on Pickup</span>
              <span>•</span>
              <span><strong>Auto-Prep Boards</strong> (2x Chop!)</span>
              <span>•</span>
              <span><strong>5x Streak</strong> Showtime Fever ⚡</span>
            </div>
          </section>
        </main>
      </div>
    `;

    this._bindEvents(ctx, isHost);
  }

  _bindEvents(ctx, isHost) {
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
        const caret = e.target.selectionStart;
        if (this.lastCtx) {
          this.render(this.lastCtx);
          const next = this.root.querySelector('#level-search-input');
          if (next) {
            next.focus();
            if (typeof caret === 'number') next.setSelectionRange(caret, caret);
          }
        }
      });
    }

    this.root.querySelectorAll('[data-species]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ species: btn.dataset.species }));
    });
    this.root.querySelectorAll('[data-hat]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onUpdateProfile?.({ hat: btn.dataset.hat }));
    });

    this.root.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tierFilter = btn.dataset.tier;
        if (this.lastCtx) this.render(this.lastCtx);
      });
    });

    this.root.querySelectorAll('[data-world]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.worldFilter = btn.dataset.world;
        if (this.lastCtx) this.render(this.lastCtx);
      });
    });

    if (isHost) {
      this.root.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => this.h.onUpdateSettings?.({ mode: btn.dataset.mode }));
      });
      this.root.querySelectorAll('[data-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lv = getLevelById(btn.dataset.level);
          if (lv) {
            this.h.onUpdateSettings?.({ levelId: lv.id, restaurantId: lv.restaurantId });
          }
        });
      });
      this.root.querySelectorAll('[data-duration]').forEach((btn) => {
        btn.addEventListener('click', () => this.h.onUpdateSettings?.({ duration: Number(btn.dataset.duration) }));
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
        if (act === 'create-room') this.h.onCreateRoom?.();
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
        else if (act === 'open-recipes') this.openRecipesModal(ctx.lobby?.settings?.restaurantId || ctx.localSettings.restaurantId);
        else if (act === 'open-leaderboard') this.openLeaderboardModal();
        else if (act === 'open-discord-guide') this.openDiscordGuideModal();
      });
    });
  }

  openRecipesModal(defaultRest = 'burger_diner') {
    this.activeModal = 'recipes';
    this.recipeTab = RESTAURANTS[defaultRest] ? defaultRest : 'burger_diner';
    this._renderRecipesModal();
  }

  _renderRecipesModal() {
    const rest = RESTAURANTS[this.recipeTab];
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>📖 Chef's Recipe Book (${RESTAURANT_LIST.length} Culinary Worlds)</h2>
            <button class="btn-icon" data-close="1">✕</button>
          </div>
          <div class="modal-tabs">
            ${RESTAURANT_LIST.map((r) => `
              <button class="seg-btn ${this.recipeTab === r.id ? 'active' : ''}" data-rtab="${r.id}">${esc(r.name)}</button>
            `).join('')}
          </div>
          <div class="recipe-cards">
            ${rest.menu.map((m) => `
              <div class="recipe-item">
                <div class="recipe-dish-icon">${getFoodIconSvg(m.item)}</div>
                <div class="recipe-info">
                  <div class="recipe-name">${esc(ITEMS[m.item]?.name)} <span class="recipe-pts">+$${ITEMS[m.item]?.points}</span></div>
                  <div class="recipe-steps">${esc(m.steps)}</div>
                  <div class="recipe-ing-row">
                    ${m.recipe.map((ing) => `<span class="ing-pill">${getFoodIconSvg(ing)} ${esc(ITEMS[ing]?.short)}</span>`).join('<span class="plus-sign">+</span>')}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="tips-box">
            <strong>Discord Chef Showdown Flow:</strong>
            • <strong>Instant Auto-Combine:</strong> Tap compatible ingredients in sequence (e.g. Bun → Cooked Patty → Cheese) — they combine automatically in your hands!<br/>
            • <strong>Auto-Prep Chopping:</strong> Drop veggies/fish on a Chopping Board and sprint away to multitask — boards keep chopping automatically, or stay at the board for <strong>⚡ 2x CHOP speed</strong>!<br/>
            • <strong>Double-Serve &amp; Showtime Fever:</strong> Deliver 2 dishes in one counter stop for <strong>+$35 Double Serve</strong>, and chain 5 happy orders for <strong>⚡ SHOWTIME FEVER</strong> (+22% speed &amp; bonus cash)!<br/>
            • <strong>3 Patience Strikes:</strong> In Chef Showdown Classic, don't let 3 customers walk out angry — and grab the red <strong>Fire Extinguisher</strong> if an appliance catches fire!
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) this.closeModal();
      });
    });
    this.modalRoot.querySelectorAll('[data-rtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.recipeTab = btn.dataset.rtab;
        this._renderRecipesModal();
      });
    });
  }

  async openLeaderboardModal() {
    this.activeModal = 'leaderboard';
    this.lbData = await this.h.onFetchLeaderboard?.({
      restaurantId: this.lbFilter.restaurantId,
      solo: this.lbFilter.tab === 'solo',
    }) || { entries: [], topServers: [] };
    this._renderLeaderboardModal();
  }

  _renderLeaderboardModal() {
    const { entries = [], topServers = [] } = this.lbData;
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>🏆 Chef Showdown Leaderboards</h2>
            <button class="btn-icon" data-close="1">✕</button>
          </div>
          <div class="modal-tabs">
            <button class="seg-btn ${this.lbFilter.tab === 'chefs' ? 'active' : ''}" data-lbtab="chefs">All Runs</button>
            <button class="seg-btn ${this.lbFilter.tab === 'solo' ? 'active' : ''}" data-lbtab="solo">Solo Masters</button>
            <button class="seg-btn ${this.lbFilter.tab === 'servers' ? 'active' : ''}" data-lbtab="servers">🏆 Top Servers</button>
          </div>
          ${this.lbFilter.tab !== 'servers' ? `
            <div class="modal-subtabs">
              <button class="mini-pill ${this.lbFilter.restaurantId === 'all' ? 'active' : ''}" data-lbrest="all">All Kitchens</button>
              ${RESTAURANT_LIST.map((r) => `
                <button class="mini-pill ${this.lbFilter.restaurantId === r.id ? 'active' : ''}" data-lbrest="${r.id}">${esc(r.name)}</button>
              `).join('')}
            </div>
            <div class="lb-table-wrap">
              <table class="lb-table">
                <thead><tr><th>#</th><th>Chefs</th><th>Kitchen</th><th>Cash</th><th>Streak</th></tr></thead>
                <tbody>
                  ${entries.length === 0 ? `<tr><td colspan="5" class="lb-empty">No scores yet — open the kitchen and claim #1!</td></tr>` : entries.map((e, i) => `
                    <tr>
                      <td class="lb-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                      <td><strong>${esc(e.players.join(', '))}</strong><div class="lb-guild">${esc(e.guildName)}</div></td>
                      <td>${esc(RESTAURANTS[e.restaurantId]?.name || e.restaurantId)}${e.levelNumber ? ` <span class="lb-lv-badge">LV ${e.levelNumber}</span>` : ''}</td>
                      <td class="lb-score">$${e.score.toLocaleString()}</td>
                      <td>${e.maxStreak}x</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="lb-table-wrap">
              <table class="lb-table">
                <thead><tr><th>#</th><th>Server / Crew</th><th>Best Cash</th><th>Dishes Served</th></tr></thead>
                <tbody>
                  ${topServers.map((s, i) => `
                    <tr>
                      <td class="lb-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                      <td><strong>${esc(s.guildName)}</strong></td>
                      <td class="lb-score">$${s.bestScore.toLocaleString()}</td>
                      <td>${s.totalDishes}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;

    this.modalRoot.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) this.closeModal();
      });
    });
    this.modalRoot.querySelectorAll('[data-lbtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbFilter.tab = btn.dataset.lbtab;
        this.openLeaderboardModal();
      });
    });
    this.modalRoot.querySelectorAll('[data-lbrest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbFilter.restaurantId = btn.dataset.lbrest;
        this.openLeaderboardModal();
      });
    });
  }

  openDiscordGuideModal() {
    this.activeModal = 'discord_guide';
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal-card wide">
          <div class="modal-head">
            <h2>🎮 Launch Inside Discord Activities</h2>
            <button class="btn-icon" data-close="1">✕</button>
          </div>
          <div class="guide-steps">
            <div class="guide-step"><span>1</span><div><strong>Create a Discord App</strong> — Go to <code>discord.com/developers/applications</code>, click <em>New Application</em>, and enable <strong>Activities</strong> in the sidebar.</div></div>
            <div class="guide-step"><span>2</span><div><strong>Add Credentials to <code>.env</code></strong> — Set <code>VITE_DISCORD_CLIENT_ID</code> and <code>DISCORD_CLIENT_SECRET</code>, then run <code>npm run build &amp;&amp; npm start</code> (or deploy the included <code>Dockerfile</code>).</div></div>
            <div class="guide-step"><span>3</span><div><strong>Set URL Mapping</strong> — In Discord Developer Portal → <em>Activities → URL Mappings</em>, map prefix <code>/</code> to your HTTPS host (e.g. Cloudflare Tunnel, Railway, Render, or Fly.io). Our server automatically supports both <code>/api/*</code> + <code>/.proxy/api/*</code> and <code>/ws</code> + <code>/.proxy/ws</code>!</div></div>
            <div class="guide-step"><span>4</span><div><strong>Jump into Voice Chat &amp; Cook!</strong> — Click the Rocket icon in any Discord Voice Channel, launch your app, and ask friends in the call to select <em>Join Activity</em>. Start once everyone appears in the roster.</div></div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) this.closeModal();
      });
    });
  }
}
