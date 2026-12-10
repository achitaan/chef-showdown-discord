import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import WebSocket from 'ws';
import { createServer } from '../server/index.js';
import { createDiscordVerifier } from '../server/discordAuth.js';
import { SHOWDOWN_STAGES } from '../shared/showdownStages.js';

// Discord is never contacted: every discord.com call goes to `discordFetch`, which these tests replace.
const APP_ID = '111111111111111111';
const SECRET = 'test-client-secret';
const BOT = 'test-bot-token';
const ADMIN = 'test-admin-token-0123456789';
const GUILD = '222222222222222222';        // the guild Discord says the instance is in
const VICTIM = '333333333333333333';       // another server a modified client would like to claim
const CHANNEL = '444444444444444444';
const ALICE = '555555555555555555';
const BOB = '666666666666666666';
const MALLORY = '777777777777777777';
const INSTANCE = 'i-1276580072400224306-gc-222222222222222222-444444444444444444';
const LOCKED = 'sa_waffle_pro';             // needs server XP, so only an override or real XP opens it

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// A stand-in for discord.com. `instances` maps instance id -> body (or a function, or an Error to throw).
function fakeDiscord({ instances = {}, users = {} } = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = new URL(String(url));
    assert.equal(u.hostname, 'discord.com', `unexpected network call to ${url}`);
    const auth = init.headers?.Authorization || '';
    calls.push({ path: u.pathname, auth, method: init.method || 'GET' });
    if (u.pathname === '/api/oauth2/token') {
      const code = new URLSearchParams(String(init.body)).get('code');
      return users[code] ? json(200, { access_token: `token-${code}` }) : json(400, { error: 'invalid_grant' });
    }
    if (u.pathname === '/api/v10/users/@me') {
      const code = auth.replace('Bearer token-', '');
      return users[code] ? json(200, { id: users[code] }) : json(401, { message: '401: Unauthorized' });
    }
    const m = /^\/api\/v10\/applications\/(\d+)\/activity-instances\/([^/]+)$/.exec(u.pathname);
    if (m) {
      if (auth !== `Bot ${BOT}` || m[1] !== APP_ID) return json(401, { message: '401: Unauthorized', code: 0 });
      let found = instances[decodeURIComponent(m[2])];
      if (typeof found === 'function') found = found();
      if (found instanceof Error) throw found;
      return found ? json(200, found) : json(404, { message: '404: Not Found', code: 0 });
    }
    return json(404, { message: '404: Not Found', code: 0 });
  };
  fn.calls = calls;
  fn.instanceCalls = () => calls.filter((c) => c.path.includes('/activity-instances/')).length;
  return fn;
}

// The documented Activity Instance object.
const instanceBody = (userIds, { guildId = GUILD, instanceId = INSTANCE, appId = APP_ID } = {}) => ({
  application_id: appId,
  instance_id: instanceId,
  launch_id: '1276580072400224306',
  location: guildId
    ? { id: `gc-${guildId}-${CHANNEL}`, kind: 'gc', channel_id: CHANNEL, guild_id: guildId }
    : { id: `pc-${CHANNEL}`, kind: 'pc', channel_id: CHANNEL },
  users: userIds,
});

function waitMessage(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { ws.off('message', handler); reject(new Error('Timed out waiting for WS message')); }, timeoutMs);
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

async function withServer(discordFetch, fn, { botToken = BOT } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chef-trust-'));
  const previous = process.env.SHOWDOWN_ADMIN_TOKEN;
  process.env.SHOWDOWN_ADMIN_TOKEN = ADMIN;
  const app = createServer({
    leaderboardFile: path.join(dir, 'scores.json'), progressionFile: path.join(dir, 'progress.json'),
    discordClientId: APP_ID, discordClientSecret: SECRET, discordBotToken: botToken, discordFetch,
  });
  if (previous === undefined) delete process.env.SHOWDOWN_ADMIN_TOKEN;
  else process.env.SHOWDOWN_ADMIN_TOKEN = previous;
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const sockets = [];
  const open = async (query = '', headers = {}) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/.proxy/ws${query}`, { headers });
    sockets.push(ws);
    await waitMessage(ws, (m) => m.type === 'welcome');
    return ws;
  };
  const login = async (code, extra = {}) => {
    const res = await fetch(`${base}/.proxy/api/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, ...extra }),
    });
    return { status: res.status, body: await res.json() };
  };
  // Joins the Activity the way a (possibly modified) client would and returns the room the server put it in.
  const joinActivity = async (fields, socket) => {
    const ws = socket || await open();
    ws.send(JSON.stringify({ type: 'join_discord', instanceId: INSTANCE, name: 'Chef', ...fields }));
    const joined = await waitMessage(ws, (m) => m.type === 'joined_room');
    return { ws, joined, room: app.roomManager.getRoom(joined.roomCode) };
  };
  const admin = async (body, auth = `Bearer ${ADMIN}`, prefix = '/api') => {
    const headers = { 'Content-Type': 'application/json' };
    if (auth !== null) headers.Authorization = auth;
    const res = await fetch(`${base}${prefix}/admin/unlocks`, { method: 'POST', headers, body: JSON.stringify(body) });
    return res.status;
  };
  try {
    await fn({ ...app, base, open, login, joinActivity, admin });
  } finally {
    for (const ws of app.wss.clients) ws.terminate();
    for (const ws of sockets) ws.terminate();
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Discord trust: a spoofed guild id is ignored on every client path', async () => {
  const discord = fakeDiscord({ instances: { [INSTANCE]: instanceBody([ALICE]) } });
  await withServer(discord, async ({ roomManager, base, open, joinActivity }) => {
    roomManager.progress.guilds.set(VICTIM, 2005);
    roomManager.progress.setOverride(VICTIM, 'unlock_all');

    // join_discord claiming the victim's guild, with no session: no guild at all, and Discord is not even asked
    const { joined, room } = await joinActivity({ guildId: VICTIM, guildName: 'Victim Server', playerKey: `discord:${MALLORY}` });
    assert.equal(room.guildId, null);
    assert.equal(joined.lobby.isDiscord, true);
    assert.equal(joined.lobby.serverPass.xp, 0);
    assert.equal(joined.lobby.serverPass.unlockAll, false);
    assert.equal(room.members.get(joined.playerId).playerKey, joined.playerId, 'an unverified client cannot claim a discord: player key');
    assert.equal(discord.instanceCalls(), 0);

    // create_room claiming the victim's guild gets the plain web pass
    const ws = await open();
    ws.send(JSON.stringify({ type: 'create_room', name: 'Mallory', guildId: VICTIM, guildName: 'Victim Server' }));
    const created = await waitMessage(ws, (m) => m.type === 'joined_room');
    assert.equal(roomManager.getRoom(created.roomCode).guildId, 'global');
    assert.equal(created.lobby.serverPass.unlockAll, false);
    // ... and a host cannot move the room into a guild through settings
    ws.send(JSON.stringify({ type: 'update_settings', settings: { guildId: VICTIM, stageId: LOCKED } }));
    await waitMessage(ws, (m) => m.type === 'error');
    assert.equal(roomManager.getRoom(created.roomCode).guildId, 'global');

    // the legacy leaderboard POST cannot file a score under the victim's guild
    const posted = await fetch(`${base}/api/leaderboard`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score: 999, mode: 'coop_rush', guildId: VICTIM, players: ['Mallory'] }),
    }).then((r) => r.json());
    assert.equal(posted.saved.guildId, 'global');
    const victimBoard = await fetch(`${base}/api/leaderboard?guildId=${VICTIM}`).then((r) => r.json());
    assert.equal(victimBoard.entries.length, 0);

    // A match in an unverified room earns no server XP for anyone
    room.progress.award(room.guildId, { phase: 'finished', mode: 'showdown_classic', round: 5, chefs: [{ id: 'x' }] });
    assert.equal(roomManager.progress.guilds.get(VICTIM), 2005);
    assert.equal(roomManager.progress.guilds.has(null), false);
    assert.equal(roomManager.progress.guilds.has('null'), false);
  });
});

test('Discord trust: instance resolves and the user is a participant, so the guild comes from Discord', async () => {
  const discord = fakeDiscord({ users: { a: ALICE, b: BOB }, instances: { [INSTANCE]: instanceBody([ALICE, BOB]) } });
  await withServer(discord, async ({ roomManager, login, joinActivity, open }) => {
    roomManager.progress.guilds.set(GUILD, 205);
    const alice = await login('a');
    assert.equal(alice.status, 200);
    assert.equal(alice.body.access_token, 'token-a');
    assert.match(alice.body.session, /^v1\.555555555555555555\./);

    // the client still sends a wrong guild id; the server uses Discord's
    const { joined, room } = await joinActivity({ session: alice.body.session, guildId: VICTIM, playerKey: 'web:whatever' });
    assert.equal(room.guildId, GUILD);
    assert.equal(joined.roomCode, `DC_${INSTANCE}`);
    assert.equal(joined.lobby.serverPass.xp, 205);
    assert.equal(room.members.get(joined.playerId).playerKey, `discord:${ALICE}`);
    const lookup = discord.calls.find((c) => c.path.includes('/activity-instances/'));
    assert.equal(lookup.path, `/api/v10/applications/${APP_ID}/activity-instances/${INSTANCE}`);
    assert.equal(lookup.auth, `Bot ${BOT}`);

    // a second participant shares the room; the instance answer is cached briefly
    const bob = await login('b');
    const second = await joinActivity({ session: bob.body.session });
    assert.equal(second.joined.roomCode, joined.roomCode);
    assert.equal(discord.instanceCalls(), 1);

    // an unverified client for the same instance cannot get into the verified room, even by room code
    const stranger = await joinActivity({});
    assert.notEqual(stranger.joined.roomCode, joined.roomCode);
    assert.equal(stranger.room.guildId, null);
    const ws = await open();
    ws.send(JSON.stringify({ type: 'join_room', roomCode: joined.roomCode, name: 'Mallory' }));
    assert.match((await waitMessage(ws, (m) => m.type === 'error')).message, /Room not found/);
    assert.equal(room.members.size, 2);
  });
});

test('Discord trust: an instance that cannot be resolved gives no guild', async () => {
  const cases = [
    ['unknown instance (404)', {}],
    ['Discord unreachable', { [INSTANCE]: () => new TypeError('fetch failed') }],
    ['another application\'s instance', { [INSTANCE]: instanceBody([ALICE], { appId: '999999999999999999' }) }],
    ['mismatched instance id', { [INSTANCE]: instanceBody([ALICE], { instanceId: 'i-other' }) }],
  ];
  for (const [label, instances] of cases) {
    const discord = fakeDiscord({ users: { a: ALICE }, instances });
    await withServer(discord, async ({ roomManager, login, joinActivity }) => {
      roomManager.progress.setOverride(GUILD, 'unlock_all');
      const { body } = await login('a');
      const { joined, room } = await joinActivity({ session: body.session, guildId: GUILD });
      assert.equal(room.guildId, null, label);
      assert.equal(joined.roomCode, `DCU_${INSTANCE}`, label);
      assert.equal(joined.lobby.serverPass.unlockAll, false, label);
      // the signed-in user keeps their own player XP key
      assert.equal(room.members.get(joined.playerId).playerKey, `discord:${ALICE}`, label);
      assert.ok(discord.instanceCalls() >= 1, label);
    });
  }

  // No bot token configured: Discord is never asked and nobody gets a guild
  const discord = fakeDiscord({ users: { a: ALICE }, instances: { [INSTANCE]: instanceBody([ALICE]) } });
  await withServer(discord, async ({ login, joinActivity, base }) => {
    assert.equal((await fetch(`${base}/api/health`).then((r) => r.json())).discordGuildCheck, false);
    const { body } = await login('a');
    const { room } = await joinActivity({ session: body.session, guildId: GUILD });
    assert.equal(room.guildId, null);
    assert.equal(discord.instanceCalls(), 0);
  }, { botToken: '' });

  // A DM / group DM Activity is real but has no guild
  const dm = fakeDiscord({ users: { a: ALICE }, instances: { [INSTANCE]: instanceBody([ALICE], { guildId: null }) } });
  await withServer(dm, async ({ login, joinActivity }) => {
    const { body } = await login('a');
    const { joined, room } = await joinActivity({ session: body.session, guildId: GUILD });
    assert.equal(joined.roomCode, `DC_${INSTANCE}`);
    assert.equal(room.guildId, null);
  });
});

test('Discord trust: a signed-in user who is not in the instance gets no guild', async () => {
  const discord = fakeDiscord({ users: { a: ALICE, m: MALLORY }, instances: { [INSTANCE]: instanceBody([ALICE]) } });
  await withServer(discord, async ({ roomManager, login, joinActivity }) => {
    roomManager.progress.guilds.set(GUILD, 2005);
    const alice = await login('a');
    const real = await joinActivity({ session: alice.body.session });
    assert.equal(real.room.guildId, GUILD);

    // Mallory signs in for real but is not connected to this instance
    const mallory = await login('m');
    assert.match(mallory.body.session, /^v1\.777777777777777777\./);
    const { joined, room } = await joinActivity({ session: mallory.body.session, guildId: GUILD });
    assert.equal(room.guildId, null);
    assert.notEqual(joined.roomCode, real.joined.roomCode);
    assert.equal(joined.lobby.serverPass.xp, 0);
    assert.equal(real.room.members.size, 1);

    // Alice's ticket cannot be reused for another user id, and a forged or expired one is worthless
    const [, , exp, sig] = alice.body.session.split('.');
    for (const forged of [`v1.${MALLORY}.${exp}.${sig}`, `v1.${ALICE}.${Number(exp) + 1}.${sig}`, `${alice.body.session}x`, 'v1.1.1.x', 42]) {
      const attempt = await joinActivity({ session: forged });
      assert.equal(attempt.room.guildId, null, String(forged));
      assert.notEqual(attempt.room.members.get(attempt.joined.playerId).playerKey, `discord:${ALICE}`);
    }
  });

  // Verifier unit checks: expiry, the brief cache, and one fresh lookup when a user is missing from it
  let clock = 1_000_000_000_000;
  let users = [ALICE];
  const unit = fakeDiscord({ instances: { [INSTANCE]: () => instanceBody(users) } });
  const v = createDiscordVerifier({ clientId: APP_ID, clientSecret: SECRET, botToken: BOT, fetch: unit, now: () => clock });
  const ticket = v.issueSession(ALICE);
  assert.equal(v.readSession(ticket), ALICE);
  assert.equal(createDiscordVerifier({ clientId: APP_ID, clientSecret: 'other', botToken: BOT, fetch: unit }).readSession(ticket), null);
  assert.equal((await v.verifyActivityJoin({ session: ticket, instanceId: INSTANCE })).guildId, GUILD);
  assert.equal((await v.verifyActivityJoin({ session: ticket, instanceId: INSTANCE })).guildId, GUILD);
  assert.equal(unit.instanceCalls(), 1, 'cached');
  users = [ALICE, BOB];
  clock += 2000;
  assert.equal((await v.verifyActivityJoin({ session: v.issueSession(BOB), instanceId: INSTANCE })).verified, true, 'a newcomer triggers one fresh lookup');
  assert.equal(unit.instanceCalls(), 2);
  assert.equal((await v.verifyActivityJoin({ session: v.issueSession(MALLORY), instanceId: INSTANCE })).reason, 'not_participant');
  clock += 13 * 60 * 60 * 1000;
  assert.equal(v.readSession(ticket), null, 'tickets expire');
  assert.equal((await v.resolveInstance('../../users/@me')), null, 'odd instance ids are not sent to Discord');
});

test('Discord trust: admin overrides need the server-to-server admin token and reach only Discord-verified rooms', async () => {
  const discord = fakeDiscord({ users: { a: ALICE }, instances: { [INSTANCE]: instanceBody([ALICE]) } });
  await withServer(discord, async ({ roomManager, login, joinActivity, admin }) => {
    const { body } = await login('a');
    const verified = await joinActivity({ session: body.session });
    const spoofer = await joinActivity({ guildId: GUILD });

    // No admin token, a wrong one, the client's Discord session as a bearer, or the Activity proxy alias: refused
    for (const [auth, prefix] of [[null, '/api'], ['Bearer wrong', '/api'], [`Bearer ${body.session}`, '/api'],
      [`Bearer ${ADMIN}`, '/.proxy/api']]) {
      assert.notEqual(await admin({ guildId: GUILD, action: 'unlock_all' }, auth, prefix), 200, `${auth} ${prefix}`);
    }
    assert.equal(roomManager.progress.state(GUILD).serverPass.unlockAll, false);

    // Game clients have no admin message: these do nothing
    for (const msg of [{ type: 'admin_unlock', guildId: GUILD, action: 'unlock_all' }, { type: 'unlocks', action: 'unlock_all' },
      { type: 'update_settings', settings: { unlockAll: true, guildId: GUILD } }]) spoofer.ws.send(JSON.stringify(msg));
    spoofer.ws.send(JSON.stringify({ type: 'update_settings', settings: { stageId: LOCKED } }));
    assert.match((await waitMessage(spoofer.ws, (m) => m.type === 'error')).message, /unlocks at/);
    assert.equal(roomManager.progress.state(GUILD).serverPass.unlockAll, false);

    // The real admin path (Ice Cream with the shared token) opens the stage for the verified room only
    const told = waitMessage(verified.ws, (m) => m.type === 'lobby_state' && m.lobby.serverPass.unlockAll);
    assert.equal(await admin({ guildId: GUILD, action: 'unlock_all' }), 200);
    await told;
    assert.equal(verified.room.getLobbyState().serverPass.unlockAll, true);
    assert.equal(spoofer.room.getLobbyState().serverPass.unlockAll, false);
    spoofer.ws.send(JSON.stringify({ type: 'update_settings', settings: { stageId: LOCKED } }));
    assert.match((await waitMessage(spoofer.ws, (m) => m.type === 'error')).message, /unlocks at/);
    verified.ws.send(JSON.stringify({ type: 'update_settings', settings: { stageId: LOCKED } }));
    await waitMessage(verified.ws, (m) => m.type === 'lobby_state' && m.lobby.settings.stageId === LOCKED);
    assert.ok(SHOWDOWN_STAGES.some((s) => s.id === LOCKED && s.unlock.xp > 0));
  });
});

test('Discord trust: there is no dev switch a client can turn on, even from localhost', async () => {
  const discord = fakeDiscord({ users: { a: ALICE }, instances: { [INSTANCE]: instanceBody([ALICE]) } });
  await withServer(discord, async ({ roomManager, open, login, joinActivity, base }) => {
    roomManager.progress.setOverride(GUILD, 'unlock_all');
    const hints = { dev: true, devMode: true, debug: true, trustClientGuild: true, verified: true, isDev: 1, local: true };
    // Loopback connection, dev-looking query, headers and message fields, plus the right guild id: still no guild
    const ws = await open('?dev=1&devGuild=1&guild_id=' + GUILD, { 'X-Forwarded-For': '127.0.0.1', Host: 'localhost', 'X-Dev-Mode': '1' });
    const { room, joined } = await joinActivity({ ...hints, guildId: GUILD, session: 'dev' }, ws);
    assert.equal(room.guildId, null);
    assert.equal(joined.lobby.serverPass.unlockAll, false);
    assert.equal(discord.instanceCalls(), 0, 'without a real session Discord is not asked about the instance');

    // The token route only issues a session for the user Discord names, whatever else the request says
    const fake = await login('nope', { ...hints, userId: ALICE, user: { id: ALICE } });
    assert.equal(fake.status, 400);
    assert.equal(fake.body.session, undefined);
    const config = await fetch(`${base}/api/config?dev=1`, { headers: { 'X-Dev-Mode': '1' } }).then((r) => r.json());
    assert.deepEqual(Object.keys(config).sort(), ['discordClientId', 'discordConfigured']);

    // create_room with the same hints is a plain web room on the shared pass
    ws.send(JSON.stringify({ type: 'create_room', ...hints, guildId: GUILD }));
    const created = await waitMessage(ws, (m) => m.type === 'joined_room' && !m.lobby.isDiscord);
    assert.equal(roomManager.getRoom(created.roomCode).guildId, 'global');
  });
});
