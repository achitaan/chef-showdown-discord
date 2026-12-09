import { createCounterRuns, SERVICE_COUNTER_LIFT } from '../../client/src/renderer/CounterRuns.js';
import { getLevelById } from '../../shared/levels.js';
import { buildKitchenLayout } from '../../shared/kitchens.js';
import { RESTAURANTS } from '../../shared/recipes.js';

// Export the same rounded contours and cutouts that players see.
const kitchens = ['lv1_diner_opening', 'lv5_bamboo_counter', 'lv121_lantern_night_market', 'lv122_sunset_grill'].map(id => {
  const level = getLevelById(id);
  const { stations } = buildKitchenLayout(level.restaurantId, false, level.layout);
  const theme = { ...RESTAURANTS[level.restaurantId], setting: level.setting };
  const runs = createCounterRuns(stations, theme, SERVICE_COUNTER_LIFT);
  return { name: level.name, runs: runs.children.map(run => run.children.map(mesh => ({
    name: mesh.name, color: mesh.material.color.getHexString(), height: mesh.position.y,
    triangles: Array.from(mesh.geometry.attributes.position.array),
  }))) };
});
process.stdout.write(JSON.stringify(kitchens));
