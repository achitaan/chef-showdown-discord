import { DiscordSDK, Events } from '@discord/embedded-app-sdk';

const PROFILE_STORAGE_KEY = 'chef_showdown_profile_v1';

export function loadSavedProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors in restricted iframes
  }
  return {
    name: `Chef ${Math.floor(100 + Math.random() * 899)}`,
    username: null,
    avatarUrl: null,
    species: 'raccoon',
    hat: 'toque',
  };
}

export function saveProfile(patch) {
  try {
    const cur = loadSavedProfile();
    const next = { ...cur, ...patch };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return patch;
  }
}

const LEVEL_PROGRESS_KEY = 'chef_showdown_levels_v1';

export function loadLevelProgress() {
  try {
    const raw = localStorage.getItem(LEVEL_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors in restricted iframes
  }
  return {};
}

export function saveLevelResult(levelId, stars = 0, score = 0) {
  const cur = loadLevelProgress();
  if (!levelId) return cur;
  const prev = cur[levelId] || { stars: 0, bestScore: 0 };
  const next = {
    ...cur,
    [levelId]: {
      stars: Math.max(prev.stars || 0, Math.min(3, Math.max(0, Number(stars) || 0))),
      bestScore: Math.max(prev.bestScore || 0, Math.max(0, Math.round(Number(score) || 0))),
    },
  };
  try {
    localStorage.setItem(LEVEL_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors in restricted iframes
  }
  return next;
}

export function getTotalCampaignStars(progress) {
  if (!progress || typeof progress !== 'object') return 0;
  return Object.values(progress).reduce((sum, entry) => sum + Math.min(3, Number(entry?.stars) || 0), 0);
}

export function isRunningInDiscord() {
  const params = new URLSearchParams(window.location.search);
  return params.has('frame_id') && params.has('instance_id');
}

export function getInviteRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  return code ? code.trim().toUpperCase().slice(0, 8) : null;
}

export function apiBasePath() {
  // Discord routes this prefix through the Activity's URL mappings.
  return isRunningInDiscord() ? '/.proxy' : '';
}

export async function initDiscordContext(onParticipantsChanged = null) {
  const saved = loadSavedProfile();
  const inDiscord = isRunningInDiscord();

  if (!inDiscord) {
    return {
      isDiscord: false,
      sdk: null,
      user: {
        id: `web_${Math.random().toString(36).slice(2, 9)}`,
        name: saved.name,
        username: saved.username || null,
        avatarUrl: saved.avatarUrl || null,
      },
      species: saved.species,
      hat: saved.hat,
      instanceId: null,
      channelId: null,
      guildId: 'global',
      guildName: 'Kitchen Crew',
      participants: [],
    };
  }

  // Fetch clientId from build env or backend /api/config
  let clientId = import.meta.env.VITE_DISCORD_CLIENT_ID || '';
  if (!clientId) {
    try {
      const cfg = await fetch(`${apiBasePath()}/api/config`).then((r) => r.json());
      clientId = cfg.discordClientId || '';
    } catch {
      // continue
    }
  }

  if (!clientId) {
    console.warn('[Chef Showdown] Running inside Discord frame without VITE_DISCORD_CLIENT_ID — falling back to guest Discord identity.');
    const params = new URLSearchParams(window.location.search);
    return {
      isDiscord: true,
      sdk: null,
      user: {
        id: `dc_guest_${Math.random().toString(36).slice(2, 9)}`,
        name: saved.name,
        username: saved.username || null,
        avatarUrl: saved.avatarUrl || null,
      },
      species: saved.species,
      hat: saved.hat,
      instanceId: params.get('instance_id') || 'discord_instance',
      channelId: params.get('channel_id') || null,
      guildId: params.get('guild_id') || 'discord_guild',
      guildName: 'Discord Server',
      participants: [],
    };
  }

  try {
    const discordSdk = new DiscordSDK(clientId);
    await discordSdk.ready();

    const { code } = await discordSdk.commands.authorize({
      client_id: clientId,
      response_type: 'code',
      state: '',
      prompt: 'none',
      scope: ['identify', 'guilds'],
    });

    const tokenRes = await fetch(`${apiBasePath()}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'OAuth token exchange failed');
    }

    const auth = await discordSdk.commands.authenticate({
      access_token: tokenData.access_token,
    });

    const u = auth?.user;
    const displayName = u?.global_name || u?.username || saved.name;
    const username = u?.username || null;
    const defaultAvatarIdx = u?.id ? Number((BigInt(u.id) >> 22n) % 6n) : 0;
    const avatarUrl = u?.avatar
      ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`
      : `https://cdn.discordapp.com/embed/avatars/${defaultAvatarIdx}.png`;

    let guildName = 'Discord Server';
    if (discordSdk.guildId) {
      try {
        const guilds = await fetch('https://discord.com/api/v10/users/@me/guilds', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        }).then((r) => (r.ok ? r.json() : []));
        const match = Array.isArray(guilds) ? guilds.find((g) => g.id === discordSdk.guildId) : null;
        if (match?.name) guildName = match.name;
      } catch {
        // Optional guild lookup may be blocked if discord.com isn't mapped; gracefully keep default name
      }
    }

    let participants = [];
    try {
      const pRes = await discordSdk.commands.getInstanceConnectedParticipants();
      participants = pRes?.participants || [];
      if (onParticipantsChanged) {
        discordSdk.subscribe(Events.ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE, (evt) => {
          onParticipantsChanged(evt?.participants || []);
        });
      }
    } catch {
      // Optional participant subscription
    }

    return {
      isDiscord: true,
      sdk: discordSdk,
      user: {
        id: u?.id || `dc_${Math.random().toString(36).slice(2, 9)}`,
        name: displayName,
        username,
        avatarUrl,
      },
      species: saved.species,
      hat: saved.hat,
      instanceId: discordSdk.instanceId,
      channelId: discordSdk.channelId,
      // Display only: the server asks Discord for the instance's guild and ignores any guild id from here.
      guildId: discordSdk.guildId || 'discord_dm',
      guildName,
      // Server-issued proof of who signed in (from /api/token); sent with instanceId when joining the Activity room.
      session: typeof tokenData.session === 'string' ? tokenData.session : null,
      participants,
    };
  } catch (err) {
    console.error('[Chef Showdown] Discord SDK auth failed, falling back cleanly:', err);
    const params = new URLSearchParams(window.location.search);
    return {
      isDiscord: true,
      sdk: null,
      user: {
        id: `dc_fb_${Math.random().toString(36).slice(2, 9)}`,
        name: saved.name,
        avatarUrl: null,
      },
      species: saved.species,
      hat: saved.hat,
      instanceId: params.get('instance_id') || 'discord_instance',
      channelId: params.get('channel_id') || null,
      guildId: params.get('guild_id') || 'discord_guild',
      guildName: 'Discord Server',
      participants: [],
    };
  }
}
