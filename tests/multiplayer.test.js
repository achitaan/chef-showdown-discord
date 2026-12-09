import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import WebSocket from 'ws';
import { createServer } from '../server/index.js';
import { Room } from '../server/rooms.js';
import { LeaderboardStore } from '../server/leaderboard.js';
import { ChefShowdownSim } from '../shared/simulation.js';
import { ProgressStore } from '../server/progression.js';
import { weeklyStart } from '../server/leaderboard.js';
import { SERVER_PASS, SHOWDOWN_STAGES, matchXp, nextUnlock, isStageUnlocked } from '../shared/showdownStages.js';

const firstRound = {phase:'finished',mode:'showdown_classic',round:1,chefs:[{id:'a'}]};
test('Corrupt XP is preserved byte-for-byte while new awards remain durable', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'chef-corrupt-'));
  try {
    const file = path.join(dir,'progress.json');
    fs.writeFileSync(file,'{"guilds":');
    const store = new ProgressStore(file);
    assert.equal(store.state('g','a').playerXp,0);
    store.award('g',firstRound);
    assert.equal(new ProgressStore(file).state('g','a').playerXp,5);
    const backups = fs.readdirSync(dir).filter(name => name !== 'progress.json');
    assert.equal(backups.length,1);
    assert.equal(fs.readFileSync(path.join(dir,backups[0]),'utf8'),'{"guilds":');
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Failed XP persistence does not interrupt a match or lose the in-memory award', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'chef-unwritable-'));
  try {
    const blocker = path.join(dir,'not-a-directory');
    fs.writeFileSync(blocker,'untouched');
    const log = t.mock.method(console,'error',() => {});
    const store = new ProgressStore(path.join(blocker,'progress.json'));
    store.award('g',firstRound);
    assert.equal(store.state('g','a').serverPass.xp,5);
    assert.equal(store.state('g','a').playerXp,5);
    assert.ok(log.mock.callCount() >= 1);
    assert.equal(fs.readFileSync(blocker,'utf8'),'untouched');
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('createServer respects explicit in-memory XP storage', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'chef-ephemeral-'));
  const {server,roomManager} = createServer({leaderboardFile:path.join(dir,'scores.json'),progressionFile:null});
  try {
    roomManager.progress.award('g',firstRound);
    assert.equal(roomManager.progress.filePath,null);
    assert.equal(roomManager.progress.state('g','a').playerXp,5);
    assert.deepEqual(fs.readdirSync(dir),['scores.json']);
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
});

test('Rejected start overrides leave both original and campaign settings untouched', () => {
  const room = new Room('UNCH');
  room.progress.guilds.set(room.guildId,2005);
  room.addMember(null,{id:'a'});
  room.updateSettings('a',{mode:'versus_shared',stageId:'vs_burger'});
  const original = {...room.settings};
  assert.equal(room.startGame('a',null,'vs_happy'),false);
  assert.deepEqual(room.settings,original);
  room.updateSettings('a',{mode:'showdown_classic'});
  for (let i=0;i<8;i++) room.addMember(null,{id:'guest'+i});
  room.updateSettings('a',{mode:'coop_rush'});
  const campaign = {...room.settings};
  assert.equal(room.startGame('a','lv24_tonkotsu_grand_hall'),false);
  assert.deepEqual(room.settings,campaign);
  assert.equal(room.sim,null);
});

test('Original free and earned Gold ladder: exact boundaries, player awards and disk isolation', () => {
  assert.deepEqual(SERVER_PASS.map(r => r.xp),[0,5,205,405,605,805,1005,1205,1405,1605,1805,2005]);
  for (const stage of SHOWDOWN_STAGES) {
    assert.ok(!isStageUnlocked(stage.id,stage.unlock.xp-1));
    assert.ok(isStageUnlocked(stage.id,stage.unlock.xp));
    assert.ok(SERVER_PASS.find(r => r.xp === stage.unlock.xp)[stage.unlock.track].includes(stage.id));
  }
  assert.equal(nextUnlock(404).xpToGo,1);
  assert.equal(nextUnlock(2005),null);
  const chefs = [{id:'a',team:'red'},{id:'b',team:'blue'},{id:'bot',isAI:true}];
  const snap = { phase:'finished',mode:'showdown_classic',round:1,chefs };
  assert.deepEqual([1,5,10,15,20].map(round => matchXp({...snap,round},chefs[0])),[5,15,30,60,100]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'showdown-pass-'));
  try {
    const file = path.join(dir,'progress.json'), store = new ProgressStore(file);
    store.award('guild',snap);
    store.award('guild',{...snap,mode:'versus_shared',winner:'red'});
    store.award('guild',{...snap,mode:'coop_rush'});
    const loaded = new ProgressStore(file);
    assert.equal(loaded.state('guild','a').serverPass.xp,30);
    assert.deepEqual([loaded.state('guild','a').playerXp,loaded.state('guild','b').playerXp,loaded.state('guild','bot').playerXp],[20,10,0]);
    assert.equal(loaded.state('other','a').serverPass.xp,0);
    assert.equal(loaded.state('other','a').playerLevel,3);
    assert.deepEqual(loaded.state('guild','b').serverPass.track.gold,['chef_roadie']);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Server rejects crossed modes, campaign IDs and locked stages on settings AND start', () => {
  const room = new Room('GATE');
  const messages = [];
  room.addMember({readyState:1,send:s => messages.push(JSON.parse(s))},{id:'a'});
  const reject = fn => { assert.equal(fn(),false); assert.equal(messages.at(-1).type,'error'); assert.equal(room.sim,null); };
  reject(() => room.updateSettings('a',{levelId:'lv1_diner_opening'}));
  reject(() => room.updateSettings('a',{stageId:'sa_sushi_normal'}));
  reject(() => room.updateSettings('a',{stageId:'vs_burger'}));
  reject(() => room.updateSettings('a',{aiHelper:true}));
  reject(() => room.startGame('a',null,'sa_burger_pro'));
  reject(() => room.startGame('a','lv1_diner_opening'));
  assert.equal(room.settings.stageId,'sa_burger_normal');
  room.updateSettings('a',{mode:'coop_rush',aiHelper:true});
  assert.equal(room.settings.stageId,null);
  reject(() => room.startGame('a',null,'sa_burger_normal'));
  reject(() => room.updateSettings('a',{levelId:'bad'}));
  room.startGame('a');
  try { assert.equal(room.sim.getSnapshot().mapKey,null); assert.ok([...room.sim.chefs.values()].some(c => c.isAI)); }
  finally { room.returnToLobby('a'); }
  room.updateSettings('a',{mode:'showdown_classic'});
  assert.equal(room.settings.aiHelper,false);
  room.startGame('a');
  try { assert.equal(room.sim.getSnapshot().mapKey,'sd_burger'); }
  finally { room.returnToLobby('a'); }
  assert.throws(() => new ChefShowdownSim({mode:'versus_shared',stageId:'sa_happy_pro'}));
  assert.throws(() => new ChefShowdownSim({mode:'endless',stageId:'sa_happy_pro'}));
});

test('Weekly stage board groups by guild ID and resets at Sunday midnight UTC; legacy runs still query', () => {
  assert.equal(new Date(weeklyStart(Date.parse('2026-12-05T23:59:59Z'))).toISOString(),'2026-11-29T00:00:00.000Z');
  assert.equal(new Date(weeklyStart(Date.parse('2026-12-06T00:00:00Z'))).toISOString(),'2026-12-06T00:00:00.000Z');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'showdown-week-'));
  try {
    const store = new LeaderboardStore(path.join(dir,'scores.json'));
    const enter = (guildId,score,stageId='sa_burger_normal') => store.recordScore({ guildId,score,stageId,mode:'showdown_classic' });
    enter('a',15); enter('a',40); enter('b',30); enter('a',100,'sa_sushi_normal'); enter('b',200).createdAt=weeklyStart()-1;
    assert.deepEqual(store.query({stageId:'sa_burger_normal'}).map(e => [e.guildId,e.score]),[['a',40],['b',30]]);
    assert.ok(store.query({guildId:'b'}).some(e => e.score===200));
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

function waitMessage(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), timeoutMs);
    const handler = (raw) => {
      const msg = JSON.parse(raw.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.off('message', handler);
        resolve(msg);
      }
    };
    ws.on('message', handler);
  });
}

test('Multiplayer WebSocket room creation, joining, live game sync, cheer emotes, Discord route, and leaderboard API', async () => {
  const tmpLb = path.join(os.tmpdir(), `chef_lb_${Date.now()}.json`);
  const { server, wss } = createServer({ leaderboardFile: tmpLb });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  try {
    // 1. Health & Discord proxy mirrored health endpoint
    const h1 = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    const h2 = await fetch(`${baseUrl}/.proxy/api/health`).then((r) => r.json());
    assert.equal(h1.ok, true);
    assert.equal(h2.ok, true);

    // 2. Leaderboard GET & POST
    const postRes = await fetch(`${baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantId: 'burger_diner',
        mode: 'coop_rush',
        score: 2150,
        dishesServed: 18,
        maxStreak: 10,
        teamSize: 2,
        players: ['Alice', 'Bob'],
        guildName: 'Test Kitchen Server',
      }),
    }).then((r) => r.json());
    assert.equal(postRes.saved.score, 2150);

    const lbRes = await fetch(`${baseUrl}/api/leaderboard?restaurantId=burger_diner`).then((r) => r.json());
    assert.equal(lbRes.entries[0].score, 2150);
    assert.ok(lbRes.topServers.some((s) => s.guildName === 'Test Kitchen Server'));

    // 3. Connect two multiplayer WebSocket clients (one via /ws, one via /.proxy/ws!)
    const ws1 = new WebSocket(wsUrl);
    const ws2 = new WebSocket(`ws://127.0.0.1:${port}/.proxy/ws`);
    await Promise.all([
      waitMessage(ws1, (m) => m.type === 'welcome'),
      waitMessage(ws2, (m) => m.type === 'welcome'),
    ]);

    // Client 1 creates a room
    ws1.send(JSON.stringify({ type: 'create_room', name: 'Chef Alice', species: 'raccoon', hat: 'toque' }));
    const created = await waitMessage(ws1, (m) => m.type === 'joined_room');
    assert.equal(created.roomCode.length, 4);

    // Client 2 joins by room code
    ws2.send(JSON.stringify({ type: 'join_room', roomCode: created.roomCode, name: 'Chef Bob', species: 'fox', hat: 'crown' }));
    const [joined2, lobby1] = await Promise.all([
      waitMessage(ws2, (m) => m.type === 'joined_room'),
      waitMessage(ws1, (m) => m.type === 'lobby_state' && m.lobby.members.length === 2),
    ]);
    assert.equal(joined2.roomCode, created.roomCode);
    assert.equal(lobby1.lobby.members.length, 2);

    // Host switches kitchen to Sushi Bar and starts game!
    ws1.send(JSON.stringify({ type: 'update_settings', settings: { restaurantId: 'sushi_bar', mode: 'coop_rush', duration: 90 } }));
    await waitMessage(ws2, (m) => m.type === 'lobby_state' && m.lobby.settings.restaurantId === 'sushi_bar');

    ws1.send(JSON.stringify({ type: 'start_game' }));
    const [st1, st2] = await Promise.all([
      waitMessage(ws1, (m) => m.type === 'game_state'),
      waitMessage(ws2, (m) => m.type === 'game_state'),
    ]);
    assert.equal(st1.state.restaurantId, 'sushi_bar');
    assert.equal(st2.state.chefs.length, 2);

    // Cheer emote sync
    ws2.send(JSON.stringify({ type: 'cheer', emote: '🔥' }));
    const cheer = await waitMessage(ws1, (m) => m.type === 'cheer_emote');
    assert.equal(cheer.emote, '🔥');

    // Discord Activity instance room auto-join
    ws1.send(JSON.stringify({ type: 'join_discord', instanceId: 'inst_abc123', guildId: 'g1', guildName: 'My Discord', name: 'DiscordChef' }));
    const dcJoin = await waitMessage(ws1, (m) => m.type === 'joined_room' && m.lobby.isDiscord === true);
    assert.equal(dcJoin.lobby.guildName, 'My Discord');

    ws1.close();
    ws2.close();
  } finally {
    for (const ws of wss.clients) ws.terminate();
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(tmpLb)) fs.unlinkSync(tmpLb);
  }
});

test('Friends in one Activity share rounds and can reopen an empty kitchen', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chef-activity-'));
  const { server, roomManager, wss } = createServer({ leaderboardFile: path.join(tmpDir, 'scores.json') });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `ws://127.0.0.1:${server.address().port}/.proxy/ws`;
  const connect = async (instanceId, name) => {
    const socket = new WebSocket(url);
    await waitMessage(socket, (m) => m.type === 'welcome');
    socket.send(JSON.stringify({ type: 'join_discord', instanceId, name }));
    const joined = await waitMessage(socket, (m) => m.type === 'joined_room');
    return { socket, ...joined };
  };
  const instance = 'same-channel-separate-activities';
  try {
    const host = await connect(instance, 'Alice');
    const friend = await connect(instance, 'Bob');
    const other = await connect(instance + '-2', 'Charlie');
    assert.equal(host.roomCode, friend.roomCode);
    assert.notEqual(host.roomCode, other.roomCode);
    assert.equal(friend.lobby.hostId, host.playerId);
    host.socket.send(JSON.stringify({ type: 'start_game' }));
    const start = await waitMessage(friend.socket, (m) => m.type === 'game_state');
    assert.equal(start.state.chefs.length, 2);

    const spectator = await connect(instance, 'Dana');
    assert.equal(spectator.lobby.members.at(-1).role, 'spectator');

    // Lose the last heart to a walkout so the real server loop delivers the final state.
    const room = roomManager.getRoom(host.roomCode);
    room.sim.phase = 'playing';
    room.sim.teams.coop.hearts = 1;
    if (!room.sim.teams.coop.customers.length) room.sim._spawnCustomerForTeam('coop');
    room.sim.teams.coop.customers[0].patience = 0.01;
    const finished = await waitMessage(friend.socket, (m) => m.type === 'game_state' && m.state.phase === 'finished');
    assert.equal(finished.state.finishReason, 'hearts_depleted');
    host.socket.close();
    await waitMessage(friend.socket, (m) => m.type === 'lobby_state' && m.lobby.hostId === friend.playerId);
    friend.socket.send(JSON.stringify({ type: 'start_game' }));
    await waitMessage(spectator.socket, (m) => m.type === 'game_state' && m.state.phase === 'countdown');

    spectator.socket.send(JSON.stringify({ type: 'leave_room' }));
    await waitMessage(spectator.socket, (m) => m.type === 'left_room');
    friend.socket.send(JSON.stringify({ type: 'leave_room' }));
    await waitMessage(friend.socket, (m) => m.type === 'left_room');
    const next = await connect(instance, 'Eve');
    assert.equal(next.lobby.status, 'lobby');
    assert.equal(next.lobby.members[0].role, 'chef');
  } finally {
    for (const ws of wss.clients) ws.terminate();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Server runs shared-kitchen Versus: 99 s whatever the lobby duration, red vs blue in one kitchen', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chef-versus-'));
  const xpFile = path.join(tmpDir,'pass.json');
  fs.writeFileSync(xpFile,JSON.stringify({ guilds:{ global:5 } }));
  const { server, wss } = createServer({ leaderboardFile: path.join(tmpDir, 'scores.json'), progressionFile:xpFile });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `ws://127.0.0.1:${server.address().port}/ws`;
  const open = async () => {
    const socket = new WebSocket(url);
    await waitMessage(socket, (m) => m.type === 'welcome');
    return socket;
  };
  try {
    const host = await open();
    const friend = await open();
    host.send(JSON.stringify({ type: 'create_room', name: 'Alice' }));
    const created = await waitMessage(host, (m) => m.type === 'joined_room');
    friend.send(JSON.stringify({ type: 'join_room', roomCode: created.roomCode, name: 'Bob' }));
    const lobby = await waitMessage(host, (m) => m.type === 'lobby_state' && m.lobby.members.length === 2);
    // Same automatic team split as Showdown PvP
    assert.deepEqual(lobby.lobby.members.map((m) => m.team).sort(), ['blue', 'red']);

    host.send(JSON.stringify({ type: 'update_settings', settings: { mode: 'versus_shared', duration: 150 } }));
    await waitMessage(friend, (m) => m.type === 'lobby_state' && m.lobby.settings.mode === 'versus_shared');
    host.send(JSON.stringify({ type: 'start_game' }));
    const { state } = await waitMessage(friend, (m) => m.type === 'game_state');
    assert.equal(state.mode, 'versus_shared');
    assert.equal(state.phase, 'countdown');
    assert.equal(state.isVersus, false);
    assert.equal(state.hasTeams, true);
    assert.equal(state.sharedKitchen, true);
    assert.equal(state.combos, false);
    assert.equal(state.timeRemaining, 99);
    assert.equal(state.stations.some((s) => s.type === 'divider'), false);
    assert.deepEqual(state.chefs.map((c) => c.team).sort(), ['blue', 'red']);
    assert.equal(state.chefs.some((c) => c.isAI), false);
    assert.deepEqual([state.teams.red.score, state.teams.blue.score], [0, 0]);

    // Team switching works; unlike mirrored PvP, an empty original team needs a human.
    host.send(JSON.stringify({ type: 'return_lobby' }));
    await waitMessage(friend, (m) => m.type === 'lobby_state' && m.lobby.status === 'lobby');
    const friendId = lobby.lobby.members.find((m) => m.name === 'Bob').id;
    const hostTeam = lobby.lobby.members.find((m) => m.name === 'Alice').team;
    friend.send(JSON.stringify({ type: 'update_profile', profile: { team: hostTeam } }));
    await waitMessage(host, (m) => m.type === 'lobby_state' && m.lobby.members.find((x) => x.id === friendId)?.team === hostTeam);
    host.send(JSON.stringify({ type: 'start_game' }));
    await waitMessage(host, (m) => m.type === 'error' && m.message.includes('each team'));
    host.close();
    friend.close();
  } finally {
    for (const ws of wss.clients) ws.terminate();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// A finished match as the server loop sees it, with the team scores set directly
function finishedTeamMatch(mode, players, scores) {
  const sim = new ChefShowdownSim({ mode, seed: 9, players });
  for (const [tid, score, dishes] of scores) {
    sim.teams[tid].score = score;
    sim.teams[tid].dishesServed = dishes;
  }
  sim._finishMatch('time_up');
  return sim.getSnapshot();
}

test('Shared-kitchen Versus records one leaderboard entry per human team under its own mode', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chef-lb-shared-'));
  try {
    const store = new LeaderboardStore(path.join(tmpDir, 'scores.json'));
    const ours = (mode) => store.query({ mode, limit: 50 }).filter((e) => e.guildName === 'Shared Test Guild');

    // Two humans on Berry, one on Chili: both teams are recorded, the kitchen line (coop) is not
    const room = new Room('VSHR', { leaderboard: store, guildName: 'Shared Test Guild' });
    const snap = finishedTeamMatch('versus_shared', [
      { id: 'a', name: 'Alice', team: 'red' },
      { id: 'b', name: 'Bob', team: 'blue' },
      { id: 'c', name: 'Cara', team: 'blue' },
    ], [['red', 640, 4], ['blue', 910, 6]]);
    assert.equal(snap.isVersus, false);
    assert.equal(snap.sharedKitchen, true);
    assert.equal(snap.teams.coop.score, 0);
    room._recordMatchLeaderboard(snap);

    const shared = ours('versus_shared');
    assert.deepEqual(shared.map((e) => [e.team, e.score, e.teamSize, e.dishesServed, e.players.join('+')]), [
      ['blue', 910, 2, 6, 'Bob+Cara'],
      ['red', 640, 1, 4, 'Alice'],
    ]);
    assert.ok(shared.every((e) => e.mode === 'versus_shared' && e.stageId === 'vs_burger' && e.levelId === null && e.wave === 1));
    assert.deepEqual(ours('versus'), [], 'shared-kitchen runs are not mixed into mirrored PvP');
    assert.deepEqual(ours('coop_rush'), []);
    assert.equal(ours('all').length, 2);

    // A solo player against the AI rival: only the human team is recorded
    const solo = new Room('VSOL', { leaderboard: store, guildName: 'Shared Test Guild' });
    solo._recordMatchLeaderboard(finishedTeamMatch('versus_shared', [{ id: 's', name: 'Solo', team: 'red' }],
      [['red', 300, 2], ['blue', 999, 7]]));
    assert.deepEqual(ours('versus_shared').map((e) => [e.team, e.score]), [['blue', 910], ['red', 640], ['red', 300]]);
    assert.equal(store.query({ mode: 'versus_shared', soloOnly: true, limit: 50 }).some((e) => e.players[0] === 'Solo'), true);

    // Mirrored Showdown PvP keeps its own mode, now with the team attached
    const pvp = new Room('VPVP', { leaderboard: store, guildName: 'Shared Test Guild' });
    pvp._recordMatchLeaderboard(finishedTeamMatch('versus', [
      { id: 'r', name: 'Rex', team: 'red' },
      { id: 'q', name: 'Quinn', team: 'blue' },
    ], [['red', 450, 3], ['blue', 0, 0]]));
    assert.deepEqual(ours('versus').map((e) => [e.team, e.score, e.players[0]]), [['red', 450, 'Rex']]);

    // Normalisation: unknown modes fall back to Endless, a team only sticks in a team mode
    const bogus = store.recordScore({ mode: 'speedrun', team: 'red', score: 10, guildName: 'Shared Test Guild' });
    assert.equal(bogus.mode, 'showdown_classic');
    assert.equal(bogus.team, null);
    const coop = store.recordScore({ mode: 'coop_rush', team: 'blue', score: 10 });
    assert.equal(coop.team, null);
    const teamPost = store.recordScore({ mode: 'versus_shared', team: 'purple', score: 10 });
    assert.equal(teamPost.team, null);
    assert.deepEqual(store.query({ mode: 'not_a_mode' }), []);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Leaderboard API filters shared-kitchen Versus runs and ships a seed for it', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chef-lb-api-'));
  const { server, wss } = createServer({ leaderboardFile: path.join(tmpDir, 'scores.json') });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const seeded = await fetch(`${baseUrl}/api/leaderboard?mode=versus_shared`).then((r) => r.json());
    assert.ok(seeded.entries.length >= 1);
    assert.ok(seeded.entries.every((e) => e.mode === 'versus_shared'));

    const posted = await fetch(`${baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId: 'pizzeria', mode: 'versus_shared', team: 'red', score: 4321, teamSize: 1, players: ['Zed'] }),
    }).then((r) => r.json());
    assert.equal(posted.saved.mode, 'versus_shared');
    assert.equal(posted.saved.team, 'red');

    const filtered = await fetch(`${baseUrl}/api/leaderboard?mode=versus_shared&restaurantId=pizzeria`).then((r) => r.json());
    assert.deepEqual(filtered.entries.map((e) => [e.score, e.team]), [[4321, 'red']]);
    const coop = await fetch(`${baseUrl}/api/leaderboard?mode=coop_rush`).then((r) => r.json());
    assert.ok(coop.entries.length > 0);
    assert.ok(coop.entries.every((e) => e.mode === 'coop_rush'));
  } finally {
    for (const ws of wss.clients) ws.terminate();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
