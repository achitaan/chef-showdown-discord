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
import { ProgressStore } from './progression.js';
import { createAdminRouter } from './admin.js';
import { createDiscordVerifier } from './discordAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../client/dist');

// ==================== CORS-SAFE DISCORD AVATAR PROXY ====================
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_FETCH_TIMEOUT_MS = 5000;
const AVATAR_ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const AVATAR_PATH_RE = /^\/avatars\/\d{1,25}\/[A-Za-z0-9_]{1,80}\.(?:png|jpe?g|webp|gif)$/;
const EMBED_AVATAR_PATH_RE = /^\/embed\/avatars\/\d{1,2}\.png$/;

/**
 * Strictly validates a Discord CDN avatar URL and returns a normalized URL string,
 * or null when it is not an allowlisted avatar (wrong scheme/host/port/userinfo/path).
 */
export function sanitizeDiscordAvatarUrl(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) return null;
  // Reject traversal / encoded separators / backslashes before URL normalization can hide them
  if (/\.\.|\\|%2e|%2f|%5c|%40|[\s@]/i.test(raw)) return null;
  if (!raw.startsWith('https://cdn.discordapp.com/')) return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'cdn.discordapp.com' || u.port !== '') return null;
  if (u.username || u.password || u.hash) return null;
  if (!AVATAR_PATH_RE.test(u.pathname) && !EMBED_AVATAR_PATH_RE.test(u.pathname)) return null;

  // Only the `size` query param is forwarded, and only for valid Discord power-of-two sizes
  let query = '';
  const size = u.searchParams.get('size');
  if (size !== null) {
    const n = Number(size);
    if (!Number.isInteger(n) || n < 16 || n > 4096 || (n & (n - 1)) !== 0) return null;
    query = `?size=${n}`;
  }
  return `https://cdn.discordapp.com${u.pathname}${query}`;
}

export function createServer(options = {}) {
  const app = express();
  app.use(express.json());

  const leaderboard = new LeaderboardStore(options.leaderboardFile);
  const { progressionFile = options.leaderboardFile ? options.leaderboardFile+'.xp' : undefined } = options;
  const progress = new ProgressStore(progressionFile);
  const roomManager = new RoomManager(leaderboard,progress);

  const discordClientId = options.discordClientId ?? (process.env.VITE_DISCORD_CLIENT_ID || '');
  const discordClientSecret = options.discordClientSecret ?? (process.env.DISCORD_CLIENT_SECRET || '');
  // Every call to discord.com goes through this, so tests can stand in for Discord without network access.
  const discordFetch = options.discordFetch || ((...args) => fetch(...args));
  const discord = createDiscordVerifier({
    clientId: discordClientId,
    clientSecret: discordClientSecret,
    botToken: (options.discordBotToken ?? (process.env.DISCORD_BOT_TOKEN || '')).trim(),
    fetch: discordFetch,
  });

  // Support both /api/* and /.proxy/api/* so Discord URL Mappings work effortlessly
  const apiRouter = express.Router();

  apiRouter.get('/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: roomManager.rooms.size,
      discordConfigured: Boolean(discordClientId && discordClientSecret),
      // Without the bot token no Activity can prove its guild, so every Discord room runs without server features.
      discordGuildCheck: discord.canResolveInstances,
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
      const response = await discordFetch('https://discord.com/api/oauth2/token', {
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
      // The session ticket is how later WebSocket joins prove who they are: Discord names the user here, server-side.
      const userId = data.access_token ? await discord.userFromAccessToken(data.access_token) : null;
      return res.json({ access_token: data.access_token, session: userId ? discord.issueSession(userId) : null });
    } catch (err) {
      return res.status(500).json({ error: 'Token exchange error', detail: String(err.message || err) });
    }
  });

  apiRouter.get('/leaderboard', (req, res) => {
    const { restaurantId = 'all', mode = 'all', guildId, solo } = req.query;
    const entries = leaderboard.query({
      stageId: req.query.stageId || null,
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
    // Unverified local submissions remain on the legacy board only, and never under a guild's id.
    const saved = leaderboard.recordScore({ ...req.body, stageId:null, guildId:'global' });
    if (!saved) {
      return res.status(400).json({ error: 'Score must be > 0' });
    }
    res.json({ saved });
  });

  // Same-origin Discord avatar proxy so WebGL textures load inside the Activity sandbox without CORS taint.
  apiRouter.get('/avatar', async (req, res) => {
    const target = sanitizeDiscordAvatarUrl(typeof req.query.url === 'string' ? req.query.url : '');
    if (!target) {
      return res.status(400).json({ error: 'Invalid avatar URL' });
    }
    try {
      const upstream = await fetch(target, {
        redirect: 'error',
        signal: AbortSignal.timeout(AVATAR_FETCH_TIMEOUT_MS),
        headers: { Accept: 'image/png,image/webp,image/jpeg,image/gif' },
      });
      if (!upstream.ok) {
        upstream.body?.cancel().catch(() => {});
        return res.status(upstream.status === 404 ? 404 : 502).json({ error: 'Avatar fetch failed' });
      }
      const contentType = String(upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!AVATAR_ALLOWED_TYPES.has(contentType)) {
        upstream.body?.cancel().catch(() => {});
        return res.status(502).json({ error: 'Upstream avatar is not an image' });
      }
      const declaredLength = Number(upstream.headers.get('content-length') || 0);
      if (declaredLength > AVATAR_MAX_BYTES) {
        upstream.body?.cancel().catch(() => {});
        return res.status(413).json({ error: 'Avatar too large' });
      }

      const chunks = [];
      let total = 0;
      if (upstream.body) {
        const reader = upstream.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > AVATAR_MAX_BYTES) {
            reader.cancel().catch(() => {});
            return res.status(413).json({ error: 'Avatar too large' });
          }
          chunks.push(Buffer.from(value));
        }
      }

      res.set({
        'Content-Type': contentType,
        'Content-Length': String(total),
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });
      return res.status(200).send(Buffer.concat(chunks, total));
    } catch (err) {
      const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      if (res.headersSent) return res.end();
      return res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'Avatar fetch timed out' : 'Avatar fetch error' });
    }
  });

  // Server-to-server only: deliberately not mounted under the Activity's /.proxy alias.
  const adminToken = (process.env.SHOWDOWN_ADMIN_TOKEN || '').trim();
  app.use('/api/admin', createAdminRouter(adminToken, progress, roomManager));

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
    let joinSeq = 0; // a newer join, a leave or a close cancels a join still waiting on Discord

    const send = (payload) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(payload));
    };

    // Player XP is keyed per player. Only a session Discord vouched for may use a discord: key.
    const playerKeyFor = (msg, discordUserId = null) => {
      if (discordUserId) return `discord:${discordUserId}`;
      const key = typeof msg.playerKey === 'string' ? msg.playerKey : '';
      return key && !key.startsWith('discord:') ? key : playerId;
    };

    const enterRoom = (room, msg, playerKey) => {
      if (room !== currentRoom) {
        const result = room.addMember(ws, { ...msg, id: playerId, playerKey });
        if (result.error) return send({ type: 'error', message: result.error });
        currentRoom?.removeMember(playerId);
        currentRoom = room;
      }
      send({ type: 'joined_room', playerId, roomCode: room.code, lobby: room.getLobbyState(playerId) });
      room.broadcastLobby();
      if (room.sim) send({ type: 'game_state', state: room.sim.getSnapshot({ consumeEvents: false }) });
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
        const seq = ++joinSeq;
        if (msg.type === 'join_discord') {
          if (typeof msg.instanceId !== 'string' || !msg.instanceId || msg.instanceId.length > 128) {
            return send({ type: 'error', message: 'Invalid Discord instance ID.' });
          }
          // Any guildId the client sends is ignored: the guild is whatever Discord says this instance is in.
          discord.verifyActivityJoin({ session: msg.session, instanceId: msg.instanceId }).then((who) => {
            if (seq !== joinSeq || ws.readyState !== 1) return;
            const room = roomManager.getOrCreateDiscordRoom(msg.instanceId, {
              verified: who.verified, guildId: who.guildId, guildName: msg.guildName,
            });
            enterRoom(room, msg, playerKeyFor(msg, who.userId));
          }).catch((err) => {
            console.error('Discord join failed:', err);
            send({ type: 'error', message: 'Could not join the Discord kitchen.' });
          });
          return;
        }
        let room;
        if (msg.type === 'join_room') {
          room = roomManager.getRoom(msg.roomCode);
          // A guild's Activity room is entered only through join_discord, where Discord vouches for the player.
          if (!room || (room.isDiscord && room.guildId)) return send({ type: 'error', message: 'Room not found. Check the room code.' });
        } else {
          // Code rooms are never tied to a guild, whatever the client claims.
          room = roomManager.createRoom({ guildName: msg.guildName || 'Friends Kitchen' });
        }
        enterRoom(room, msg, playerKeyFor(msg));
        return;
      }

      if (msg.type === 'leave_room') {
        joinSeq++;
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
        currentRoom.startGame(playerId, msg.levelId ?? null, msg.stageId ?? null);
      } else if (msg.type === 'return_lobby') {
        currentRoom.returnToLobby(playerId);
      } else {
        currentRoom.handleGameCommand(playerId, msg);
      }
    });

    ws.on('close', () => {
      joinSeq++;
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

  return { app, server, wss, roomManager, leaderboard, discord };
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
