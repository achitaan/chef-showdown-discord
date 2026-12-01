import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK_DT } from '../shared/constants.js';
import { ITEMS, RESTAURANTS, combineItems } from '../shared/recipes.js';
import { buildKitchenLayout } from '../shared/kitchens.js';
import {
  LEVELS,
  WORLDS,
  MAX_CAMPAIGN_STARS,
  getLevelById,
  getLevelsByWorld,
  getNextLevel,
  computeStarsForLevel,
} from '../shared/levels.js';
import { ChefShowdownSim } from '../shared/simulation.js';

function advance(sim, seconds) {
  const steps = Math.ceil(seconds / TICK_DT);
  for (let i = 0; i < steps; i++) sim.step(TICK_DT);
}

test('Campaign defines exactly 20 unique levels across 5 worlds (4 levels per world)', () => {
  assert.equal(WORLDS.length, 5);
  assert.equal(LEVELS.length, 20);
  assert.equal(MAX_CAMPAIGN_STARS, 60);

  const ids = new Set();
  const names = new Set();

  LEVELS.forEach((lv, idx) => {
    assert.equal(lv.number, idx + 1, `Level index ${idx} should have number ${idx + 1}`);
    assert.ok(!ids.has(lv.id), `Duplicate level id: ${lv.id}`);
    assert.ok(!names.has(lv.name), `Duplicate level name: ${lv.name}`);
    ids.add(lv.id);
    names.add(lv.name);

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

  for (const w of WORLDS) {
    const worldLevels = getLevelsByWorld(w.id);
    assert.equal(worldLevels.length, 4, `World ${w.id} should have exactly 4 levels`);
  }

  assert.equal(getNextLevel('lv1_diner_opening')?.number, 2);
  assert.equal(getNextLevel('lv19_nonnas_kitchen')?.number, 20);
  assert.equal(getNextLevel('lv20_grand_finale'), null);
});

test('All 20 levels build valid Co-op and mirrored Versus layouts with full BFS reachability', () => {
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  for (const lv of LEVELS) {
    const coop = buildKitchenLayout(lv.restaurantId, false, lv.layout);
    assert.equal(coop.width, 11);
    assert.equal(coop.height, 7);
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
      const isCorner = (st.x === 0 || st.x === 10) && (st.y === 0 || st.y === 6);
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
    assert.equal(vs.width, 23);
    assert.equal(vs.height, 7);
    const redCount = vs.stations.filter((s) => s.team === 'red').length;
    const blueCount = vs.stations.filter((s) => s.team === 'blue').length;
    assert.equal(redCount, blueCount, `${lv.id} Versus kitchens must be strictly mirrored`);
  }
});

test('Taco Cantina combination graph and Midnight Mercado (Lv 16) cooking & serving workflow', () => {
  assert.equal(combineItems('tortilla', 'cooked_carnitas'), 'street_taco');
  assert.equal(combineItems('street_taco', 'cheese'), 'cheesy_taco');
  const cs = combineItems('cheesy_taco', 'fresh_salsa');
  assert.equal(combineItems(cs, 'sliced_avocado'), 'supreme_taco');
  const ts = combineItems('street_taco', 'fresh_salsa');
  assert.equal(combineItems(ts, 'sliced_avocado'), 'fiesta_taco');
  assert.equal(combineItems('crispy_chips', 'sliced_avocado'), 'guac_chips');

  const sim = new ChefShowdownSim({
    levelId: 'lv16_midnight_mercado',
    mode: 'coop_rush',
    seed: 1616,
    players: [{ id: 'p1', name: 'FiestaChef', species: 'fox', hat: 'crown' }],
  });
  assert.equal(sim.restaurantId, 'taco_cantina');
  assert.equal(sim.levelNumber, 16);

  advance(sim, 3.0);
  const cust = sim.teams.coop.customers[0];
  cust.items = [{ itemId: 'street_taco', served: false }];
  cust.patience = 60;
  cust.maxPatience = 60;

  const stations = [...sim.stations.values()];
  const meatCrate = stations.find((s) => s.type === 'crate' && s.item === 'raw_carnitas');
  const tortCrate = stations.find((s) => s.type === 'crate' && s.item === 'tortilla');
  const grill = stations.find((s) => s.type === 'grill');
  const win = stations.find((s) => s.type === 'serve_window' && s.slotIndex === cust.slotIndex);

  assert.ok(sim.queueStationAction('p1', meatCrate.id));
  assert.ok(sim.queueStationAction('p1', grill.id));
  assert.ok(sim.queueStationAction('p1', tortCrate.id));
  advance(sim, 4.5);

  advance(sim, 4.0);
  assert.equal(grill.state, 'done');
  assert.equal(grill.item, 'cooked_carnitas');

  assert.ok(sim.queueStationAction('p1', grill.id));
  assert.ok(sim.queueStationAction('p1', win.id));
  advance(sim, 5.5);

  assert.equal(sim.teams.coop.ordersCompleted, 1);
  assert.ok(sim.teams.coop.score > 100);
});

test('All 20 levels restrict orders to their level menu and are playable by AI Sous-Chef', () => {
  for (const lv of LEVELS) {
    const sim = new ChefShowdownSim({
      levelId: lv.id,
      mode: 'coop_rush',
      duration: 45,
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
  }
});

test('computeStarsForLevel accurately evaluates 0 to 3 stars per level', () => {
  const lv1 = getLevelById('lv1_diner_opening');
  assert.equal(computeStarsForLevel(0, lv1), 0);
  assert.equal(computeStarsForLevel(349, lv1), 0);
  assert.equal(computeStarsForLevel(350, lv1), 1);
  assert.equal(computeStarsForLevel(650, lv1), 2);
  assert.equal(computeStarsForLevel(950, lv1), 3);

  const lv20 = getLevelById('lv20_grand_finale');
  assert.equal(computeStarsForLevel(719, lv20), 0);
  assert.equal(computeStarsForLevel(720, lv20), 1);
  assert.equal(computeStarsForLevel(1250, lv20), 2);
  assert.equal(computeStarsForLevel(1800, lv20), 3);
});
