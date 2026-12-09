// Each tuple is [type, column, row, support world X, support world Z].
// The mesh support can be outside its interaction tile (notably Burger W4).
// Do not derive collision, path targets or window ids from mesh positions.
const cells = {
  sd_burger: [
    ['salad_station',0,2,.232,2.023], ['bun_station',0,3,.230,3.777],
    ['grill',0,5,.214,5.251], ['grill',0,6,.216,6.505], ['patty_source',0,8,.500,8.188],
    ['fryer',7,3,7.351,3.200], ['fryer',7,5,7.274,5.253], ['soda_dispenser',7,8,7.637,8.013],
    ['trash',2,9,2.418,9.579], ['hotplate',4,9,4.212,9.470], ['hotplate',5,9,5.625,9.470],
    ['serve_window',1,0,.720,.510], ['serve_window',2,0,2.870,.510],
    ['serve_window',5,0,5.030,.510], ['serve_window',6,0,7.180,.510],
  ],
  sd_sushi: [
    ['tea_pot',0,1,.406,1.526], ['salmon_board',0,4,.337,4.274],
    ['omelette_board',0,6,.457,6.269], ['nori_board',0,8,.563,8.292],
    ['hotplate',7,2,7.501,2.025], ['hotplate',7,3,7.506,2.992],
    ['rice_cooker',7,5,7.623,5.127], ['rice_cooker',7,7,7.574,7.350], ['trash',4,9,4.181,9.695],
    ['serve_window',1,0,1.350,.510], ['serve_window',2,0,3.160,.510],
    ['serve_window',5,0,5.020,.510], ['serve_window',6,0,6.580,.510],
  ],
};

export function buildMeasuredShowdownLayout({ measuredMap, difficulty, extraSpawns }) {
  const width = 8, height = 10, rim = new Map(), slots = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (x === 0 || x === width-1 || y === 0 || y === height-1) {
      rim.set(`${x},${y}`, { id:`st_${x}_${y}`, x, y, team:'coop', type:'counter' });
    }
  }
  for (const [type,x,y,worldX,worldZ] of cells[measuredMap]) {
    const st = rim.get(`${x},${y}`);
    st.type = type === 'salad_station' && difficulty === 'pro' ? 'salad_transform' : type;
    st.supportXYZ = [worldX,.972,worldZ];
    st.frontTowardAisle = x === 0 ? '+X' : x === width-1 ? '-X' : y === 0 ? '+Z' : '-Z';
    if (type === 'serve_window') {
      st.slotIndex = slots.length; // left to right on the same continuous counter
      slots.push({ slotIndex:st.slotIndex, x, y, buyerX:worldX, buyerZ:-.65 });
    }
  }
  const spawns = [[3,4],[4,6],[2,6],[4,2],[1,4],[5,4],[2,2],[3,7],...extraSpawns];
  return {
    width, height, isVersus:false, stations:[...rim.values()],
    spawns:{coop:spawns.map(([x,y]) => ({x,y}))}, servingSlots:{coop:slots},
  };
}
