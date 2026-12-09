import fs from 'fs';
import { LEVELS } from '../shared/levels.js';
import { GAME_MODES } from '../shared/constants.js';
import { getShowdownStage } from '../shared/showdownStages.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');

const SEED_ENTRIES = [
  {
    id: 'seed_1',
    restaurantId: 'burger_diner',
    mode: 'coop_rush',
    score: 1840,
    dishesServed: 14,
    maxStreak: 9,
    wave: 1,
    teamSize: 2,
    players: ['Chef Ricky', 'Mochi'],
    guildId: 'global',
    guildName: 'The Grill Guild',
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'seed_2',
    restaurantId: 'burger_diner',
    mode: 'coop_rush',
    score: 1420,
    dishesServed: 11,
    maxStreak: 6,
    wave: 1,
    teamSize: 1,
    players: ['Solo Sous'],
    guildId: 'global',
    guildName: 'Midnight Snackers',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'seed_3',
    restaurantId: 'sushi_bar',
    mode: 'coop_rush',
    score: 1690,
    dishesServed: 12,
    maxStreak: 8,
    wave: 1,
    teamSize: 2,
    players: ['Wasabi', 'Bao'],
    guildId: 'global',
    guildName: 'Izakaya Crew',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'seed_4',
    restaurantId: 'waffle_bistro',
    mode: 'coop_rush',
    score: 1580,
    dishesServed: 11,
    maxStreak: 7,
    wave: 1,
    teamSize: 2,
    players: ['Maple', 'Pip'],
    guildId: 'global',
    guildName: 'Brunch Bunch',
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'seed_5',
    restaurantId: 'taco_cantina',
    levelId: 'lv16_midnight_mercado',
    levelNumber: 16,
    mode: 'coop_rush',
    score: 1710,
    dishesServed: 12,
    maxStreak: 8,
    wave: 1,
    teamSize: 2,
    players: ['Chili', 'Cinnamon'],
    guildId: 'global',
    guildName: 'Fiesta Kitchen',
    createdAt: Date.now() - 60000000,
  },
  {
    id: 'seed_6',
    restaurantId: 'pizzeria',
    levelId: 'lv20_grand_finale',
    levelNumber: 20,
    mode: 'showdown_classic',
    score: 1890,
    dishesServed: 12,
    maxStreak: 8,
    wave: 1,
    teamSize: 3,
    players: ['Barnaby', 'Felix', 'Biscuit'],
    guildId: 'global',
    guildName: 'Brick Oven Club',
    createdAt: Date.now() - 43200000,
  },
  {
    id: 'seed_7',
    restaurantId: 'ramen_house',
    levelId: 'lv24_tonkotsu_grand_hall',
    levelNumber: 24,
    mode: 'showdown_classic',
    score: 2140,
    dishesServed: 14,
    maxStreak: 10,
    wave: 1,
    teamSize: 2,
    players: ['Noodle', 'Miso'],
    guildId: 'global',
    guildName: 'Midnight Broth Bar',
    createdAt: Date.now() - 36000000,
  },
  {
    id: 'seed_8',
    restaurantId: 'donut_bakery',
    levelId: 'lv28_sprinkle_gala_bakery',
    levelNumber: 28,
    mode: 'showdown_classic',
    score: 1960,
    dishesServed: 13,
    maxStreak: 9,
    wave: 1,
    teamSize: 2,
    players: ['Boba', 'Pip'],
    guildId: 'global',
    guildName: 'Sugar Ring Squad',
    createdAt: Date.now() - 28000000,
  },
  {
    id: 'seed_9',
    restaurantId: 'bbq_smokehouse',
    levelId: 'lv32_pitmaster_rodeo',
    levelNumber: 32,
    mode: 'showdown_classic',
    score: 2380,
    dishesServed: 15,
    maxStreak: 11,
    wave: 1,
    teamSize: 3,
    players: ['Barnaby', 'Ricky', 'Pepper'],
    guildId: 'global',
    guildName: 'Hickory Pit Crew',
    createdAt: Date.now() - 20000000,
  },
  {
    id: 'seed_10',
    restaurantId: 'dim_sum',
    levelId: 'lv36_imperial_dim_sum_hall',
    levelNumber: 36,
    mode: 'showdown_classic',
    score: 2290,
    dishesServed: 14,
    maxStreak: 10,
    wave: 1,
    teamSize: 2,
    players: ['Bao', 'Dumpling'],
    guildId: 'global',
    guildName: 'Jade Teahouse',
    createdAt: Date.now() - 14000000,
  },
  {
    id: 'seed_11',
    restaurantId: 'gelato_parlor',
    levelId: 'lv120_grand_discord_showdown',
    levelNumber: 120,
    mode: 'showdown_classic',
    score: 3150,
    dishesServed: 19,
    maxStreak: 14,
    wave: 1,
    teamSize: 4,
    players: ['Ricky', 'Mochi', 'Felix', 'Bao'],
    guildId: 'global',
    guildName: 'Showdown Legends',
    createdAt: Date.now() - 7200000,
  },
  {
    id: 'seed_12',
    restaurantId: 'sushi_bar',
    levelId: 'lv8_omakase_grand',
    levelNumber: 8,
    mode: 'versus_shared',
    team: 'blue',
    score: 1320,
    dishesServed: 9,
    maxStreak: 0,
    wave: 1,
    teamSize: 2,
    players: ['Wasabi', 'Pip'],
    guildId: 'global',
    guildName: 'Izakaya Crew',
    createdAt: Date.now() - 3600000,
  },
];

const VALID_MODES = new Set(Object.keys(GAME_MODES));
const TEAM_MODES = new Set(Object.keys(GAME_MODES).filter((id) => GAME_MODES[id].teams));

// Unknown or missing modes fall back to Endless; the team only means something in a team mode
export function normalizeLeaderboardMode(mode) {
  const id = String(mode || '').trim();
  return VALID_MODES.has(id) ? id : 'showdown_classic';
}

export class LeaderboardStore {
  constructor(filePath = DATA_FILE) {
    this.filePath = filePath;
    this.entries = [];
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.entries = parsed;
          return;
        }
      }
    } catch {
      // Fallback to seed data on read/parse error
    }
    this.entries = [...SEED_ENTRIES];
    this._save();
  }

  _save() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.entries, null, 2), 'utf8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  recordScore(entry) {
    const score = Math.max(0, Math.round(Number(entry.score) || 0));
    if (score <= 0) return null;

    const mode = normalizeLeaderboardMode(entry.mode);
    const clean = {
      id: `lb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      restaurantId: String(entry.restaurantId || 'burger_diner'),
      stageId: getShowdownStage(entry.stageId)?.mode === mode ? entry.stageId : null,
      levelId: entry.levelId ? String(entry.levelId).slice(0, 48) : null,
      levelNumber: entry.levelNumber ? Math.max(1, Math.min(LEVELS.length, Math.round(Number(entry.levelNumber)))) : null,
      mode,
      team: TEAM_MODES.has(mode) && (entry.team === 'red' || entry.team === 'blue') ? entry.team : null,
      score,
      dishesServed: Math.max(0, Math.round(Number(entry.dishesServed) || 0)),
      maxStreak: Math.max(0, Math.round(Number(entry.maxStreak) || 0)),
      wave: Math.max(1, Math.round(Number(entry.wave) || 1)),
      teamSize: Math.max(1, Math.round(Number(entry.teamSize) || 1)),
      players: Array.isArray(entry.players)
        ? entry.players.slice(0, 8).map((n) => String(n).slice(0, 24))
        : ['Chef'],
      guildId: String(entry.guildId || 'global').slice(0, 40),
      guildName: String(entry.guildName || 'Kitchen Crew').slice(0, 32),
      createdAt: Date.now(),
    };
    if (entry.unlockBypass === true && clean.stageId) clean.unlockBypass = true;

    this.entries.push(clean);
    // Keep top 500 entries overall sorted by score
    this.entries.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    // Old, high campaign scores must not evict the current week's guild records.
    const week = weeklyStart();
    const retained = new Set(this.entries.slice(0,500));
    const guildBests = new Set();
    for (const row of this.entries) {
      if (!row.stageId || row.createdAt < week) continue;
      const key = `${row.stageId}:${row.guildId}`;
      if (!guildBests.has(key)) { guildBests.add(key); retained.add(row); }
    }
    this.entries = [...retained];
    this._save();
    return clean;
  }

  query({ restaurantId = 'all', mode = 'all', guildId = null, stageId = null, soloOnly = false, limit = 20 } = {}) {
    let list = this.entries;
    if (restaurantId && restaurantId !== 'all') {
      list = list.filter((e) => e.restaurantId === restaurantId);
    }
    if (mode && mode !== 'all') {
      const wanted = String(mode);
      list = list.filter((e) => normalizeLeaderboardMode(e.mode) === wanted);
    }
    if (guildId) {
      list = list.filter((e) => e.guildId === guildId);
    }
    if (soloOnly) {
      list = list.filter((e) => e.teamSize === 1);
    }
    list = list.slice().sort((a,b) => b.score-a.score || b.wave-a.wave);
    if (stageId) {
      const week = weeklyStart(), seen = new Set();
      list = list.filter(e => {
        if (e.stageId !== stageId || e.createdAt < week || seen.has(e.guildId)) return false;
        seen.add(e.guildId);
        return true;
      });
    }
    return list.slice(0, Math.max(1, Math.min(50, limit)));
  }

  getTopServers(limit = 10) {
    const byGuild = new Map();
    for (const e of this.entries) {
      const key = e.guildName || 'Kitchen Crew';
      const cur = byGuild.get(key) || { guildName: key, bestScore: 0, totalDishes: 0, runs: 0 };
      if (e.score > cur.bestScore) cur.bestScore = e.score;
      cur.totalDishes += e.dishesServed || 0;
      cur.runs += 1;
      byGuild.set(key, cur);
    }
    return [...byGuild.values()]
      .sort((a, b) => b.bestScore - a.bestScore)
      .slice(0, limit);
  }
}

export function weeklyStart(now = Date.now()) {
  const date = new Date(now);
  date.setUTCHours(0,0,0,0);
  return date.getTime() - date.getUTCDay()*86400000;
}
