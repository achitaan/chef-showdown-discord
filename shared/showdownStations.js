const outputs = {
  grill:'cooked_patty', fryer:'crispy_fries', rice_cooker:'sushi_rice', tea_pot:'matcha_tea',
  waffle_iron:'plain_waffle', choc_heater:'hot_chocolate', soda_dispenser:'soda',
  gen_soda:'soda', gen_milkshake:'milkshake', gen_rootbeer:'root_beer', gen_coffee:'coffee',
  gen_drink:'soft_drink', gen_aguafresca:'agua_fresca',
};
const transforms = {
  bun_station:{ cooked_patty:'classic_burger' }, salad_transform:{ classic_burger:'salad_burger' },
  salmon_board:{ sushi_rice:'salmon_nigiri' }, omelette_board:{ sushi_rice:'omelette_rice' },
  nori_board:{ omelette_rice:'omelette_sushi' },
  topping_station:{ plain_waffle:'waffle_cream', hot_chocolate:'sprinkle_chocolate' },
  syrup_station:{ plain_waffle:'maple_waffle' }, marshmallow_station:{ hot_chocolate:'marshmallow_chocolate' },
};
function reset(st) {
  Object.assign(st,{ state:'idle', item:null, portions:0, progress:0, cookElapsed:0, burnProgress:0, fireProgress:0, onFire:false });
}
export function initStageStation(st) {
  if (st.type === 'rice_cooker') Object.assign(st,{ state:'done', item:'sushi_rice', portions:3, progress:1 });
}
export function tickStageStation(sim, st, dt) {
  if (!outputs[st.type]) return;
  const [time, burn] = sim.stage.timings[st.type] || sim.stage.timings.drinkGenerator;
  if (st.state === 'cooking' || st.state === 'brewing') {
    st.cookElapsed += dt;
    st.progress = Math.min(1,st.cookElapsed/time);
    if (st.progress >= 1) {
      Object.assign(st,{ item:outputs[st.type], portions:st.type === 'rice_cooker' ? 3 : 1, state:'done', cookElapsed:0 });
      sim.emitEvent('cook_done',{ team:st.team, stationId:st.id, item:st.item, x:st.x+.5, y:st.y+.5 });
    }
  } else if (st.state === 'done' && burn) {
    st.cookElapsed += dt;
    st.burnProgress = Math.min(1, st.cookElapsed/burn);
    if (st.burnProgress >= 1) {
      if (st.type === 'choc_heater') { reset(st); return; } // expires, never catches fire
      Object.assign(st,{ item:'burnt', state:'burnt', cookElapsed:0 });
      sim.teams[st.team].burntCount++;
      sim.emitEvent('food_burnt',{ team:st.team, stationId:st.id, x:st.x+.5, y:st.y+.5 });
    }
  } else if (st.state === 'burnt' && !st.onFire) {
    st.cookElapsed += dt;
    st.fireProgress = Math.min(1, st.cookElapsed/4.2);
    if (st.fireProgress >= 1) {
      st.onFire = true;
      sim.emitEvent('kitchen_fire',{ team:st.team, stationId:st.id, x:st.x+.5, y:st.y+.5 });
    }
  }
}
// No extinguisher: lift the burnt item, then trash it to release its station.
// A disconnect releases any collected burnt items just like disposal.
export function disposeStageBurnt(sim,chef) {
  const st = sim.stations.get(chef.burntStations?.shift());
  if (st) reset(st);
}
export function useStageStation(sim, chef, st) {
  const empty = chef.hands.indexOf(null);
  const hands = [chef.activeHand,1-chef.activeHand];
  const event = (type,item) => sim.emitEvent(type,{ playerId:chef.id, stationId:st.id, item, x:st.x+.5, y:st.y+.5 });
  const give = item => {
    if (empty < 0) return false;
    chef.hands[empty] = item;
    event('pickup',item);
    return true;
  };
  const board = transforms[st.type];
  if (board) {
    const idx = hands.find(i => board[chef.hands[i]]);
    if (idx !== undefined) {
      chef.hands[idx] = board[chef.hands[idx]];
      event('item_combined',chef.hands[idx]);
      return true;
    }
  }
  if (st.type === 'patty_source') return give('raw_patty');
  if (st.type === 'salad_station' || st.type === 'salad_transform') return give('salad');
  if (st.type === 'hotplate') {
    if (st.item) {
      if (!give(st.item)) return false;
      st.item = null;
    } else {
      const idx = hands.find(i => chef.hands[i] && chef.hands[i] !== 'burnt');
      if (idx === undefined) return false;
      st.item = chef.hands[idx]; chef.hands[idx] = null; event('place',st.item);
    }
    return true;
  }
  if (!outputs[st.type]) return false;
  if (st.state === 'burnt' && st.item && give('burnt')) {
    st.item = null; st.state = 'awaiting_trash';
    (chef.burntStations ??= []).push(st.id);
    chef.stats.burntItems++;
    return true;
  }
  if (st.state === 'done' && give(st.item)) {
    if (--st.portions === 0) reset(st);
    return true;
  }
  if (st.state !== 'idle') return false;
  if (st.type === 'grill') {
    const i = chef.hands.indexOf('raw_patty');
    if (i < 0) return false;
    st.item = chef.hands[i]; chef.hands[i] = null;
  } else if (st.type === 'fryer') st.item = 'raw_fries';
  else if (st.type === 'waffle_iron') st.item = 'batter';
  st.state = st.item || st.type === 'rice_cooker' ? 'cooking' : 'brewing';
  chef.stats.itemsCooked++;
  event(st.state === 'cooking' ? 'cook_start' : 'brew_start',st.item);
  return true;
}
