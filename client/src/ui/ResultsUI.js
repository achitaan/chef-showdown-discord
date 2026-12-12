import '@fontsource/lilita-one';
import '@fontsource/bungee';
import '../styles/arcade-screens.css';
import { APRON_COLORS, CHEF_SPECIES } from '@shared/constants.js';
import { RESTAURANTS } from '@shared/recipes.js';
import { getNextLevel } from '@shared/levels.js';
import { getFoodIconSvg } from '../foodIcons.js';
import { LobbyStage3D } from './LobbyStage3D.js';
import {
  isShowdownMode,
  getShowdownStage,
  resolveServerPass,
  resolvePlayerProgress,
  getNextTrackReward,
  getNextMilestoneProgress,
  matchXp,
  computeNewlyUnlocked,
  describeReward,
  serverPass,
  TOTAL_PASS_REWARDS,
} from './showdownData.js';

const INK = '#32101b';
const GOLD = '#ffd15a';
const FOOD_ICONS = ['classic_burger', 'crispy_fries', 'salmon_nigiri', 'berry_waffle', 'supreme_taco', 'pepperoni_pizza', 'party_sprinkle_donut', 'boba_tea'];

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function cash(score) {
  return `$${Math.max(0, Number(score) || 0).toLocaleString()}`;
}
function matchSummary(state, showdown, playerXp, guildXp, unlocked) {
  const teams = state.isVersus || state.hasTeams;
  const winning = state.winner === 'red' ? 'Chili wins!' : state.winner === 'blue' ? 'Berry wins!' : 'Kitchen tie!';
  const stars = Math.max(0, Math.min(3, Number(state.starsEarned) || 0));
  return `
    <h1>${teams ? winning : cash(state.teams?.coop?.score)}</h1>
    <div class="res-final-score">
      ${teams ? `<span>Chili ${cash(state.teams?.red?.score)}</span><span>Berry ${cash(state.teams?.blue?.score)}</span>`
        : `<span>Round ${esc(state.round || state.wave || 1)}</span>`}
      ${!teams && !showdown ? `<span class="res-earned-stars" aria-label="${stars} stars earned">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></span>` : ''}
    </div>
    ${showdown && (playerXp > 0 || guildXp > 0) ? `<div class="res-xp-pill">
      ${playerXp > 0 ? `<span>+${playerXp.toLocaleString()} Player XP</span>` : ''}
      ${guildXp > 0 ? `<span>+${guildXp.toLocaleString()} Server XP</span>` : ''}
    </div>` : ''}
    ${unlocked.length ? `<div class="res-new-unlock">Unlocked: ${esc(unlocked.map(r => r.shortName).join(' + '))}</div>` : ''}`;
}
// Sunday 00:00 UTC reset, matching server/leaderboard.js weeklyStart().
function weekStart(now = new Date()) {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return midnight - now.getUTCDay() * 86400000;
}
function countdown() {
  const minutes = Math.max(0, Math.ceil((weekStart() + 7 * 86400000 - Date.now()) / 60000));
  return `${Math.floor(minutes / 1440)}d ${Math.floor(minutes / 60) % 24}h ${minutes % 60}m`;
}

const CASH_ICON = `<svg viewBox="0 0 32 22" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="19" rx="3" fill="#51cb72" stroke="${INK}" stroke-width="2"/><rect x="5" y="5" width="22" height="12" rx="2" fill="none" stroke="#e2ffd8"/><circle cx="16" cy="11" r="5" fill="#1ca758"/><path d="M18 8.5q-4-2-4 1c0 2 4 1 4 3q0 3-4 1M16 6.5v9" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="1.5"/></svg>`;
const STAR_ICON = `<svg viewBox="0 0 52 52" aria-hidden="true"><path d="m26 3 7 14 16 2-11 11 3 15-15-7-15 7 3-15L3 19l16-2z" fill="${GOLD}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="m24 10-5 10-7 1" fill="none" stroke="#fff3cf" stroke-width="2.2" stroke-linecap="round"/><circle cx="21" cy="25" r="2" fill="${INK}"/><circle cx="31" cy="25" r="2" fill="${INK}"/><path d="M22 30q4 5 8 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const MEDAL_ICON = `<svg viewBox="0 0 36 48" aria-hidden="true"><path d="M8 1h20l-4 20H12z" fill="#ff6e93" stroke="${INK}" stroke-width="2.8"/><circle cx="18" cy="30" r="15" fill="${GOLD}" stroke="${INK}" stroke-width="3"/><circle cx="18" cy="30" r="10" fill="#f4b942" stroke="#fff3cf" stroke-width="2"/><path d="m18 23 2.2 4.4 5 .7-3.6 3.5.8 5-4.4-2.4-4.4 2.4.8-5-3.6-3.5 5-.7z" fill="#fff3cf"/></svg>`;
const TOQUE_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M11 32v-7C2 22 4 9 13 9c3-9 18-9 21 0 10 0 12 13 3 16v7z" fill="#fff8df" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><rect x="11" y="31" width="26" height="10" rx="2" fill="#efe0b7" stroke="${INK}" stroke-width="2.6"/><path d="M17 29v-9m7 9V17m7 12v-9" stroke="#dbcbaa" stroke-width="2.1" stroke-linecap="round"/></svg>`;
const BURGER_ICON = `<svg viewBox="0 0 64 66" aria-hidden="true"><path d="M16 30C7 18 23 14 22 4c5 1 9 7 8 12 5-4 6-9 9-14 1 8 14 16 11 27z" fill="#ff7735" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M21 28c-2-6 8-9 8-15 3 5 1 9 4 10 3-4 4-8 7-10 5 5 6 11 3 16z" fill="#ffdf55"/><path d="M7 40C7 26 17 20 32 20s25 6 25 20z" fill="#f6a93b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="m18 27 3 1m11-3h3m10 4 3-1" stroke="#fff3cf" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="33" r="2.4" fill="${INK}"/><circle cx="40" cy="33" r="2.4" fill="${INK}"/><path d="M27 35q5 5 10 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M6 43q4-4 9 0t9 0 9 0 9 0 9 0 7 0v3H6z" fill="#75ce4d" stroke="${INK}" stroke-width="2.5"/><rect x="7" y="46" width="50" height="8" rx="4" fill="#83502d" stroke="${INK}" stroke-width="3"/><path d="M9 54h46v3q0 7-9 7H18q-9 0-9-7z" fill="#f6a93b" stroke="${INK}" stroke-width="3.5"/></svg>`;
const INVITE_ICON = `<svg viewBox="0 0 112 232" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M48 36c-9-3-11-15-2-19 4-9 16-12 24-6 9-4 20 3 20 13 0 8-7 13-14 15l-2 9c10 7 14 18 13 30-1 9-5 17-10 22 9 7 14 19 16 34l3 27c1 6-3 10-8 10l-7-3-3 30 6 10c2 4 0 8-6 8H63c-5 0-7-3-6-7l2-10-4-23-7 23 2 10c1 4-2 7-7 7H29c-6 0-8-4-6-8l7-10 2-30-7 3c-5 0-8-4-7-10 2-15 5-32 10-45 4-11 9-19 16-24-7-6-11-15-11-26 0-11 6-21 15-26z" fill="rgba(36, 7, 18, 0.50)" stroke="rgba(255, 245, 248, 0.82)" stroke-width="1.4" stroke-linejoin="round"/><path d="M56 112v20M46 122h20" fill="none" stroke="var(--res-white)" stroke-width="4.4" stroke-linecap="round"/></svg>`;
const EMBERS_HTML = `<div class="res-embers" aria-hidden="true">${[
  [36, 61, 6, 0.72, 0.0],
  [41, 71, 4, 0.58, 1.4],
  [45, 54, 5, 0.45, 2.7],
  [54, 66, 7, 0.65, 0.8],
  [60, 58, 4, 0.52, 3.1],
  [64, 75, 6, 0.68, 1.9],
  [73, 62, 5, 0.50, 2.3],
  [78, 79, 8, 0.62, 0.5],
  [84, 67, 4, 0.48, 3.6],
  [90, 56, 5, 0.42, 1.1],
].map(([x, y, sz, op, d]) => `<i style="--ex:${x}%;--ey:${y}%;--es:${sz}px;--eo:${op};--ed:${d}s"></i>`).join('')}</div>`;
function speaker(on) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M4 9h4l5-4v14l-5-4H4z"/><path d="${on ? 'M16 9q4 3 0 6m3-9q6 6 0 12' : 'm16 9 5 6m0-6-5 6'}" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>`;
}

function avatar(chef) {
  const sp = CHEF_SPECIES.find((s) => s.id === chef?.species) || CHEF_SPECIES[0];
  const ears = ['fox', 'cat'].includes(sp.id)
    ? `<path d="M8 18 11 4l10 11m0 0L30 4l3 14" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="2"/>`
    : `<circle cx="10" cy="12" r="6" fill="${sp.accent}"/><circle cx="30" cy="12" r="6" fill="${sp.accent}"/>`;
  return `<span class="res-avatar">
    <svg viewBox="0 0 40 40" aria-hidden="true">${ears}<circle cx="20" cy="22" r="14" fill="${sp.primary}" stroke="${sp.accent}" stroke-width="1.5"/><ellipse cx="20" cy="27" rx="8" ry="6" fill="${sp.secondary}"/><circle cx="14" cy="20" r="2.3" fill="${sp.accent}"/><circle cx="26" cy="20" r="2.3" fill="${sp.accent}"/><ellipse cx="20" cy="24" rx="2.4" ry="1.8" fill="${sp.nose}"/></svg>
    ${chef?.avatarUrl ? `<img src="${esc(chef.avatarUrl)}" alt="" referrerpolicy="no-referrer"/>` : ''}
  </span>`;
}

// The endpoint returns recent top scores and all-time server aggregates. Derive
// the weekly board from dated scores; never label an all-time aggregate as weekly.
function makeBoard(data) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const servers = Array.isArray(data?.topServers) ? data.topServers : [];
  const hasDates = entries.some((e) => Number.isFinite(Number(e.createdAt)) && e.createdAt != null);
  const byGuild = new Map();
  for (const entry of entries) {
    if (hasDates && !(Number(entry.createdAt) >= weekStart())) continue;
    const name = entry.guildName || 'Kitchen Crew';
    if (!byGuild.has(name) || Number(entry.score) > byGuild.get(name).score) {
      byGuild.set(name, { name, guildId: entry.guildId, score: Number(entry.score) || 0,
        players: entry.teamSize || entry.players?.length || null, restaurantId: entry.restaurantId });
    }
  }
  if (!hasDates) {
    for (const server of servers) {
      const name = server.guildName || 'Kitchen Crew';
      const previous = byGuild.get(name);
      if (!previous || Number(server.bestScore) > previous.score) {
        byGuild.set(name, { name, score: Number(server.bestScore) || 0, players: previous?.players || null,
          restaurantId: previous?.restaurantId });
      }
    }
  }
  return { rows: [...byGuild.values()].sort((a, b) => b.score - a.score), allTime: !hasDates && byGuild.size > 0 };
}

function badge(entry, rank) {
  const food = RESTAURANTS[entry?.restaurantId]?.menu?.[0]?.item || FOOD_ICONS[(rank - 1) % FOOD_ICONS.length];
  return `<span class="res-guild-badge ${entry ? '' : 'empty'}">${entry ? getFoodIconSvg(food) : '<span>–</span>'}</span>`;
}

function teamSize(entry) {
  return entry?.players ? `${entry.players} ${entry.players === 1 ? 'Player' : 'Players'}` : '—';
}

function lineupSpecs(state, ctx) {
  const chefs = state.chefs || [];
  const me = chefs.find((c) => c.id === ctx.myPlayerId);
  const profile = ctx.profile || {};
  const self = me || (!chefs.length ? { ...profile, id: ctx.myPlayerId } : chefs[0]);
  // Keep the local chef in front and show up to 3 teammates further back.
  // In mirrored or shared-kitchen Versus, show only the local team.
  const teamsMode = state.isVersus || state.hasTeams;
  return [self, ...chefs.filter((c) => c.id !== self?.id && (!teamsMode || c.team === self?.team))]
    .filter(Boolean).slice(0, 4).map((chef, i) => ({
      ...chef, name: chef.name || profile.name || 'Chef',
      species: chef.species || profile.species || 'raccoon', hat: chef.hat || 'toque',
      apronColor: chef.apronColor || APRON_COLORS[i % APRON_COLORS.length], restaurantId: state.restaurantId,
    }));
}

export class ResultsUI {
  constructor(rootEl, handlers = {}) {
    this.root = rootEl;
    this.h = handlers;
    this.visible = false;
    this.view = 'board';
    this.stage3D = null;
    this.requestId = 0;
    this.timer = null;
    this.data = null;
    this.state = null;
    this.ctx = {};
    this.root.addEventListener('click', (event) => {
      const btn = event.target.closest?.('[data-res]');
      if (this.visible && btn) this._action(btn.dataset.res);
    });
    this.root.addEventListener('error', (event) => {
      if (event.target.matches?.('.res-avatar > img')) event.target.hidden = true;
    }, true);
  }

  hide() {
    this.stage3D?.pause();
    this.visible = false;
    this.requestId++;
    clearInterval(this.timer);
    this.timer = null;
    this.root.style.display = 'none';
    this.root.innerHTML = '';
    this.view = 'board';
    this.state = null;
    this.data = null;
  }

  show(state, isHost, ctx = {}) {
    if (!state) return;
    const newRun = !this.visible || this.state !== state;
    if (newRun) {
      this.view = 'board';
      this.data = null;
    }
    this.visible = true;
    this.state = state;
    this.ctx = ctx;
    this.isHost = isHost;
    const showdown = isShowdownMode(state.mode);
    this.nextLevel = !showdown && state.mode !== 'endless' && state.levelId ? getNextLevel(state.levelId) : null;
    const chefs = lineupSpecs(state, ctx);
    const profile = { ...chefs[0], ...ctx.profile, avatarUrl: ctx.profile?.avatarUrl || chefs[0]?.avatarUrl };

    // Resolve player level/XP & Server Pass from live lobby/context
    const myChef = (state.chefs || []).find((c) => c.id === ctx.myPlayerId) || chefs[0] || null;
    const earnedPlayerXp = showdown
      ? (Number.isFinite(Number(ctx.xpEarned)) ? Number(ctx.xpEarned) : (myChef ? matchXp(state, myChef) : 0))
      : 0;
    const earnedGuildXp = showdown
      ? (Number.isFinite(Number(ctx.guildXpEarned))
        ? Number(ctx.guildXpEarned)
        : (state.chefs || []).reduce((sum, c) => sum + matchXp(state, c), 0))
      : 0;

    let pass = resolveServerPass(ctx);
    const player = resolvePlayerProgress(ctx);

    // If the server hasn't rebroadcast lobby_state yet right after finishing, reflect the match XP cleanly
    if (showdown && earnedGuildXp > 0 && ctx.preMatchServerXp != null && pass.xp === ctx.preMatchServerXp) {
      pass = serverPass(pass.xp + earnedGuildXp);
    }

    const rawUnlocked = Array.isArray(ctx.newlyUnlocked)
      ? ctx.newlyUnlocked.map((u) => (typeof u === 'string' ? describeReward(u) : u))
      : (showdown && ctx.preMatchServerXp != null ? computeNewlyUnlocked(ctx.preMatchServerXp, pass.xp) : []);
    this.earnedPlayerXp = earnedPlayerXp;
    this.newlyUnlocked = rawUnlocked;

    const nextFree = getNextTrackReward(pass.xp, 'free');
    const nextGold = getNextTrackReward(pass.xp, 'gold');
    const prog = getNextMilestoneProgress(pass);
    const unlockedCount = pass.track.free.length + pass.track.gold.length;
    const stageInfo = state.stageId ? getShowdownStage(state.stageId) : null;

    this.root.style.display = 'flex';
    this.root.innerHTML = `
      <section class="res-arcade" aria-label="Game results">
        ${EMBERS_HTML}
        <div class="res-shell">
          <header class="res-arcade-top">
            <div class="res-player-badge" title="${esc(`${profile.name || 'Chef'} · Level ${player.level} (${player.xp} XP)`)}">${avatar(profile)}<span class="res-level-pill"><i>Level</i><b>${player.level}</b></span></div>
            <div class="res-wordmark" aria-label="Chef Showdown">
              <span class="res-logo-chef">chef<span class="res-logo-mascot">${BURGER_ICON}</span></span>
              <span class="res-logo-showdown">SHOWDOWN</span>
            </div>
          </header>
          <main class="res-recap">
            <section class="res-ticket" aria-label="Match result">
              ${matchSummary(state, showdown, earnedPlayerXp, earnedGuildXp, rawUnlocked)}
              <footer class="res-board-actions">
                <button class="res-pill back" data-res="lobby">Lobby</button>
                ${isHost ? `<button class="res-pill" data-res="play-again">Play again</button>${this.nextLevel ? `<button class="res-pill next" data-res="next-level" title="${esc(this.nextLevel.name)}">Next level</button>` : ''}` : '<span class="res-host-wait">Waiting for host…</span>'}
              </footer>
            </section>
            <section class="res-weekly">
              <div class="res-panel-heading"><span class="res-star-emblem">${STAR_ICON}</span><h2>WEEKLY LEADERBOARD</h2></div>
              <time class="res-week-clock" title="Resets every Sunday at midnight UTC${stageInfo ? ` · ${esc(stageInfo.name)}` : ''}">${countdown()}</time>
              <div class="res-board-view"></div>
              ${state.mvpAwards?.length ? '<button class="res-view-toggle" data-res="toggle-awards"></button>' : ''}
            </section>
          </main>
          <aside class="res-unlocks" aria-label="Server unlocks">
            <div class="res-panel-heading">
              <span class="res-unlocks-emblem">${TOQUE_ICON}</span>
              <h2>SERVER UNLOCKS</h2>
            </div>
            <div class="res-unlocks-body">
              <div class="res-unlock-tiles">
                <div class="res-unlock-tile free" title="${esc(nextFree ? `Free at ${nextFree.xp.toLocaleString()} XP: ${nextFree.name}` : 'All Free rewards unlocked!')}">
                  <div class="res-unlock-art">${nextFree ? nextFree.iconSvg : getFoodIconSvg('classic_burger')}</div>
                  <span class="res-unlock-name">${esc(nextFree ? nextFree.shortName : 'All Free Done')}</span>
                  <span class="res-unlock-tag">FREE</span>
                </div>
                <div class="res-unlock-tile gold" title="${esc(nextGold ? `Gold (earned at ${nextGold.xp.toLocaleString()} XP): ${nextGold.name}` : 'All Gold rewards unlocked!')}">
                  <div class="res-unlock-art">${nextGold ? nextGold.iconSvg : STAR_ICON}</div>
                  <span class="res-unlock-name">${esc(nextGold ? nextGold.shortName : 'All Gold Done')}</span>
                  <span class="res-unlock-tag">GOLD</span>
                </div>
              </div>
              <div class="res-unlock-bottom">
                <div class="res-unlock-progress" role="progressbar" title="${pass.xp.toLocaleString()} Server XP · ${unlockedCount}/${TOTAL_PASS_REWARDS} unlocked" aria-label="Server XP toward next unlock" aria-valuenow="${Math.round(prog.pct)}" aria-valuemax="100">
                  <i style="width:${prog.pct.toFixed(1)}%"></i>
                  <span>${pass.next ? `${pass.next.xpToGo.toLocaleString()} XP to go` : `All unlocked! (${pass.xp.toLocaleString()} XP)`}</span>
                </div>
                <div class="res-unlock-footer-row">
                  <span class="res-server-xp-chip" title="Total Server XP (${unlockedCount}/${TOTAL_PASS_REWARDS} unlocked)">${pass.xp.toLocaleString()} Server XP</span>
                  <button class="res-pill" data-res="view-unlocks">View unlocks</button>
                </div>
              </div>
            </div>
          </aside>
          <section class="res-lineup" data-count="${chefs.length}" aria-label="Your chef crew">
            <div class="res-chef-stage">
              <div class="res-model-host"></div>
              <div class="res-nameplates" data-count="${chefs.length}">
                ${chefs.map((chef, i) => `<span class="res-nameplate ${i === 0 ? 'hero-plate' : ''}" data-chef-idx="${i}" title="${esc(chef.name)}">${avatar(chef)}<span>${esc(chef.name)}</span></span>`).join('')}
              </div>
            </div>
            <button class="res-invite-silhouette" data-res="invite" aria-label="Invite a chef" title="Invite a chef">${INVITE_ICON}</button>
          </section>
          <div class="res-utility">
            <button class="res-pill" data-res="help">Help</button>
            <button class="res-pill speaker" data-res="sfx" aria-label="Sound effects" aria-pressed="${ctx.audio?.sfxEnabled !== false}">${speaker(ctx.audio?.sfxEnabled !== false)}</button>
          </div>
        </div>
      </section>`;
    this._renderBoard();
    const host = this.root.querySelector('.res-model-host');
    try {
      if (!this.stage3D) {
        this.stage3D = new LobbyStage3D();
        this.stage3D.onPilotsReady = () => {
          if (this.visible) this.stage3D.resize(true);
        };
      }
      this.stage3D.setChefs(chefs, {
        mode: 'results',
        onLayoutChange: (anchors) => this._positionNameplates(anchors),
      });
      this.stage3D.mount(host);
      this._positionNameplates(this.stage3D.getChefScreenAnchors());
    } catch {
      // A device without WebGL still has a playable result screen.
      host.innerHTML = `<div class="res-lineup-fallback">${chefs.map(avatar).join('')}</div>`;
    }
    if (!this.timer) this.timer = setInterval(() => {
      const clock = this.root.querySelector('.res-week-clock');
      if (clock) clock.textContent = countdown();
    }, 30000);
    if (newRun) this._fetchBoard();
  }

  _positionNameplates(anchors) {
    if (!anchors?.length) return;
    const plates = this.root.querySelectorAll('.res-nameplate[data-chef-idx]');
    plates.forEach((el) => {
      const idx = Number(el.dataset.chefIdx);
      const a = anchors[idx];
      if (!a) return;
      el.style.left = `${(a.x * 100).toFixed(2)}%`;
      el.style.top = `${Math.max(4, a.topY * 100 - 1.2).toFixed(2)}%`;
    });
  }

  async _fetchBoard() {
    const request = ++this.requestId;
    try {
      const stageId = this.state?.stageId || null;
      const mode = stageId
        ? (this.state.mode || 'all')
        : (this.state?.hasTeams || this.state?.isVersus ? (this.state.mode || 'all') : 'all');
      const params = stageId
        ? { stageId, restaurantId: 'all', mode }
        : { restaurantId: 'all', mode };
      const data = await Promise.resolve().then(() => this.h.onFetchLeaderboard?.(params));
      if (this.visible && request === this.requestId) {
        this.data = makeBoard(data);
        this._renderBoard();
      }
    } catch {
      if (this.visible && request === this.requestId) {
        this.data = makeBoard(null);
        this._renderBoard();
      }
    }
  }

  _renderBoard() {
    const host = this.root.querySelector('.res-board-view');
    if (!host || !this.state) return;
    const state = this.state;
    const rows = this.data?.rows || [];
    const guildName = this.ctx.lobby?.guildName || this.ctx.discord?.guildName || 'Solo Kitchen';
    const guildId = this.ctx.discord?.guildId;
    const own = (entry) => Boolean(entry && (entry.name === guildName || (guildId && guildId !== 'global' && entry.guildId === guildId)));
    const rank = rows.findIndex(own) + 1;
    const guildStatus = !this.data ? 'Loading this week’s scores…'
      : rank ? `Your guild is #${rank} ${this.data.allTime ? 'overall' : 'this week'}!`
        : this.data.allTime ? 'Your guild is not in the overall list yet' : 'Your guild is not in the list yet';
    const awards = state.mvpAwards || [];
    const toggle = this.root.querySelector('[data-res="toggle-awards"]');
    if (toggle) {
      toggle.textContent = this.view === 'awards' ? 'Show rankings' : 'Show awards';
      toggle.setAttribute('aria-pressed', String(this.view === 'awards'));
    }
    const podium = [3, 1, 2].map((n) => {
      const entry = rows[n - 1];
      return `<div class="res-podium-step rank-${n} ${own(entry) ? 'own' : ''}" title="${esc(entry?.name || 'No score yet')}">
        ${badge(entry, n)}<strong class="res-rank">#${n}</strong>
        <span class="res-podium-name">${esc(entry?.name || '—')}</span>
        <span class="res-cash">${CASH_ICON}${entry ? cash(entry.score) : '$—'}</span>
        <small>${teamSize(entry)}</small>
      </div>`;
    }).join('');
    const table = [4, 5, 6, 7, 8].map((n) => {
      const entry = rows[n - 1];
      return `<div class="res-guild-row ${own(entry) ? 'own' : ''}">
        <div class="res-guild-cell"><b>#${n}</b>${badge(entry, n)}<span title="${esc(entry?.name || '')}">${esc(entry?.name || '—')}</span></div>
        <span class="res-team-count">${teamSize(entry)}</span><strong>${entry ? cash(entry.score) : '$—'}</strong>
      </div>`;
    }).join('');
    host.innerHTML = `
      <div class="res-mini-podium" aria-label="Top three guilds">${podium}</div>
      <div class="res-guild-ribbon"><span>${MEDAL_ICON}</span><strong>${esc(guildStatus)}</strong></div>
      ${this.view === 'awards' && awards.length ? `<div class="res-awards-list">${awards.map((a) =>
        `<div class="res-award"><span>${esc(a.icon)}</span><div><b>${esc(a.title)}</b><small>${esc(a.chefName)} · ${esc(a.value)}</small></div></div>`
      ).join('')}</div>` : `<div class="res-guild-table"><div class="res-table-head"><span>GUILD</span><span>TEAM</span><span>SCORE</span></div>${table}</div>`}`;
  }

  _action(action) {
    if (action === 'next-level' && this.nextLevel && this.isHost) this.h.onNextLevel?.(this.nextLevel);
    else if (action === 'play-again' && this.isHost) this.h.onPlayAgain?.();
    else if (action === 'lobby') this.h.onBackToLobby?.();
    else if (action === 'view-unlocks') (this.h.onOpenUnlocks || this.h.onOpenLeaderboard)?.();
    else if (action === 'help') this.h.onOpenHelp?.(this.state?.restaurantId, this.state?.mode);
    else if (action === 'invite') this.h.onInviteCrew?.();
    else if (action === 'toggle-awards') {
      this.view = this.view === 'awards' ? 'board' : 'awards';
      this._renderBoard();
      this.root.querySelector('[data-res="toggle-awards"]')?.focus();
    } else if (action === 'sfx') {
      this.h.onToggleSfx?.();
      const on = this.ctx.audio?.sfxEnabled !== false;
      const btn = this.root.querySelector('[data-res="sfx"]');
      btn?.setAttribute('aria-pressed', String(on));
      if (btn) btn.innerHTML = speaker(on);
    }
  }
}
