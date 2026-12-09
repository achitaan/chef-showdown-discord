export const FESTIVAL_ART = {
  night_market: {
    room: { dinerA:'#2c2630', dinerB:'#9a7a66', kitchenA:'#2f2b36', kitchenB:'#3a3541',
      wall:'#db7757', wainscot:'#852c32', trim:'#f3b479', seat:'#8f4955', seatBack:'#974c5c',
      table:'#965749', stoolSeat:'#a75a59', chrome:'#bb926e',window:'#fbc278',door:'#4a333f',bg:'#4a364d' },
    counter: {top:'#e9c28c',base:'#7b4832',trim:'#673324'}, light:'#ffebc9', fog:'#353544',
  },
  sunset_grill: {
    room: { dinerA:'#56303a', dinerB:'#75434a', kitchenA:'#9da078', kitchenB:'#f4d690',
      wall:'#a97955', wainscot:'#77464a', trim:'#edac7a', seat:'#af4549', seatBack:'#e56a5e',
      table:'#f2b08b',stoolSeat:'#e56e5b', chrome:'#d6c2cb',window:'#ffce9a',door:'#6e6867',bg:'#785862' },
    counter: {top:'#f25a42',base:'#af3428',trim:'#eee0e6'}, light:'#fff4e4', fog:'#6f5248',
  },
};

// Screen-space falloff leaves the pass clear and grades the room outside it.
// RGB swatches come from the lightest work surfaces and the outer shadows in the references.
const LIGHTING = {
  diner:  { edge:'#3a2752', roof:'#4a3a68', foot:'#3c2f55', rim:.96, canopy:.4, lower:.1, exposure:1.14, side:.84, reach:154, clear:true, dim:.8, keyDim:.88,
    lamp:{ color:'#ffefd9', power:185, height:10.5, angle:.47 } },
  tea:    { edge:'#2c1536', roof:'#3d2f52', foot:'#35203a', rim:.98, canopy:.14, lower:.2, exposure:1.13, side:.9, reach:170, clear:true, dim:.64, keyDim:.78, fill:.76,
    lamp:{ color:'#ffd596', power:250, height:10, angle:.47 } },
  market: { edge:'#3a1f4f', roof:'#4a2240', foot:'#2c2148', rim:.96, canopy:.66, lower:.32, exposure:1.24,
    lamp:{ color:'#ffb87c', power:270, height:10, angle:.47 },
    evening: { market:true, passX:.48, passY:.26, spill:'#ffad69', power:50, ambient:.48, ground:'#7a6aa8', key:.7 } },
  // key/fill scale the two directional lights: the reference counters are a saturated
  // orange-red, which full daylight plus the pass lamp washes out to salmon.
  sunset: { edge:'#2e1626', roof:'#3a1c1c', foot:'#671e22', rim:.9, canopy:.5, lower:.46, exposure:1.15,
    lamp:{ color:'#ffd3a4', power:185, height:10.5, angle:.52 },
    evening: { passX:.54, passY:.38, spill:'#ffd19e', power:35, ambient:.76, ground:'#b59aa8', clearRails:true,
      key:.62, fill:.5 } },
};

export function levelLighting(restaurantId, level) {
  if (level?.setting === 'sunset_grill') return LIGHTING.sunset;
  if (level?.setting === 'night_market') return LIGHTING.market;
  const base = restaurantId === 'sushi_bar' ? LIGHTING.tea : LIGHTING.diner;
  if (restaurantId === 'burger_diner' || restaurantId === 'sushi_bar') return base;
  // Keep the restaurant's material colors through its evening Master shifts.
  const night = level?.tier === 'master';
  return { ...base, dim: 1, keyDim: 1, lamp: undefined, side: 0, reach: undefined, roof: night ? '#3b2b43' : '#504359', rim: night ? .85 : .68,
    canopy: night ? .55 : .31, lower: night ? .30 : .18, exposure: night ? 1.05 : 1.12 };
}

// Floor pairs are the two tile glazes. Uniform colors are jacket, apron and binding.
export const CAMPAIGN_ART = {
  waffle_bistro: {
    dining: ['#a6cbbb','#fff3cf'], kitchen: ['#d9e3d5','#fff5da'],
    wall: '#f6e2af', panel: '#7da995', vinyl: '#efb858', table: '#f8dfaa',
    counter: { top: '#f3ca7e', base: '#619c91', trim: '#ffedc6' },
    uniform: { piece: 'uniform_bib', jacket: '#fff7e5', apron: '#609587', edging: '#f5ca75' },
    buyers: [['#527f9a','#cce5ed'],['#d28b64','#ffe3b6'],['#88a779','#e6efc7']],
    dish: 'berry_waffle', light: '#fffaed', fog: '#ddd7bc',
  },
  pizzeria: {
    dining: ['#d2aa8c','#f6e5ca'], kitchen: ['#b9bcac','#e9e5d5'],
    wall: '#edd2b5', panel: '#944e46', vinyl: '#437767', table: '#e4b37d',
    counter: { top: '#ebd1aa', base: '#985547', trim: '#edd1a4' },
    uniform: { piece: 'uniform_towel', jacket: '#fff4e4', apron: '#416d60', edging: '#d66a58' },
    buyers: [['#6583a0','#ccdfed'],['#bf705e','#fbd8bd'],['#7a9375','#dce9cd']],
    dish: 'pepperoni_pizza', light: '#fff2df', fog: '#d4bcaa',
  },
  taco_cantina: {
    dining: ['#e5ac70','#ffe3ad'], kitchen: ['#b8d0be','#eee4c8'],
    wall: '#f1ce96', panel: '#418f88', vinyl: '#e38159', table: '#f3bb72',
    counter: { top: '#e9bd79', base: '#338f89', trim: '#fae4a3' },
    uniform: { piece: 'uniform_kerchief', jacket: '#f6edda', apron: '#287d79', edging: '#ffbc53' },
    buyers: [['#398c9a','#b8e7df'],['#d98a5a','#ffe7b1'],['#97668f','#f2d5e3']],
    dish: 'fiesta_taco', light: '#fff5df', fog: '#e3c9a4',
  },
  ramen_house: {
    dining: ['#816366','#d5ac89'], kitchen: ['#495667','#64727a'],
    wall: '#ad7767', panel: '#374454', vinyl: '#be5f50', table: '#dca672',
    counter: { top: '#d8aa79', base: '#435364', trim: '#f5bc72' },
    uniform: { piece: 'uniform_kerchief', jacket: '#e4ecf0', apron: '#435570', edging: '#efac65' },
    buyers: [['#628798','#cbe1dd'],['#bf745f','#f5cca9'],['#8785ab','#ddd9ed']],
    dish: 'egg_ramen', light: '#ffecd8', fog: '#b7a5a5',
  },
  donut_bakery: {
    dining: ['#e6b4c7','#fff1e2'], kitchen: ['#ccd8dd','#f5eef4'],
    wall: '#edd4d9', panel: '#b986a0', vinyl: '#a595ca', table: '#ffe1d4',
    counter: { top: '#f6c7d7', base: '#a77695', trim: '#ffe9d5' },
    uniform: { piece: 'uniform_bib', jacket: '#fff7ee', apron: '#b66b90', edging: '#ffe2ba' },
    buyers: [['#8b83b7','#e1dbf5'],['#5d9b9c','#c5e9e1'],['#c9829c','#fbdce5']],
    dish: 'party_sprinkle_donut', light: '#fff7fc', fog: '#e3cfdc',
  },
  bbq_smokehouse: {
    dining: ['#927568','#ceb196'], kitchen: ['#495451','#65716a'],
    wall: '#a58773', panel: '#56534d', vinyl: '#a9503e', table: '#cb996b',
    counter: { top: '#be936c', base: '#635047', trim: '#d79d63' },
    uniform: { piece: 'uniform_bib', jacket: '#ced7d2', apron: '#775044', edging: '#e6a55f' },
    buyers: [['#647e88','#ccdbd9'],['#bc7556','#f0cf9d'],['#7c8869','#dbe0b9']],
    dish: 'pitmaster_platter', light: '#ffebd6', fog: '#bca99e',
  },
  dim_sum: {
    dining: ['#99b6a2','#efe1bd'], kitchen: ['#b7b9aa','#e5ddc2'],
    wall: '#e5d1b0', panel: '#597e70', vinyl: '#a45b66', table: '#dfbd87',
    counter: { top: '#e7c793', base: '#5f8374', trim: '#e5b871' },
    uniform: { piece: 'uniform_towel', jacket: '#f3ead8', apron: '#588475', edging: '#ba6d78' },
    buyers: [['#739f94','#d7e9d7'],['#ac7385','#f1d0d3'],['#738da8','#d8e4f1']],
    dish: 'imperial_dim_sum', light: '#fff4dd', fog: '#cbd0b8',
  },
  gelato_parlor: {
    dining: ['#add9d3','#fff2ec'], kitchen: ['#bfd4e2','#f1f4fc'],
    wall: '#d4e8e4', panel: '#79b9af', vinyl: '#c3a4d4', table: '#f6d9dd',
    counter: { top: '#cdf0e4', base: '#72aea9', trim: '#f5ccdf' },
    uniform: { piece: 'uniform_towel', jacket: '#fbf7ff', apron: '#6faba4', edging: '#bd86bb' },
    buyers: [['#7c9fb9','#d8e9f6'],['#b783ac','#f4d8ef'],['#71aa99','#d8f3e2']],
    dish: 'grand_banana_split', light: '#f5fcff', fog: '#ccdde4',
  },
};
