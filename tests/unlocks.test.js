import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { createServer } from '../server/index.js';
import { Room } from '../server/rooms.js';
import { ProgressStore } from '../server/progression.js';
import { LeaderboardStore } from '../server/leaderboard.js';
import { SHOWDOWN_STAGES, isStageUnlocked } from '../shared/showdownStages.js';

const TOKEN = 'test-admin-token-0123456789';
const GUILD = '1001';
const ALL_IDS = SHOWDOWN_STAGES.map(s => s.id);

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(),'chef-unlock-'));

// Runs fn against a real server on a random port with temp storage; token undefined means the env var is unset.
async function withServer(token, fn, dir = tempDir(), keep = false) {
  const previous = process.env.SHOWDOWN_ADMIN_TOKEN;
  if (token === undefined) delete process.env.SHOWDOWN_ADMIN_TOKEN;
  else process.env.SHOWDOWN_ADMIN_TOKEN = token;
  const app = createServer({ leaderboardFile:path.join(dir,'scores.json'), progressionFile:path.join(dir,'progress.json') });
  if (previous === undefined) delete process.env.SHOWDOWN_ADMIN_TOKEN;
  else process.env.SHOWDOWN_ADMIN_TOKEN = previous;
  await new Promise(resolve => app.server.listen(0,'127.0.0.1',resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (method, { auth = `Bearer ${TOKEN}`, body, query = `?guildId=${GUILD}`, prefix = '/api' } = {}) => {
    const headers = {};
    if (auth !== null) headers.Authorization = auth;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${base}${prefix}/admin/unlocks${method === 'GET' ? query : ''}`,
      { method, headers, body:body === undefined ? undefined : JSON.stringify(body) });
    return { status:res.status, body:await res.json().catch(() => null) };
  };
  try {
    await fn({ ...app, call });
  } finally {
    await new Promise(resolve => app.server.close(resolve));
    if (!keep) fs.rmSync(dir,{recursive:true,force:true});
  }
}

const unlockAll = { guildId:GUILD, action:'unlock_all' };

test('Admin unlocks: disabled with 404 when SHOWDOWN_ADMIN_TOKEN is unset', async () => {
  for (const unset of [undefined, '', '   ']) {
    await withServer(unset, async ({ call, roomManager }) => {
      assert.equal((await call('GET')).status,404);
      assert.equal((await call('POST',{ body:unlockAll })).status,404);
      assert.equal((await call('POST',{ body:unlockAll, auth:'Bearer ' })).status,404);
      assert.equal(roomManager.progress.state(GUILD).serverPass.unlockAll,false);
    });
  }
});

test('Admin unlocks: missing and wrong tokens are refused and change nothing; the right one works', async () => {
  await withServer(TOKEN, async ({ call, roomManager }) => {
    for (const auth of [null, '', 'Bearer', 'Bearer wrong', `Bearer ${TOKEN}x`, `Bearer ${TOKEN.slice(0,-1)}`, TOKEN, `Basic ${TOKEN}`]) {
      assert.equal((await call('GET',{ auth })).status,401,`GET ${auth}`);
      assert.equal((await call('POST',{ auth, body:unlockAll })).status,401,`POST ${auth}`);
    }
    assert.equal(roomManager.progress.state(GUILD).serverPass.unlockAll,false);
    const ok = await call('GET');
    assert.equal(ok.status,200);
    assert.equal(ok.body.guildId,GUILD);
    assert.equal(ok.body.stages.length,SHOWDOWN_STAGES.length);
    // The Activity proxy alias must not expose the admin API
    assert.notEqual((await call('GET',{ prefix:'/.proxy/api' })).status,200);
  });
});

test('Admin unlocks: unlock, unlock_all and reset, per guild, with input validation', async () => {
  await withServer(TOKEN, async ({ call }) => {
    let res = await call('POST',{ body:{ guildId:GUILD, action:'unlock', stageIds:['vs_happy','sa_waffle_pro','vs_happy'] } });
    assert.equal(res.status,200);
    assert.equal(res.body.unlockAll,false);
    assert.deepEqual(res.body.stageIds,['sa_waffle_pro','vs_happy']);
    assert.equal(res.body.persisted,true);
    assert.deepEqual(res.body.stages.filter(s => s.override).map(s => s.id),['sa_waffle_pro','vs_happy']);
    assert.deepEqual((await call('GET')).body.stageIds,['sa_waffle_pro','vs_happy']);
    assert.deepEqual((await call('GET',{ query:'?guildId=2002' })).body.stageIds,[]);

    res = await call('POST',{ body:unlockAll });
    assert.equal(res.body.unlockAll,true);
    assert.ok(res.body.stages.every(s => s.override));
    assert.equal((await call('GET',{ query:'?guildId=2002' })).body.unlockAll,false);

    res = await call('POST',{ body:{ guildId:GUILD, action:'reset' } });
    assert.equal(res.body.unlockAll,false);
    assert.deepEqual(res.body.stageIds,[]);
    assert.ok(res.body.stages.every(s => !s.override));

    for (const body of [
      {}, { action:'unlock_all' }, { guildId:'', action:'unlock_all' }, { guildId:5, action:'unlock_all' },
      { guildId:'a b', action:'unlock_all' }, { guildId:GUILD }, { guildId:GUILD, action:'nuke' },
      { guildId:GUILD, action:'unlock' }, { guildId:GUILD, action:'unlock', stageIds:[] },
      { guildId:GUILD, action:'unlock', stageIds:'vs_happy' }, { guildId:GUILD, action:'unlock', stageIds:['vs_happy','nope'] },
      { guildId:GUILD, action:'reset', stageIds:['vs_happy'] },
    ]) assert.equal((await call('POST',{ body })).status,400,JSON.stringify(body));
    assert.equal((await call('GET',{ query:'' })).status,400);
    assert.deepEqual((await call('GET')).body.stageIds,[]);
  });
});

test('Server unlock checks honour overrides and lobby serverPass reports them', async () => {
  await withServer(TOKEN, async ({ call, roomManager }) => {
    const room = roomManager.createRoom({ guildId:GUILD });
    const errors = [], lobbies = [];
    room.addMember({ readyState:1, send:raw => {
      const msg = JSON.parse(raw);
      if (msg.type === 'error') errors.push(msg.message);
      if (msg.type === 'lobby_state') lobbies.push(msg.lobby);
    } },{ id:'a' });
    let pass = room.getLobbyState().serverPass;
    assert.equal(pass.unlockAll,false);
    assert.deepEqual(pass.overrideStageIds,[]);
    room.updateSettings('a',{ stageId:'sa_waffle_pro' });
    assert.equal(room.settings.stageId,'sa_burger_normal');
    assert.equal(room.startGame('a',null,'sa_waffle_pro'),false);
    assert.equal(errors.length,2);

    await call('POST',{ body:{ guildId:GUILD, action:'unlock', stageIds:['sa_waffle_pro'] } });
    assert.deepEqual(lobbies.at(-1).serverPass.overrideStageIds,['sa_waffle_pro'],'open lobbies are told at once');
    pass = room.getLobbyState().serverPass;
    assert.equal(pass.xp,0);
    assert.equal(pass.unlockAll,false);
    assert.ok(isStageUnlocked('sa_waffle_pro',pass.xp,pass) && !isStageUnlocked('sa_happy_pro',pass.xp,pass));
    room.updateSettings('a',{ stageId:'sa_waffle_pro' });
    assert.equal(room.settings.stageId,'sa_waffle_pro');
    room.startGame('a');
    assert.equal(room.sim?.stageId ?? room.settings.stageId,'sa_waffle_pro');
    assert.equal(room.status,'playing');
    room.returnToLobby('a');
    assert.equal(room.startGame('a',null,'sa_happy_pro'),false);

    await call('POST',{ body:unlockAll });
    pass = room.getLobbyState().serverPass;
    assert.equal(pass.unlockAll,true);
    assert.deepEqual(pass.overrideStageIds,ALL_IDS);
    room.updateSettings('a',{ stageId:'sa_happy_pro' });
    assert.equal(room.settings.stageId,'sa_happy_pro');

    await call('POST',{ body:{ guildId:GUILD, action:'reset' } });
    assert.equal(room.startGame('a'),false);
    assert.equal(room.status,'lobby');
    // another guild's room never saw the override
    const other = new Room('OTHR',{ guildId:'2002', progress:roomManager.progress });
    other.addMember(null,{ id:'b' });
    assert.equal(other.startGame('b',null,'sa_waffle_pro'),false);
  });
});

test('Overrides persist across restart alongside XP, and old XP files still load', async () => {
  const dir = tempDir();
  const file = path.join(dir,'progress.json');
  try {
    fs.writeFileSync(file,JSON.stringify({ guilds:{ [GUILD]:5 }, players:{ a:5 } }));
    await withServer(TOKEN, async ({ call }) => {
      await call('POST',{ body:{ guildId:GUILD, action:'unlock', stageIds:['vs_waffle'] } });
      await call('POST',{ body:{ guildId:'2002', action:'unlock_all' } });
    },dir,true);
    assert.ok(!fs.existsSync(file+'.tmp'));
    await withServer(TOKEN, async ({ call, roomManager }) => {
      assert.deepEqual((await call('GET')).body.stageIds,['vs_waffle']);
      assert.equal((await call('GET',{ query:'?guildId=2002' })).body.unlockAll,true);
      assert.equal(roomManager.progress.state(GUILD,'a').serverPass.xp,5);
      assert.equal(roomManager.progress.state(GUILD,'a').playerXp,5);
      // a later XP award keeps the overrides on disk
      roomManager.progress.award(GUILD,{ phase:'finished', mode:'showdown_classic', round:1, chefs:[{ id:'a' }] });
      await call('POST',{ body:{ guildId:'2002', action:'reset' } });
    },dir,true);
    const reloaded = new ProgressStore(file);
    assert.deepEqual(reloaded.state(GUILD,'a').serverPass.overrideStageIds,['vs_waffle']);
    assert.equal(reloaded.state(GUILD,'a').serverPass.xp,10);
    assert.equal(reloaded.state('2002').serverPass.unlockAll,false);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Malformed saved overrides are dropped without losing XP; a failed save is reported', async t => {
  const dir = tempDir();
  try {
    t.mock.method(console,'error',() => {});
    const file = path.join(dir,'progress.json');
    fs.writeFileSync(file,JSON.stringify({ guilds:{ g:7 }, overrides:{ g:{ unlockAll:'yes', stageIds:'x' }, h:{ stageIds:['vs_happy','gone'] } } }));
    const store = new ProgressStore(file);
    assert.equal(store.state('g').serverPass.xp,7);
    assert.equal(store.state('g').serverPass.unlockAll,false);
    assert.deepEqual(store.state('h').serverPass.overrideStageIds,['vs_happy']);

    const blocker = path.join(dir,'not-a-directory');
    fs.writeFileSync(blocker,'untouched');
    const broken = new ProgressStore(path.join(blocker,'progress.json'));
    assert.equal(broken.setOverride('g','unlock_all'),false);
    assert.equal(broken.state('g').serverPass.unlockAll,true);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Matches on override-only stages are recorded and tagged unlockBypass', t => {
  const dir = tempDir();
  try {
    t.mock.timers.enable({ apis:['setInterval'] });
    const leaderboard = new LeaderboardStore(path.join(dir,'scores.json'));
    const progress = new ProgressStore(null);
    const room = new Room('BYPS',{ guildId:GUILD, leaderboard, progress });
    room.addMember(null,{ id:'a' });
    const play = stageId => {
      room.updateSettings('a',{ mode:'showdown_classic', stageId });
      room.startGame('a');
      const snap = room.sim.getSnapshot();
      room.sim.step = () => {};
      room.sim.getSnapshot = () => ({ ...snap, phase:'finished', round:20, teams:{ coop:{ score:900_000 + stageId.length, dishesServed:3, maxStreak:1 } } });
      t.mock.timers.tick(1000);
      room.returnToLobby('a');
      return leaderboard.entries.find(e => e.stageId === stageId);
    };
    progress.setOverride(GUILD,'unlock',['sa_sushi_normal']);
    const bypassed = play('sa_sushi_normal');
    assert.equal(bypassed.unlockBypass,true);
    // XP earned by playing is real: the match above awarded enough to open nothing yet at 205
    progress.guilds.set(GUILD,205);
    leaderboard.entries = [];
    assert.equal(play('sa_sushi_normal').unlockBypass,undefined,'an XP-unlocked stage is not tagged, even with an override');
    assert.equal(play('sa_burger_normal').unlockBypass,undefined);
    // a client cannot tag a submission on the legacy board
    assert.equal(leaderboard.recordScore({ score:5, stageId:null, unlockBypass:true }).unlockBypass,undefined);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
