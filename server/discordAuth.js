import { createHmac, timingSafeEqual } from 'node:crypto';

// Where a Discord Activity session really is, asked of Discord instead of the client.
//
// The client only sends the Activity's instanceId (from the Embedded App SDK) and the session ticket that
// POST /api/token issued after the server-side OAuth exchange. The server then:
//   1. reads the Discord user id from the ticket (HMAC-signed by this server, so a client cannot forge it);
//   2. resolves the instance with the app's bot token:
//        GET https://discord.com/api/v10/applications/{application.id}/activity-instances/{instance_id}
//      which returns { application_id, instance_id, launch_id, location:{ id, kind, channel_id, guild_id? }, users:[...] }
//      (https://docs.discord.com/developers/resources/application#get-application-activity-instance,
//       https://docs.discord.com/developers/activities/development-guides/multiplayer-experience#preventing-unwanted-activity-sessions;
//       the route needs the application's Bot token and answers 404 for an instance that is not running);
//   3. accepts location.guild_id only when the ticket's user is in `users`.
// Anything that does not resolve gives no guild: no server XP, unlocks or admin overrides.
// There is no development bypass: outside Discord the game runs web rooms on the shared 'global' pass.

export const DISCORD_API = 'https://discord.com/api/v10';
const SNOWFLAKE = /^\d{5,25}$/;
const INSTANCE_ID = /^[\w-]{1,128}$/;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const FOUND_TTL_MS = 30 * 1000;
const MISSING_TTL_MS = 5 * 1000;
const REFRESH_AFTER_MS = 1000;   // a user missing from a cached list causes one fresh lookup after this
const MAX_CACHED = 1000;
const FETCH_TIMEOUT_MS = 5000;

const b64 = buf => Buffer.from(buf).toString('base64url');

export function createDiscordVerifier({
  clientId = '', clientSecret = '', botToken = '', fetch: fetchImpl = globalThis.fetch, now = Date.now,
} = {}) {
  const sessionKey = clientSecret ? createHmac('sha256', clientSecret).update('chef-showdown session v1').digest() : null;
  const instances = new Map(); // instanceId -> { at, ttl, value } | { pending }
  const sign = payload => createHmac('sha256', sessionKey).update(payload).digest();

  function issueSession(userId) {
    if (!sessionKey || !SNOWFLAKE.test(String(userId))) return null;
    const payload = `v1.${userId}.${Math.floor((now() + SESSION_TTL_MS) / 1000)}`;
    return `${payload}.${b64(sign(payload))}`;
  }

  // Returns the Discord user id the ticket was issued for, or null.
  function readSession(ticket) {
    if (!sessionKey || typeof ticket !== 'string' || ticket.length > 200) return null;
    const m = /^(v1\.(\d{5,25})\.(\d{1,12}))\.([\w-]{43})$/.exec(ticket);
    if (!m) return null;
    const given = Buffer.from(m[4], 'base64url');
    const expected = sign(m[1]);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    if (Number(m[3]) * 1000 <= now()) return null;
    return m[2];
  }

  // POST /api/token: who the access token belongs to, asked of Discord.
  async function userFromAccessToken(accessToken) {
    try {
      const res = await fetchImpl(`${DISCORD_API}/users/@me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) return null;
      const user = await res.json();
      return SNOWFLAKE.test(String(user?.id)) ? String(user.id) : null;
    } catch {
      return null;
    }
  }

  async function fetchInstance(instanceId) {
    try {
      const res = await fetchImpl(
        `${DISCORD_API}/applications/${encodeURIComponent(clientId)}/activity-instances/${encodeURIComponent(instanceId)}`,
        { headers: { Authorization: `Bot ${botToken}` }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) {
        res.body?.cancel?.().catch(() => {});
        return null;
      }
      const body = await res.json();
      if (String(body?.application_id) !== clientId || body?.instance_id !== instanceId || !Array.isArray(body.users)) return null;
      const loc = body.location && typeof body.location === 'object' ? body.location : {};
      return {
        guildId: SNOWFLAKE.test(String(loc.guild_id)) ? String(loc.guild_id) : null,
        channelId: SNOWFLAKE.test(String(loc.channel_id)) ? String(loc.channel_id) : null,
        users: new Set(body.users.map(String)),
      };
    } catch {
      return null;
    }
  }

  async function resolveInstance(instanceId, { fresh = false } = {}) {
    if (!clientId || !botToken || typeof instanceId !== 'string' || !INSTANCE_ID.test(instanceId)) return null;
    const hit = instances.get(instanceId);
    if (hit?.pending) return hit.pending;
    if (hit && !fresh && now() - hit.at < hit.ttl) return hit.value;
    const pending = fetchInstance(instanceId).then(value => {
      instances.delete(instanceId);
      if (instances.size >= MAX_CACHED) instances.delete(instances.keys().next().value);
      instances.set(instanceId, { at: now(), ttl: value ? FOUND_TTL_MS : MISSING_TTL_MS, value });
      return value;
    });
    instances.set(instanceId, { pending });
    return pending;
  }

  // The verified identity and location of one join_discord request. userId is set whenever the ticket is valid
  // (player XP is per user, not per guild); guildId only when Discord lists that user in the instance.
  async function verifyActivityJoin({ session, instanceId }) {
    const userId = readSession(session);
    if (!userId) return { userId: null, verified: false, guildId: null, channelId: null, reason: 'no_session' };
    let instance = await resolveInstance(instanceId);
    if (instance && !instance.users.has(userId)) {
      const cached = instances.get(instanceId);
      if (cached && !cached.pending && now() - cached.at >= REFRESH_AFTER_MS) instance = await resolveInstance(instanceId, { fresh: true });
    }
    if (!instance) return { userId, verified: false, guildId: null, channelId: null, reason: 'unresolved' };
    if (!instance.users.has(userId)) return { userId, verified: false, guildId: null, channelId: null, reason: 'not_participant' };
    return { userId, verified: true, guildId: instance.guildId, channelId: instance.channelId, reason: null };
  }

  return {
    configured: Boolean(clientId && clientSecret),
    canResolveInstances: Boolean(clientId && botToken),
    issueSession, readSession, userFromAccessToken, resolveInstance, verifyActivityJoin,
  };
}
