import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK_DT } from '../shared/constants.js';
import { combineItems, RESTAURANTS } from '../shared/recipes.js';
import { buildKitchenLayout } from '../shared/kitchens.js';
import { ChefShowdownSim } from '../shared/simulation.js';

function advance(sim, seconds) {
  const steps = Math.ceil(seconds / TICK_DT);
  for (let i = 0; i < steps; i++) sim.step(TICK_DT);
}

test('All 4 restaurants build valid, non-overlapping layouts for Co-op and Versus', () => {
  for (const restId of Object.keys(RESTAURANTS)) {
    const coop = buildKitchenLayout(restId, false);
    assert.equal(coop.width, 11);
    assert.equal(coop.height, 7);
    assert.ok(coop.stations.length > 20);

    const vs = buildKitchenLayout(restId, true);
    assert.equal(vs.width, 23);
    assert.equal(vs.height, 7);
    const redCount = vs.stations.filter((s) => s.team === 'red').length;
    const blueCount = vs.stations.filter((s) => s.team === 'blue').length;
    const dividerCount = vs.stations.filter((s) => s.team === 'divider' || s.type === 'divider').length;
    assert.equal(redCount, blueCount, `Mirrored Versus kitchens should have equal stations for ${restId}`);
    assert.equal(dividerCount, 7);
  }
});

test('Recipe combination graph covers all 4 restaurants cleanly', () => {
  // Burger Diner
  assert.equal(combineItems('bun', 'cooked_patty'), 'classic_burger');
  assert.equal(combineItems('classic_burger', 'cheese'), 'cheeseburger');
  const cl = combineItems('cheeseburger', 'chopped_lettuce');
  assert.equal(combineItems(cl, 'chopped_tomato'), 'deluxe_burger');

  // Sushi Bar
  assert.equal(combineItems('sushi_rice', 'sliced_salmon'), 'salmon_nigiri');
  const nr = combineItems('nori', 'sushi_rice');
  const km = combineItems(nr, 'sliced_cucumber');
  assert.equal(km, 'kappa_maki');
  assert.equal(combineItems(km, 'sliced_avocado'), 'california_roll');

  // Waffle Bistro
  assert.equal(combineItems('plain_waffle', 'maple_syrup'), 'maple_waffle');
  const wb = combineItems('plain_waffle', 'sliced_strawberry');
  const bw = combineItems(wb, 'whipped_cream');
  assert.equal(bw, 'berry_waffle');
  assert.equal(combineItems(bw, 'choco_sauce'), 'royal_waffle');

  // Pizzeria
  const ds = combineItems('dough', 'tomato_sauce');
  const rm = combineItems(ds, 'mozzarella');
  assert.equal(rm, 'raw_margherita');
  const rp = combineItems(rm, 'pepperoni');
  assert.equal(rp, 'raw_pepperoni');
  assert.equal(combineItems(rp, 'sliced_mushroom'), 'raw_supreme_pizza');
});

test('Full Burger Diner action queue: grab patty -> grill -> smart swap -> combine with bun -> serve customer', () => {
  const sim = new ChefShowdownSim({
    restaurantId: 'burger_diner',
    mode: 'coop_rush',
    seed: 42,
    players: [{ id: 'p1', name: 'Ricky', species: 'raccoon', hat: 'toque' }],
  });

  advance(sim, 3.0); // pass countdown -> playing, customer spawned
  assert.equal(sim.phase, 'playing');
  assert.ok(sim.teams.coop.customers.length >= 1);

  // Force customer order to classic_burger for deterministic end-to-end verification
  const cust = sim.teams.coop.customers[0];
  cust.items = [{ itemId: 'classic_burger', served: false }];
  cust.patience = 60;
  cust.maxPatience = 60;

  const stations = [...sim.stations.values()];
  const pattyCrate = stations.find((s) => s.type === 'crate' && s.item === 'raw_patty');
  const bunCrate = stations.find((s) => s.type === 'crate' && s.item === 'bun');
  const grill = stations.find((s) => s.type === 'grill');
  const serveWin = stations.find((s) => s.type === 'serve_window' && s.slotIndex === cust.slotIndex);

  // Queue: Grab Patty -> Put on Grill -> Grab Bun!
  assert.ok(sim.queueStationAction('p1', pattyCrate.id));
  assert.ok(sim.queueStationAction('p1', grill.id));
  assert.ok(sim.queueStationAction('p1', bunCrate.id));

  advance(sim, 4.5); // Chef walks around island, puts patty on grill, grabs bun!
  const chef = sim.chefs.get('p1');
  assert.equal(chef.hands[0], 'bun');
  assert.ok(grill.state === 'cooking' || grill.state === 'done');

  // Wait for patty to finish cooking
  advance(sim, 4.2);
  assert.equal(grill.state, 'done');
  assert.equal(grill.item, 'cooked_patty');

  // Click grill while holding bun -> auto-combines into classic_burger!
  assert.ok(sim.queueStationAction('p1', grill.id));
  assert.ok(sim.queueStationAction('p1', serveWin.id));
  advance(sim, 5.0);

  assert.equal(sim.teams.coop.ordersCompleted, 1);
  assert.equal(sim.teams.coop.dishesServed, 1);
  assert.ok(sim.teams.coop.score > 100);
  assert.equal(chef.hands[0], null);
});

test('Food burning -> kitchen fire -> extinguisher dousing workflow', () => {
  const sim = new ChefShowdownSim({
    restaurantId: 'burger_diner',
    mode: 'coop_rush',
    seed: 123,
    players: [{ id: 'p1', name: 'FireChef' }],
  });
  advance(sim, 2.8);

  const grill = [...sim.stations.values()].find((s) => s.type === 'grill');
  const extStand = [...sim.stations.values()].find((s) => s.type === 'extinguisher_stand');
  const chef = sim.chefs.get('p1');
  chef.hands[0] = 'raw_patty';

  sim.queueStationAction('p1', grill.id);
  advance(sim, 3.0);
  assert.equal(grill.state, 'cooking');

  // Let it cook (3.8s), burn (+6.2s), and catch fire (+4.2s)
  advance(sim, 15.5);
  assert.equal(grill.onFire, true, 'Overcooked grill should ignite into kitchen fire');

  // Grab extinguisher & put out the fire!
  sim.queueStationAction('p1', extStand.id);
  sim.queueStationAction('p1', grill.id);
  advance(sim, 5.5);

  assert.equal(grill.onFire, false, 'Fire should be extinguished');
  assert.equal(sim.teams.coop.firesExtinguished, 1);
  assert.equal(chef.stats.firesPutOut, 1);
});

test('Endless Shift wave completion -> Upgrade Shop -> Buy Upgrade -> Wave 2 transition', () => {
  const sim = new ChefShowdownSim({
    restaurantId: 'waffle_bistro',
    mode: 'endless',
    seed: 99,
    players: [{ id: 'p1', name: 'WaffleBoss' }],
  });
  advance(sim, 2.6);
  sim.teams.coop.coins = 500;
  sim.timeRemaining = 0.2;
  advance(sim, 0.4);

  assert.equal(sim.phase, 'shop');
  assert.equal(sim.buyUpgrade('p1', 'speed'), true);
  assert.equal(sim.teams.coop.upgrades.speed, 1);
  assert.equal(sim.teams.coop.coins, 340);

  sim.markShopReady('p1');
  assert.equal(sim.wave, 2);
  assert.equal(sim.phase, 'countdown');
});

test('Showdown PvP gives both teams identical fair orders and supports AI rivals + powerups', () => {
  const sim = new ChefShowdownSim({
    restaurantId: 'burger_diner',
    mode: 'versus',
    duration: 30,
    seed: 777,
    players: [{ id: 'p1', name: 'RedPlayer', team: 'red' }],
  });

  // Auto-spawned AI rival on Team Blue!
  const blueChefs = [...sim.chefs.values()].filter((c) => c.team === 'blue');
  assert.equal(blueChefs.length, 1);
  assert.equal(blueChefs[0].isAI, true);

  advance(sim, 3.0);
  // Both teams received the exact same first order!
  assert.deepEqual(
    sim.teams.red.customers[0].items.map((i) => i.itemId),
    sim.teams.blue.customers[0].items.map((i) => i.itemId)
  );

  // Test powerup activation
  sim.teams.red.heldPowerup = 'speed_rush';
  assert.equal(sim.activatePowerup('p1'), true);
  assert.ok(sim.teams.red.speedRushTimer > 7);

  // Let match run past full 30s duration so AI rival cooks & match finishes
  advance(sim, 30.5);
  assert.equal(sim.phase, 'finished');
  assert.ok(sim.teams.blue.dishesServed >= 1, `AI Blue rival should serve at least 1 dish (got ${sim.teams.blue.dishesServed})`);
});

test('AI Sous-Chef successfully serves orders in all 10 restaurants', () => {
  for (const restId of Object.keys(RESTAURANTS)) {
    const sim = new ChefShowdownSim({
      restaurantId: restId,
      mode: 'showdown_classic',
      duration: 45,
      aiHelper: true,
      seed: 2026,
      players: [{ id: 'human', name: 'Tester' }],
    });
    advance(sim, 38);
    assert.ok(
      sim.teams.coop.dishesServed >= 1,
      `AI Sous-Chef should serve dishes in ${restId} (got ${sim.teams.coop.dishesServed})`
    );
  }
});

test('Discord Chef Showdown Classic mode enforces 3 patience strikes and ends cleanly on hearts_depleted', () => {
  const sim = new ChefShowdownSim({
    levelId: 'lv1_diner_opening',
    mode: 'showdown_classic',
    seed: 55,
    players: [{ id: 'p1', name: 'ClassicChef' }],
  });
  assert.equal(sim.teams.coop.hearts, 3);
  assert.equal(sim.teams.coop.maxHearts, 3);

  advance(sim, 3.0);
  // Force 3 angry walkouts
  for (let strike = 1; strike <= 3; strike++) {
    if (sim.teams.coop.customers.length === 0) {
      sim._spawnCustomerForTeam('coop');
    }
    sim.teams.coop.customers[0].patience = 0.05;
    advance(sim, 0.15);
    assert.equal(sim.teams.coop.hearts, 3 - strike);
  }
  assert.equal(sim.phase, 'finished');
  assert.equal(sim.finishReason, 'hearts_depleted');
});

test('Instant Auto-Combine on pickup, Auto-Prep chopping while walking away, Double-Serve bonus, Showtime Fever, and Top Chef Podium', () => {
  const sim = new ChefShowdownSim({
    levelId: 'lv1_diner_opening',
    mode: 'showdown_classic',
    seed: 88,
    players: [
      { id: 'p1', name: 'TopChef' },
      { id: 'p2', name: 'HelperChef' },
    ],
  });
  advance(sim, 3.0);

  const chef = sim.chefs.get('p1');
  const stations = [...sim.stations.values()];
  const cheeseCrate = stations.find((s) => s.type === 'crate' && s.item === 'cheese');
  const board = stations.find((s) => s.type === 'chopping_board');

  // 1. Instant Auto-Combine on crate pickup: holding classic_burger + clicking cheese crate -> cheeseburger!
  chef.hands = ['classic_burger', null];
  assert.ok(sim.queueStationAction('p1', cheeseCrate.id, true));
  advance(sim, 3.5);
  assert.equal(chef.hands[0], 'cheeseburger', 'Picking up cheese while holding classic_burger must auto-combine');

  // 2. Auto-Prep Chopping while chef taps away to walk on the floor!
  chef.hands = ['lettuce', null];
  assert.ok(sim.queueStationAction('p1', board.id, true));
  advance(sim, 3.0);
  // Walk away mid-chop (or right after placing) via tap-to-walk floor command!
  if (board.item === 'lettuce') {
    assert.ok(sim.queueWalkTile('p1', 5, 2));
    assert.equal(board.state, 'chopping', 'Board must stay in Auto-Prep chopping state when chef sprints away');
    advance(sim, 3.5);
    assert.equal(board.item, 'chopped_lettuce', 'Auto-Prep board should finish chopping lettuce automatically');
    assert.equal(board.state, 'idle');
  } else {
    // Chef stood long enough to finish with 2x boost
    assert.equal(chef.hands[0], 'chopped_lettuce');
  }

  // 3. Double-Serve Bonus (+$35) & Showtime Fever (5x streak) + Top Chef Podium!
  let feverEmitted = false;
  let doubleServeEmitted = false;
  const win0 = stations.find((s) => s.type === 'serve_window' && s.slotIndex === 0);

  for (let i = 0; i < 5; i++) {
    sim.teams.coop.customers = [{
      id: 900 + i,
      team: 'coop',
      slotIndex: 0,
      x: 2.5,
      y: -0.65,
      species: 'cat',
      name: 'Mochi',
      vip: false,
      items: i === 0
        ? [{ itemId: 'classic_burger', served: false }, { itemId: 'soda', served: false }]
        : [{ itemId: 'soda', served: false }],
      patience: 45,
      maxPatience: 45,
      spawnedAt: sim.elapsedTime,
    }];
    chef.hands = i === 0 ? ['classic_burger', 'soda'] : ['soda', null];
    chef.x = 2.5;
    chef.y = 1.5;
    sim._tryServeAtWindow(chef, win0);
    const snap = sim.getSnapshot();
    if (snap.events.some((e) => e.type === 'double_serve')) doubleServeEmitted = true;
    if (snap.events.some((e) => e.type === 'showtime_fever')) feverEmitted = true;
  }

  assert.equal(doubleServeEmitted, true, 'Serving 2 dishes in one counter stop must trigger double_serve bonus');
  assert.equal(feverEmitted, true, 'Reaching 5x streak must trigger showtime_fever');
  assert.equal(sim.teams.coop.feverActive, true);
  assert.equal(chef.stats.doubleServes, 1);

  const finalSnap = sim.getSnapshot();
  assert.equal(finalSnap.topChefId, 'p1', 'Top earner should wear the #1 Crown');
  assert.equal(finalSnap.podium[0].id, 'p1');
  assert.ok(finalSnap.podium[0].cashEarned > 0);
});


test('A chef can serve two single-dish tickets at the same counter stop', () => {
  const sim = new ChefShowdownSim({ players: [{ id: 'chef' }] });
  const chef = sim.chefs.get('chef');
  const counter = [...sim.stations.values()].find((s) => s.type === 'serve_window');
  sim.teams.coop.customers = ['soda', 'classic_burger'].map((itemId, i) => ({
    id: i + 1, slotIndex: i, patience: 30, maxPatience: 40,
    items: [{ itemId, served: false }],
  }));
  chef.hands = ['soda', 'classic_burger'];
  sim._tryServeAtWindow(chef, counter);
  assert.equal(sim.teams.coop.ordersCompleted, 2);
  assert.equal(chef.stats.doubleServes, 1);
});

test('Unattended board completes prep after the chopping chef disconnects', () => {
  const sim = new ChefShowdownSim({ levelId: 1, players: [{ id: 'cook' }, { id: 'friend' }] });
  advance(sim, 3);
  const stations = [...sim.stations.values()];
  const crate = stations.find((s) => s.type === 'crate' && s.item === 'lettuce');
  const board = stations.find((s) => s.type === 'chopping_board');
  sim.queueStationAction('cook', crate.id);
  sim.queueStationAction('cook', board.id);
  for (let i = 0; i < 200 && !board.reservedBy; i++) sim.step(TICK_DT);
  assert.equal(board.reservedBy, 'cook');

  sim.removeChef('cook');
  advance(sim, 4);
  assert.equal(board.item, 'chopped_lettuce');
  assert.equal(board.reservedBy, null);
  assert.ok(sim.queueStationAction('friend', board.id));
  advance(sim, 5);
  assert.ok(sim.chefs.get('friend').hands.includes('chopped_lettuce'));
});

test('Floor taps respect the action queue, its limit, and explicit replacement', () => {
  const sim = new ChefShowdownSim({ levelId: 1, players: [{ id: 'cook' }] });
  advance(sim, 3);
  const chef = sim.chefs.get('cook');
  const bun = [...sim.stations.values()].find((s) => s.type === 'crate' && s.item === 'bun');
  const [first, second] = sim.layout.spawns.coop;
  assert.ok(sim.queueStationAction('cook', bun.id));
  assert.ok(sim.queueWalkTile('cook', first.x, first.y));
  assert.ok(sim.queueWalkTile('cook', second.x, second.y));
  assert.ok(sim.queueWalkTile('cook', first.x, first.y));
  assert.equal(sim.queueWalkTile('cook', second.x, second.y), false);
  advance(sim, 12);
  assert.ok(chef.hands.includes('bun'));
  assert.equal(chef.actionQueue.length, 0);
  assert.deepEqual([chef.x, chef.y], [first.x + 0.5, first.y + 0.5]);

  assert.ok(sim.queueStationAction('cook', bun.id));
  assert.equal(sim.queueWalkTile('cook', bun.x, bun.y, true), false);
  assert.equal(chef.actionQueue[0].stationId, bun.id);
  assert.ok(sim.queueWalkTile('cook', second.x, second.y, true));
  assert.equal(chef.actionQueue.length, 1);
  advance(sim, 5);
  assert.deepEqual([chef.x, chef.y], [second.x + 0.5, second.y + 0.5]);
  assert.equal(chef.hands.filter(Boolean).length, 1);
});
