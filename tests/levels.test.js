import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK_DT } from '../shared/constants.js';
import { ITEMS, RESTAURANTS, combineItems } from '../shared/recipes.js';
import { buildKitchenLayout } from '../shared/kitchens.js';
import {
  LEVELS,
  WORLDS,
  LEVEL_TIERS,
  LEVEL_MODIFIERS,
  MAX_CAMPAIGN_STARS,
  getLevelById,
  getLevelsByWorld,
  getLevelsByFilter,
  getNextLevel,
  computeStarsForLevel,
} from '../shared/levels.js';
import { ChefShowdownSim } from '../shared/simulation.js';

function advance(sim, seconds) {
  const steps = Math.ceil(seconds / TICK_DT);
  for (let i = 0; i < steps; i++) sim.step(TICK_DT);
}

test('Campaign contains the original three circuits and two selectable Festival shifts, worth 366 stars', () => {
  assert.equal(WORLDS.length, 10);
  assert.equal(LEVELS.length, 122);
  assert.equal(MAX_CAMPAIGN_STARS, 366);

  const ids = new Set();
  const names = new Set();
  const tierCounts = { tour: 0, pro: 0, master: 0, festival: 0 };

  LEVELS.forEach((lv, idx) => {
    assert.equal(lv.number, idx + 1, `Level index ${idx} should have number ${idx + 1}`);
    assert.ok(!ids.has(lv.id), `Duplicate level id: ${lv.id}`);
    assert.ok(!names.has(lv.name), `Duplicate level name: ${lv.name}`);
    ids.add(lv.id);
    names.add(lv.name);

    assert.ok(LEVEL_TIERS[lv.tier], `Invalid tier ${lv.tier} in ${lv.id}`);
    tierCounts[lv.tier] += 1;
    assert.ok(LEVEL_MODIFIERS[lv.modifier], `Invalid modifier ${lv.modifier} in ${lv.id}`);

    const rest = RESTAURANTS[lv.restaurantId];
    assert.ok(rest, `Unknown restaurantId ${lv.restaurantId} in ${lv.id}`);
    assert.ok(Array.isArray(lv.menuItems) && lv.menuItems.length >= 3, `${lv.id} must have at least 3 menu items`);

    const restMenuSet = new Set(rest.menu.map((m) => m.item));
    for (const itemId of lv.menuItems) {
      assert.ok(ITEMS[itemId]?.servable, `${itemId} in ${lv.id} must be servable`);
      assert.ok(restMenuSet.has(itemId), `${itemId} in ${lv.id} must exist in ${lv.restaurantId} menu`);
    }

    assert.equal(lv.starThresholds.length, 3);
    assert.ok(
      lv.starThresholds[0] < lv.starThresholds[1] && lv.starThresholds[1] < lv.starThresholds[2],
      `${lv.id} star thresholds must be strictly increasing`
    );
  });

  assert.equal(tierCounts.tour, 40, 'World Tour should have 40 levels (Lv 1–40)');
  assert.equal(tierCounts.pro, 40, 'Pro Circuit should have 40 levels (Lv 41–80)');
  assert.equal(tierCounts.master, 40, 'Master Gauntlet should have 40 levels (Lv 81–120)');

  for (const w of WORLDS) {
    const worldLevels = getLevelsByWorld(w.id);
    assert.equal(worldLevels.filter(l => l.tier !== 'festival').length, 12);
    assert.equal(worldLevels.length, ['burger_diner','sushi_bar'].includes(w.id) ? 13 : 12);
  }

  // Verify original 20 levels preserved intact
  assert.equal(getLevelById(1)?.id, 'lv1_diner_opening');
  assert.equal(getLevelById(20)?.id, 'lv20_grand_finale');
  assert.equal(getNextLevel('lv20_grand_finale')?.number, 21);
  assert.equal(getNextLevel('lv119_aurora_gelato_palace')?.number, 120);
  assert.deepEqual(getLevelsByFilter({tier:'festival'}).map(l=>l.name), ['Lantern Night Market','Sunset Grill']);
  assert.equal(getNextLevel('lv120_grand_discord_showdown')?.number, 121);
  assert.equal(getNextLevel('lv121_lantern_night_market')?.number, 122);
  assert.equal(getNextLevel('lv122_sunset_grill'), null);

  // Verify Lobby filter helper
  assert.equal(getLevelsByFilter({ worldId: 'ramen_house', tier: 'pro' }).length, 4);
  assert.equal(getLevelsByFilter({ search: '120' }).length, 1);
  assert.equal(getLevelsByFilter({ search: 'Tonkotsu' }).length, 1);
});

test('Festival shifts expose their own kitchens and equipment in both modes', () => {
  const sunset = getLevelById('lv122_sunset_grill');
  const market = getLevelById('lv121_lantern_night_market');
  assert.equal(sunset.setting, 'sunset_grill');
  assert.equal(market.setting, 'night_market');
  for (const versus of [false, true]) {
    const diner = buildKitchenLayout(sunset.restaurantId, versus, sunset.layout);
    const sushi = buildKitchenLayout(market.restaurantId, versus, market.layout);
    const count = (layout, type) => layout.stations.filter(s => s.type === type).length;
    const copies = versus ? 2 : 1;
    assert.equal(count(diner, 'grill'), 2 * copies);
    assert.equal(count(diner, 'fryer'), 2 * copies);
    assert.equal(count(diner, 'serve_window'), 4 * copies);
    assert.ok(count(sushi, 'rice_cooker') >= 2 * copies);
    assert.ok(count(sushi, 'chopping_board') >= copies);
  }
});

test('All campaign levels build valid Co-op and mirrored Versus layouts with full BFS reachability', () => {
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  for (const lv of LEVELS) {
    const coop = buildKitchenLayout(lv.restaurantId, false, lv.layout);
    const compact = ['lv1_diner_opening', 'lv5_bamboo_counter', 'lv121_lantern_night_market', 'lv122_sunset_grill'].includes(lv.id);
    assert.equal(coop.width, compact ? 8 : 11);
    assert.equal(coop.height, compact ? 10 : 7);
    if (lv.tier !== 'master') {
      assert.ok(coop.stations.every(s => s.x === 0 || s.y === 0 ||
        s.x === coop.width - 1 || s.y === coop.height - 1), lv.name + ' must have an open central aisle');
      const versus = buildKitchenLayout(lv.restaurantId, true, lv.layout);
      for (const st of versus.stations.filter(s => s.team === 'red' || s.team === 'blue')) {
        const x = st.team === 'blue' ? st.x - coop.width - 1 : st.x;
        assert.ok(x === 0 || x === coop.width-1 || st.y === 0 || st.y === coop.height-1,
          lv.name + ' must also leave both teams’ aisles open');
      }
    }
    assert.equal(coop.spawns.coop.length, 8, `${lv.id} should provide 8 walkable spawns`);

    // Build occupancy grid
    const occupied = new Set(coop.stations.map((s) => `${s.x},${s.y}`));
    assert.equal(occupied.size, coop.stations.length, `${lv.id} has overlapping station coordinates`);

    for (const sp of coop.spawns.coop) {
      assert.ok(!occupied.has(`${sp.x},${sp.y}`), `${lv.id} spawn (${sp.x},${sp.y}) collides with a station`);
    }

    // BFS from first spawn to verify single connected floor & zero trapped tiles
    const start = coop.spawns.coop[0];
    const visited = new Set([`${start.x},${start.y}`]);
    const queue = [start];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= coop.width || ny >= coop.height) continue;
        if (occupied.has(k) || visited.has(k)) continue;
        visited.add(k);
        queue.push({ x: nx, y: ny });
      }
    }

    // Every single empty floor tile must be reachable (no walled-off interior rooms!)
    let totalEmpty = 0;
    for (let y = 0; y < coop.height; y++) {
      for (let x = 0; x < coop.width; x++) {
        if (!occupied.has(`${x},${y}`)) {
          totalEmpty += 1;
          assert.ok(
            visited.has(`${x},${y}`),
            `${lv.id} has unreachable trapped floor tile at (${x},${y})`
          );
        }
      }
    }
    assert.ok(totalEmpty >= 20, `${lv.id} should have plenty of open floor space`);

    // Every interactive station (non-corner, non-pillar, non-divider) must be reachable!
    for (const st of coop.stations) {
      if (st.type === 'divider' || st.type === 'pillar') continue;
      const isCorner = (st.x === 0 || st.x === coop.width-1) && (st.y === 0 || st.y === coop.height-1);
      const cardinalReach = dirs.some(([dx, dy]) => visited.has(`${st.x + dx},${st.y + dy}`));
      const diagReach = diag.some(([dx, dy]) => visited.has(`${st.x + dx},${st.y + dy}`));
      if (isCorner) {
        assert.ok(cardinalReach || diagReach, `${lv.id} corner station ${st.id} is unreachable`);
      } else {
        assert.ok(cardinalReach, `${lv.id} station ${st.id} (${st.type}) has no reachable cardinal neighbor`);
      }
    }

    // Verify mirrored Versus layout parity
    const vs = buildKitchenLayout(lv.restaurantId, true, lv.layout);
    assert.equal(vs.width, coop.width * 2 + 1);
    assert.equal(vs.height, coop.height);
    for (const [team, slots] of Object.entries(vs.servingSlots)) {
      assert.equal(slots.length, 4);
      for (const slot of slots) assert.ok(vs.stations.some(s => s.team === team &&
        s.type === 'serve_window' && s.x === slot.x && s.y === slot.y && s.slotIndex === slot.slotIndex));
    }
    const redCount = vs.stations.filter((s) => s.team === 'red').length;
    const blueCount = vs.stations.filter((s) => s.team === 'blue').length;
    assert.equal(redCount, blueCount, `${lv.id} Versus kitchens must be strictly mirrored`);
  }
});

test('Combination graphs cover Taco Cantina plus all 5 new culinary worlds (Ramen, Bakery, BBQ, Dim Sum, Gelato)', () => {
  // Taco Cantina
  assert.equal(combineItems('tortilla', 'cooked_carnitas'), 'street_taco');
  assert.equal(combineItems('street_taco', 'cheese'), 'cheesy_taco');
  const cs = combineItems('cheesy_taco', 'fresh_salsa');
  assert.equal(combineItems(cs, 'sliced_avocado'), 'supreme_taco');
  assert.equal(combineItems('crispy_chips', 'sliced_avocado'), 'guac_chips');

  // Ramen House
  const sr = combineItems('cooked_noodles', 'broth_base');
  assert.equal(sr, 'shoyu_ramen');
  const er = combineItems(sr, 'soft_egg');
  assert.equal(er, 'egg_ramen');
  const rec = combineItems(er, 'sliced_chashu');
  assert.equal(combineItems(rec, 'chopped_scallion'), 'tonkotsu_deluxe');

  // Donut Bakery
  const gd = combineItems('plain_donut', 'sugar_glaze');
  assert.equal(gd, 'glazed_donut');
  assert.equal(combineItems(gd, 'sliced_strawberry'), 'berry_donut');
  const cd = combineItems('plain_donut', 'choco_frosting');
  assert.equal(combineItems(cd, 'sprinkles'), 'party_sprinkle_donut');

  // BBQ Smokehouse
  const ribs = combineItems('smoked_ribs', 'bbq_sauce');
  assert.equal(ribs, 'bbq_ribs');
  const rs = combineItems(ribs, 'coleslaw');
  assert.equal(combineItems(rs, 'golden_cornbread'), 'pitmaster_platter');
  const bb = combineItems('smoked_brisket', 'bun');
  assert.equal(combineItems(bb, 'bbq_sauce'), 'pulled_bbq_sandwich');

  // Dim Sum Teahouse (including forgiving order-independent Imperial path!)
  assert.equal(combineItems('bao_dough', 'pork_filling'), 'raw_pork_bao');
  const hg = combineItems('wonton_wrap', 'minced_shrimp');
  assert.equal(hg, 'raw_har_gow');
  assert.equal(combineItems(hg, 'pork_filling'), 'raw_imperial_dim_sum');
  assert.equal(combineItems('raw_pork_bao', 'minced_shrimp'), 'raw_imperial_dim_sum');

  // Gelato Parlor
  const vc = combineItems('vanilla_gelato', 'waffle_cone');
  assert.equal(vc, 'vanilla_cone');
  assert.equal(combineItems(vc, 'sprinkles'), 'sprinkle_cone');
  const cf = combineItems('vanilla_gelato', 'choco_sauce');
  const cb = combineItems(cf, 'sliced_banana');
  assert.equal(combineItems(cb, 'sliced_strawberry'), 'grand_banana_split');
});

test('All campaign levels restrict orders to their level menu and are playable by AI Sous-Chef', () => {
  for (const lv of LEVELS) {
    const sim = new ChefShowdownSim({
      levelId: lv.id,
      mode: 'coop_rush',
      duration: 50,
      aiHelper: true,
      seed: 1000 + lv.number,
      players: [{ id: 'human', name: 'CampaignTester' }],
    });

    const allowed = new Set(lv.menuItems);
    for (const order of sim.orderDeck.slice(0, 25)) {
      for (const itemId of order.items) {
        assert.ok(
          allowed.has(itemId),
          `${lv.id} spawned disallowed item ${itemId} (allowed: ${lv.menuItems.join(', ')})`
        );
      }
    }

    advance(sim, 36);
    assert.ok(
      sim.teams.coop.dishesServed >= 1,
      `AI Sous-Chef should serve at least 1 dish on Level ${lv.number} (${lv.name}), got ${sim.teams.coop.dishesServed}`
    );

    const snap = sim.getSnapshot();
    assert.equal(snap.levelId, lv.id);
    assert.equal(snap.levelNumber, lv.number);
    assert.equal(snap.levelName, lv.name);
    assert.equal(snap.levelTier, lv.tier);
    assert.equal(snap.levelModifier.id, lv.modifier);
  }
});

// Longest stretch of play with no dish served anywhere (the AI is the only chef working)
function longestServeGap(sim, seconds) {
  let served = 0;
  let lastAt = 0;
  let longest = 0;
  let t = 0;
  const steps = Math.ceil(seconds / TICK_DT);
  for (let i = 0; i < steps && sim.phase !== 'finished'; i++) {
    sim.step(TICK_DT);
    t += TICK_DT;
    if (sim.phase !== 'playing') {
      lastAt = t;
      continue;
    }
    const now = Object.values(sim.teams).reduce((sum, team) => sum + team.dishesServed, 0);
    if (now !== served) {
      served = now;
      lastAt = t;
    }
    longest = Math.max(longest, t - lastAt);
  }
  return { longest, served };
}

test('AI chefs never stall on any level: Sous-Chef, mirrored Versus rival and opposing-side rival', () => {
  // Before the fix 19 of 122 levels went 45+ s without a dish (Lantern Night Market: 120+ s),
  // with counters full of partial rolls and fresh nori nobody had ordered.
  const MAX_GAP = 45;
  const runs = [
    { mode: 'coop_rush', seconds: 150, players: [{ id: 'human', name: 'Idle' }], aiHelper: true },
    { mode: 'versus', seconds: 150, players: [{ id: 'human', name: 'Idle', team: 'red' }] },
    { mode: 'versus', seconds: 105, players: [{ id: 'human', name: 'Idle', team: 'blue' }] },
  ];
  const stalls = [];
  for (const run of runs) {
    for (const lv of LEVELS) {
      const sim = new ChefShowdownSim({
        levelId: lv.id,
        mode: run.mode,
        duration: run.seconds,
        aiHelper: run.aiHelper,
        seed: 1000 + lv.number,
        players: run.players,
      });
      const { longest, served } = longestServeGap(sim, run.seconds);
      if (longest > MAX_GAP || served < 4) {
        stalls.push(`${run.mode} L${lv.number} ${lv.id}: ${served} served, longest gap ${longest.toFixed(1)} s`);
      }
    }
  }
  assert.deepEqual(stalls, []);
});

test('computeStarsForLevel accurately evaluates 0 to 3 stars across Tour, Pro, and Master levels', () => {
  const lv1 = getLevelById('lv1_diner_opening');
  assert.equal(computeStarsForLevel(0, lv1), 0);
  assert.equal(computeStarsForLevel(349, lv1), 0);
  assert.equal(computeStarsForLevel(350, lv1), 1);
  assert.equal(computeStarsForLevel(650, lv1), 2);
  assert.equal(computeStarsForLevel(950, lv1), 3);

  const lv120 = getLevelById(120);
  const [s1, s2, s3] = lv120.starThresholds;
  assert.equal(computeStarsForLevel(s1 - 1, lv120), 0);
  assert.equal(computeStarsForLevel(s1, lv120), 1);
  assert.equal(computeStarsForLevel(s2, lv120), 2);
  assert.equal(computeStarsForLevel(s3, lv120), 3);
});
