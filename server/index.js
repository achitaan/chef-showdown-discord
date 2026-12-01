import 'dotenv/config';
import http from 'http';
import { randomUUID } from 'node:crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { LeaderboardStore } from './leaderboard.js';
import { RoomManager } from './rooms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../client/dist');

export function createServer(options = {}) {
  const app = express();
  app.use(express.json());

  const leaderboard = new LeaderboardStore(options.leaderboardFile);
  const roomManager = new RoomManager(leaderboard);

  const discordClientId = process.env.VITE_DISCORD_CLIENT_ID || '';
  const discordClientSecret = process.env.DISCORD_CLIENT_SECRET || '';

  // Support both /api/* and /.proxy/api/* so Discord URL Mappings work effortlessly
  const apiRouter = express.Router();

  apiRouter.get('/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: roomManager.rooms.size,
      discordConfigured: Boolean(discordClientId && discordClientSecret),
    });
  });

  apiRouter.get('/config', (_req, res) => {
    res.json({
      discordClientId,
      discordConfigured: Boolean(discordClientId && discordClientSecret),
    });
  });

  // Official Discord Embedded App SDK OAuth2 token exchange
  apiRouter.post('/token', async (req, res) => {
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ error: 'Missing OAuth code' });
    }
    if (!discordClientId || !discordClientSecret) {
      return res.status(503).json({
        error: 'Discord credentials (VITE_DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET) are not configured on the server.',
      });
    }
    try {
      const response = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: discordClientId,
          client_secret: discordClientSecret,
          grant_type: 'authorization_code',
          code,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error_description || data.error || 'Discord OAuth failed' });
      }
      return res.json({ access_token: data.access_token });
    } catch (err) {
      return res.status(500).json({ error: 'Token exchange error', detail: String(err.message || err) });
    }
  });

  apiRouter.get('/leaderboard', (req, res) => {
    const { restaurantId = 'all', mode = 'all', guildId, solo } = req.query;
    const entries = leaderboard.query({
      restaurantId,
      mode,
      guildId: guildId || null,
      soloOnly: solo === 'true',
      limit: 25,
    });
    const topServers = leaderboard.getTopServers(10);
    res.json({ entries, topServers });
  });

  apiRouter.post('/leaderboard', (req, res) => {
    const saved = leaderboard.recordScore(req.body || {});
    if (!saved) {
      return res.status(400).json({ error: 'Score must be > 0' });
    }
    res.json({ saved });
  });

  app.use('/api', apiRouter);
  app.use('/.proxy/api', apiRouter);

  // Serve production client build when available
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/.proxy/api') || req.path.startsWith('/ws')) {
        return next();
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/ws' || pathname === '/.proxy/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const playerId = randomUUID();
    let currentRoom = null;

    const send = (payload) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(payload));
    };

    send({ type: 'welcome', playerId });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ping') {
        send({ type: 'pong', ts: msg.ts });
        return;
      }

      if (['create_room', 'join_room', 'join_discord'].includes(msg.type)) {
        let room;
        if (msg.type === 'join_discord') {
          if (typeof msg.instanceId !== 'string' || !msg.instanceId || msg.instanceId.length > 128) {
            return send({ type: 'error', message: 'Invalid Discord instance ID.' });
          }
          room = roomManager.getOrCreateDiscordRoom(msg.instanceId, msg.guildId, msg.guildName);
        } else if (msg.type === 'join_room') {
          room = roomManager.getRoom(msg.roomCode);
          if (!room) return send({ type: 'error', message: 'Room not found. Check the room code.' });
        } else {
          room = roomManager.createRoom({
            guildId: msg.guildId || 'global',
            guildName: msg.guildName || 'Friends Kitchen',
          });
        }

        if (room !== currentRoom) {
          const result = room.addMember(ws, { ...msg, id: playerId });
          if (result.error) return send({ type: 'error', message: result.error });
          currentRoom?.removeMember(playerId);
          currentRoom = room;
        }
        send({ type: 'joined_room', playerId, roomCode: room.code, lobby: room.getLobbyState() });
        room.broadcastLobby();
        if (room.sim) send({ type: 'game_state', state: room.sim.getSnapshot({ consumeEvents: false }) });
        return;
      }

      if (msg.type === 'leave_room') {
        if (currentRoom) {
          currentRoom.removeMember(playerId);
          currentRoom = null;
        }
        send({ type: 'left_room' });
        return;
      }

      if (!currentRoom) return;

      if (msg.type === 'update_profile') {
        currentRoom.updateMemberProfile(playerId, msg.profile || {});
      } else if (msg.type === 'update_settings') {
        currentRoom.updateSettings(playerId, msg.settings || {});
      } else if (msg.type === 'start_game') {
        currentRoom.startGame(playerId, msg.levelId || null);
      } else if (msg.type === 'return_lobby') {
        currentRoom.returnToLobby(playerId);
      } else {
        currentRoom.handleGameCommand(playerId, msg);
      }
    });

    ws.on('close', () => {
      if (currentRoom) {
        currentRoom.removeMember(playerId);
        currentRoom = null;
      }
    });
  });

  const cleanupInterval = setInterval(() => roomManager.cleanupEmptyRooms(), 30000);
  server.on('close', () => {
    clearInterval(cleanupInterval);
    for (const room of roomManager.rooms.values()) {
      room.stopGameLoop();
    }
  });

  return { app, server, wss, roomManager, leaderboard };
}

// Run directly when executed as main entry point
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server } = createServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chef Showdown server running on http://localhost:${PORT}`);
  });
}
