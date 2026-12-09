// Original-stage catalogue, independent of campaign restaurants, recipes and stars.
export const SHOWDOWN_KITCHENS = {
  burger_diner: { mapKey: 'sd_burger', name: 'Burger Diner' },
  sushi_street: { mapKey: 'sd_sushi', name: 'Sushi Street' },
  happy_hour: { mapKey: 'sd_happy', name: 'Happy Hour' },
  waffle_lodge: { mapKey: 'sd_waffle', name: 'Waffle Lodge' },
};

// The compact-service perimeter grid is shared with the two campaign festival rooms.
// Only hotplates store food; the blank counter cells are worktop scenery.
const kitchens = {
  burger_diner: {
    restaurantId: 'burger_diner',
    dishes: [['classic_burger',10], ['crispy_fries',7], ['soda',5], ['salad',3]],
    pro: [['salad_burger',12]], delivery: ['classic_burger','crispy_fries'],
  },
  sushi_street: {
    restaurantId: 'sushi_bar',
    dishes: [['sushi_rice',3], ['salmon_nigiri',7], ['omelette_sushi',10], ['matcha_tea',5]],
    versusPrices: { sushi_rice:5, salmon_nigiri:9, omelette_sushi:9 },
    delivery: ['salmon_nigiri','omelette_sushi'],
  },
  happy_hour: {
    restaurantId: 'happy_hour',
    dishes: [['soda',5], ['milkshake',5], ['root_beer',5], ['coffee',5], ['soft_drink',5], ['agua_fresca',5]],
    delivery: ['soda','milkshake','root_beer','coffee','soft_drink','agua_fresca'],
    left: ['gen_soda','gen_milkshake','gen_rootbeer','counter'], right: ['gen_coffee','gen_drink','gen_aguafresca','hotplate'],
  },
  waffle_lodge: {
    restaurantId: 'waffle_bistro',
    dishes: [['plain_waffle',5], ['waffle_cream',7], ['hot_chocolate',2], ['sprinkle_chocolate',4]],
    pro: [['maple_waffle',7], ['marshmallow_chocolate',4]], versusPrices: { sprinkle_chocolate:5 },
    delivery: ['plain_waffle','waffle_cream'],
    left: ['waffle_iron','topping_station','waffle_iron','counter'], right: ['choc_heater','counter','choc_heater','counter'],
  },
};

// Representative scripts within the published order/slot/patience ranges. Rows
// specify round, slots, order count, shortest patience, longest patience (seconds).
const normal = [
  [1,2,4,40,40],[2,3,5,30,40],[3,4,8,30,40],[4,2,6,30,40],[5,4,8,30,40],
  [6,3,6,30,40],[7,2,8,25,40],[8,4,13,25,40],[9,4,10,25,40],[10,3,13,25,40],
  [11,4,7,15,40],[12,3,13,20,40],[13,4,16,20,40],[14,3,15,15,40],
  [15,3,16,15,35],[16,4,17,15,35],[17,4,18,15,35],
];
const repeat = [[18,2,15,15,40],[19,3,16,15,40],[20,4,18,15,40]];

function stage(id, kitchen, difficulty, track, xp) {
  const k = kitchens[kitchen], pro = difficulty === 'pro', vs = difficulty === 'versus';
  const menu = [...k.dishes, ...(pro ? k.pro || [] : [])].map(([item, price]) =>
    ({ item, price: (vs && k.versusPrices?.[item]) || price }));
  const layout = { compactService:true, extraSpawns:vs ? [] : [[4,4],[2,4]] };
  if (k.left) {
    const left = [...k.left], right = [...k.right];
    if (pro && kitchen === 'waffle_lodge') { left[3] = 'syrup_station'; right[3] = 'marshmallow_station'; }
    layout.rails = { left, right, front:['hotplate','counter','trash'] };
  } else {
    layout.measuredMap = SHOWDOWN_KITCHENS[kitchen].mapKey;
    layout.difficulty = difficulty;
  }
  const delivery = k.delivery.length === 6 ? [...k.delivery] :
    k.delivery.flatMap(item => Array(vs && kitchen !== 'burger_diner' ? 2 : 3).fill(item));
  const happy = kitchen === 'happy_hour';
  const rounds = [...normal, ...repeat].map(([round, slots, count, low, high]) => ({
    // Pro opening slots aren't specified in the archive: use three, or four in the drink lounge.
    round, slots: happy ? 4 : pro && round === 1 ? 3 : slots,
    count: pro && round <= 2 ? (happy ? 8 : 6) : count,
    patience: pro ? [Math.min(low, round <= 7 ? 25 : 15), Math.min(high,35)] : [low,high],
    special: round === 6 ? 'anything_goes' : (pro ? [8,13] : [11]).includes(round) ? 'delivery' : null,
  }));
  return {
    id, mode: vs ? 'versus_shared' : 'showdown_classic', kitchen, difficulty, unlock: { track,xp },
    name: SHOWDOWN_KITCHENS[kitchen].name + ' · ' + difficulty[0].toUpperCase() + difficulty.slice(1),
    restaurantId: k.restaurantId, menu, delivery, rounds,
    waveMultiplierIncrement: happy ? .10 : pro && kitchen === 'burger_diner' ? .075 : .05,
    loopTimeReduction: happy ? 0 : .1, timeExtensionBonus: .365,
    layout,
    timings: { grill:[6, pro ? 8 : 10], fryer:[pro ? 7 : 8, pro ? 7 : 10], soda_dispenser:[pro ? 5 : 4],
      rice_cooker:[10], tea_pot:[5], drinkGenerator:[4], waffle_iron:[6,15], choc_heater:[11,120] },
    versus: { slots:4, slotDelays:[0,3,6,9], patience:[20,30,35,40], deliveryPatience:delivery.length === 6 ? 50 : 40 },
  };
}
export const SHOWDOWN_STAGES = [
  stage('sa_burger_normal','burger_diner','normal','free',0),
  stage('sa_sushi_normal','sushi_street','normal','free',205),
  stage('sa_burger_pro','burger_diner','pro','gold',405),
  stage('sa_happy_pro','happy_hour','pro','gold',805),
  stage('sa_waffle_chill','waffle_lodge','chill','free',1805),
  stage('sa_waffle_pro','waffle_lodge','pro','gold',2005),
  stage('vs_burger','burger_diner','versus','free',5),
  stage('vs_sushi','sushi_street','versus','free',1005),
  stage('vs_happy','happy_hour','versus','gold',1205),
  stage('vs_waffle','waffle_lodge','versus','gold',1805),
];
export const SERVER_PASS = [
  [0,['sa_burger_normal'],[]], [5,['vs_burger'],['chef_roadie']], [205,['sa_sushi_normal'],['sushi_apprentice']],
  [405,[],['sa_burger_pro']], [605,['casual_roadie'],['chef_belle']], [805,[],['sa_happy_pro']],
  [1005,['vs_sushi'],['trash_roadie']], [1205,[],['vs_happy']], [1405,['messy_roadie'],['chef_funguy']],
  [1605,[],['sushi_master']], [1805,['sa_waffle_chill'],['vs_waffle']], [2005,[],['sa_waffle_pro']],
].map(([xp,free,gold]) => ({ xp,free,gold }));
export const getShowdownStage = id => SHOWDOWN_STAGES.find(s => s.id === id);
export const isShowdownMode = mode => mode === 'showdown_classic' || mode === 'versus_shared';
// `override` is an admin unlock ({ unlockAll, overrideStageIds }, as carried by the lobby's serverPass).
export function isStageUnlocked(stageId, serverXp, override = null) {
  const s = getShowdownStage(stageId);
  return !!s && (serverXp >= s.unlock.xp
    || override?.unlockAll === true || !!override?.overrideStageIds?.includes(stageId));
}
export function nextUnlock(serverXp) {
  const next = SERVER_PASS.find(row => row.xp > serverXp);
  return next ? { ...next, xpToGo:next.xp-serverXp } : null;
}
export function serverPass(xp = 0) {
  const rows = SERVER_PASS.filter(row => row.xp <= xp);
  return { xp, track:{ free:rows.flatMap(r => r.free), gold:rows.flatMap(r => r.gold) }, next:nextUnlock(xp) };
}
export const playerLevel = xp => 1 + Math.floor(xp / 10);
export function matchXp(snap, chef) {
  if (chef.isAI || snap.phase !== 'finished' || !isShowdownMode(snap.mode)) return 0;
  if (snap.mode === 'versus_shared') return snap.winner === chef.team ? 15 : 5;
  return 5 + [[5,10],[10,15],[15,30],[20,40]].reduce((sum,[round,xp]) => sum + (snap.round >= round ? xp : 0), 0);
}

export function roundRules(stage, round) {
  // Loop approximation: cycle three increasingly busy scripts; each completed
  // cycle adds one increment to base revenue and reduces patience by 10% (floor 5s).
  const index = round < 18 ? round-1 : 17+(round-18)%repeat.length;
  const loops = round < 18 ? 0 : 1+Math.floor((round-18)/repeat.length);
  const row = stage.rounds[index];
  return { ...row, multiplier:1+loops*stage.waveMultiplierIncrement,
    patience: row.patience.map(v => Math.max(5, Math.round(v * (1-stage.loopTimeReduction)**loops))) };
}
