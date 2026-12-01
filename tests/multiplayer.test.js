import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import WebSocket from 'ws';
import { createServer } from '../server/index.js';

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
  const { server } = createServer({ leaderboardFile: tmpLb });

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
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(tmpLb)) fs.unlinkSync(tmpLb);
  }
});
