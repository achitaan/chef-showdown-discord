// Client UI presentation helpers for Chef Showdown original stages, Server Pass unlocks,
// player XP/level, and original-style help rules. Uses shared/showdownStages.js as the
// single source of truth for stages, thresholds, and XP math.

import {
  SHOWDOWN_KITCHENS,
  SHOWDOWN_STAGES,
  SERVER_PASS,
  getShowdownStage,
  isShowdownMode,
  isStageUnlocked,
  nextUnlock,
  serverPass,
  playerLevel,
  matchXp,
} from '@shared/showdownStages.js';
import { ITEMS } from '@shared/recipes.js';
import { getFoodIconSvg } from '../foodIcons.js';

export {
  SHOWDOWN_KITCHENS,
  SHOWDOWN_STAGES,
  SERVER_PASS,
  getShowdownStage,
  isShowdownMode,
  isStageUnlocked,
  nextUnlock,
  serverPass,
  playerLevel,
  matchXp,
};

export const SHOWDOWN_MODES = ['showdown_classic', 'versus_shared'];
export const OVERCOOKED_MODES = ['coop_rush', 'endless', 'versus'];

export const DIFFICULTY_STYLES = {
  normal: { label: 'NORMAL', color: '#e6007a', border: '#ff2b95' },
  chill:  { label: 'CHILL',  color: '#00a8b5', border: '#4ef3ff' },
  pro:    { label: 'PRO',    color: '#7c3aed', border: '#a78bfa' },
  versus: { label: 'VERSUS', color: '#d9480f', border: '#ff922b' },
};

// 3D thumbnail themes and modelled dishes for each of the 10 original stages.
export const SHOWDOWN_STAGE_VISUALS = {
  sa_burger_normal: { thumbTheme: 'burger_diner', mainDish: 'classic_burger',  sideDish: 'crispy_fries',    emblem: 'classic_burger',  icon: 'classic_burger',  variant: 1 },
  sa_sushi_normal:  { thumbTheme: 'sushi_street', mainDish: 'salmon_nigiri',   sideDish: 'matcha_tea',      emblem: 'salmon_nigiri',   icon: 'salmon_nigiri',   variant: 2 },
  sa_burger_pro:    { thumbTheme: 'burger_diner', mainDish: 'deluxe_burger',   sideDish: 'soda',            emblem: 'deluxe_burger',   icon: 'deluxe_burger',   variant: 3 },
  sa_happy_pro:     { thumbTheme: 'happy_hour',   mainDish: 'berry_milkshake', sideDish: 'agua_fresca',     emblem: 'berry_milkshake', icon: 'berry_milkshake', variant: 4 },
  sa_waffle_chill:  { thumbTheme: 'waffle_lodge', mainDish: 'plain_waffle',    sideDish: 'caramel_latte',   emblem: 'plain_waffle',    icon: 'plain_waffle',    variant: 5 },
  sa_waffle_pro:    { thumbTheme: 'waffle_lodge', mainDish: 'maple_waffle',    sideDish: 'berry_waffle',    emblem: 'maple_waffle',    icon: 'maple_waffle',    variant: 6 },
  vs_burger:        { thumbTheme: 'burger_diner', mainDish: 'classic_burger',  sideDish: 'soda',            emblem: 'crispy_fries',    icon: 'crispy_fries',    variant: 7 },
  vs_sushi:         { thumbTheme: 'sushi_street', mainDish: 'salmon_nigiri',   sideDish: 'sushi_rice',      emblem: 'salmon_nigiri',   icon: 'salmon_nigiri',   variant: 8 },
  vs_happy:         { thumbTheme: 'happy_hour',   mainDish: 'agua_fresca',     sideDish: 'italian_soda',    emblem: 'agua_fresca',     icon: 'agua_fresca',     variant: 9 },
  vs_waffle:        { thumbTheme: 'waffle_lodge', mainDish: 'berry_waffle',    sideDish: 'caramel_latte',   emblem: 'berry_waffle',    icon: 'berry_waffle',    variant: 10 },
};

// Cosmetic skins from the original Server Pass ladder (reward IDs only).
export const SKIN_CATALOG = {
  chef_roadie:      { name: 'Chef Roadie',      short: 'Roadie',      primary: '#e6493a', accent: '#ffd147', hat: 'toque' },
  sushi_apprentice: { name: 'Sushi Apprentice', short: 'Apprentice',  primary: '#2d8cf0', accent: '#ff7043', hat: 'headband' },
  casual_roadie:    { name: 'Casual Roadie',    short: 'Casual',      primary: '#27c0bc', accent: '#fff0c2', hat: 'cap' },
  chef_belle:       { name: 'Chef Belle',       short: 'Chef Belle',  primary: '#e6007a', accent: '#ffd966', hat: 'beret' },
  trash_roadie:     { name: 'Trash Roadie',     short: 'Trash',       primary: '#64748b', accent: '#84cc16', hat: 'toque' },
  messy_roadie:     { name: 'Messy Roadie',     short: 'Messy',       primary: '#f97316', accent: '#fef08a', hat: 'toque' },
  chef_funguy:      { name: 'Chef Funguy',      short: 'Funguy',      primary: '#dc2626', accent: '#fff7ed', hat: 'shroom' },
  sushi_master:     { name: 'Sushi Master',     short: 'Master',      primary: '#1e293b', accent: '#f59e0b', hat: 'headband' },
};

export function getSkinIconSvg(skinId) {
  const s = SKIN_CATALOG[skinId] || { primary: '#e6007a', accent: '#ffd15a', hat: 'toque' };
  let hat = `<path d="M13 24v-4c-5-2-4-10 2-10 2-5 12-5 14 0 6 0 7 8 2 10v4z" fill="#fffaf0" stroke="#1e2430" stroke-width="2.2" stroke-linejoin="round"/>`;
  if (s.hat === 'headband') {
    hat = `<rect x="12" y="15" width="24" height="7" rx="3" fill="${s.accent}" stroke="#1e2430" stroke-width="2"/><circle cx="24" cy="18.5" r="2.2" fill="#fff"/>`;
  } else if (s.hat === 'beret') {
    hat = `<ellipse cx="24" cy="17" rx="14" ry="7" fill="${s.primary}" stroke="#1e2430" stroke-width="2"/><path d="M24 10V7" stroke="#1e2430" stroke-width="2.2" stroke-linecap="round"/>`;
  } else if (s.hat === 'shroom') {
    hat = `<path d="M10 22C10 10 38 10 38 22Z" fill="${s.primary}" stroke="#1e2430" stroke-width="2.2"/><circle cx="18" cy="16" r="2.6" fill="#fff"/><circle cx="27" cy="14" r="2.8" fill="#fff"/><circle cx="32" cy="19" r="2" fill="#fff"/>`;
  } else if (s.hat === 'cap') {
    hat = `<path d="M12 21c0-8 24-8 24 0z" fill="${s.primary}" stroke="#1e2430" stroke-width="2"/><path d="M10 21h28" stroke="#1e2430" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 48 48" class="food-svg skin-svg" aria-hidden="true">
    <circle cx="24" cy="24" r="21" fill="${s.primary}" stroke="#1e2430" stroke-width="2.4"/>
    <path d="M12 40c1.5-8 6-12 12-12s10.5 4 12 12" fill="${s.accent}" stroke="#1e2430" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="9.5" fill="#fff3dc" stroke="#1e2430" stroke-width="2"/>
    <circle cx="20.5" cy="24.5" r="1.5" fill="#1e2430"/><circle cx="27.5" cy="24.5" r="1.5" fill="#1e2430"/>
    <path d="M21 28.2q3 2.8 6 0" fill="none" stroke="#1e2430" stroke-width="1.8" stroke-linecap="round"/>
    ${hat}
  </svg>`;
}

export function getShowdownStagesForMode(mode) {
  const m = mode === 'versus_shared' ? 'versus_shared' : 'showdown_classic';
  return SHOWDOWN_STAGES.filter((s) => s.mode === m);
}

export function getKitchenInfo(kitchenId) {
  return SHOWDOWN_KITCHENS[kitchenId] || SHOWDOWN_KITCHENS.burger_diner;
}

export function getStageVisual(stageId) {
  return SHOWDOWN_STAGE_VISUALS[stageId] || SHOWDOWN_STAGE_VISUALS.sa_burger_normal;
}

export function describeReward(rewardId) {
  const stage = getShowdownStage(rewardId);
  if (stage) {
    const vis = getStageVisual(stage.id);
    const kitchen = getKitchenInfo(stage.kitchen);
    const diff = DIFFICULTY_STYLES[stage.difficulty]?.label || stage.difficulty.toUpperCase();
    return {
      id: stage.id,
      kind: 'stage',
      name: stage.name,
      shortName: `${kitchen.name} (${diff[0] + diff.slice(1).toLowerCase()})`,
      sub: stage.mode === 'versus_shared' ? 'Versus Stage' : `Score Attack · ${diff}`,
      track: stage.unlock.track,
      xp: stage.unlock.xp,
      iconSvg: getFoodIconSvg(vis.icon),
    };
  }
  const skin = SKIN_CATALOG[rewardId];
  const passRow = SERVER_PASS.find((r) => r.free.includes(rewardId) || r.gold.includes(rewardId));
  const track = passRow?.gold.includes(rewardId) ? 'gold' : 'free';
  return {
    id: rewardId,
    kind: 'skin',
    name: skin?.name || rewardId.replace(/_/g, ' '),
    shortName: skin?.short || skin?.name || rewardId,
    sub: 'Chef Skin',
    track,
    xp: passRow?.xp ?? 0,
    iconSvg: getSkinIconSvg(rewardId),
  };
}

// Resolve Server Pass state from live lobby or fallback context.
export function resolveServerPass(ctx = {}) {
  const raw = ctx.lobby?.serverPass || ctx.serverPass || null;
  if (raw && typeof raw.xp === 'number') {
    const xp = Math.max(0, Math.floor(raw.xp));
    const fallback = serverPass(xp);
    return {
      xp,
      track: {
        free: Array.isArray(raw.track?.free) ? raw.track.free : fallback.track.free,
        gold: Array.isArray(raw.track?.gold) ? raw.track.gold : fallback.track.gold,
      },
      next: raw.next !== undefined ? raw.next : fallback.next,
      unlockAll: raw.unlockAll === true,
      overrideStageIds: Array.isArray(raw.overrideStageIds) ? raw.overrideStageIds : [],
    };
  }
  const fallbackXp = Math.max(0, Math.floor(Number(ctx.localServerXp) || 0));
  return serverPass(fallbackXp);
}

// Resolve local player level & XP from live lobby or fallback context.
export function resolvePlayerProgress(ctx = {}) {
  const rawXp = ctx.lobby?.playerXp ?? ctx.playerXp ?? ctx.localPlayerXp ?? 0;
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));
  const rawLevel = ctx.lobby?.playerLevel ?? ctx.playerLevel ?? ctx.localPlayerLevel;
  const level = Number.isFinite(Number(rawLevel)) && Number(rawLevel) >= 1
    ? Math.floor(Number(rawLevel))
    : playerLevel(xp);
  const xpIntoLevel = xp % 10;
  const xpPerLevel = 10;
  return { xp, level, xpIntoLevel, xpPerLevel };
}

// Find the next upcoming reward for a specific track ('free' | 'gold'), preferring the very next milestone.
export function getNextTrackReward(passXp, track) {
  const row = SERVER_PASS.find((r) => r.xp > passXp && r[track]?.length > 0);
  if (!row) return null;
  const id = row[track][0];
  return {
    ...describeReward(id),
    xp: row.xp,
    xpToGo: Math.max(0, row.xp - passXp),
  };
}

// Compute the current tier progress fraction between the previous milestone and the next milestone.
export function getNextMilestoneProgress(pass) {
  if (!pass?.next) return { pct: 100, prevXp: pass?.xp || 0, targetXp: pass?.xp || 0, xpToGo: 0 };
  const prevRow = [...SERVER_PASS].reverse().find((r) => r.xp <= pass.xp);
  const prevXp = prevRow ? prevRow.xp : 0;
  const span = Math.max(1, pass.next.xp - prevXp);
  const pct = Math.max(0, Math.min(100, ((pass.xp - prevXp) / span) * 100));
  return { pct, prevXp, targetXp: pass.next.xp, xpToGo: pass.next.xpToGo };
}

// List rewards unlocked when server XP moves from prevXp to nextXp.
export function computeNewlyUnlocked(prevXp, nextXp) {
  if (!(nextXp > prevXp)) return [];
  const ids = [];
  for (const row of SERVER_PASS) {
    if (row.xp > prevXp && row.xp <= nextXp) {
      ids.push(...row.free, ...row.gold);
    }
  }
  return ids.map(describeReward);
}

// Total number of unlockable items on the entire Server Pass ladder.
export const TOTAL_PASS_REWARDS = SERVER_PASS.reduce((sum, r) => sum + r.free.length + r.gold.length, 0);

// Human-friendly item name for Showdown menu displays (handles new showdown dishes cleanly).
const SHOWDOWN_ITEM_LABELS = {
  classic_burger: 'Burger',
  crispy_fries: 'Fries',
  soda: 'Soda',
  salad: 'Salad',
  salad_burger: 'Salad Burger',
  sushi_rice: 'Rice',
  salmon_nigiri: 'Salmon Sushi',
  omelette_sushi: 'Omelette Sushi',
  matcha_tea: 'Green Tea',
  milkshake: 'Milkshake',
  root_beer: 'Root Beer',
  coffee: 'Coffee',
  soft_drink: 'Soft Drink',
  agua_fresca: 'Agua Fresca',
  plain_waffle: 'Plain Waffle',
  waffle_cream: 'Cream Waffle',
  maple_waffle: 'Syrup Waffle',
  hot_chocolate: 'Hot Chocolate',
  sprinkle_chocolate: 'Sprinkle Cocoa',
  marshmallow_chocolate: 'Marshmallow Cocoa',
};

const SHOWDOWN_ITEM_ICON_FALLBACK = {
  salad: 'chopped_lettuce',
  salad_burger: 'deluxe_burger',
  omelette_sushi: 'tuna_nigiri',
  milkshake: 'berry_milkshake',
  root_beer: 'italian_soda',
  coffee: 'caramel_latte',
  soft_drink: 'ramune_soda',
  waffle_cream: 'berry_waffle',
  hot_chocolate: 'caramel_latte',
  sprinkle_chocolate: 'caramel_latte',
  marshmallow_chocolate: 'caramel_latte',
};

export function getShowdownDishLabel(itemId) {
  return SHOWDOWN_ITEM_LABELS[itemId] || ITEMS[itemId]?.name || itemId.replace(/_/g, ' ');
}

export function getShowdownDishIconSvg(itemId) {
  return getFoodIconSvg(SHOWDOWN_ITEM_ICON_FALLBACK[itemId] || itemId);
}

// Original-style Chef Showdown rules for both Lobby Help and in-game HUD Help.
export const SHOWDOWN_HELP_RULES = [
  { title: 'Click to Move & Cook', text: 'Click stations, customers, or floor tiles to move and queue actions (WASD + Space also works).' },
  { title: 'Direct Cooking & Prep', text: 'Grill patties, fry fries, or transform ingredients directly on boards — no timed chopping needed.' },
  { title: 'Trash Unwanted Items', text: 'Drop unwanted or burnt items in the trash bin. Trashing a burnt item clears a burning appliance.' },
  { title: 'Hot Plates Hold Items', text: 'Place finished dishes on hot plates to save them for later and stay ahead of the rush.' },
  { title: 'Unsure (?) Customers', text: 'Customers with a ? ticket accept ANY dish on the menu — serve whatever is ready fastest!' },
  { title: 'Partial Orders & Tips', text: 'Deliver one dish at a time! Partial orders still keep customers happy, and happy customers tip more.' },
  { title: '3 Lives (Score Attack)', text: 'Score Attack runs endless escalating rounds. Don’t let 3 customers walk out, or the kitchen closes!' },
  { title: '99s Shared Kitchen (Versus)', text: 'Both teams cook in one kitchen for 99 seconds — the last dish delivered on a ticket steals the whole order!' },
];
