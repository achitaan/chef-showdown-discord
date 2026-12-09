import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LEVELS } from '../shared/levels.js';
import { TICK_DT, GAME_MODES } from '../shared/constants.js';
import { combineItems, ITEMS, RESTAURANTS, RESTAURANT_LIST } from '../shared/recipes.js';
import { buildKitchenLayout, KITCHEN_SPECS } from '../shared/kitchens.js';
import { SHOWDOWN_STAGES, roundRules } from '../shared/showdownStages.js';
import { ChefShowdownSim } from '../shared/simulation.js';

function advance(sim, seconds) {
  const steps = Math.ceil(seconds / TICK_DT);
  for (let i = 0; i < steps; i++) sim.step(TICK_DT);
}

// Clear Classic rounds with instant single-dish orders until `round` is reached
function playToRound(sim, round) {
  const team = sim.teams.coop;
  const chef = [...sim.chefs.values()][0];
  while (sim.round < round) {
    team.customers = [];
    const cust = sim._spawnCustomerForTeam('coop', { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
    cust.items[0].served = true;
    sim._completeCustomerOrder(chef, team, cust);
  }
  return sim.getSnapshot();
}

function serveWindowFor(sim, cust) {
  return [...sim.stations.values()].find((s) => s.type === 'serve_window' && s.slotIndex === cust.slotIndex);
}

const reference = JSON.parse(readFileSync(new URL('./fixtures/position-spec.json', import.meta.url),'utf8')).maps;
const measuredStages = {sd_burger:['sa_burger_normal','sa_burger_pro','vs_burger'], sd_sushi:['sa_sushi_normal','vs_sushi']};
function measuredSim(id) {
  const stage = SHOWDOWN_STAGES.find(s => s.id === id);
  const sim = new ChefShowdownSim({stageId:id, mode:stage.mode, seed:1, players:[{id:'cook'}]});
  sim.phase = 'playing';
  return sim;
}

test('Measured kitchens: exact reference cells, supports, aisle-facing use tiles and reachable spawns', () => {
  const directions = {'+X':[1,0],'-X':[-1,0],'+Z':[0,1],'-Z':[0,-1]};
  for (const [key,ids] of Object.entries(measuredStages)) for (const id of ids) {
    const ref = reference[key], sim = measuredSim(id), snap = sim.getSnapshot();
    assert.deepEqual([snap.mapKey,snap.width,snap.height],[key,...ref.grid]);
    const working = snap.stations.filter(s => s.type !== 'counter');
    assert.equal(working.length,ref.proposedStations.length,id);
    for (const {cell:[x,y],type,frontTowardAisle,supportXYZ,slotIndex} of ref.proposedStations) {
      const st = working.find(st => st.x === x && st.y === y);
      assert.equal(st?.type, id === 'sa_burger_pro' && type === 'salad_station' ? 'salad_transform' : type, `${id} at ${x},${y}`);
      assert.deepEqual(st.supportXYZ,supportXYZ);
      assert.equal(st.frontTowardAisle,frontTowardAisle);
      assert.equal(st.slotIndex,slotIndex ?? null);
      const [dx,dy] = directions[frontTowardAisle];
      assert.ok(sim.queueStationAction('cook',st.id,true));
      assert.deepEqual(sim.chefs.get('cook').actionQueue[0].targetTile,{x:x+dx,y:y+dy});
    }
    const spawns = [...ref.spawnCells,...(sim.sharedKitchen ? [] : ref.reachability.retainExtraClassicSpawns)];
    assert.deepEqual(sim.layout.spawns.coop.map(({x,y}) => [x,y]),spawns);
    for (let y=0;y<snap.height;y++) for (let x=0;x<snap.width;x++) {
      const aisle = x>=1 && x<=6 && y>=1 && y<=8;
      assert.equal(sim._isTileWalkable(x,y,'coop'),aisle);
      if (aisle) for (const [sx,sy] of spawns) assert.ok(sim._findPath(sx,sy,x,y,'coop'));
    }
  }
});

test('Measured kitchens: customer anchors and taps use all four reference windows', () => {
  for (const [key,ids] of Object.entries(measuredStages)) for (const id of ids) {
    const sim = measuredSim(id);
    sim.round = 3; // four active slots; Versus uses elapsed time instead
    sim.elapsedTime = 10;
    for (let i=0;i<4;i++) {
      const cust = sim._spawnCustomerForTeam('coop');
      const win = reference[key].proposedStations.find(s => s.slotIndex === cust.slotIndex);
      assert.deepEqual([cust.x,0,cust.y],win.buyerFootXYZ);
      assert.ok(sim.queueCustomerAction('cook',cust.id,true));
      const action = sim.chefs.get('cook').actionQueue[0];
      assert.deepEqual([action.stationX,action.stationY],win.cell);
    }
    assert.equal(new Set(sim.teams.coop.customers.map(c => c.slotIndex)).size,4);
  }
});

test('Measured kitchens: both hotplates can hold and return different items independently', () => {
  for (const ids of Object.values(measuredStages)) for (const id of ids) {
    const sim = measuredSim(id), chef = sim.chefs.get('cook');
    const plates = [...sim.stations.values()].filter(s => s.type === 'hotplate');
    assert.equal(plates.length,2,id);
    const items = sim.activeMenu.slice(0,2).map(m => m.item);
    chef.hands = [...items];
    const use = st => {
      assert.ok(sim.queueStationAction('cook',st.id));
      assert.notEqual(advanceUntil(sim,6,() => !chef.actionQueue.length),Infinity);
    };
    plates.forEach(use);
    assert.deepEqual(plates.map(s => s.item),items);
    assert.deepEqual(chef.hands,[null,null]);
    plates.slice().reverse().forEach(use);
    assert.deepEqual(chef.hands,[items[1],items[0]]);
    assert.deepEqual(plates.map(s => s.item),[null,null]);
  }
});

test('Unmeasured layouts retain pre-reference byte hashes: all campaign levels, Happy Hour and Waffle Lodge', () => {
  const hash = layouts => createHash('sha256').update(JSON.stringify(layouts)).digest('hex');
  assert.equal(hash(LEVELS.flatMap(l => [false,true].map(v => buildKitchenLayout(l.restaurantId,v,l.layout)))),
    '5e69556351cd4c3c9b1bdbd095f3b4368592378438659aaf9f9dbbb756a46f04');
  assert.equal(hash(SHOWDOWN_STAGES.filter(s => ['happy_hour','waffle_lodge'].includes(s.kitchen))
    .map(s => buildKitchenLayout(s.restaurantId,false,s.layout))),
    '8ba035c8b4b0396b6e8b20ccd87e4967cea6c1c84c380e9a795a6f4cd4bfa3a0');
});

test('Every original stage resolves real restaurant and kitchen records without leaking campaign menus', () => {
  for (const stage of SHOWDOWN_STAGES) {
    const restaurant = RESTAURANTS[stage.restaurantId];
    assert.ok(restaurant, `${stage.id}: missing ${stage.restaurantId} restaurant`);
    assert.ok(Object.hasOwn(KITCHEN_SPECS,stage.restaurantId), `${stage.id}: missing kitchen record`);
    const sim = new ChefShowdownSim({stageId:stage.id, mode:stage.mode});
    assert.equal(sim.restaurant,restaurant);
    assert.deepEqual(sim.activeMenu,stage.menu);
    if (stage.kitchen === 'happy_hour') {
      assert.deepEqual(restaurant.menu.map(m => m.item),stage.menu.map(m => m.item));
      assert.deepEqual(buildKitchenLayout('happy_hour').stations.map(s => s.type),sim.layout.stations.map(s => s.type));
    }
    if (stage.kitchen === 'waffle_lodge') {
      assert.ok(!sim.activeMenu.some(m => m.item === 'berry_waffle'));
      assert.ok(RESTAURANTS.waffle_bistro.menu.some(m => m.item === 'berry_waffle'));
      assert.ok(!RESTAURANTS.waffle_bistro.menu.some(m => m.item === 'hot_chocolate'));
    }
  }
  assert.throws(() => buildKitchenLayout('missing_kitchen'), /unknown kitchen/i);
  assert.throws(() => new ChefShowdownSim({mode:'coop_rush',restaurantId:'happy_hour'}),/campaign restaurant/i);
  assert.equal(RESTAURANT_LIST.length,10);
});

test('All ten original menus are servable using only queued station interactions and timed cooking', () => {
  const paths = {
    classic_burger:['patty_source','grill',6,'grill','bun_station'],
    crispy_fries:['fryer',8,'fryer'], soda:['soda_dispenser',5,'soda_dispenser'],
    salad:['salad_station'], salad_burger:['patty_source','grill',6,'grill','bun_station','salad_transform'],
    sushi_rice:['rice_cooker'], salmon_nigiri:['rice_cooker','salmon_board'],
    omelette_sushi:['rice_cooker','omelette_board','nori_board'], matcha_tea:['tea_pot',5,'tea_pot'],
    plain_waffle:['waffle_iron',6,'waffle_iron'], waffle_cream:['waffle_iron',6,'waffle_iron','topping_station'],
    maple_waffle:['waffle_iron',6,'waffle_iron','syrup_station'], hot_chocolate:['choc_heater',11,'choc_heater'],
    sprinkle_chocolate:['choc_heater',11,'choc_heater','topping_station'],
    marshmallow_chocolate:['choc_heater',11,'choc_heater','marshmallow_station'],
  };
  for (const stage of SHOWDOWN_STAGES) for (const {item,price} of stage.menu) {
    const sim = new ChefShowdownSim({stageId:stage.id, mode:stage.mode, seed:42, players:[{id:'cook'}]});
    sim.phase = 'playing';
    const line = sim.teams.coop, chef = sim.chefs.get('cook');
    line.spawnCooldown = 1000;
    const cust = sim._spawnCustomerForTeam('coop',{items:[item],basePatience:300});
    let path = paths[item];
    if (stage.kitchen === 'happy_hour') {
      const station = 'gen_'+({soft_drink:'drink',agua_fresca:'aguafresca',root_beer:'rootbeer'}[item] || item);
      path = [station,4,station];
    } else if (item === 'salad' && stage.difficulty === 'pro') path = ['salad_transform'];
    for (const action of [...path,'serve_window']) {
      if (typeof action === 'number') { advance(sim,action+.05); continue; }
      const st = action === 'serve_window' ? serveWindowFor(sim,cust) : [...sim.stations.values()].find(s => s.type === action);
      assert.ok(st,`${stage.id}/${item}: missing ${action}`);
      assert.ok(sim.queueStationAction('cook',st.id),`${st.type} unreachable`);
      assert.notEqual(advanceUntil(sim,6,() => !chef.actionQueue.length),Infinity);
    }
    assert.equal(sim.teams[chef.team].score,price+4,`${stage.id}/${item}: not served for its stage price`);
  }
});

test('Original appliances: portions, non-burning drinks, decay, burn/fire and trash reset', () => {
  const fixture = id => {
    const sim = new ChefShowdownSim({stageId:id, players:[{id:'c'}]});
    const st = type => [...sim.stations.values()].find(s => s.type === type);
    return { sim, st, use:type => sim._interactWithStation(sim.chefs.get('c'),st(type)), tick:t => sim._updateStations(t) };
  };
  const sushi = fixture('sa_sushi_normal');
  assert.equal(sushi.st('rice_cooker').portions,3);
  for (let i=0;i<3;i++) { assert.ok(sushi.use('rice_cooker')); sushi.use('trash'); }
  sushi.use('rice_cooker'); sushi.tick(9); assert.equal(sushi.st('rice_cooker').state,'cooking');
  sushi.tick(1); sushi.tick(500); assert.equal(sushi.st('rice_cooker').portions,3);
  const waffle = fixture('sa_waffle_pro');
  waffle.use('choc_heater'); waffle.tick(10); assert.notEqual(waffle.st('choc_heater').state,'done');
  waffle.tick(1); waffle.tick(119); assert.equal(waffle.st('choc_heater').item,'hot_chocolate');
  waffle.tick(1); assert.equal(waffle.st('choc_heater').item,null);
  const burger = fixture('sa_burger_pro');
  burger.use('soda_dispenser'); burger.tick(4); assert.equal(burger.st('soda_dispenser').state,'brewing');
  burger.tick(1); burger.tick(1000); assert.equal(burger.st('soda_dispenser').item,'soda');
  burger.use('fryer'); burger.tick(7); assert.equal(burger.st('fryer').state,'done');
  burger.tick(7); burger.tick(4.2); assert.equal(burger.st('fryer').onFire,true);
  assert.ok(burger.use('fryer')); assert.ok(burger.use('trash')); assert.equal(burger.st('fryer').state,'idle');
  assert.equal(burger.st('fryer').onFire,false);
});

test('Stage catalogue, intro scripts, Pro deliveries and late repeating scripts', () => {
  assert.deepEqual(SHOWDOWN_STAGES.map(s => s.menu.length),[4,4,5,6,4,6,4,4,6,4]);
  assert.equal(new Set(SHOWDOWN_STAGES.map(s => s.id)).size,10);
  for (const stage of SHOWDOWN_STAGES) {
    assert.ok(stage.menu.every(m => ITEMS[m.item] && m.price > 0));
    const sim = new ChefShowdownSim({stageId:stage.id, mode:stage.mode, aiHelper:true, players:[{id:'a'}]});
    const snap = sim.getSnapshot();
    assert.deepEqual([snap.stageId,snap.difficulty,snap.levelId],[stage.id,stage.difficulty,null]);
    assert.equal(snap.chefs.length,1);
    assert.ok(snap.height > snap.width);
    assert.ok(snap.stations.every(s => s.x === 0 || s.y === 0 || s.x === snap.width-1 || s.y === snap.height-1));
    const line = sim.teams.coop;
    if (stage.mode === 'versus_shared') {
      sim.elapsedTime = 9;
      const tickets = Array.from({length:9},() => { line.customers=[]; return sim._spawnCustomerForTeam('coop'); });
      assert.ok(tickets.some(c => c.special === 'anything_goes' && c.fixedValue === 10));
      assert.ok(tickets.some(c => c.special === 'delivery' && c.maxPatience === stage.versus.deliveryPatience && c.valueMult === 5));
      continue;
    }
    if (stage.difficulty !== 'pro') {
      const tickets = Array.from({length:4},() => { line.customers=[]; return sim._spawnCustomerForTeam('coop').items[0].itemId; });
      assert.deepEqual(tickets,stage.menu.map(m => m.item));
    } else {
      assert.ok(line.roundOrdersTarget >= 6 && line.roundOrdersTarget <= 8);
      for (const round of [8,13]) {
        sim.round = round; line.customers=[];
        assert.deepEqual(sim._spawnCustomerForTeam('coop').items.map(it => it.itemId),stage.delivery);
        assert.equal(line.customers[0].valueMult,5);
      }
    }
    const r18 = roundRules(stage,18), r21 = roundRules(stage,21);
    assert.equal(r18.count,r21.count); assert.ok(r21.multiplier > r18.multiplier);
    assert.ok(r21.patience[0] <= r18.patience[0]);
  }
});

test('All campaign restaurants build valid, non-overlapping layouts for Co-op and mirrored Versus', () => {
  for (const {id:restId} of RESTAURANT_LIST) {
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

  advance(sim, 3.2); // team modes count down for 3.0 s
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
  for (const {id:restId} of RESTAURANT_LIST) {
    const sim = new ChefShowdownSim({
      restaurantId: restId,
      mode: 'coop_rush',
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

// === AI SOUS-CHEF STALL REGRESSIONS ===
// Replace the dining room with scripted tickets that wait for as long as the test needs
function scriptOrders(sim, tickets) {
  const team = sim.teams.coop;
  team.customers = [];
  for (const items of tickets) {
    sim._spawnCustomerForTeam('coop', { items, basePatience: 600, species: 'cat', name: 'Tester' });
  }
  team.spawnCooldown = 1e9;
}

function aiSousChef(sim) {
  return [...sim.chefs.values()].find((c) => c.isAI);
}

function advanceUntil(sim, maxSeconds, done) {
  const steps = Math.ceil(maxSeconds / TICK_DT);
  for (let i = 0; i < steps; i++) {
    sim.step(TICK_DT);
    if (done()) return i * TICK_DT;
  }
  return Infinity;
}

function nightMarketSim() {
  const sim = new ChefShowdownSim({
    levelId: 'lv121_lantern_night_market',
    mode: 'coop_rush',
    duration: 400,
    aiHelper: true,
    seed: 1121,
    players: [{ id: 'human', name: 'Idle' }],
  });
  advance(sim, 2.5);
  assert.equal(sim.phase, 'playing');
  return sim;
}

test('AI Sous-Chef bins a held partial no order needs instead of looping on fresh nori', () => {
  const sim = nightMarketSim();
  const ai = aiSousChef(sim);
  // The recorded stall: a dragon roll partial stuck in one hand while the tickets want maki and nigiri
  scriptOrders(sim, [['kappa_maki'], ['tuna_nigiri']]);
  ai.hands = [null, 'nori_rice_salmon']; // the recorded run carried it in the second hand
  ai.actionQueue = [];
  const before = sim.teams.coop.ordersCompleted;
  const took = advanceUntil(sim, 70, () => sim.teams.coop.ordersCompleted >= before + 2);
  assert.ok(took < 70, `both tickets should be served (completed ${sim.teams.coop.ordersCompleted - before}/2)`);
  const noriParked = [...sim.stations.values()].filter((s) => s.type === 'counter' && s.item === 'nori').length;
  assert.ok(noriParked <= 1, `counters should not fill with nori (got ${noriParked})`);
});

test('AI Sous-Chef finishes the partial it holds and still serves the more urgent ticket', () => {
  const sim = nightMarketSim();
  const ai = aiSousChef(sim);
  scriptOrders(sim, [['kappa_maki'], ['dragon_roll']]);
  ai.hands = [null, 'nori_rice_salmon']; // the recorded run carried it in the second hand
  ai.actionQueue = [];
  const before = sim.teams.coop.ordersCompleted;
  const took = advanceUntil(sim, 90, () => sim.teams.coop.ordersCompleted >= before + 2);
  assert.ok(took < 90, `maki and dragon roll should both be served (completed ${sim.teams.coop.ordersCompleted - before}/2)`);
  const noriParked = [...sim.stations.values()].filter((s) => s.type === 'counter' && s.item === 'nori').length;
  assert.ok(noriParked <= 1, `counters should not fill with nori (got ${noriParked})`);
});

test('AI Sous-Chef recovers when both hands and every counter hold food nobody ordered', () => {
  const sim = nightMarketSim();
  const ai = aiSousChef(sim);
  scriptOrders(sim, [['tuna_nigiri'], ['salmon_nigiri']]);
  const counters = [...sim.stations.values()].filter((s) => s.type === 'counter');
  for (const c of counters) c.item = 'nori';
  ai.hands = ['nori', 'nori'];
  ai.actionQueue = [];
  const before = sim.teams.coop.ordersCompleted;
  const took = advanceUntil(sim, 60, () => sim.teams.coop.ordersCompleted >= before + 2);
  assert.ok(took < 60, `AI should free a hand and serve both nigiri (completed ${sim.teams.coop.ordersCompleted - before}/2)`);
});

test('AI Sous-Chef does not cook extra copies of a dish that is already on its way', () => {
  const sim = new ChefShowdownSim({
    levelId: 'lv32_pitmaster_rodeo',
    mode: 'coop_rush',
    duration: 400,
    aiHelper: true,
    seed: 1032,
    players: [{ id: 'human', name: 'Idle' }],
  });
  advance(sim, 2.5);
  const ai = aiSousChef(sim);
  scriptOrders(sim, [['golden_cornbread'], ['sweet_lemonade']]);
  ai.hands = [null, null];
  ai.actionQueue = [];
  const cookedBefore = ai.stats.itemsCooked;
  const cornbreadServed = () => !sim.teams.coop.customers.some((c) => c.items.some((it) => it.itemId === 'golden_cornbread'));
  const took = advanceUntil(sim, 40, cornbreadServed);
  assert.ok(took < 40, 'cornbread ticket should be served');
  assert.equal(ai.stats.itemsCooked - cookedBefore, 1, 'one ticket needs one cornbread, not one per free fryer');
});

test('Discord Chef Showdown Classic mode enforces 3 patience strikes and ends cleanly on hearts_depleted', () => {
  const sim = new ChefShowdownSim({
    stageId: 'sa_burger_normal',
    mode: 'showdown_classic',
    seed: 55,
    players: [{ id: 'p1', name: 'ClassicChef' }],
  });
  assert.equal(sim.teams.coop.hearts, 3);
  assert.equal(sim.teams.coop.maxHearts, 3);

  advance(sim, 3.0);
  // Force 3 angry walkouts
  for (let strike = 1; strike <= 3; strike++) {
    if (strike > 1) advance(sim,5.05);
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

test('Classic endless rounds: untimed, escalating, and only ends when all hearts deplete', () => {
  const sim = new ChefShowdownSim({
    stageId: 'sa_burger_normal',
    mode: 'showdown_classic',
    seed: 7,
    players: [{ id: 'p1', name: 'RoundChef' }],
  });
  const team = sim.teams.coop;
  assert.equal(sim.isTimed, false);
  assert.equal(sim.round, 1);
  assert.equal(team.hearts, 3);
  assert.equal(team.roundOrdersTarget, 4);
  assert.deepEqual([1, 2, 8, 20].map((r) => sim._ordersForRound(r)), [4, 5, 13, 18]);

  advance(sim, 2.1);
  assert.equal(sim.phase, 'playing');
  assert.ok(sim.roundBannerTimer > 0);

  // 200+ seconds with patient customers: the clock never ends the match
  for (let i = 0; i < 220; i++) {
    for (const c of team.customers) c.patience = c.maxPatience;
    advance(sim, 1);
  }
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.timeRemaining, 0);
  assert.equal(team.hearts, 3);
  assert.equal(sim.rushHourActive, false);

  const chef = sim.chefs.get('p1');
  const serveOne = () => {
    team.customers = [];
    const cust = sim._spawnCustomerForTeam('coop', { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
    cust.items[0].served = true;
    sim._completeCustomerOrder(chef, team, cust);
  };
  // Fresh single-slot spawn, measuring how long until the next customer arrives
  const measure = () => {
    team.customers = [];
    const cust = sim._spawnCustomerForTeam('coop', { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
    team.spawnCooldown = 0;
    sim.step(TICK_DT);
    return { patience: roundRules(sim.stage,sim.round).patience[0], interval: team.spawnCooldown };
  };

  const round1 = measure();
  sim.getSnapshot();
  for (let i = 0; i < 4; i++) serveOne();
  assert.equal(sim.round, 2);
  assert.equal(sim.wave, 2);
  assert.equal(team.roundOrdersCompleted, 0);
  assert.equal(team.roundOrdersTarget, 5);
  let snap = sim.getSnapshot();
  assert.equal(snap.isTimed, false);
  assert.equal(snap.round, 2);
  assert.equal(snap.roundOrdersTarget, 5);
  assert.ok(snap.roundBannerTimer > 0);
  assert.ok(snap.events.some((e) => e.type === 'round_started' && e.round === 2 && !e.rush));

  for (let i = 0; i < 5; i++) serveOne();
  assert.equal(sim.round, 3);
  assert.equal(sim.rushHourActive, true);
  snap = sim.getSnapshot();
  assert.ok(snap.events.some((e) => e.type === 'rush_hour' && e.round === 3));
  assert.ok(snap.events.some((e) => e.type === 'round_started' && e.round === 3 && e.rush));

  sim.rushHourActive = false; // compare round scaling alone, without the Rush Round boost
  const round3 = measure();
  assert.ok(round3.interval < round1.interval, 'Higher rounds must spawn faster');
  assert.ok(round3.patience < round1.patience, 'Higher rounds must tighten patience');

  // Multi-item orders appear, stay on the level menu, and never mutate the deck
  const menu = new Set(sim.activeMenu.map((m) => m.item));
  const deckBefore = JSON.stringify(sim.orderDeck);
  sim.round = 8;
  let duplicates = 0;
  for (let i = 0; i < 60; i++) {
    team.customers = [];
    team.orderIndex = i % 3; // the first three deck tickets are always single-dish
    const items = sim._spawnCustomerForTeam('coop').items.map((it) => it.itemId);
    assert.ok(items.every((id) => menu.has(id)));
    if (items.length === 2 && items[0] === items[1]) duplicates += 1;
  }
  assert.ok(duplicates > 0, 'Expected at least one x2 order');
  assert.equal(JSON.stringify(sim.orderDeck), deckBefore);

  for (let strike = 1; strike <= 3; strike++) {
    assert.equal(sim.phase, 'playing');
    if (strike > 1) advance(sim,5.05);
    if (!team.customers.length) sim._spawnCustomerForTeam('coop');
    team.customers[0].patience = 0.01;
    sim.step(TICK_DT);
    assert.equal(team.hearts, 3 - strike);
  }
  assert.equal(sim.phase, 'finished');
  assert.equal(sim.finishReason, 'hearts_depleted');
});

test('Instant Auto-Combine on pickup, Auto-Prep chopping while walking away, Double-Serve bonus, Showtime Fever, and Top Chef Podium', () => {
  // Overcooked Mode: Classic has no combos or Showtime Fever
  const sim = new ChefShowdownSim({
    levelId: 'lv1_diner_opening',
    mode: 'coop_rush',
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
  const sim = new ChefShowdownSim({ mode:'coop_rush', players: [{ id: 'chef' }] });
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
  const sim = new ChefShowdownSim({ mode:'coop_rush', levelId: 1, players: [{ id: 'cook' }, { id: 'friend' }] });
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
  const sim = new ChefShowdownSim({ mode:'coop_rush', levelId: 1, players: [{ id: 'cook' }] });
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

test('Classic Round 1 matches the original: 2 positions, simple single-dish orders, 40 s patience', () => {
  for (const stageId of ['sa_burger_normal','sa_sushi_normal','sa_waffle_chill']) {
    const sim = new ChefShowdownSim({ stageId, mode:'showdown_classic', seed:31, players:[{id:'p1'}] });
    const team = sim.teams.coop;
    const simple = new Set(sim.activeMenu.map((m) => m.item));
    const patienceMult = sim.levelModifier.patienceMult || 1;
    assert.equal(team.roundOrdersTarget, 4);
    assert.equal(sim.getSnapshot().roundSpecial, null);

    advance(sim, 2.1);
    const seen = new Map();
    const slots = new Set();
    for (let second = 0; second < 90; second++) {
      advance(sim, 1);
      assert.ok(team.customers.length <= 2, `Round 1 had ${team.customers.length} customers at once`);
      for (const c of team.customers) {
        seen.set(c.id, c);
        slots.add(c.slotIndex);
      }
      if (second % 6 === 5) team.customers = []; // send them home unserved so new ones keep arriving
    }
    assert.equal(sim.round, 1);
    assert.ok(seen.size >= 10, `expected a good sample of Round 1 customers, got ${seen.size}`);
    assert.ok(slots.size <= 2, `Round 1 used ${slots.size} positions`);
    for (const c of seen.values()) {
      assert.equal(c.items.length, 1, 'Round 1 orders are single dishes');
      assert.ok(simple.has(c.items[0].itemId), `${c.items[0].itemId} is not a simple dish`);
      assert.equal(c.vip, false);
      assert.equal(c.maxPatience, Math.round(40 * patienceMult));
    }
  }

  // The ramp: 2, 3, then 4 positions, and 40 s easing to 25 s by Round 11
  const sim = new ChefShowdownSim({ stageId: 'sa_burger_normal', mode: 'showdown_classic', seed: 3, players: [{ id: 'p1' }] });
  assert.deepEqual([1, 2, 3, 9].map((r) => sim._classicPositions(r)), [2, 3, 4, 4]);
  assert.deepEqual([1, 5, 11, 40].map(r => roundRules(sim.stage,r).patience[0]), [40,30,15,6]);
    
});

test('Classic Round 6 is ANYTHING GOES: wildcard tickets any active-menu dish fulfils', () => {
  const sim = new ChefShowdownSim({ stageId: 'sa_burger_normal', mode: 'showdown_classic', seed: 12, players: [{ id: 'p1' }] });
  const team = sim.teams.coop;
  const chef = sim.chefs.get('p1');
  advance(sim, 2.1);
  assert.deepEqual([5, 6, 7, 16, 26, 36].map((r) => sim._roundSpecial(r)),
    [null, 'anything_goes', null, null, null, null]);
  assert.deepEqual([6, 16, 26, 36].map((r) => sim._ordersForRound(r)), [6, 17, 18, 15]);

  const snap = playToRound(sim, 6);
  assert.equal(snap.round, 6);
  assert.equal(snap.roundSpecial, 'anything_goes');
  assert.equal(snap.roundSpecialName, 'ANYTHING GOES');
  assert.equal(snap.roundOrdersTarget, 6);
  assert.equal(snap.rushHourActive, false, 'Special rounds are not Rush Rounds');
  assert.ok(snap.events.some((e) => e.type === 'round_started' && e.round === 6 && e.specialName === 'ANYTHING GOES'));

  // Every customer of the round is a short-fused wildcard worth the mid-priced dish
  const menuIds = sim.activeMenu.map((m) => m.item);
  const seen = new Map();
  for (let second = 0; second < 12; second++) {
    advance(sim, 1);
    for (const c of team.customers) seen.set(c.id, c);
  }
  assert.ok(seen.size >= 2);
  for (const c of seen.values()) {
    assert.equal(c.special, 'anything_goes');
    assert.equal(c.items.length, 1);
    assert.equal(c.items[0].wild, true);
    assert.ok(c.maxPatience >= 30 && c.maxPatience <= 40);
    assert.equal(c.fixedValue, 10);
  }

  // Any dish on the level menu completes a wildcard ticket for the same fixed value
  sim.getSnapshot();
  for (const itemId of menuIds) {
    team.customers = [];
    const cust = sim._spawnCustomerForTeam('coop');
    const before = team.ordersCompleted;
    chef.hands = [itemId, null];
    assert.equal(sim._tryServeAtWindow(chef, serveWindowFor(sim, cust)), true, `${itemId} should fulfil a wildcard`);
    assert.equal(team.ordersCompleted, before + 1);
    assert.equal(chef.hands[0], null);
    const done = sim.getSnapshot().events.find((e) => e.type === 'order_completed');
    assert.equal(done.basePoints, 10);
    assert.equal(done.special, 'anything_goes');
  }

  // A dish that is not on this level's menu, or not servable, is refused
  for (const itemId of ['cheeseburger', 'cooked_patty']) {
    team.customers = [];
    const cust = sim._spawnCustomerForTeam('coop');
    const before = team.ordersCompleted;
    chef.hands = [itemId, null];
    assert.equal(sim._tryServeAtWindow(chef, serveWindowFor(sim, cust)), false);
    assert.equal(team.ordersCompleted, before);
    assert.equal(chef.hands[0], itemId);
  }
  assert.equal(sim.round, 6);
});

test('Classic Round 11 is a single 6-item DELIVERY ORDER worth 5x, then WELL DONE', () => {
  const sim = new ChefShowdownSim({ stageId: 'sa_burger_normal', mode: 'showdown_classic', seed: 21, players: [{ id: 'p1' }] });
  const team = sim.teams.coop;
  const chef = sim.chefs.get('p1');
  advance(sim, 2.1);
  assert.deepEqual([10, 11, 12, 21, 31].map((r) => sim._roundSpecial(r)), [null, 'delivery', null, null, null]);

  const snap = playToRound(sim, 11);
  assert.equal(snap.roundSpecial, 'delivery');
  assert.equal(snap.roundSpecialName, 'DELIVERY ORDER');
  assert.equal(snap.roundOrdersTarget, 7);
  assert.equal(snap.rushHourActive, false);

  // A delivery arrives alongside short wildcard and mixed tickets.
  const menu = new Set(sim.activeMenu.map(m => m.item));
  advance(sim,10);
  const cust = team.customers.find(c => c.special === 'delivery');
  assert.ok(team.customers.some(c => c.special === 'anything_goes'));
  assert.equal(cust.special, 'delivery');
  assert.equal(cust.items.length, 6);
  assert.equal(cust.valueMult, 5);
  assert.equal(cust.vip, false);
  assert.equal(cust.maxPatience, 40);
  assert.ok(cust.items.every((it) => menu.has(it.itemId)));

  const normalValue = cust.items.reduce((sum, it) => sum + sim.stagePrices[it.itemId], 0);
  const win = serveWindowFor(sim, cust);
  const heartsBefore = team.hearts;
  sim.getSnapshot();
  while (cust.items.some((it) => !it.served)) {
    const pending = cust.items.filter((it) => !it.served).slice(0, 2).map((it) => it.itemId);
    chef.hands = [pending[0], pending[1] || null];
    assert.equal(sim._tryServeAtWindow(chef, win), true);
  }
  const after = sim.getSnapshot();
  const done = after.events.find((e) => e.type === 'order_completed');
  assert.equal(done.special, 'delivery');
  assert.equal(done.basePoints, normalValue * 5);
  assert.ok(done.points >= normalValue * 5);

  // Clearing it shows WELL DONE before GET READY / ROUND 12
  assert.equal(after.round, 11);
  const clear = playToRound(sim,12);
  assert.equal(clear.round, 12);
  assert.equal(clear.roundSpecial, null);
  assert.ok(clear.events.some((e) => e.type === 'round_cleared' && e.round === 11));
  assert.ok(clear.events.some((e) => e.type === 'round_started' && e.round === 12 && e.special === null));
  assert.ok(clear.roundClearTimer > 0);
  assert.ok(clear.roundBannerTimer > clear.roundClearTimer);
  assert.equal(team.hearts, heartsBefore);
});

test('Clearing a Classic round sends waiting customers home free and pauses for WELL DONE', () => {
  const sim = new ChefShowdownSim({ stageId: 'sa_burger_normal', mode: 'showdown_classic', seed: 5, players: [{ id: 'p1' }] });
  const team = sim.teams.coop;
  const chef = sim.chefs.get('p1');
  advance(sim, 2.1);
  team.roundOrdersCompleted = 3;
  team.customers = [];
  const last = sim._spawnCustomerForTeam('coop', { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
  const waiting = sim._spawnCustomerForTeam('coop', { items: ['soda'], basePatience: 40, species: 'dog', name: 'Miso' });
  assert.ok(last && waiting);

  // Both hands hold a soda: the first clears the round, the second stays in hand
  chef.hands = ['soda', 'soda'];
  sim._tryServeAtWindow(chef, serveWindowFor(sim, last));
  assert.equal(sim.round, 2);
  assert.equal(team.ordersCompleted, 1);
  assert.deepEqual(team.customers, []);
  assert.equal(team.hearts, 3);
  assert.equal(team.customersLost, 0);
  assert.equal(chef.hands.filter(Boolean).length, 1);

  let snap = sim.getSnapshot();
  assert.ok(snap.roundClearTimer > 0);
  advance(sim, 1.0);
  assert.equal(team.customers.length, 0, 'Nobody arrives while WELL DONE is showing');
  advance(sim, 2.0);
  snap = sim.getSnapshot();
  assert.equal(snap.roundClearTimer, 0);
  assert.ok(snap.roundBannerTimer > 0, 'GET READY / ROUND 2 is still up as the first customer walks in');
  assert.ok(team.customers.length >= 1);
});

test('Classic orders stay on the level menu in every round, with 3-item tickets only later', () => {
  for (const stageId of ['sa_burger_normal','sa_sushi_normal','sa_waffle_chill']) {
    const sim = new ChefShowdownSim({ stageId, mode:'showdown_classic', seed:404, players:[{id:'p1'}] });
    const team = sim.teams.coop;
    const menu = sim.activeMenuItems;
    const deckBefore = JSON.stringify(sim.orderDeck.slice(0, 60));
    advance(sim, 2.1);
    let triples = 0;
    for (let round = 1; round <= 32; round++) {
      sim.round = round;
      const special = sim._roundSpecial(round);
      for (let i = 0; i < 30; i++) {
        team.customers = [];
        const cust = sim._spawnCustomerForTeam('coop');
        const items = cust.items;
        if (cust.special === 'anything_goes') {
          assert.ok(items.length === 1 && items[0].wild);
          continue;
        }
        assert.ok(items.every((it) => menu.has(it.itemId)), `${stageId} round ${round}: ${items.map((it) => it.itemId)}`);
        if (cust.special === 'delivery') {
          assert.equal(items.length, 6);
          continue;
        }
        assert.ok(items.length >= 1 && items.length <= 3);
        if (round < 5) assert.ok(items.length <= 2, `3-item ticket in round ${round}`);
        if (items.length === 3) triples += 1;
        assert.ok(cust.maxPatience >= roundRules(sim.stage,round).patience[0] && cust.maxPatience <= roundRules(sim.stage,round).patience[1]);
      }
    }
    assert.ok(triples > 0, `${stageId}: later rounds should include 3-item orders`);
    assert.equal(JSON.stringify(sim.orderDeck.slice(0, 60)), deckBefore, 'Classic tickets must not mutate the deck');
  }
});

// Serve `count` instant single-soda orders for a team and return each order_completed event
function serveSodas(sim, chefId, count) {
  const chef = sim.chefs.get(chefId);
  const team = sim.teams[chef.team];
  const line = sim._kitchenTeam(chef.team);
  const done = [];
  for (let i = 0; i < count; i++) {
    line.customers = [];
    const cust = sim._spawnCustomerForTeam(line.id, { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
    cust.items[0].served = true;
    sim._completeCustomerOrder(chef, team, cust);
    done.push(...sim.getSnapshot().events.filter((e) => e.type === 'order_completed' || e.type === 'showtime_fever'));
  }
  return done;
}

test('Classic has no combo multiplier and no Showtime Fever; Overcooked Mode keeps both', () => {
  assert.equal(GAME_MODES.showdown_classic.combos, false);
  assert.equal(GAME_MODES.versus_shared.combos, false);
  for (const mode of ['coop_rush', 'endless', 'versus']) assert.equal(GAME_MODES[mode].combos, true);

  // Classic: eight fast orders in a row all pay the same, with no streak and no fever
  const classic = new ChefShowdownSim({ stageId: 'sa_burger_normal', mode: 'showdown_classic', seed: 9, players: [{ id: 'p1' }] });
  advance(classic, 2.1);
  assert.equal(classic.getSnapshot().combos, false);
  const classicEvents = serveSodas(classic, 'p1', 8);
  const classicOrders = classicEvents.filter((e) => e.type === 'order_completed');
  assert.equal(classicOrders.length, 8);
  assert.equal(classicEvents.some((e) => e.type === 'showtime_fever'), false);
  const sodaFast = ITEMS.soda.points + Math.round(ITEMS.soda.points * 0.5); // dish + FAST! tip, x1
  for (const ev of classicOrders) {
    assert.equal(ev.points, 9);
    assert.equal(ev.streak, 0);
    assert.equal(ev.comboLabel, 'x1');
    assert.equal(ev.feverActive, false);
  }
  const classicTeam = classic.teams.coop;
  assert.equal(classicTeam.streak, 0);
  assert.equal(classicTeam.maxStreak, 0);
  assert.equal(classicTeam.feverActive, false);
  assert.equal(classicTeam.feverTriggers, 0);
  assert.equal(classicTeam.score, 9 * 8);

  // Overcooked Mode: the same eight orders build a streak, a multiplier and Showtime Fever
  const rush = new ChefShowdownSim({ levelId: 'lv1_diner_opening', mode: 'coop_rush', seed: 9, players: [{ id: 'p1' }] });
  advance(rush, 2.5);
  assert.equal(rush.getSnapshot().combos, true);
  const rushEvents = serveSodas(rush, 'p1', 8);
  const rushOrders = rushEvents.filter((e) => e.type === 'order_completed');
  assert.equal(rushEvents.filter((e) => e.type === 'showtime_fever').length, 1);
  assert.equal(rushOrders[0].points, sodaFast);
  assert.equal(rushOrders[2].points, Math.round(sodaFast * 1.5));        // x1.5 at a streak of 3
  assert.equal(rushOrders[4].points, Math.round(sodaFast * 2.0 * 1.25)); // x2 plus the fever cash bonus at 5
  assert.equal(rushOrders[7].points, Math.round(sodaFast * 3.0 * 1.25)); // x3 at 8
  assert.equal(rushOrders[7].streak, 8);
  assert.equal(rush.teams.coop.streak, 8);
  assert.equal(rush.teams.coop.maxStreak, 8);
  assert.equal(rush.teams.coop.feverActive, true);
});

test('Shared-kitchen Versus: one co-op kitchen, 99 seconds, one customer line, last dish takes the order', () => {
  const def = GAME_MODES.versus_shared;
  assert.equal(def.name, 'Versus');
  assert.equal(def.badge, 'SHARED KITCHEN');
  assert.equal(def.defaultDuration, 99);
  assert.equal(def.powerups, false);

  const sim = new ChefShowdownSim({
    stageId: 'vs_burger',
    mode: 'versus_shared',
    duration: 180, // ignored: the match is always 99 s
    aiHelper: true, // ignored: team modes have no sous-chef
    seed: 61,
    players: [{ id: 'r1', name: 'Red', team: 'red' }, { id: 'b1', name: 'Blue', team: 'blue' }],
  });

  // The level's normal single kitchen, not two mirrored halves
  const coop = buildKitchenLayout(sim.restaurantId, false, sim.stage.layout);
  assert.equal(sim.layout.width, coop.width);
  assert.equal(sim.layout.height, coop.height);
  assert.equal(sim.stations.size, coop.stations.length);
  assert.equal([...sim.stations.values()].some((s) => s.type === 'divider'), false);
  let snap = sim.getSnapshot();
  assert.equal(snap.mode, 'versus_shared');
  assert.equal(snap.isVersus, false, 'isVersus stays false so the renderer builds one kitchen');
  assert.equal(snap.hasTeams, true);
  assert.equal(snap.sharedKitchen, true);
  assert.equal(snap.combos, false);
  assert.equal(snap.width, coop.width);
  assert.equal(snap.timeRemaining, 99);
  assert.equal(sim.duration, 99);
  assert.equal(sim.enablePowerups, false);

  // Red vs blue, no extra chefs, and nobody starts on top of the other team
  const red = sim.teams.red;
  const blue = sim.teams.blue;
  const r1 = sim.chefs.get('r1');
  const b1 = sim.chefs.get('b1');
  assert.equal(sim.chefs.size, 2);
  assert.deepEqual([r1.team, b1.team], ['red', 'blue']);
  assert.deepEqual([r1.apronColor, b1.apronColor], ['#e6493a', '#2d8cf0']);
  assert.notDeepEqual([r1.x, r1.y], [b1.x, b1.y]);

  // One customer line that either team may serve
  advance(sim, 3.2);
  const line = sim.teams.coop;
  assert.equal(sim.phase, 'playing');
  assert.ok(line.customers.length >= 1);
  assert.equal(red.customers.length, 0);
  assert.equal(blue.customers.length, 0);
  assert.equal(sim.queueCustomerAction('r1', line.customers[0].id, true), true);
  assert.equal(sim.queueCustomerAction('b1', line.customers[0].id, true), true);
  // ...and every station is open to both teams
  const grill = [...sim.stations.values()].find((s) => s.type === 'grill');
  assert.equal(sim.queueStationAction('r1', grill.id, true), true);
  assert.equal(sim.queueStationAction('b1', grill.id, true), true);
  sim.clearQueue('r1');
  sim.clearQueue('b1');

  // Red starts a two-dish order, blue serves the last dish and takes all of it
  const ticket = (items) => {
    line.customers = [];
    return sim._spawnCustomerForTeam('coop', { items, basePatience: 40, species: 'cat', name: 'Mochi' });
  };
  sim.getSnapshot();
  let cust = ticket(['classic_burger', 'soda']);
  const win = serveWindowFor(sim, cust);
  r1.hands = ['soda', null];
  assert.equal(sim._tryServeAtWindow(r1, win), true);
  assert.equal(red.score, 0, 'A partly served order pays nothing yet');
  assert.equal(red.dishesServed, 1);
  assert.equal(cust.items.find((it) => it.itemId === 'soda').servedTeam, 'red');
  b1.hands = ['classic_burger', null];
  assert.equal(sim._tryServeAtWindow(b1, win), true);
  let events = sim.getSnapshot().events;
  const done = events.find((e) => e.type === 'order_completed');
  const stolen = events.find((e) => e.type === 'order_stolen');
  assert.equal(done.team, 'blue');
  assert.equal(done.stolenFrom, 'red');
  assert.equal(done.streak, 0);
  assert.equal(done.points, sim.stagePrices.classic_burger + sim.stagePrices.soda + 4);
  assert.deepEqual([stolen.team, stolen.fromTeam, stolen.points], ['blue', 'red', done.points]);
  assert.equal(blue.score, done.points);
  assert.equal(red.score, 0);
  assert.deepEqual([blue.ordersCompleted, red.ordersCompleted], [1, 0]);
  assert.equal(r1.stats.cashEarned, 0);
  assert.ok(Math.abs(b1.stats.cashEarned - done.points) <= 1);
  assert.equal(line.customers.length, 0);

  // A team finishing its own order steals nothing
  cust = ticket(['classic_burger', 'soda']);
  r1.hands = ['soda', 'classic_burger'];
  assert.equal(sim._tryServeAtWindow(r1, serveWindowFor(sim, cust)), true);
  events = sim.getSnapshot().events;
  assert.equal(events.find((e) => e.type === 'order_completed').stolenFrom, null);
  assert.equal(events.some((e) => e.type === 'order_stolen'), false);
  assert.ok(red.score > 0);

  // No combos, no fever, no power-ups however many orders a team lands
  serveSodas(sim, 'b1', 6);
  assert.equal(blue.streak, 0);
  assert.equal(blue.feverActive, false);
  assert.equal(blue.heldPowerup, null);
  assert.equal(blue.powerupCharge, 0);
  assert.equal(sim.activatePowerup('b1'), false);

  // A walkout from the shared line costs neither team
  const scores = [red.score, blue.score];
  cust = ticket(['soda']);
  cust.patience = 0.01;
  sim.step(TICK_DT);
  const left = sim.getSnapshot().events.find((e) => e.type === 'customer_left');
  assert.equal(left.penalty, 0);
  assert.deepEqual([red.score, blue.score], scores);
  assert.equal(line.customersLost, 1);

  // Time-up after 99 s decides it on score
  blue.score = red.score + 500;
  advance(sim, 99 - sim.elapsedTime - 1);
  assert.equal(sim.phase, 'playing');
  advance(sim, 1.2);
  assert.equal(sim.phase, 'finished');
  assert.equal(sim.finishReason, 'time_up');
  snap = sim.getSnapshot();
  assert.equal(snap.winner, 'blue');
  assert.ok(Math.abs(snap.elapsedTime - 99) < 0.2);
});

test('Overcooked mirrored Versus fills an empty team with a working AI rival', () => {
  const sim = new ChefShowdownSim({
    levelId: 'lv1_diner_opening', duration:99,
    mode: 'versus',
    seed: 77,
    players: [{ id: 'solo', name: 'Solo', team: 'red' }],
  });
  const rivals = [...sim.chefs.values()].filter((c) => c.team === 'blue');
  assert.equal(rivals.length, 1);
  assert.equal(rivals[0].isAI, true);
  assert.equal(sim.chefs.size, 2);

  advance(sim, 3.0 + 99.5);
  assert.equal(sim.phase, 'finished');
  assert.ok(sim.teams.blue.dishesServed >= 1, `AI rival should serve from the shared line (got ${sim.teams.blue.dishesServed})`);
  assert.ok(sim.teams.blue.score > 0);
  assert.equal(sim.teams.red.score, 0);
  assert.equal(sim.winner, 'blue');
});

test('Mirrored Showdown PvP is unchanged: two kitchens, own customers, combos, power-ups, walkout fine', () => {
  const sim = new ChefShowdownSim({
    restaurantId: 'burger_diner',
    mode: 'versus',
    duration: 150,
    seed: 501,
    players: [{ id: 'r1', team: 'red' }, { id: 'b1', team: 'blue' }],
  });
  const single = buildKitchenLayout(sim.restaurantId, false, sim.level?.layout || null);
  assert.equal(sim.layout.width, single.width * 2 + 1);
  assert.equal([...sim.stations.values()].filter((s) => s.type === 'divider').length, single.height);
  assert.deepEqual(Object.keys(sim.teams), ['red', 'blue']);
  let snap = sim.getSnapshot();
  assert.equal(snap.isVersus, true);
  assert.equal(snap.hasTeams, true);
  assert.equal(snap.sharedKitchen, false);
  assert.equal(snap.combos, true);
  assert.equal(snap.timeRemaining, 150, 'The lobby duration still applies');
  assert.equal(sim.enablePowerups, true);

  advance(sim, 3.2);
  const red = sim.teams.red;
  const blue = sim.teams.blue;
  assert.ok(red.customers.length >= 1 && blue.customers.length >= 1);
  assert.notEqual(red.customers[0].id, blue.customers[0].id);
  // A chef cannot use the rival kitchen or serve the rival's customer
  const blueGrill = [...sim.stations.values()].find((s) => s.type === 'grill' && s.team === 'blue');
  assert.equal(sim.queueStationAction('r1', blueGrill.id, true), false);
  assert.equal(sim.queueCustomerAction('r1', blue.customers[0].id, true), false);

  // Combos, Showtime Fever and power-up charging all still run
  sim.getSnapshot();
  const events = serveSodas(sim, 'r1', 5);
  const orders = events.filter((e) => e.type === 'order_completed');
  assert.equal(red.streak, 5);
  assert.equal(red.feverActive, true);
  assert.equal(events.filter((e) => e.type === 'showtime_fever').length, 1);
  assert.ok(orders[4].points > orders[0].points);
  assert.equal(orders[0].stolenFrom, null);
  assert.ok(orders.some((e) => e.earnedPowerup), 'Three orders charge a power-up');
  assert.equal(blue.score, 0);

  // A walkout still costs that team $50 and its streak
  const before = red.score;
  red.customers = [];
  const cust = sim._spawnCustomerForTeam('red', { items: ['soda'], basePatience: 40, species: 'cat', name: 'Mochi' });
  cust.patience = 0.01;
  sim.step(TICK_DT);
  snap = sim.getSnapshot();
  assert.equal(snap.events.find((e) => e.type === 'customer_left').penalty, 50);
  assert.equal(red.score, before - 50);
  assert.equal(red.streak, 0);
});

test('Team modes count down for 3.0 s before the match; other modes keep their countdown', () => {
  const start = (mode) => new ChefShowdownSim({ mode, seed: 4, players: [{ id: 'p1', team: 'red' }] });
  const expected = { versus: 3, versus_shared: 3, coop_rush: 2.4, endless: 2.4, showdown_classic: 2 };
  for (const [mode, seconds] of Object.entries(expected)) {
    const sim = start(mode);
    assert.equal(sim.getSnapshot().countdownTimer, seconds, `${mode} countdown`);
    advance(sim, seconds - 0.1);
    assert.equal(sim.phase, 'countdown', `${mode} is still counting down just before ${seconds} s`);
    advance(sim, 0.2);
    assert.equal(sim.phase, 'playing', `${mode} starts just after ${seconds} s`);
    assert.ok(sim.getSnapshot().events.some((e) => e.type === 'shift_started'));
  }

  // Classic round changes never go back to a countdown
  const classic = start('showdown_classic');
  advance(classic, 2.1);
  playToRound(classic, 3);
  assert.equal(classic.phase, 'playing');
  assert.equal(classic.countdownTimer, 0);
});
