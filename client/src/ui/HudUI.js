import '../styles/arcade-screens.css';
import '../styles/order-guide.css';
import { getOrderGuide } from './orderGuide.js';
import { CALLOUTS, CHEER_EMOTES, UPGRADES, PVP_POWERUPS, getComboInfo } from '@shared/constants.js';
import { ITEMS, RESTAURANTS, combineItems } from '@shared/recipes.js';
import { getLevelById } from '@shared/levels.js';
import {
  isShowdownMode,
  getShowdownStage,
  getShowdownDishLabel,
  getShowdownDishIconSvg,
} from './showdownData.js';
import { resolveBubbleLayout, computePopoverPosition } from './bubbleLayout.js';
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

// ==================== CRISP INLINE ICONS ====================
const INK = '#1e2430';

const BILL_SVG = `<svg viewBox="0 0 40 26" class="bill-svg" aria-hidden="true">
  <rect x="1.6" y="1.6" width="36.8" height="22.8" rx="4" fill="#45c463" stroke="${INK}" stroke-width="2.6"/>
  <rect x="5.2" y="5.2" width="29.6" height="15.6" rx="2.4" fill="none" stroke="#d4f7cf" stroke-width="1.4"/>
  <circle cx="20" cy="13" r="6.2" fill="#2b9d48" stroke="${INK}" stroke-width="1.6"/>
  <path d="M22.4 10.3c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.3.7-2.3 1.7 0 2.3 5 1.2 5 3.7 0 1.1-1 1.9-2.6 1.9-1.1 0-2.1-.5-2.7-1.3M20 7.8v1.3M20 16.1v1.3" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="8.6" cy="13" r="1.7" fill="#d4f7cf"/><circle cx="31.4" cy="13" r="1.7" fill="#d4f7cf"/>
</svg>`;

const CLOCK_SVG = `<svg viewBox="0 0 20 20" class="clock-svg" aria-hidden="true">
  <circle cx="10" cy="10.5" r="7.8" fill="#fff" stroke="${INK}" stroke-width="2.2"/>
  <path d="M10 6.4v4.3l2.8 1.7" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const CHECK_SVG = `<svg viewBox="0 0 20 20" class="check-svg" aria-hidden="true">
  <circle cx="10" cy="10" r="8.6" fill="#2fbf55" stroke="${INK}" stroke-width="2"/>
  <path d="M5.8 10.4l2.8 2.8 5.6-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Smiling burger mascot for the Classic "GET READY / ROUND N" banner
const ROUND_BURGER_SVG = `<svg viewBox="0 0 48 44" width="64" height="59" class="round-burger-svg" aria-hidden="true">
  <path d="M5 19C5 9 13 3 24 3s19 6 19 16z" fill="#f6a93b" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M15 9.5l2 .8M24 7.5h2M32 10l2-.8" stroke="#ffe9b8" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="18" cy="13.5" r="1.9" fill="${INK}"/><circle cx="30" cy="13.5" r="1.9" fill="${INK}"/>
  <path d="M20.5 15.4q3.5 3.6 7 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M4 22q4-4 8 0t8 0 8 0 8 0 8 0v3H4z" fill="#6fcf4a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <rect x="5" y="24.5" width="38" height="7.5" rx="3.7" fill="#8a4a2b" stroke="${INK}" stroke-width="2.4"/>
  <path d="M6 32h36v3c0 3.6-3 6-7 6H13c-4 0-7-2.4-7-6z" fill="#f6a93b" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
</svg>`;

// "Anything goes" ticket: a question mark with a star instead of a dish
const WILDCARD_SVG = `<svg viewBox="0 0 48 48" class="food-svg wildcard-svg" aria-hidden="true">
  <circle cx="24" cy="24" r="19" fill="#e6007a" stroke="${INK}" stroke-width="2.6"/>
  <circle cx="24" cy="24" r="14.6" fill="none" stroke="#fff0c2" stroke-width="1.6" stroke-dasharray="3.2 3.4"/>
  <path d="M18.2 19.6c.2-3.6 2.7-5.9 6.1-5.9 3.5 0 6 2.2 6 5.3 0 2.5-1.3 3.8-3.2 5-1.7 1.1-2.3 1.9-2.3 3.8" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="24.7" cy="34.2" r="2.6" fill="#fff"/>
  <path d="M38.5 4.5l1.7 3.7 4 .5-3 2.8.8 4-3.5-2-3.5 2 .8-4-3-2.8 4-.5z" fill="#ffd53c" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`;

// Lost hearts swap the shine for a zigzag crack
function heartSvg(on) {
  return `<svg viewBox="0 0 24 22" class="heart-svg ${on ? 'on' : 'off'}" aria-hidden="true">
    <path class="hs-body" d="M12 20.4C5.2 15.6 1.6 11.6 1.6 7.3 1.6 4.1 4 1.7 7 1.7c2.2 0 4 1.3 5 3 1-1.7 2.8-3 5-3 3 0 5.4 2.4 5.4 5.6 0 4.3-3.6 8.3-10.4 13.1z" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
    ${on
      ? '<path class="hs-shine" d="M5.6 6.1c.9-1.1 2.4-1.3 3.4-.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'
      : '<path class="hs-crack" d="M12.2 4.8l-1.8 4.1 2.4 2.6-2 3.8 1.5 3.6" fill="none" stroke="#1e2430" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'}
  </svg>`;
}

function speakerSvg(on) {
  return `<svg viewBox="0 0 24 24" class="ui-svg" aria-hidden="true">
    <path d="M4 9.2h3.4L12 5.2v13.6l-4.6-4H4z" fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    ${on
      ? '<path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>'
      : '<path d="M15.4 9.4l5 5.2M20.4 9.4l-5 5.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'}
  </svg>`;
}

function musicSvg(on) {
  return `<svg viewBox="0 0 24 24" class="ui-svg" aria-hidden="true">
    <path d="M9 17.2V6.4l10-2.2v10.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
    <ellipse cx="6.8" cy="17.4" rx="2.8" ry="2.2" fill="#fff" stroke="${INK}" stroke-width="1.4"/>
    <ellipse cx="16.8" cy="15" rx="2.8" ry="2.2" fill="#fff" stroke="${INK}" stroke-width="1.4"/>
    ${on ? '' : '<path d="M3.6 3.6l16.8 16.8" stroke="#ff5d5d" stroke-width="2.8" stroke-linecap="round"/><path d="M3.6 3.6l16.8 16.8" stroke="#fff" stroke-width="1" stroke-linecap="round"/>'}
  </svg>`;
}

function moodOf(ratio) {
  if (ratio > 0.55) return 'happy';
  if (ratio > 0.28) return 'worried';
  return 'angry';
}

const MOOD_COLORS = { happy: '#3fcf62', worried: '#ffb21f', angry: '#ff4d4d' };

// Expressive cartoon smiley used inside the radial patience ring
function moodFaceSvg(ratio) {
  const mood = moodOf(ratio);
  const fill = { happy: '#7ee07f', worried: '#ffd056', angry: '#ff7a62' }[mood];
  let features = '';
  if (mood === 'happy') {
    features = `
      <circle cx="12.6" cy="15" r="2.1" fill="${INK}"/><circle cx="23.4" cy="15" r="2.1" fill="${INK}"/>
      <ellipse cx="9.4" cy="20.4" rx="2.3" ry="1.4" fill="#ff8fa3" opacity=".75"/><ellipse cx="26.6" cy="20.4" rx="2.3" ry="1.4" fill="#ff8fa3" opacity=".75"/>
      <path d="M11.6 20.6Q18 28.2 24.4 20.6Z" fill="${INK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M14.6 24.2q3.4 2 6.8 0" fill="none" stroke="#ff6f7d" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (mood === 'worried') {
    features = `
      <path d="M9.6 10.8l5-1.6M26.4 10.8l-5-1.6" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="12.8" cy="15.6" r="2" fill="${INK}"/><circle cx="23.2" cy="15.6" r="2" fill="${INK}"/>
      <path d="M12 24.4q2-2.2 4 0t4 0 4 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M27.4 6.4q1.8 2.8 0 4.2-1.8-1.4 0-4.2z" fill="#6cc6ff" stroke="${INK}" stroke-width=".9"/>`;
  } else {
    features = `
      <path d="M9.4 10.2l5.6 3M26.6 10.2l-5.6 3" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>
      <circle cx="12.8" cy="16.4" r="2" fill="${INK}"/><circle cx="23.2" cy="16.4" r="2" fill="${INK}"/>
      <path d="M12 26.2Q18 19.8 24 26.2" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 36 36" class="face-svg" aria-hidden="true">
    <circle cx="18" cy="18" r="15.6" fill="${fill}" stroke="${INK}" stroke-width="2"/>
    <path d="M8.2 11.4A11 11 0 0 1 15 6.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    ${features}
  </svg>`;
}

function patienceRing(ratio, cls = '') {
  const mood = moodOf(ratio);
  const deg = Math.round(Math.max(0, Math.min(1, ratio)) * 360);
  return `<span class="mood-ring ${cls} ${mood}" style="--p:${deg}deg;--c:${MOOD_COLORS[mood]}">
    <span class="mood-face">${moodFaceSvg(ratio)}</span>
  </span>`;
}

// Drawn flames flicker up to this multiple of their modelled height
const FLAME_FLICKER = 1.07;

// Screen points of a burning station's flames: their base on the appliance, and the highest
// point they reach on screen. Read from the live flame meshes, so the tag follows any change to
// their shape. Null when the station is off screen (the other kitchen in a focused Versus view).
function flameAnchor(sceneManager, st) {
  const fire = sceneManager.stationObjs?.get(st.id)?.fireGroup;
  let x = st.x + 0.5;
  let y = 1 + sceneManager.counterLift;
  let z = st.y + 0.5;
  if (fire) ({ x, y, z } = fire.getWorldPosition(fire.position.clone()));
  const base = sceneManager.project(x, y, z);
  const tip = sceneManager.project(x, y + 1.55 * FLAME_FLICKER, z);
  if (!base || !tip || base.x < 0 || base.x > window.innerWidth) return null;

  let top = Infinity;
  for (const part of fire?.children || []) {
    if (!part.geometry) continue;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    const { max } = part.geometry.boundingBox;
    // The flames spin, so take each tongue's reach as if it were on the far side. Seen from
    // above, that far rim can stand higher on screen than the tip itself.
    const reach = Math.hypot(part.position.x, part.position.z) + max.x;
    for (const [rise, back] of [[max.y, 0], [max.y * 0.38, reach]]) {
      const p = sceneManager.project(x, y + (part.position.y + rise) * FLAME_FLICKER, z - back);
      if (p) top = Math.min(top, p.y);
    }
  }
  return { base, tip: { x: tip.x, y: Number.isFinite(top) ? top : tip.y } };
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
    this.helpOpen = false;
    this.calloutsOpen = false;
    this._lastArgs = null;
    this.hoveredCustId = null;
    this.selectedCustId = null;
    this.focusedCustId = null;
    this._pointerPos = null;
    this._lastWorldHtml = '';

    this.worldOverlay.addEventListener('pointerdown', (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-cust-id]') : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === 'touch') {
        this._pointerPos = null;
        this.hoveredCustId = null;
      }
      const custId = Number(el.dataset.custId);
      if (Number.isFinite(custId)) {
        this.selectedCustId = custId;
        if (el.hasAttribute('data-ticket-cust')) {
          this.h.onClickCustomerTicket?.(custId);
        }
      }
      // Keep pointer clicks from leaving keyboard focus on a bubble (so Space stays gameplay interact)
      this.focusedCustId = null;
      if (document.activeElement instanceof HTMLElement && this.worldOverlay.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    });

    this.worldOverlay.addEventListener('click', (e) => {
      if (e.detail === 0) return;
      const el = e.target instanceof Element ? e.target.closest('[data-cust-id]') : null;
      if (el instanceof HTMLElement && document.activeElement === el) {
        this.focusedCustId = null;
        el.blur();
      }
    });

    this.worldOverlay.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const el = e.target instanceof Element ? e.target.closest('[data-cust-id]') : null;
      if (el) {
        const custId = Number(el.dataset.custId);
        if (Number.isFinite(custId)) this.hoveredCustId = custId;
      }
    });

    this.worldOverlay.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      const to = e.relatedTarget instanceof Element ? e.relatedTarget.closest('[data-cust-id]') : null;
      if (!to) this.hoveredCustId = null;
    });

    this.worldOverlay.addEventListener('focusin', (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-cust-id]') : null;
      if (el) {
        const custId = Number(el.dataset.custId);
        if (Number.isFinite(custId)) this.focusedCustId = custId;
      }
    });

    this.worldOverlay.addEventListener('focusout', (e) => {
      const to = e.relatedTarget instanceof Element ? e.relatedTarget.closest('[data-cust-id]') : null;
      if (!to) this.focusedCustId = null;
    });

    this.worldOverlay.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.selectedCustId = null;
        this.focusedCustId = null;
        this.hoveredCustId = null;
        if (document.activeElement instanceof HTMLElement && this.worldOverlay.contains(document.activeElement)) {
          document.activeElement.blur();
        }
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target instanceof Element ? e.target.closest('[data-cust-id]') : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const custId = Number(el.dataset.custId);
      if (Number.isFinite(custId)) {
        this.selectedCustId = custId;
        if (el.hasAttribute('data-ticket-cust')) {
          this.h.onClickCustomerTicket?.(custId);
        }
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', (e) => {
        if (!this.visible || e.pointerType === 'touch') return;
        this._pointerPos = { x: e.clientX, y: e.clientY, type: e.pointerType || 'mouse' };
      }, { passive: true });
      window.addEventListener('blur', () => {
        this._pointerPos = null;
        this.hoveredCustId = null;
      });
    }
  }

  setTargetedCustomer(custId) {
    this.selectedCustId = custId != null && Number.isFinite(Number(custId)) ? Number(custId) : null;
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
    this.helpOpen = false;
    this.calloutsOpen = false;
    this._lastArgs = null;
    this.hoveredCustId = null;
    this.selectedCustId = null;
    this.focusedCustId = null;
    this._pointerPos = null;
    this._lastWorldHtml = '';
  }

  setHoverTooltip(tooltip) {
    this.hoverTooltip = tooltip;
  }

  spawnFloatingPopup({ text, sub = '', head = '', headTone = '', color = '#ffd147', worldX, worldY, fireStationId = null }) {
    this.popups.push({
      id: this.nextPopupId++,
      fireStationId,
      text,
      sub,
      head,
      headTone,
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
    // Classic and shared-kitchen Versus get the original's ORDER COMPLETE! / ORDER LOST /
    // ORDER STOLEN! call-outs; other modes keep their popups
    const [lastState, lastPlayerId] = this._lastArgs || [];
    const shared = Boolean(lastState?.sharedKitchen);
    const original = lastState?.mode === 'showdown_classic' || shared;
    const combos = lastState?.combos !== false;
    const myTeam = lastState?.chefs?.find((c) => c.id === lastPlayerId)?.team || null;
    const teamColor = (team) => (team === 'red' ? '#ff5a4a' : '#3d9bff');
    for (const ev of events) {
      if (ev.type === 'order_completed') {
        const tipStr = ev.tip > 0 ? `+$${ev.tip} TIP • ` : '';
        const streakStr = !combos
          ? ''
          : ev.feverActive
            ? ' • ⚡ FEVER!'
            : ev.streak >= 3
              ? ` • ${ev.comboLabel}`
              : '';
        // Shared kitchen: the team that had dishes on the ticket sees it stolen;
        // the winner (and spectators) see it completed
        const stolen = shared && myTeam && ev.stolenFrom === myTeam;
        const mine = !shared || !myTeam || ev.team === myTeam;
        this.spawnFloatingPopup({
          head: !original ? '' : stolen ? 'ORDER STOLEN!' : mine ? 'ORDER COMPLETE!' : '',
          headTone: stolen ? 'lost' : '',
          text: `+$${ev.points}`,
          sub: `${tipStr}${ev.rating}${streakStr}`,
          color: shared ? teamColor(ev.team) : ev.feverActive ? '#ffd147' : '#4ee07a',
          worldX: ev.x,
          worldY: ev.y,
        });
      } else if (ev.type === 'double_serve') {
        this.spawnFloatingPopup({
          text: `⚡ DOUBLE SERVE +$${ev.bonus}!`,
          sub: combos ? '2-HAND COMBO' : 'TWO DISHES AT ONCE',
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
          head: original ? 'ORDER LOST' : '',
          headTone: 'lost',
          text: '🤬 WALKED OUT!',
          sub: ev.heartsRemaining !== null ? '💔 -1 Strike' : ev.penalty === 0 ? '' : '-$50',
          color: '#ff5a4a',
          worldX: ev.x,
          worldY: ev.y,
        });
      } else if (ev.type === 'food_burnt') {
        this.spawnFloatingPopup({ text: 'BURNT!', color: '#ff6b2c', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'kitchen_fire') {
        // The station's own tag already says FIRE!, so the call-out only adds what to do
        this.spawnFloatingPopup({ text: 'Grab Extinguisher!', color: '#ffe27a', worldX: ev.x, worldY: ev.y, fireStationId: ev.stationId });
      } else if (ev.type === 'fire_extinguished') {
        this.spawnFloatingPopup({ text: 'FIRE SAVED!', color: '#3cc8ff', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'hint') {
        this.spawnFloatingPopup({ text: ev.text, color: '#ffc534', worldX: ev.x, worldY: ev.y });
      } else if (ev.type === 'powerup_used') {
        this.spawnFloatingPopup({
          text: `${ev.icon} ${ev.name}!`,
          color: ev.team === 'red' ? '#ff5a4a' : '#3d9bff',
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

  _toggleHelp(force) {
    this.helpOpen = typeof force === 'boolean' ? force : !this.helpOpen;
    if (this.helpOpen) this.calloutsOpen = false;
    this.lastRenderKey = '';
    if (this._lastArgs) this.renderHud(...this._lastArgs);
  }

  _toggleCallouts(force) {
    this.calloutsOpen = typeof force === 'boolean' ? force : !this.calloutsOpen;
    if (this.calloutsOpen) this.helpOpen = false;
    this.lastRenderKey = '';
    if (this._lastArgs) this.renderHud(...this._lastArgs);
  }

  renderHud(state, myPlayerId, audio) {
    if (!this.visible || !state) return;
    this._lastArgs = [state, myPlayerId, audio];

    const me = state.chefs.find((c) => c.id === myPlayerId) || null;
    const isSpectator = !me;
    // Red vs blue: the two mirrored kitchens (isVersus) or the shared-kitchen Versus (hasTeams)
    const teamsMode = Boolean(state.isVersus || state.hasTeams);
    const combosOn = state.combos !== false;
    const myTeamId = me ? me.team : (teamsMode ? 'red' : 'coop');
    const myTeam = state.teams[myTeamId] || state.teams.coop;
    const combo = getComboInfo(combosOn ? (myTeam?.streak || 0) : 0);
    const canCombine = Boolean(me && combineItems(me.hands[0], me.hands[1]));
    const feverActive = combosOn && Boolean(myTeam?.feverActive);
    const feverAt = state.feverThreshold || 5;

    const tickets = (myTeam?.customers || []).slice().sort((a, b) => a.slotIndex - b.slotIndex);

    // Avoid needless DOM churn during static frames, while keeping timers/patience snappy
    const renderKey = JSON.stringify({
      p: state.phase,
      lv: state.levelId,
      t: Math.ceil(state.timeRemaining),
      cd: Math.ceil(state.countdownTimer),
      w: state.wave,
      rd: state.round || state.wave || 1,
      rb: state.roundBannerTimer > 0 ? 1 : 0,
      rw: state.roundClearTimer > 0 ? 1 : 0,
      md: state.mode,
      sp: state.roundSpecial || '',
      rc: state.roundOrdersCompleted || 0,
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
      hp: this.helpOpen,
      co: this.calloutsOpen,
    });
    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;

    const levelBannerText = state.levelNumber ? `LV ${state.levelNumber} • ${state.levelName}` : '';
    const mod = state.levelModifier && state.levelModifier.id !== 'standard' ? state.levelModifier : null;
    const showHearts = myTeam && myTeam.maxHearts !== null && myTeam.maxHearts !== undefined;
    const isTimed = state.isTimed !== false && state.mode !== 'showdown_classic';
    const roundNum = state.round || state.wave || 1;
    const lowTime = state.mode !== 'endless' && state.phase === 'playing' && state.timeRemaining <= 15;

    const heartsHtml = showHearts ? `
      <span class="sc-hearts" title="Customer patience strikes remaining">
        ${Array.from({ length: myTeam.maxHearts }).map((_, i) => heartSvg(i < myTeam.hearts)).join('')}
      </span>
    ` : '';

    const timerHtml = isTimed ? `
      <span class="sc-timer ${state.rushHourActive ? 'rush' : ''} ${lowTime ? 'low' : ''}" title="Time left">
        ${CLOCK_SVG}<span class="clock-time">${formatClock(state.timeRemaining)}</span>
      </span>
    ` : '';

    // ---------- TOP-CENTER SCORE CARD ----------
    let scoreCardHtml = '';
    if (teamsMode) {
      const rScore = state.teams.red?.score || 0;
      const bScore = state.teams.blue?.score || 0;
      const total = Math.max(1, rScore + bScore);
      const rPct = rScore === bScore ? 50 : Math.max(12, Math.min(88, Math.round((rScore / total) * 100)));
      scoreCardHtml = `
        <div class="score-card versus ${feverActive ? 'fever' : ''}">
          <div class="sc-head vs">
            <div class="sc-team red ${myTeamId === 'red' ? 'mine' : ''}">
              <span class="sc-team-lbl">🌶️ CHILI</span>
              <span class="sc-score outlined">$${rScore.toLocaleString()}</span>
            </div>
            <span class="sc-vs">VS</span>
            <div class="sc-team blue ${myTeamId === 'blue' ? 'mine' : ''}">
              <span class="sc-team-lbl">BERRY 🫐</span>
              <span class="sc-score outlined">$${bScore.toLocaleString()}</span>
            </div>
          </div>
          <div class="sc-foot">
            <div class="pvp-track" aria-hidden="true">
              <div class="pvp-fill red" style="width:${rPct}%"></div>
              <div class="pvp-fill blue" style="width:${100 - rPct}%"></div>
            </div>
            ${heartsHtml}
            ${timerHtml}
          </div>
        </div>
      `;
    } else {
      scoreCardHtml = `
        <div class="score-card ${feverActive ? 'fever' : ''}">
          <div class="sc-head">
            <span class="sc-bill">${BILL_SVG}</span>
            <span class="sc-score outlined">$${(myTeam?.score || 0).toLocaleString()}</span>
          </div>
          <div class="sc-foot">
            ${heartsHtml}
            ${timerHtml}
          </div>
        </div>
      `;
    }

    const chips = [];
    if (!isTimed) {
      chips.push(`<span class="hud-chip wave">ROUND ${roundNum}${state.roundOrdersTarget ? ` • ${state.roundOrdersCompleted || 0}/${state.roundOrdersTarget}` : ''}</span>`);
    }
    if (!isTimed && state.roundSpecialName) chips.push(`<span class="hud-chip special">${esc(state.roundSpecialName)}</span>`);
    if (state.mode === 'endless') chips.push(`<span class="hud-chip wave">WAVE ${state.wave}</span>`);
    if (state.mode === 'endless' && showHearts) chips.push(`<span class="hud-chip coins">💰 $${myTeam.coins}</span>`);
    if (state.rushHourActive) chips.push('<span class="hud-chip rush">🔥 RUSH 2x</span>');
    // Modes without combos (Classic, shared-kitchen Versus) show no Fever or combo chip
    if (feverActive) {
      chips.push(`<span class="hud-chip fever">⚡ FEVER ${esc(combo.label)} • ${myTeam.streak}🔥</span>`);
    } else if (combosOn && myTeam?.streak >= 2) {
      chips.push(`<span class="hud-chip combo">${esc(combo.label)} • ${myTeam.streak}/${feverAt}🔥</span>`);
    }

    // A cleared round shows WELL DONE first, then GET READY / ROUND N (plus the special round's name)
    const showWellDone = !isTimed && state.phase === 'playing' && state.roundClearTimer > 0;
    const showRoundBanner = !isTimed
      && (state.phase === 'countdown' || (state.phase === 'playing' && state.roundBannerTimer > 0));
    const roundBannerHtml = showRoundBanner ? `
      <div class="round-banner-overlay ${state.phase === 'playing' ? 'passthrough' : ''}">
        <div class="round-banner ${showWellDone ? 'well-done' : ''}">
          <span class="rb-mascot">${ROUND_BURGER_SVG}</span>
          <div class="rb-ribbons">
            ${showWellDone ? `
              <div class="rb-top">WELL DONE</div>
              <div class="rb-sub">ROUND ${roundNum - 1} CLEARED</div>
            ` : `
              <div class="rb-top">GET READY</div>
              <div class="rb-sub">ROUND ${roundNum}</div>
              ${state.roundSpecialName ? `<div class="rb-special">${esc(state.roundSpecialName)}</div>` : ''}
            `}
          </div>
        </div>
      </div>
    ` : '';

    const countdownHtml = isTimed && state.phase === 'countdown' ? `
      <div class="countdown-overlay">
        <div class="countdown-badge">
          <div class="cd-label">${state.mode === 'endless' ? `WAVE ${state.wave}` : esc(levelBannerText || 'GET READY!')}</div>
          ${mod ? `<div class="cd-mod-badge" style="background:${mod.color}">${esc(mod.badge)} • ${esc(mod.desc)}</div>` : ''}
          <div class="cd-num outlined">${(() => { const s = state.hasTeams ? 1.25 : 1; const t = state.countdownTimer; return t > 1.6 * s ? '3' : t > 0.8 * s ? '2' : t > 0.15 ? '1' : 'COOK!'; })()}</div>
        </div>
      </div>
    ` : '';

    const shopHtml = state.phase === 'shop' ? this._buildShopHtml(state, myTeam, myPlayerId) : '';
    const helpHtml = this.helpOpen ? this._buildHelpHtml(state, levelBannerText, mod) : '';

    const pwrDef = myTeam?.heldPowerup ? PVP_POWERUPS[myTeam.heldPowerup] : null;

    const handSlot = (item, tag) => `
      <div class="hand-slot ${item ? 'filled' : ''}" data-hand="${tag}" title="${tag === 'L' ? 'Left hand' : 'Right hand'}${item ? `: ${esc(getItemShort(item))}` : ' (empty)'}">
        <span class="hand-tag">${tag}</span>
        ${item ? `<span class="hand-icon">${getFoodIconSvg(item)}</span>` : ''}
      </div>
    `;

    this.root.innerHTML = `
      <div class="hud-top">
        <!-- CENTER SCORE CARD -->
        <div class="hud-center-cluster">
          ${scoreCardHtml}
          ${chips.length ? `<div class="hud-meta-pills">${chips.join('')}</div>` : ''}
        </div>

        <!-- TOP RIGHT QUIT -->
        <div class="hud-right-cluster">
          <button class="pill-btn teal quit-btn" data-hud="leave" title="Quit to Lobby">Quit</button>
        </div>
      </div>

      <!-- BOTTOM LEFT: HELP + AUDIO -->
      <div class="hud-corner-left">
        ${helpHtml}
        <button class="pill-btn teal ${this.helpOpen ? 'pressed' : ''}" data-hud="help" title="Controls &amp; recipes" aria-expanded="${this.helpOpen}">Help</button>
        <button class="round-btn teal ${audio.sfxEnabled ? '' : 'muted'}" data-hud="sfx" title="${audio.sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}" aria-label="Sound effects">${speakerSvg(audio.sfxEnabled)}</button>
        <button class="round-btn teal ${audio.musicEnabled ? '' : 'muted'}" data-hud="music" title="${audio.musicEnabled ? 'Mute music' : 'Play music'}" aria-label="Music">${musicSvg(audio.musicEnabled)}</button>
      </div>

      <!-- BOTTOM RIGHT: HELD ITEMS + ACTIONS + CALLOUTS (compact corner dock) -->
      <div class="hud-bottom">
        ${isSpectator ? `
          <div class="spectator-bar" title="Spectating: cheer on the chefs!">
            <span class="spec-label">👀</span>
            <div class="cheer-btns">
              ${CHEER_EMOTES.map((em) => `<button class="cheer-btn" data-cheer="${em}">${em}</button>`).join('')}
            </div>
          </div>
        ` : `
          ${state.isVersus ? `
            <div class="powerup-dock">
              ${pwrDef ? `
                <button class="pill-btn coral btn-powerup ready" data-hud="powerup" title="${esc(pwrDef.description)} (R)">
                  ${pwrDef.icon} ${esc(pwrDef.name)}
                </button>
              ` : `
                <div class="powerup-charge" title="Serve orders to charge a power-up">
                  <span>BOOST</span>
                  <div class="charge-dots">
                    ${[0, 1, 2].map((i) => `<span class="cdot ${(myTeam?.powerupCharge || 0) > i ? 'on' : ''}"></span>`).join('')}
                  </div>
                </div>
              `}
            </div>
          ` : ''}

          <div class="hands-dock">
            ${canCombine || me.queue?.length > 0 ? `
              <div class="dock-float">
                ${canCombine ? '<button class="pill-btn gold sm pulse" data-hud="combine" title="Combine (C)">✨ Combine</button>' : ''}
                ${me.queue?.length > 0 ? `<button class="pill-btn coral sm" data-hud="clear-queue" title="Clear Action Queue (Right-click / Esc)">✕ Queue ${me.queue.length}</button>` : ''}
              </div>
            ` : ''}
            ${handSlot(me.hands[0], 'L')}
            ${handSlot(me.hands[1], 'R')}
            <button class="round-btn teal sm" data-hud="swap" title="Swap Hands (Q)" aria-label="Swap hands">⇄</button>
            <button class="round-btn teal sm" data-hud="dash" title="Dash (Shift)" aria-label="Dash">💨</button>
            <button class="round-btn teal sm ${this.calloutsOpen ? 'pressed' : ''}" data-hud="callouts" title="Callouts (1–6)" aria-label="Callouts" aria-expanded="${this.calloutsOpen}">💬</button>
            ${this.calloutsOpen ? `
              <div class="callout-bar" role="menu" aria-label="Callouts">
                ${CALLOUTS.map((c) => `
                  <button class="callout-btn" data-callout="${c.id}" title="${esc(c.text)} (press ${c.key})">
                    <span class="callout-em">${c.emoji}</span><span class="callout-lbl">${esc(c.text)}</span><span class="callout-key">${c.key}</span>
                  </button>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `}
      </div>

      ${countdownHtml}
      ${roundBannerHtml}
      ${shopHtml}
    `;

    this._bindHudEvents(state);
  }

  _buildHelpHtml(state, levelBannerText = '', mod = null) {
    if (isShowdownMode(state.mode)) {
      const stage = state.stageId ? getShowdownStage(state.stageId) : null;
      const menu = (stage?.menu || []).slice(0, 6);
      const isVs = state.mode === 'versus_shared';
      return `
        <div class="help-pop" role="dialog" aria-label="Chef Showdown rules and menu">
          <div class="help-head">
            <span>Chef Showdown Rules</span>
            <button class="round-btn mini coral" data-hud="help" title="Close" aria-label="Close help">✕</button>
          </div>
          ${stage ? `<div class="help-level"><span class="hud-chip level">${esc(stage.name)}</span></div>` : ''}
          <div class="help-keys">
            <div><kbd>Click</kbd> stations &amp; floor to move (or <kbd>WASD</kbd> + <kbd>Space</kbd>)</div>
            <div>🗑️ Trash unwanted or burnt items (clears fire too)</div>
            <div>🔥 Hot plates hold finished dishes for later</div>
            <div>❓ Unsure customers accept any dish; partial orders still help!</div>
            <div>${isVs ? '⚔️ 99s shared kitchen — last dish delivered steals the order!' : '❤️ 3 lives — don’t let 3 customers walk out!'}</div>
          </div>
          ${menu.length ? `
            <div class="help-menu-title">${esc(stage?.name || 'Menu')}</div>
            <div class="help-menu">
              ${menu.map((m) => `
                <div class="help-dish">
                  <span class="help-dish-ic">${getShowdownDishIconSvg(m.item)}</span>
                  <span class="help-dish-name">${esc(getShowdownDishLabel(m.item))}</span>
                  <span class="help-dish-eq">$${m.price}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
          <button class="pill-btn gold wide" data-hud="recipes">📖 Full Rules &amp; Menus</button>
        </div>
      `;
    }

    const rest = RESTAURANTS[state.restaurantId];
    const level = state.levelId ? getLevelById(state.levelId) : null;
    let menu = rest?.menu || [];
    if (level?.menuItems?.length) {
      const allowed = new Set(level.menuItems);
      const filtered = menu.filter((m) => allowed.has(m.item));
      if (filtered.length) menu = filtered;
    }
    menu = menu.slice(0, 5);

    return `
      <div class="help-pop" role="dialog" aria-label="Controls and recipes">
        <div class="help-head">
          <span>How to Cook</span>
          <button class="round-btn mini coral" data-hud="help" title="Close" aria-label="Close help">✕</button>
        </div>
        ${levelBannerText || mod ? `
          <div class="help-level">
            ${levelBannerText ? `<span class="hud-chip level">${esc(levelBannerText)}</span>` : ''}
            ${mod ? `<span class="hud-chip mod" style="--mod:${mod.color}" title="${esc(mod.desc)}">${esc(mod.badge)}</span>` : ''}
          </div>
        ` : ''}
        <div class="help-keys">
          <div><kbd>Click</kbd> stations &amp; floor to queue up to 4 actions</div>
          <div><kbd>WASD</kbd> move &nbsp;<kbd>Space</kbd> use station</div>
          <div><kbd>Shift</kbd> dash &nbsp;<kbd>Q</kbd> swap &nbsp;<kbd>C</kbd> combine</div>
          <div><kbd>1–6</kbd> callouts &nbsp;<kbd>Esc</kbd> clear queue${state.isVersus ? ' &nbsp;<kbd>R</kbd> power-up' : ''}</div>
        </div>
        ${menu.length ? `
          <div class="help-menu-title">${esc(rest?.name || 'Tonight')}'s menu</div>
          <div class="help-menu">
            ${menu.map((m) => `
              <div class="help-dish">
                <span class="help-dish-ic">${getFoodIconSvg(m.item)}</span>
                <span class="help-dish-name">${esc(ITEMS[m.item]?.short || ITEMS[m.item]?.name)}</span>
                <span class="help-dish-eq">=</span>
                <span class="help-dish-ings">
                  ${m.recipe.map((ing) => `<span class="help-ing" title="${esc(ITEMS[ing]?.name)}">${getFoodIconSvg(ing)}</span>`).join('<i>+</i>')}
                </span>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <button class="pill-btn gold wide" data-hud="recipes">📖 Full Recipe Book</button>
      </div>
    `;
  }

  _buildShopHtml(state, team, myPlayerId) {
    const isReady = state.shopReady?.includes(myPlayerId);
    return `
      <div class="shop-backdrop">
        <div class="shop-card">
          <div class="shop-header">
            <div>
              <div class="shop-badge">🎉 WAVE ${state.wave} CLEARED!</div>
              <h2 class="outlined">Kitchen Upgrade Shop</h2>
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
        if (act === 'help') this._toggleHelp();
        else if (act === 'callouts') this._toggleCallouts();
        else if (act === 'recipes') {
          this.h.onOpenRecipes?.(state.restaurantId, state.mode);
          this._toggleHelp(false);
        } else if (act === 'music') this.h.onToggleMusic?.();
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
        this._toggleCallouts(false);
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
        const flame = flameAnchor(sceneManager, st);
        if (flame) {
          const pct = Math.round((st.extinguishProgress || 0) * 100);
          // The overlay is rebuilt every frame, so the pulse is phased from the clock
          parts.push(`
            <div class="fire-tag ${pct > 0 ? 'dousing' : ''}" style="--x:${flame.tip.x}px;--y:${flame.tip.y}px;--beat:-${Math.round(performance.now() % 800)}ms">
              ${pct > 0
                ? `<span class="ft-label">${pct}%</span><span class="ft-track"><span class="ft-fill" style="width:${pct}%"></span></span>`
                : '<span class="ft-label">FIRE!</span>'}
            </div>
          `);
        }
      } else if (st.state === 'cooking' || st.state === 'brewing' || st.state === 'chopping') {
        const p = sceneManager.project(st.x + 0.5, 1.65 + sceneManager.counterLift, st.y + 0.5);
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
        const p = sceneManager.project(st.x + 0.5, 1.68 + sceneManager.counterLift, st.y + 0.5);
        if (p) {
          const danger = st.burnProgress > 0.55;
          parts.push(`
            <div class="world-badge ${danger ? 'burn-warn' : 'ready'}" style="left:${p.x}px;top:${p.y}px">
              ${danger ? '⚠️ PULL!' : '✓ READY'}
            </div>
          `);
        }
      } else if (st.state === 'burnt') {
        const p = sceneManager.project(st.x + 0.5, 1.68 + sceneManager.counterLift, st.y + 0.5);
        if (p) {
          parts.push(`<div class="world-badge burnt" style="left:${p.x}px;top:${p.y}px">💀 BURNT</div>`);
        }
      }
    }

    // 2. Customer comic speech bubbles: patience ring + smiley on top, crisp food circles inside.
    // Pure screen-space layout solver guarantees zero post-clamp overlap across narrow/short viewports.
    const meForTeam = state.chefs?.find((c) => c.id === myPlayerId);
    const myTeamKey = meForTeam ? meForTeam.team : null;
    const vw = window.innerWidth || 910;
    const vh = window.innerHeight || 512;
    const longCounter = Boolean(sceneManager.canvas?.hasAttribute?.('data-long-counter'));
    const rawBubbles = [];
    for (const [teamKey, team] of Object.entries(state.teams || {})) {
      if (sceneManager.focusTeam && teamKey !== sceneManager.focusTeam) continue;
      // A shared kitchen has one customer line that every chef may serve
      const servable = myTeamKey !== null && (teamKey === myTeamKey || Boolean(state.sharedKitchen));
      for (const cust of team.customers || []) {
        const p = sceneManager.projectCustomerTicket(cust);
        if (!p) continue;
        const ratio = Math.max(0, Math.min(1, cust.patience / Math.max(1, cust.maxPatience)));
        const mood = moodOf(ratio);
        // Identical unserved dishes share one icon with an "x2" tag; served ones keep their own checkmark
        const icons = [];
        for (const it of cust.items) {
          const same = it.served ? null : icons.find((g) => !g.served && g.itemId === it.itemId);
          if (same) same.qty += 1;
          else icons.push({ itemId: it.itemId, wild: Boolean(it.wild), served: it.served, by: it.servedTeam || '', qty: 1 });
        }
        const delivery = cust.special === 'delivery';
        rawBubbles.push({
          id: cust.id,
          teamKey,
          cust, servable, ratio, mood, icons, delivery,
          slotIndex: cust.slotIndex ?? 0,
          iconCount: icons.length,
          anchorX: p.x,
          anchorY: p.y,
        });
      }
    }

    // Detect if the local chef has queued a customer serve window
    let queuedCustId = null;
    if (meForTeam?.queue?.length && rawBubbles.length > 0 && state.stations?.length) {
      for (let qi = 0; qi < meForTeam.queue.length; qi++) {
        const q = meForTeam.queue[qi];
        if (!q || q.walkOnly || q.stationId == null) continue;
        const st = state.stations.find((s) => s.id === q.stationId && s.type === 'serve_window');
        if (!st) continue;
        const match = rawBubbles.find((r) => r.slotIndex === st.slotIndex && (r.teamKey === st.team || state.sharedKitchen));
        if (match) {
          queuedCustId = match.id;
          break;
        }
      }
    }

    // Clear stale hover/selection/focus if that customer has left
    const hasCust = (cid) => cid != null && rawBubbles.some((r) => r.id === cid);
    if (!hasCust(this.selectedCustId)) this.selectedCustId = null;
    if (!hasCust(this.focusedCustId)) this.focusedCustId = null;
    if (!hasCust(this.hoveredCustId)) this.hoveredCustId = null;

    const expandedCustId = this.focusedCustId ?? this.selectedCustId ?? queuedCustId ?? null;
    const laidOut = resolveBubbleLayout(rawBubbles, { vw, vh, longCounter, priorityId: expandedCustId });

    // Pure-math hover hit-test (zero DOM reads per frame; prevents flicker across innerHTML updates)
    let activeHoverId = this.hoveredCustId;
    if (this._pointerPos && this._pointerPos.type !== 'touch') {
      const px = this._pointerPos.x;
      const py = this._pointerPos.y;
      let hitId = null;
      for (let i = laidOut.length - 1; i >= 0; i--) {
        const b = laidOut[i];
        const left = b.bx - b.w / 2 - 4;
        const right = b.bx + b.w / 2 + 4;
        const bottom = b.by + 4;
        const top = b.by - 8 - b.bodyH - b.ringH - 4;
        if (px >= left && px <= right && py >= top && py <= bottom) {
          hitId = b.item.id;
          if (b.expanded || b.lift > 8) break;
        }
      }
      activeHoverId = hitId;
    }

    // Keyboard focus takes priority. Otherwise keep other tickets previewable
    // on hover without changing the selected customer or action queue.
    const previewOther = this.focusedCustId == null && activeHoverId != null && activeHoverId !== expandedCustId;
    const guide = previewOther ? null : getOrderGuide(state, meForTeam, expandedCustId);
    const guidedBubble = guide && laidOut.find(b => b.item.id === expandedCustId);
    let popoverBubble = guidedBubble || null;
    for (let i = 0; i < laidOut.length; i++) {
      const b = laidOut[i];
      const { cust, servable, ratio, mood, icons, delivery, anchorX } = b.item;
      const showIcons = b.compactChip && icons.length > 1 ? icons.slice(0, 1) : icons;
      const hiddenCount = b.compactChip && icons.length > 1 ? icons.length - 1 : 0;
      const modeClass = b.layoutMode === 'tight' ? 'tight' : b.layoutMode === 'grid2' ? 'grid2' : b.layoutMode === 'chip' ? 'chip-mode' : '';
      const isHovered = activeHoverId === cust.id;
      if (isHovered && !guidedBubble) popoverBubble = b;
      const ariaLabel = icons.map((it) => `${it.wild ? 'Any dish' : (ITEMS[it.itemId]?.name || it.itemId)}${it.qty > 1 ? ` x${it.qty}` : ''}${it.served ? ' (served)' : ''}`).join(', ');
      if (b.lift > 8) {
        // Subtle stem connecting a lifted bubble down to its customer's head (behind lower bubbles)
        parts.push(`<div class="cb-stem" style="left:${anchorX.toFixed(1)}px;top:${(b.by - 8).toFixed(1)}px;height:${(b.lift + 6).toFixed(1)}px"></div>`);
      }
      parts.push(`
        <div class="cust-bubble ${mood} ${cust.vip ? 'vip' : ''} ${delivery ? 'delivery' : ''} ${servable ? 'tap' : ''} ${b.lift > 8 ? 'lifted' : ''} ${modeClass} ${b.expanded ? 'expanded' : ''} ${isHovered ? 'hovered' : ''}" data-cust-id="${cust.id}" ${servable ? `data-ticket-cust="${cust.id}"` : ''} tabindex="0" role="button" aria-label="Order: ${esc(ariaLabel)}" ${b === guidedBubble ? 'aria-describedby="order-guide"' : ''} aria-expanded="${b.expanded ? 'true' : 'false'}" style="left:${b.bx.toFixed(1)}px;top:${b.by.toFixed(1)}px;--tail-x:${b.tailPct.toFixed(1)}%;--cb-s:${b.scale}">
          ${patienceRing(ratio, 'cb-ring')}
          ${cust.vip ? '<span class="cb-vip">VIP</span>' : ''}
          ${delivery ? `<span class="cb-vip cb-mult">${cust.valueMult || 5}x</span>` : ''}
          <div class="cb-icons">
            ${showIcons.map((it) => `
              <span class="cb-icon ${it.served ? 'done' : ''} ${it.wild ? 'wild' : ''} ${it.by === 'red' || it.by === 'blue' ? `by-${it.by}` : ''}" ${it.wild ? 'title="Anything goes: serve any dish"' : ''}>
                ${it.wild ? WILDCARD_SVG : getFoodIconSvg(it.itemId)}
                ${it.qty > 1 ? `<span class="cb-qty">x${it.qty}</span>` : ''}
                ${it.served ? `<span class="cb-check">${CHECK_SVG}</span>` : ''}
              </span>
            `).join('')}
            ${hiddenCount > 0 ? `<span class="cb-more">+${hiddenCount}</span>` : ''}
          </div>
        </div>
      `);
    }

    // High-z-index full-order popover on hover, or when a targeted/queued delivery or compacted ticket is expanded
    if (!popoverBubble && expandedCustId != null) {
      const exp = laidOut.find((b) => b.item.id === expandedCustId);
      if (exp && (exp.item.delivery || exp.layoutMode !== 'normal' || exp.scale < 0.72 || exp.item.icons.length >= 3)) {
        popoverBubble = exp;
      }
    }
    if (popoverBubble) {
      const { cust, ratio, icons, delivery } = popoverBubble.item;
      const totalItems = cust.items?.length || icons.reduce((sum, it) => sum + (it.qty || 1), 0);
      // The guide uses one additional three-column row in the popover solver.
      const pos = computePopoverPosition(popoverBubble, icons.length + (guidedBubble ? 3 : 0), delivery, vw, vh);
      let guideHtml = '';
      if (guidedBubble) {
        pos.width = Math.min(258, vw - 12);
        pos.left = Math.max(6, Math.min(vw - pos.width - 6, popoverBubble.bx - pos.width / 2));
        const { dish, remaining, hint, ready } = guide;
        const need = remaining.length ? `Need ${remaining.join(' + ')}` : dish && !hint ? 'Check prep stations' : '';
        const held = ready.length === 1 ? getItemShort(ready[0]) : `${ready.length} dishes`;
        guideHtml = `
          <div class="order-guide" id="order-guide">
            <div>${dish ? `<b>${esc(getItemShort(dish))}</b> ` : ''}${esc(need)}</div>
            <div class="order-guide-route">
              ${ready.length ? `<b>${esc(held)} in hand</b>` : ''}
              ${hint ? `<span>${esc(hint)}</span>` : ''}
            </div>
          </div>`;
      }
      const popTitle = delivery
        ? `DELIVERY ${cust.valueMult || 5}x`
        : cust.vip
          ? 'VIP ORDER'
          : icons.some((it) => it.wild)
            ? 'ANYTHING GOES'
            : 'FULL ORDER';
      parts.push(`
        <div class="cb-popover ${delivery ? 'delivery' : ''} ${cust.vip ? 'vip' : ''}" data-popover-cust="${cust.id}" style="left:${pos.left.toFixed(1)}px;top:${pos.top.toFixed(1)}px;width:${pos.width.toFixed(1)}px">
          <div class="cb-pop-head">
            ${patienceRing(ratio, 'cb-pop-ring')}
            <span class="cb-pop-title">${popTitle}</span>
            <span class="cb-pop-count">${totalItems} ${totalItems === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="cb-pop-grid ${delivery || icons.length >= 4 ? 'cols-3' : ''}">
            ${icons.map((it) => `
              <div class="cb-pop-item ${it.served ? 'done' : ''}">
                <span class="cb-icon ${it.served ? 'done' : ''} ${it.wild ? 'wild' : ''} ${it.by === 'red' || it.by === 'blue' ? `by-${it.by}` : ''}">
                  ${it.wild ? WILDCARD_SVG : getFoodIconSvg(it.itemId)}
                  ${it.qty > 1 ? `<span class="cb-qty">x${it.qty}</span>` : ''}
                  ${it.served ? `<span class="cb-check">${CHECK_SVG}</span>` : ''}
                </span>
                <span class="cb-pop-name">${esc(it.wild ? 'Any Dish' : getItemShort(it.itemId))}</span>
              </div>
            `).join('')}
          </div>
          ${guideHtml}
        </div>
      `);
    }

    // 3. Chef nameplates + live #1 Top Chef Crown + $ cash earned + callouts
    const topChefId = state.topChefId || null;
    for (const c of state.chefs || []) {
      const isMe = c.id === myPlayerId;
      const isTop = topChefId && topChefId === c.id;
      const cash = c.stats?.cashEarned || 0;
      if (!c.callout && !isTop && cash <= 0) continue;
      const p = sceneManager.project(c.x, 1.86 * (sceneManager.chefObjs.get(c.id)?.bodyGroup.scale.y ?? 1), c.y);
      if (!p) continue;
      parts.push(`
        <div class="chef-tag ${isMe ? 'me' : ''} ${isTop ? 'top-chef' : ''}" style="left:${p.x}px;top:${p.y}px">
          ${c.callout ? `<div class="chef-callout">${esc(c.callout.emoji)} ${esc(c.callout.text)}</div>` : ''}
          ${isTop || cash > 0 ? `<span class="chef-name-pill" style="--apron:${isTop ? '#ffd147' : c.apronColor}">${isTop ? '👑' : ''}${cash > 0 ? `<em class="chef-cash">${cash}</em>` : ''}</span>` : ''}
        </div>
      `);
    }

    // 4. Numbered Action Queue markers (1, 2, 3, 4) for local chef!
    const me = state.chefs?.find((c) => c.id === myPlayerId);
    if (me?.queue?.length) {
      me.queue.forEach((q, idx) => {
        const p = sceneManager.project(q.x + 0.5, q.walkOnly ? 0.25 : 1.25 + sceneManager.counterLift, q.y + 0.5);
        if (p) {
          parts.push(`<div class="queue-num ${q.walkOnly ? 'walk' : ''}" style="left:${p.x}px;top:${p.y}px">${q.walkOnly ? '👣' : idx + 1}</div>`);
        }
      });
    }

    // 5. Hover station tooltip
    if (this.hoverTooltip) {
      // Over a burning station the tip hangs below the appliance, clear of the flames
      const burning = state.stations.find((st) => st.onFire && st.x + 0.5 === this.hoverTooltip.x && st.y + 0.5 === this.hoverTooltip.y);
      const p = burning
        ? flameAnchor(sceneManager, burning)?.base
        : sceneManager.project(this.hoverTooltip.x, 1.38, this.hoverTooltip.y);
      if (p) {
        parts.push(`<div class="hover-tip ${burning ? 'below' : ''}" style="left:${p.x}px;top:${p.y}px">${esc(this.hoverTooltip.label)}</div>`);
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
      // A fire call-out rides above that station's tag, and goes the moment the fire is out
      let burning = null;
      if (pop.fireStationId !== null) {
        burning = state.stations.find((st) => st.id === pop.fireStationId);
        if (!burning?.onFire) {
          this.popups.splice(i, 1);
          continue;
        }
      }
      const flame = burning ? flameAnchor(sceneManager, burning) : null;
      if (burning && !flame) continue;
      const p = flame
        ? { x: flame.tip.x, y: flame.tip.y - t * 14 }
        : sceneManager.project(pop.worldX, 1.85 + t * 1.15, pop.worldY);
      if (p) {
        const opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
        const scale = t < 0.12 ? 0.6 + (t / 0.12) * 0.5 : t < 0.22 ? 1.1 - ((t - 0.12) / 0.1) * 0.1 : 1;
        const at = flame ? `--x:${p.x}px;--y:${p.y}px` : `left:${p.x}px;top:${p.y}px`;
        parts.push(`
          <div class="float-popup ${flame ? 'fire-call' : ''}" style="${at};opacity:${opacity.toFixed(2)};color:${pop.color};--s:${scale.toFixed(3)}">
            ${pop.head ? `<div class="fp-head ${pop.headTone || ''}">${esc(pop.head)}</div>` : ''}
            <div class="fp-main">${esc(pop.text)}</div>
            ${pop.sub ? `<div class="fp-sub">${esc(pop.sub)}</div>` : ''}
          </div>
        `);
      }
    }

    const nextHtml = parts.join('');
    if (nextHtml !== this._lastWorldHtml) {
      const activeEl = document.activeElement;
      const focusedId = activeEl instanceof Element && this.worldOverlay.contains(activeEl)
        ? activeEl.getAttribute('data-cust-id')
        : null;
      this.worldOverlay.innerHTML = nextHtml;
      this._lastWorldHtml = nextHtml;
      if (focusedId) {
        const nextFocus = this.worldOverlay.querySelector(`[data-cust-id="${focusedId}"]`);
        if (nextFocus instanceof HTMLElement) nextFocus.focus({ preventScroll: true });
      }
    }
  }
}
