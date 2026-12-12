import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrderGuide } from '../client/src/ui/orderGuide.js';
import { ITEMS, RESTAURANT_LIST } from '../shared/recipes.js';
import { SHOWDOWN_STAGES } from '../shared/showdownStages.js';
import { useStageStation } from '../shared/showdownStations.js';
import { ChefShowdownSim } from '../shared/simulation.js';

const station = (type, extra) => ({ type, state: 'idle', team: 'coop', ...extra });
function order(items, hands = [], stations = [], extra = {}) {
  const ticket = { id: 17, items: items.map(item => typeof item === 'string' ? { itemId: item } : item) };
  const state = {
    phase: 'playing', restaurantId: 'burger_diner', stations,
    teams: { coop: { customers: [ticket] } }, ...extra,
  };
  const chef = { hands, team: state.sharedKitchen ? 'blue' : 'coop' };
  return getOrderGuide(state, chef, ticket.id);
}

test('campaign guide follows every menu recipe, including dishes finished in an appliance', () => {
  for (const restaurant of RESTAURANT_LIST) {
    for (const { item, recipe } of restaurant.menu) {
      const guide = order([item], [], [], { restaurantId: restaurant.id });
      assert.deepEqual(guide.remaining.sort(), recipe.map(id => ITEMS[id].short).sort(), item);
    }
  }
  const baked = order(['pepperoni_pizza'], ['raw_pepperoni'], [station('pizza_oven')], { restaurantId: 'pizzeria' });
  assert.deepEqual(baked.remaining, []);
  assert.equal(baked.hint, 'Pizza oven');
  assert.deepEqual(baked.ready, []);
  assert.equal(order(['crispy_fries'], [], [station('fryer')]).hint, 'Raw Fries → Fryer');
  assert.equal(order(['crispy_fries'], ['raw_fries'], [station('fryer')]).hint, 'Fryer');
});

test('served and held dishes each count once; partial builds and raw ingredients still need prep', () => {
  const guide = order([{ itemId: 'soda', served: true }, 'cheeseburger', 'cheeseburger'],
    ['cheeseburger', 'bun_cheese'], [station('grill')]);
  assert.deepEqual(guide.ready, ['cheeseburger']);
  assert.deepEqual(guide.remaining, ['Patty']);
  assert.equal(guide.hint, 'Raw Patty → Grill');
  const burger = order(['classic_burger'], ['raw_patty'], [station('grill')]);
  assert.deepEqual(burger.remaining, ['Bun']);
  assert.equal(burger.hint, 'Grill');
  assert.equal(order(['classic_burger'], ['bun', 'cooked_patty']).hint, 'Combine hands');
  assert.equal(order(['classic_burger'], ['classic_burger']).hint, 'Ready to serve');
  const deluxe = order(['deluxe_burger'], ['cheeseburger', 'lettuce'], [station('chopping_board')]);
  assert.deepEqual(deluxe.remaining, [ITEMS.chopped_tomato.short]);
  assert.equal(deluxe.hint, 'Chopping board');
});

test('each Showdown dish has a real first station and only a finished menu dish is ready', () => {
  for (const stage of SHOWDOWN_STAGES) {
    const sim = new ChefShowdownSim({ stageId: stage.id, mode: stage.mode, seed: 1, players: [{ id: 'cook' }] });
    sim.phase = 'playing';
    const state = sim.getSnapshot();
    const chef = state.chefs[0];
    for (const { item } of stage.menu) {
      state.teams.coop.customers = [{ id: 8, items: [{ itemId: item }] }];
      chef.hands = [null, null];
      const before = JSON.stringify(state);
      const guide = getOrderGuide(state, chef, 8);
      assert.ok(guide.hint && guide.remaining.length, `${stage.id} ${item}`);
      assert.equal(JSON.stringify(state), before, 'never queues or mutates a snapshot');
      chef.hands = [null, item];
      assert.equal(getOrderGuide(state, chef, 8).hint, 'Ready to serve', item);
    }
  }
});

test('shared kitchen uses its boards, not campaign shortcuts, even on delivery duplicates', () => {
  const vs = { sharedKitchen: true, mode: 'versus_shared', stageId: 'vs_sushi' };
  const sushi = order(['omelette_sushi', 'omelette_sushi'], ['omelette_sushi', 'sushi_rice'],
    [station('omelette_board'), station('nori_board')], vs);
  assert.deepEqual(sushi.remaining, ['Omelette', 'Nori']);
  assert.deepEqual(sushi.ready, ['omelette_sushi']);
  assert.equal(sushi.hint, 'Omelette board');
  const wild = [{ itemId: 'wildcard', wild: true }];
  assert.equal(order(wild, ['classic_burger'], [], vs).hint, 'Any menu dish');
  assert.equal(order(wild, ['sushi_rice'], [], vs).hint, 'Ready to serve');
  const burger = { mode: 'showdown_classic', stageId: 'sa_burger_normal' };
  assert.equal(order(['classic_burger'], ['cooked_patty'], [station('bun_station')], burger).hint, 'Bun station');
  assert.equal(order(['crispy_fries'], [], [station('fryer')], burger).hint, 'Fryer');
});

test('does not claim busy, burnt, inaccessible or missing machines are available', () => {
  const stations = [
    station('grill', { team: 'blue' }), station('grill', { onFire: true }),
    station('grill', { state: 'burnt' }), station('grill', { state: 'awaiting_trash' }),
    station('grill', { state: 'cooking', item: 'raw_gyoza' }),
  ];
  assert.equal(order(['classic_burger'], ['bun'], stations).hint, '');
  stations.push(station('grill', { state: 'done', item: 'cooked_patty' }));
  assert.equal(order(['classic_burger'], ['bun'], stations).hint, 'Pick up · Grill');
  assert.equal(order(['soda'], [], [station('soda_machine', { state: 'brewing' })]).hint, 'In progress · Soda machine');
  assert.equal(order(['soda'], [], []).hint, '');
});

test('stale, spectator, inaccessible, unknown and completed tickets have no guide', () => {
  const state = { phase: 'playing', teams: { coop: { customers: [{ id: 2, items: [{ itemId: 'soda' }] }] } } };
  assert.equal(getOrderGuide(state, { team: 'coop', hands: [] }, 1), null);
  assert.equal(getOrderGuide(state, null, 2), null);
  assert.equal(getOrderGuide(state, { team: 'blue', hands: [] }, 2), null);
  assert.equal(order(['unknown'], ['unknown']), null);
  assert.equal(order(['soda'], [], [], { phase: 'shop' }), null);
  assert.equal(order([{ itemId: 'soda', served: true }]), null);
  assert.equal(order(['soda'], [], [], { mode: 'showdown_classic', stageId: 'missing' }), null);
});

test('exact final oven progress takes priority over rebuilding a pizza', () => {
  const guide = (...ovens) => order(['pepperoni_pizza'], [], [
    station('crate', { item: 'dough' }), station('pizza_oven'), ...ovens.map(s => station('pizza_oven', s)),
  ], { restaurantId: 'pizzeria' });
  const cooking = { state: 'cooking', item: 'raw_pepperoni' };
  const done = { state: 'done', item: 'pepperoni_pizza' };
  assert.deepEqual(guide(cooking), {
    dish: 'pepperoni_pizza', ready: [], remaining: [], hint: 'In progress · Pizza oven',
  });
  assert.deepEqual(guide(cooking, done), {
    dish: 'pepperoni_pizza', ready: [], remaining: [], hint: 'Pick up · Pizza oven',
  });
  for (const invalid of [
    { ...cooking, item: 'raw_margherita' }, { ...cooking, state: 'brewing' },
    { ...done, state: 'cooking' }, { ...done, onFire: true }, { ...done, team: 'red' },
    { ...done, type: 'fryer' }, { ...done, state: 'burnt' },
  ]) assert.deepEqual(guide(invalid), guide());
});

test('topping station follows actual hand priority even when the first dish is reserved', () => {
  const sim = new ChefShowdownSim({ mode: 'showdown_classic', stageId: 'sa_waffle_pro', players: [{ id: 'cook' }] });
  sim.phase = 'playing';
  const chef = sim.chefs.get('cook');
  const board = [...sim.stations.values()].find(s => s.type === 'topping_station');
  const items = [{ itemId: 'waffle_cream' }];
  sim.teams.coop.customers = [{ id: 9, items }];
  const guide = () => {
    const state = sim.getSnapshot();
    return getOrderGuide(state, state.chefs[0], 9);
  };
  chef.hands = ['hot_chocolate', 'plain_waffle'];
  assert.equal(guide().hint, 'Swap hands → Topping station');
  useStageStation(sim, chef, board);
  assert.equal(chef.hands[0], 'sprinkle_chocolate');
  chef.hands = ['hot_chocolate', 'plain_waffle'];
  items.push({ itemId: 'hot_chocolate' });
  assert.deepEqual(guide().ready, ['hot_chocolate']);
  assert.equal(guide().hint, 'Swap hands → Topping station');
  sim.swapHands('cook');
  assert.equal(guide().hint, 'Topping station');
  const state = sim.getSnapshot();
  assert.equal(getOrderGuide(state, { ...state.chefs[0], activeHand: 1 }, 9).hint, 'Swap hands → Topping station');
  useStageStation(sim, chef, board);
  assert.deepEqual(chef.hands, ['waffle_cream', 'hot_chocolate']);
  assert.equal(guide().hint, 'Ready to serve');
});

test('campaign oven and board consume the first compatible physical hand, not the ticket ingredient', () => {
  for (const [restaurantId, itemId, type, other, wanted, name] of [
    ['pizzeria', 'pepperoni_pizza', 'pizza_oven', 'raw_margherita', 'raw_pepperoni', 'Pizza oven'],
    ['sushi_bar', 'salmon_nigiri', 'chopping_board', 'raw_tuna', 'raw_salmon', 'Chopping board'],
  ]) {
    const sim = new ChefShowdownSim({ mode: 'coop_rush', restaurantId, players: [{ id: 'cook' }] });
    sim.phase = 'playing';
    sim.teams.coop.customers = [{ id: 7, items: [{ itemId }] }];
    const chef = sim.chefs.get('cook');
    const machine = [...sim.stations.values()].find(s => s.type === type);
    const hint = () => {
      const state = sim.getSnapshot();
      return getOrderGuide(state, state.chefs[0], 7).hint;
    };
    chef.hands = [other, wanted];
    assert.equal(hint(), `Swap hands → ${name}`);
    assert.ok(sim._interactWithStation(chef, machine));
    assert.equal(machine.item, other);
    Object.assign(machine, { item: null, state: 'idle', reservedBy: null });
    chef.hands = [other, wanted];
    sim.swapHands('cook');
    assert.equal(hint(), name);
    assert.ok(sim._interactWithStation(chef, machine));
    assert.equal(machine.item, wanted);
    assert.ok(!hint().includes('Swap hands'), 'no swap when the batch is underway');
  }
});

test('campaign swaps only when a different compatible item would take priority', () => {
  const pizza = hands => order(['pepperoni_pizza'], hands, [station('pizza_oven')], { restaurantId: 'pizzeria' });
  for (const left of [null, 'mozzarella', 'raw_pepperoni']) {
    assert.equal(pizza([left, 'raw_pepperoni']).hint, 'Pizza oven');
  }
  assert.equal(order(['veggie_burger'], ['tomato', 'lettuce'], [station('chopping_board')]).hint, 'Chopping board');
  assert.equal(order(['salmon_nigiri'], ['raw_tuna', 'raw_salmon'], [], { restaurantId: 'sushi_bar' }).hint, '');
  assert.equal(order(['salmon_nigiri'], ['raw_tuna', null], [station('chopping_board')], { restaurantId: 'sushi_bar' }).hint,
    `Need ${ITEMS.raw_salmon.short}`);
  assert.equal(order(['pepperoni_pizza'], ['raw_margherita', 'raw_pepperoni'],
    [station('pizza_oven', { state: 'done', item: 'pepperoni_pizza' })], { restaurantId: 'pizzeria' }).hint,
    'Pick up · Pizza oven');
});
