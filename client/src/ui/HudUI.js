import { CALLOUTS, CHEER_EMOTES, UPGRADES, PVP_POWERUPS, getComboInfo } from '@shared/constants.js';
import { ITEMS, combineItems } from '@shared/recipes.js';
import { getFoodIconSvg, getItemShort } from '../foodIcons.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export class HudUI {
  constructor(hudRoot, worldOverlay, cheerLayer, handlers = {}) {
    this.root = hudRoot;
    this.worldOverlay = worldOverlay;
    this.cheerLayer = cheerLayer;
    this.h = handlers;
    this.visible = false;
    this.popups = []; // [{ id, text, sub, color, x, y, age, life }]
    this.nextPopupId = 1;
    this.lastRenderKey = '';
    this.hoverTooltip = null;
  }

  show() {
    this.visible = true;
    this.root.style.display = 'block';
    this.worldOverlay.style.display = 'block';
  }

  hide() {
    this.visible = false;
    this.root.style.display = 'none';
    this.worldOverlay.style.display = 'none';
    this.root.innerHTML = '';
    this.worldOverlay.innerHTML = '';
    this.popups = [];
    this.lastRenderKey = '';
  }

  setHoverTooltip(tooltip) {
    this.hoverTooltip = tooltip;
  }

  spawnFloatingPopup({ text, sub = '', color = '#ffd147', worldX, worldY }) {
    this.popups.push({
      id: this.nextPopupId++,
      text,
      sub,
      color,
      worldX,
      worldY,
      age: 0,
      life: 1.35,
    });
  }

  spawnCheerEmote(from, emote) {
    const el = document.createElement('div');
    el.className = 'cheer-float';
    el.style.left = `${12 + Math.random() * 76}%`;
    el.innerHTML = `<span class="cheer-em">${esc(emote)}</span><span class="cheer-who">${esc(from)}</span>`;
    this.cheerLayer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'order_completed') {
        const tipStr = ev.tip > 0 ? `+$${ev.tip} TIP • ` : '';
        const streakStr = ev.feverActive
          ? ' • ⚡ FEVER!'
          : ev.streak >= 3
            ? ` • ${ev.comboLabel}`
            : '';
        this.spawnFloatingPopup({
          text: `+$${ev.points}`,
          sub: `${tipStr}${ev.rating}${streakStr}`,
          color: ev.feverActive ? '#ffd147' : '#34c759',
          worldX: ev.x,
          worldY: ev.y,
        });
      } else if (ev.type === 'double_serve') {
        this.spawnFloatingPopup({
          text: `⚡ DOUBLE SERVE +$${ev.bonus}!`,
          sub: '2-HAND COMBO',
          color: '#ffd147',
          worldX: ev.x,
          worldY: ev.y + 0.3,
        });
      } else if (ev.type === 'showtime_fever') {
        this.spawnFloatingPopup({
          text: '⚡ SHOWTIME FEVER!',
          sub: '+22% SPEED • BONUS CASH!',
          color: '#ffbe0b',
          worldX: ev.team === 'blue' ? 17.5 : 5.5,
          worldY: 2.2,
        });
      } else if (ev.type === 'customer_left') {
        this.spawnFloatingPopup({
          text: '🤬 WALKED OUT!',
          sub: ev.heartsRemaining !== null ? '💔 -1 Strike' : '-$50',
          color: '#e6493a',
          worldX: ev.x,
          worldY: ev.y,
        });
      } else if (ev.type === 'food_burnt') {
        this.spawnFloatingPopup({ text: 'BURNT!', color: '#ff5722', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'kitchen_fire') {
        this.spawnFloatingPopup({ text: '🔥 FIRE!', sub: 'Grab Extinguisher!', color: '#ff3b30', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'fire_extinguished') {
        this.spawnFloatingPopup({ text: 'FIRE SAVED!', color: '#29b6f6', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'hint') {
        this.spawnFloatingPopup({ text: ev.text, color: '#ffb81c', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'powerup_used') {
        this.spawnFloatingPopup({
          text: `${ev.icon} ${ev.name}!`,
          color: ev.team === 'red' ? '#e6493a' : '#2d8cf0',
          worldX: ev.team === 'red' ? 5.5 : 17.5,
          worldY: 2.5,
        });
      }
    }
  }

  _customerMood(ratio) {
    if (ratio >= 0.65) return '😊';
    if (ratio >= 0.35) return '🙂';
    if (ratio >= 0.16) return '😠';
    return '🤬';
  }

  renderHud(state, myPlayerId, audio) {
    if (!this.visible || !state) return;

    const me = state.chefs.find((c) => c.id === myPlayerId) || null;
    const isSpectator = !me;
    const myTeamId = me ? me.team : (state.isVersus ? 'red' : 'coop');
    const myTeam = state.teams[myTeamId] || state.teams.coop;
    const combo = getComboInfo(myTeam?.streak || 0);
    const canCombine = Boolean(me && combineItems(me.hands[0], me.hands[1]));
    const feverActive = Boolean(myTeam?.feverActive);
    const feverAt = state.feverThreshold || 5;

    // Build top bar + tickets + bottom tray cleanly
    const tickets = (myTeam?.customers || []).slice().sort((a, b) => a.slotIndex - b.slotIndex);

    // Avoid needless DOM churn during static frames, while keeping timers/patience snappy
    const renderKey = JSON.stringify({
      p: state.phase,
      lv: state.levelId,
      t: Math.ceil(state.timeRemaining),
      cd: Math.ceil(state.countdownTimer),
      w: state.wave,
      r: state.rushHourActive,
      fv: feverActive,
      s: myTeam?.score,
      rs: state.teams.red?.score,
      bs: state.teams.blue?.score,
      c: myTeam?.coins,
      h: myTeam?.hearts,
      st: myTeam?.streak,
      pw: myTeam?.heldPowerup,
      pc: myTeam?.powerupCharge,
      h0: me?.hands?.[0],
      h1: me?.hands?.[1],
      qlen: me?.queue?.length || 0,
      sh: state.phase === 'shop' ? Math.ceil(state.shopTimer) : 0,
      sr: state.shopReady?.length || 0,
      tk: tickets.map((x) => `${x.id}:${Math.round(x.patience)}:${x.items.map((i) => (i.served ? 1 : 0)).join('')}`).join('|'),
      mu: audio.musicEnabled,
      sx: audio.sfxEnabled,
    });
    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;

    let versusBarHtml = '';
    if (state.isVersus) {
      const rScore = state.teams.red?.score || 0;
      const bScore = state.teams.blue?.score || 0;
      const total = Math.max(1, rScore + bScore);
      const rPct = rScore === bScore ? 50 : Math.max(12, Math.min(88, Math.round((rScore / total) * 100)));
      versusBarHtml = `
        <div class="pvp-bar">
          <div class="pvp-team red">🌶️ CHILI <strong>$${rScore.toLocaleString()}</strong></div>
          <div class="pvp-track">
            <div class="pvp-fill red" style="width:${rPct}%"></div>
            <div class="pvp-fill blue" style="width:${100 - rPct}%"></div>
          </div>
          <div class="pvp-team blue"><strong>$${bScore.toLocaleString()}</strong> BERRY 🫐</div>
        </div>
      `;
    }

    const levelBannerText = state.levelNumber ? `LV ${state.levelNumber} • ${state.levelName}` : '';
    const mod = state.levelModifier && state.levelModifier.id !== 'standard' ? state.levelModifier : null;

    const countdownHtml = state.phase === 'countdown' ? `
      <div class="countdown-overlay">
        <div class="countdown-badge">
          <div class="cd-label">${state.mode === 'endless' ? `WAVE ${state.wave}` : esc(levelBannerText || 'GET READY!')}</div>
          ${mod ? `<div class="cd-mod-badge" style="background:${mod.color}">${esc(mod.badge)} • ${esc(mod.desc)}</div>` : ''}
          <div class="cd-num">${state.countdownTimer > 1.6 ? '3' : state.countdownTimer > 0.8 ? '2' : state.countdownTimer > 0.15 ? '1' : 'COOK!'}</div>
        </div>
      </div>
    ` : '';

    const shopHtml = state.phase === 'shop' ? this._buildShopHtml(state, myTeam, myPlayerId) : '';

    const pwrDef = myTeam?.heldPowerup ? PVP_POWERUPS[myTeam.heldPowerup] : null;
    const showHearts = myTeam && myTeam.maxHearts !== null && myTeam.maxHearts !== undefined;

    this.root.innerHTML = `
      <div class="hud-top">
        <!-- ORDER TICKETS RAIL -->
        <div class="tickets-rail">
          ${tickets.map((cust) => {
            const ratio = Math.max(0, Math.min(1, cust.patience / Math.max(1, cust.maxPatience)));
            const barClass = ratio > 0.55 ? 'ok' : ratio > 0.28 ? 'warn' : 'crit';
            const mood = this._customerMood(ratio);
            return `
              <button class="order-ticket ${cust.vip ? 'vip' : ''} ${barClass === 'crit' ? 'shaking' : ''}" data-ticket-cust="${cust.id}" title="Tap to serve ${esc(cust.name)}">
                <div class="ticket-top">
                  <span class="ticket-name"><span class="ticket-mood">${mood}</span> ${cust.vip ? '👑 ' : ''}${esc(cust.name)}</span>
                  <span class="ticket-sec">${Math.ceil(cust.patience)}s</span>
                </div>
                <div class="ticket-items">
                  ${cust.items.map((it) => `
                    <div class="ticket-dish ${it.served ? 'served' : ''}" title="${esc(ITEMS[it.itemId]?.name)}">
                      ${getFoodIconSvg(it.itemId)}
                      <span class="ticket-dish-lbl">${esc(getItemShort(it.itemId))}</span>
                      ${it.served ? '<span class="served-check">✓</span>' : ''}
                    </div>
                  `).join('')}
                </div>
                <div class="patience-bar"><div class="patience-fill ${barClass}" style="width:${Math.round(ratio * 100)}%"></div></div>
              </button>
            `;
          }).join('')}
        </div>

        <!-- CENTER CLOCK + HEARTS + LEVEL + SHOWTIME FEVER -->
        <div class="hud-center-cluster">
          <div class="hud-clock-row">
            <div class="clock-pill ${state.rushHourActive ? 'rush' : ''} ${feverActive ? 'fever-glow' : ''}">
              ${state.mode === 'endless' ? `<span class="wave-tag">WAVE ${state.wave}</span>` : ''}
              <span class="clock-time">${formatClock(state.timeRemaining)}</span>
              ${state.rushHourActive ? `<span class="rush-tag">🔥 RUSH 2x</span>` : ''}
            </div>
            ${showHearts ? `
              <div class="hearts-pill" title="Customer patience strikes remaining">
                ${Array.from({ length: myTeam.maxHearts }).map((_, i) => `<span class="${i < myTeam.hearts ? 'heart-on' : 'heart-off'}">❤️</span>`).join('')}
                ${state.mode === 'endless' ? `<span class="coins-tag">💰 $${myTeam.coins}</span>` : ''}
              </div>
            ` : ''}
          </div>
          <div class="hud-meta-pills">
            ${levelBannerText ? `<div class="hud-level-pill">${esc(levelBannerText)}</div>` : ''}
            ${mod ? `<div class="hud-mod-pill" style="background:${mod.color}" title="${esc(mod.desc)}">${esc(mod.badge)}</div>` : ''}
          </div>
          ${feverActive ? `<div class="fever-banner-pill">⚡ SHOWTIME FEVER! • +22% SPEED &amp; BONUS CASH</div>` : ''}
          ${versusBarHtml}
        </div>

        <!-- TOP RIGHT CASH REGISTER + ACTIONS -->
        <div class="hud-right-cluster">
          ${!state.isVersus ? `
            <div class="score-pill ${feverActive ? 'fever' : ''}">
              <div class="score-val">$${(myTeam?.score || 0).toLocaleString()}</div>
              <div class="score-sub">
                ${feverActive
                  ? `<span class="combo-pill fever">⚡ FEVER ${combo.label} (${myTeam.streak}🔥)</span>`
                  : myTeam?.streak >= 2
                    ? `<span class="combo-pill">${combo.label} • ${myTeam.streak}/${feverAt}🔥</span>`
                    : '<span>CASH EARNED</span>'}
              </div>
            </div>
          ` : ''}
          <div class="hud-icon-row">
            <button class="btn-icon small" data-hud="recipes" title="Recipe Book (?)">📖</button>
            <button class="btn-icon small" data-hud="music" title="Music">${audio.musicEnabled ? '🎵' : '🔇'}</button>
            <button class="btn-icon small" data-hud="sfx" title="SFX">${audio.sfxEnabled ? '🔊' : '🔈'}</button>
            <button class="btn-icon small danger" data-hud="leave" title="Return to Lobby">✕</button>
          </div>
        </div>
      </div>

      <!-- BOTTOM CONTROLS TRAY -->
      <div class="hud-bottom">
        ${isSpectator ? `
          <div class="spectator-bar">
            <span class="spec-label">👀 SPECTATING — CHEER ON THE CHEFS!</span>
            <div class="cheer-btns">
              ${CHEER_EMOTES.map((em) => `<button class="cheer-btn" data-cheer="${em}">${em}</button>`).join('')}
            </div>
          </div>
        ` : `
          <div class="hands-dock">
            <div class="hand-slot ${me.hands[0] ? 'filled' : ''}">
              <span class="hand-tag">LEFT</span>
              ${me.hands[0] ? `${getFoodIconSvg(me.hands[0])}<span class="hand-item-name">${esc(getItemShort(me.hands[0]))}</span>` : `<span class="hand-empty">Empty</span>`}
            </div>
            <div class="hand-slot ${me.hands[1] ? 'filled' : ''}">
              <span class="hand-tag">RIGHT</span>
              ${me.hands[1] ? `${getFoodIconSvg(me.hands[1])}<span class="hand-item-name">${esc(getItemShort(me.hands[1]))}</span>` : `<span class="hand-empty">Empty</span>`}
            </div>
            <div class="hand-actions">
              ${canCombine ? `<button class="btn-combine pulse" data-hud="combine">✨ Combine [C]</button>` : ''}
              <button class="btn-mini-act" data-hud="swap" title="Swap Hands (Q)">⇄ Swap</button>
              <button class="btn-mini-act" data-hud="dash" title="Dash (Shift)">💨 Dash</button>
              ${me.queue?.length > 0 ? `<button class="btn-mini-act warn" data-hud="clear-queue" title="Clear Action Queue (Right-click / Esc)">✕ Queue (${me.queue.length})</button>` : ''}
            </div>
          </div>

          ${state.isVersus ? `
            <div class="powerup-dock">
              ${pwrDef ? `
                <button class="btn-powerup ready" data-hud="powerup" title="${esc(pwrDef.description)}">
                  ${pwrDef.icon} ${esc(pwrDef.name)} [R]
                </button>
              ` : `
                <div class="powerup-charge">
                  <span>BOOST</span>
                  <div class="charge-dots">
                    ${[0, 1, 2].map((i) => `<span class="cdot ${(myTeam?.powerupCharge || 0) > i ? 'on' : ''}"></span>`).join('')}
                  </div>
                </div>
              `}
            </div>
          ` : ''}

          <div class="callout-bar">
            ${CALLOUTS.map((c) => `
              <button class="callout-btn" data-callout="${c.id}" title="Press ${c.key}">
                <span>${c.emoji}</span><span class="callout-lbl">${esc(c.text)}</span>
              </button>
            `).join('')}
          </div>
        `}
      </div>

      ${countdownHtml}
      ${shopHtml}
    `;

    this._bindHudEvents(state);
  }

  _buildShopHtml(state, team, myPlayerId) {
    const isReady = state.shopReady?.includes(myPlayerId);
    return `
      <div class="shop-backdrop">
        <div class="shop-card">
          <div class="shop-header">
            <div>
              <div class="shop-badge">🎉 WAVE ${state.wave} CLEARED!</div>
              <h2>Kitchen Upgrade Shop</h2>
            </div>
            <div class="shop-right">
              <div class="shop-coins">💰 $${team?.coins || 0}</div>
              <div class="shop-timer">Next wave in ${Math.ceil(state.shopTimer)}s</div>
            </div>
          </div>

          <div class="upgrade-grid">
            ${UPGRADES.map((u) => {
              const lvl = u.consumable ? 0 : (team?.upgrades?.[u.id] || 0);
              const maxed = u.consumable
                ? (team?.hearts >= team?.maxHearts)
                : (lvl >= u.maxLevel);
              const cost = maxed ? 0 : u.costs[Math.min(lvl, u.costs.length - 1)];
              const canAfford = !maxed && (team?.coins || 0) >= cost;
              return `
                <button class="upgrade-card ${maxed ? 'maxed' : ''} ${canAfford ? 'affordable' : ''}" data-buy-upgrade="${u.id}" ${!canAfford ? 'disabled' : ''}>
                  <div class="upg-top">
                    <span class="upg-icon">${u.icon}</span>
                    <span class="upg-name">${esc(u.name)}</span>
                  </div>
                  <div class="upg-desc">${esc(u.description)}</div>
                  <div class="upg-foot">
                    ${u.consumable ? `<span class="upg-pips">${team?.hearts}/${team?.maxHearts} ❤️</span>` : `
                      <span class="upg-pips">${'●'.repeat(lvl)}${'○'.repeat(u.maxLevel - lvl)}</span>
                    `}
                    <span class="upg-cost">${maxed ? 'MAXED' : `$${cost}`}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="shop-footer">
            <button class="btn-primary-launch ${isReady ? 'ready-done' : ''}" data-hud="shop-ready">
              ${isReady ? '✅ Ready! Waiting for teammates…' : `🔥 START WAVE ${state.wave + 1}!`}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  _bindHudEvents(state) {
    this.root.querySelectorAll('[data-ticket-cust]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onClickCustomerTicket?.(Number(btn.dataset.ticketCust)));
    });
    this.root.querySelectorAll('[data-hud]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.hud;
        if (act === 'recipes') this.h.onOpenRecipes?.(state.restaurantId);
        else if (act === 'music') this.h.onToggleMusic?.();
        else if (act === 'sfx') this.h.onToggleSfx?.();
        else if (act === 'leave') this.h.onLeaveGame?.();
        else if (act === 'combine') this.h.onCombineHands?.();
        else if (act === 'swap') this.h.onSwapHands?.();
        else if (act === 'dash') this.h.onDash?.();
        else if (act === 'clear-queue') this.h.onClearQueue?.();
        else if (act === 'powerup') this.h.onActivatePowerup?.();
        else if (act === 'shop-ready') this.h.onShopReady?.();
      });
    });
    this.root.querySelectorAll('[data-callout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = CALLOUTS.find((x) => x.id === btn.dataset.callout);
        if (c) this.h.onCallout?.(c.text, c.emoji);
      });
    });
    this.root.querySelectorAll('[data-cheer]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onCheer?.(btn.dataset.cheer));
    });
    this.root.querySelectorAll('[data-buy-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onBuyUpgrade?.(btn.dataset.buyUpgrade));
    });
  }

  // Called every animation frame to keep 3D-projected rings, nameplates, queue badges & popups buttery smooth!
  updateWorldOverlay(state, myPlayerId, sceneManager, dt) {
    if (!this.visible || !state) return;

    const parts = [];

    // 1. Station radial progress / ready / burning / fire badges
    for (const st of state.stations) {
      if (st.onFire) {
        const p = sceneManager.project(st.x + 0.5, 1.8, st.y + 0.5);
        if (p) {
          const pct = Math.round((st.extinguishProgress || 0) * 100);
          parts.push(`
            <div class="world-badge fire" style="left:${p.x}px;top:${p.y}px">
              🔥 ${pct > 0 ? `DOUSING ${pct}%` : 'FIRE!'}
            </div>
          `);
        }
      } else if (st.state === 'cooking' || st.state === 'brewing' || st.state === 'chopping') {
        const p = sceneManager.project(st.x + 0.5, 1.65, st.y + 0.5);
        if (p) {
          const pct = Math.round(st.progress * 100);
          let chopLbl = '';
          if (st.state === 'chopping') {
            const activelyWorked = (state.chefs || []).some((ch) => ch.workingStationId === st.id);
            chopLbl = activelyWorked ? '<div class="wp-tag boost">⚡ 2x CHOP</div>' : '<div class="wp-tag auto">AUTO-PREP</div>';
          }
          parts.push(`
            <div class="world-progress" style="left:${p.x}px;top:${p.y}px">
              ${chopLbl}
              <div class="wp-bar"><div class="wp-fill" style="width:${pct}%"></div></div>
            </div>
          `);
        }
      } else if (st.state === 'done' && st.item) {
        const p = sceneManager.project(st.x + 0.5, 1.68, st.y + 0.5);
        if (p) {
          const danger = st.burnProgress > 0.55;
          parts.push(`
            <div class="world-badge ${danger ? 'burn-warn' : 'ready'}" style="left:${p.x}px;top:${p.y}px">
              ${danger ? '⚠️ PULL!' : '✓ READY'}
            </div>
          `);
        }
      } else if (st.state === 'burnt') {
        const p = sceneManager.project(st.x + 0.5, 1.68, st.y + 0.5);
        if (p) {
          parts.push(`<div class="world-badge burnt" style="left:${p.x}px;top:${p.y}px">💀 BURNT</div>`);
        }
      }
    }

    // 2. Customer 3D speech bubbles right over their heads with expressive mood faces!
    for (const team of Object.values(state.teams || {})) {
      for (const cust of team.customers || []) {
        const p = sceneManager.project(cust.x, 1.55, cust.y);
        if (!p) continue;
        const ratio = Math.max(0, Math.min(1, cust.patience / Math.max(1, cust.maxPatience)));
        const col = ratio > 0.55 ? '#27ae60' : ratio > 0.28 ? '#f39c12' : '#e6493a';
        const mood = this._customerMood(ratio);
        parts.push(`
          <div class="cust-bubble ${ratio < 0.28 ? 'urgent' : ''}" style="left:${p.x}px;top:${p.y}px">
            <div class="cb-icons">
              <span class="cb-mood">${mood}</span>
              ${cust.items.map((it) => `<span class="cb-icon ${it.served ? 'done' : ''}">${getFoodIconSvg(it.itemId)}</span>`).join('')}
            </div>
            <div class="cb-bar"><div style="width:${Math.round(ratio * 100)}%;background:${col}"></div></div>
          </div>
        `);
      }
    }

    // 3. Chef nameplates + live #1 Top Chef Crown + $ cash earned + callouts
    const topChefId = state.topChefId || null;
    for (const c of state.chefs || []) {
      const p = sceneManager.project(c.x, 1.52, c.y);
      if (!p) continue;
      const isMe = c.id === myPlayerId;
      const isTop = topChefId && topChefId === c.id;
      const cash = c.stats?.cashEarned || 0;
      const avatarHtml = c.avatarUrl
        ? `<img class="chef-pill-avatar" src="${esc(c.avatarUrl)}" alt="" referrerpolicy="no-referrer" />`
        : '';
      parts.push(`
        <div class="chef-tag ${isMe ? 'me' : ''} ${isTop ? 'top-chef' : ''}" style="left:${p.x}px;top:${p.y}px">
          ${c.callout ? `<div class="chef-callout">${esc(c.callout.emoji)} ${esc(c.callout.text)}</div>` : ''}
          <span class="chef-name-pill" style="border-color:${isTop ? '#ffd147' : c.apronColor}">
            ${avatarHtml}${isTop ? '👑 ' : isMe ? '★ ' : ''}${esc(c.name)}${cash > 0 ? `<em class="chef-cash">$${cash}</em>` : ''}
          </span>
        </div>
      `);
    }

    // 4. Numbered Action Queue markers (1, 2, 3, 4) for local chef!
    const me = state.chefs?.find((c) => c.id === myPlayerId);
    if (me?.queue?.length) {
      me.queue.forEach((q, idx) => {
        const p = sceneManager.project(q.x + 0.5, q.walkOnly ? 0.25 : 1.25, q.y + 0.5);
        if (p) {
          parts.push(`<div class="queue-num ${q.walkOnly ? 'walk' : ''}" style="left:${p.x}px;top:${p.y}px">${q.walkOnly ? '👣' : idx + 1}</div>`);
        }
      });
    }

    // 5. Hover station tooltip
    if (this.hoverTooltip) {
      const p = sceneManager.project(this.hoverTooltip.x, 1.38, this.hoverTooltip.y);
      if (p) {
        parts.push(`<div class="hover-tip" style="left:${p.x}px;top:${p.y}px">${esc(this.hoverTooltip.label)}</div>`);
      }
    }

    // 6. Floating score/tip/alert popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      if (pop.age >= pop.life) {
        this.popups.splice(i, 1);
        continue;
      }
      const t = pop.age / pop.life;
      const p = sceneManager.project(pop.worldX, 1.5 + t * 1.15, pop.worldY);
      if (p) {
        const opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
        parts.push(`
          <div class="float-popup" style="left:${p.x}px;top:${p.y}px;opacity:${opacity.toFixed(2)};color:${pop.color}">
            <div class="fp-main">${esc(pop.text)}</div>
            ${pop.sub ? `<div class="fp-sub">${esc(pop.sub)}</div>` : ''}
          </div>
        `);
      }
    }

    this.worldOverlay.innerHTML = parts.join('');
  }
}
