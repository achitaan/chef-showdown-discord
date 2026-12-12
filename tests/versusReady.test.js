import test from 'node:test';
import assert from 'node:assert/strict';
import { versusReady } from '../client/src/ui/versusReady.js';

const ready = (options = {}) => versusReady({ mode: 'versus_shared', isHost: true, ...options });
const chefs = (team, count) => Array.from({ length: count }, () => ({ team, role: 'chef' }));
const room = (red, blue) => ({ members: [...chefs('red', red), ...chefs('blue', blue)] });

test('solo Versus offers Friends instead of a local start, but not while locked', () => {
  assert.equal(ready().action, 'play-with-friends');
  assert.equal(ready({ locked: true }).action, null);
  assert.equal(ready({ pending: true }).action, null);
});

test('host may start only with 1–4 chefs per side, independent of team balance', () => {
  for (let chili = 0; chili <= 8; chili++) {
    for (let berry = 0; berry <= 8 - chili; berry++) {
      const result = ready({ lobby: room(chili, berry) });
      const valid = [chili, berry].every(n => n >= 1 && n <= 4);
      assert.equal(result.action, valid ? 'start-game' : 'manage-teams', `${chili} vs ${berry}`);
      assert.equal(Boolean(result.hint), !valid);
    }
  }
  assert.equal(ready({ lobby: room(5, 0) }).hint, 'Chili has 1 too many · Berry needs a chef');
  assert.equal(ready({ lobby: room(0, 6) }).hint, 'Chili needs a chef · Berry has 2 too many');
});

test('live role and team changes count chefs only, even with a spectating host', () => {
  const lobby = room(1, 1);
  lobby.members.push({ team: 'red', role: 'spectator', id: 'host' });
  assert.deepEqual(ready({ lobby }), { chili: 1, berry: 1, hint: '', action: 'start-game' });
  lobby.members[0].role = 'spectator';
  assert.deepEqual(ready({ lobby }), { chili: 0, berry: 1, hint: 'Chili needs a chef', action: 'manage-teams' });
  lobby.members[1].team = 'red';
  assert.equal(ready({ lobby }).hint, 'Berry needs a chef');
});

test('guests, locks and pending switches override both start and team management', () => {
  for (const lobby of [room(2, 0), room(1, 1)]) {
    for (const block of [{ isHost: false }, { locked: true }, { pending: true }]) {
      const result = ready({ lobby, ...block });
      assert.equal(result.action, null);
      assert.equal(result.chili + result.berry, 2);
    }
  }
});

test('other modes retain their existing CTA, including campaign PvP', () => {
  for (const mode of ['versus', 'showdown_classic', 'coop_rush', 'endless']) {
    assert.equal(ready({ mode, lobby: room(1, 0) }), null);
  }
});
