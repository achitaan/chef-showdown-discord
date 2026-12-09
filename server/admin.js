import { createHash, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { getShowdownStage } from '../shared/showdownStages.js';

const ACTIONS = new Set(['unlock_all','unlock','reset']);
const GUILD_ID = /^[\w-]{1,64}$/;
const digest = value => createHash('sha256').update(value).digest();

// Stage unlock overrides (Ice Cream's /showdown unlock). Without SHOWDOWN_ADMIN_TOKEN the API does not exist.
export function createAdminRouter(token, progress, roomManager) {
  const router = express.Router();
  if (!token) {
    router.use((_req, res) => res.status(404).json({ error: 'Not found' }));
    return router;
  }
  const expected = digest(token);
  router.use((req, res, next) => {
    // Digests are equal length, so the comparison time says nothing about the token.
    const given = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
    if (given && timingSafeEqual(digest(given), expected)) return next();
    res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'Unauthorized' });
  });
  const validGuild = id => typeof id === 'string' && GUILD_ID.test(id);

  router.get('/unlocks', (req, res) => {
    const { guildId } = req.query;
    if (!validGuild(guildId)) return res.status(400).json({ error: 'guildId is required' });
    res.json(progress.unlockState(guildId));
  });

  router.post('/unlocks', (req, res) => {
    const { guildId, action, stageIds } = req.body || {};
    if (!validGuild(guildId)) return res.status(400).json({ error: 'guildId is required' });
    if (!ACTIONS.has(action)) return res.status(400).json({ error: 'action must be unlock_all, unlock or reset' });
    if (action === 'unlock') {
      if (!Array.isArray(stageIds) || !stageIds.length || !stageIds.every(id => getShowdownStage(id)))
        return res.status(400).json({ error: 'unlock needs stageIds, each a known stage' });
    } else if (stageIds !== undefined) {
      return res.status(400).json({ error: `${action} does not take stageIds` });
    }
    const persisted = progress.setOverride(guildId, action, stageIds);
    console.log(`Stage unlock override: ${action} for guild ${guildId}${stageIds ? ` (${stageIds.join(', ')})` : ''}`);
    roomManager.broadcastGuild(guildId);
    res.json({ ...progress.unlockState(guildId), persisted });
  });

  return router;
}
