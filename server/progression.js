import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { SHOWDOWN_STAGES, matchXp, playerLevel, serverPass } from '../shared/showdownStages.js';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const knownStageIds = ids => SHOWDOWN_STAGES.map(s => s.id).filter(id => ids.includes(id));

// Admin unlocks can be re-issued, so a bad entry is dropped instead of discarding the XP stored beside it.
function loadOverrides(saved) {
  const overrides = new Map();
  if (saved === undefined) return overrides;
  for (const [guildId,value] of Object.entries(isObject(saved) ? saved : { '':saved })) {
    if (!isObject(value) || !Array.isArray(value.stageIds)) {
      console.error('Ignoring invalid unlock override for guild:',guildId);
      continue;
    }
    const entry = { unlockAll:value.unlockAll === true, stageIds:knownStageIds(value.stageIds) };
    if (entry.unlockAll || entry.stageIds.length) overrides.set(guildId,entry);
  }
  return overrides;
}

// One store shared by all rooms. null selects an ephemeral store for unit tests.
export class ProgressStore {
  constructor(filePath = fileURLToPath(new URL('./data/progression.json',import.meta.url))) {
    this.filePath = filePath;
    this.guilds = new Map();
    this.players = new Map();
    this.overrides = new Map(); // guildId -> { unlockAll, stageIds }
    if (!filePath) return;
    let raw;
    try {
      raw = fs.readFileSync(filePath,'utf8');
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Cannot read XP store:',filePath,err.message);
      return;
    }
    try {
      const saved = JSON.parse(raw);
      const validMap = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj)
        && Object.values(obj).every(xp => Number.isSafeInteger(xp) && xp >= 0);
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)
        || ![saved.guilds,saved.players].every(map => map === undefined || validMap(map)))
        throw new Error('Invalid XP data');
      this.guilds = new Map(Object.entries(saved.guilds || {}));
      this.players = new Map(Object.entries(saved.players || {}));
      this.overrides = loadOverrides(saved.overrides);
    } catch (err) {
      console.error('Invalid XP store, starting empty:',filePath,err.message);
      try {
        fs.copyFileSync(filePath,`${filePath}.corrupt-${randomUUID()}`,fs.constants.COPYFILE_EXCL);
      } catch (backupError) {
        console.error('Cannot back up XP store; preserving original and running in memory:',backupError.message);
        this.filePath = null;
      }
    }
  }
  state(guildId,playerKey) {
    const xp = this.players.get(playerKey) || 0;
    const { unlockAll = false, stageIds = [] } = this.overrides.get(guildId) || {};
    const pass = { ...serverPass(this.guilds.get(guildId) || 0), unlockAll,
      overrideStageIds:unlockAll ? SHOWDOWN_STAGES.map(s => s.id) : [...stageIds] };
    return { serverPass:pass, playerXp:xp, playerLevel:playerLevel(xp) };
  }
  // Admin view of one guild: what XP has opened and what an override has.
  unlockState(guildId) {
    const xp = this.guilds.get(guildId) || 0;
    const { unlockAll = false, stageIds = [] } = this.overrides.get(guildId) || {};
    return { guildId, serverXp:xp, unlockAll, stageIds:[...stageIds],
      stages:SHOWDOWN_STAGES.map(s => ({ id:s.id, name:s.name, requiredXp:s.unlock.xp,
        unlockedByXp:xp >= s.unlock.xp, override:unlockAll || stageIds.includes(s.id) })) };
  }
  // action: 'unlock_all' | 'unlock' (adds stageIds) | 'reset'. Returns whether the change reached disk.
  setOverride(guildId,action,stageIds = []) {
    const old = this.overrides.get(guildId) || { unlockAll:false, stageIds:[] };
    if (action === 'reset') this.overrides.delete(guildId);
    else if (action === 'unlock_all') this.overrides.set(guildId,{ ...old, unlockAll:true });
    else if (action === 'unlock') this.overrides.set(guildId,{ ...old, stageIds:knownStageIds([...old.stageIds,...stageIds]) });
    else throw new Error(`Unknown unlock action: ${action}`);
    return this.save();
  }
  // guildId null means a session Discord did not vouch for: players still earn their own XP, no server earns any.
  award(guildId,snap,keyFor = chef => chef.id) {
    let total = 0;
    for (const chef of snap.chefs) {
      const xp = matchXp(snap,chef);
      if (!xp) continue;
      const key = keyFor(chef);
      this.players.set(key,(this.players.get(key) || 0)+xp);
      total += xp;
    }
    if (!total) return;
    if (guildId != null) this.guilds.set(guildId,(this.guilds.get(guildId) || 0)+total);
    this.save();
  }
  save() {
    if (!this.filePath) return false;
    try {
      fs.mkdirSync(path.dirname(this.filePath),{recursive:true});
      fs.writeFileSync(this.filePath+'.tmp',JSON.stringify({ guilds:Object.fromEntries(this.guilds), players:Object.fromEntries(this.players), overrides:Object.fromEntries(this.overrides) }));
      fs.renameSync(this.filePath+'.tmp',this.filePath);
      return true;
    } catch (err) {
      console.error('Cannot save XP or unlocks; changes remain in memory:',this.filePath,err.message);
      return false;
    }
  }
}
