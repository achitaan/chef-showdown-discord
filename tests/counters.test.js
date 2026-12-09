import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { createCounterRuns, counterPickVolume } from '../client/src/renderer/CounterRuns.js';

const theme = { id: 'burger_diner' };
const station = (x, y, type = 'counter') => ({ x, y, type });
function hit(meshes, x, z) {
  const ray = new Raycaster(new Vector3(x, 3, z), new Vector3(0, -1, 0));
  return ray.intersectObjects(meshes, false)[0];
}

test('one worktop spans an entire ring, with a courtyard and a recessed bin', () => {
  const cells = [station(0, 0), station(1, 0), station(2, 0), station(0, 1),
    station(2, 1, 'trash'), station(0, 2), station(1, 2), station(2, 2)];
  const runs = createCounterRuns(cells, theme);
  runs.updateMatrixWorld(true);
  assert.equal(runs.children.length, 1);
  const top = runs.getObjectByName('Continuous work surface');
  for (const [x, z] of [[.5,.5],[1,.5],[1.5,.5],[2.5,1],[2.94,1.5],[2.5,2],[1,2.5]]) {
    assert.ok(Math.abs(hit([top], x, z).point.y - .892) < .00001);
  }
  for (const [x, z] of [[1.5,1.5],[2.5,1.5],[-.2,.3]]) assert.equal(hit([top], x, z), undefined);
  const liner = runs.getObjectByName('Enamel liner');
  assert.ok(hit([liner], .89, 1.5));
  assert.equal(hit(runs.children[0].children, 1.5, 1.5), undefined);
  const proxy = counterPickVolume();
  proxy.position.x = 2.5;
  proxy.position.z = 1.5;
  proxy.updateMatrixWorld(true);
  assert.equal(proxy.material.visible, false);
  assert.equal(hit([proxy], 2.5, 1.5).object, proxy);
});

test('islands, diagonal contacts, team boundaries and pillars keep separate footprints', () => {
  const cells = [station(0,0), station(1,0), station(1,1), station(2,2), station(3,2,'pillar'),
    {...station(4,2), team:'red'}, {...station(5,2), team:'blue'}];
  const runs = createCounterRuns(cells, theme);
  runs.updateMatrixWorld(true);
  assert.equal(runs.children.length, 4);
  const tops = runs.children.map(run => run.getObjectByName('Continuous work surface'));
  for (const [x,z] of [[.5,.5],[1.5,1.5],[2.5,2.5],[4.5,2.5],[5.5,2.5]]) assert.ok(hit(tops,x,z));
  for (const [x,z] of [[.5,1.5],[2.5,1.5],[3.5,2.5]]) assert.equal(hit(tops,x,z),undefined);
});

test('rounded diner end and recessed cabinet leave an overhang at station height', () => {
  const runs = createCounterRuns([station(0,0), station(1,0)], theme);
  runs.updateMatrixWorld(true);
  const top = runs.getObjectByName('Continuous work surface');
  const cabinet = runs.getObjectByName('Cabinet fascia');
  assert.equal(hit([top], .055, .055), undefined);
  assert.ok(hit([top], .19, .19));
  assert.ok(hit([top], 1, .07));
  assert.equal(hit([cabinet], 1, .07), undefined);
  assert.ok(hit([cabinet], 1, .20));
});
