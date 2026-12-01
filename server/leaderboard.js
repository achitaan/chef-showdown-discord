import fs from 'fs';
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
    mode: 'coop_rush',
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
];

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

    const clean = {
      id: `lb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      restaurantId: String(entry.restaurantId || 'burger_diner'),
      levelId: entry.levelId ? String(entry.levelId).slice(0, 40) : null,
      levelNumber: entry.levelNumber ? Math.max(1, Math.min(20, Math.round(Number(entry.levelNumber)))) : null,
      mode: String(entry.mode || 'coop_rush'),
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

    this.entries.push(clean);
    // Keep top 500 entries overall sorted by score
    this.entries.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    if (this.entries.length > 500) {
      this.entries = this.entries.slice(0, 500);
    }
    this._save();
    return clean;
  }

  query({ restaurantId = 'all', mode = 'all', guildId = null, soloOnly = false, limit = 20 } = {}) {
    let list = this.entries;
    if (restaurantId && restaurantId !== 'all') {
      list = list.filter((e) => e.restaurantId === restaurantId);
    }
    if (mode && mode !== 'all') {
      list = list.filter((e) => e.mode === mode);
    }
    if (guildId) {
      list = list.filter((e) => e.guildId === guildId);
    }
    if (soloOnly) {
      list = list.filter((e) => e.teamSize === 1);
    }
    return list
      .slice()
      .sort((a, b) => b.score - a.score || b.wave - a.wave)
      .slice(0, Math.max(1, Math.min(50, limit)));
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
