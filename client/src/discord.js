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
  // Inside Discord's discordsays.com iframe, relative paths route through URL mappings cleanly
  return '';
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
        avatarUrl: null,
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
      const cfg = await fetch('/api/config').then((r) => r.json());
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

    const tokenRes = await fetch('/api/token', {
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
    const avatarUrl = u?.avatar
      ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`
      : null;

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
        avatarUrl,
      },
      species: saved.species,
      hat: saved.hat,
      instanceId: discordSdk.instanceId,
      channelId: discordSdk.channelId,
      guildId: discordSdk.guildId || 'discord_dm',
      guildName,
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
