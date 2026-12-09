import '@fontsource/lilita-one';
import '@fontsource/bungee';
import '../styles/versus-intro.css';
import { TEAM_COLORS } from '@shared/constants.js';
import { loadAvatarTexture, resolveAvatarSource } from '../renderer/ChefModels.js';
import { LobbyStage3D } from './LobbyStage3D.js';

const INTRO_SECONDS = 3.0;
const EXIT_MS = 400;
const TEAMS = ['red', 'blue'];

function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function lineup(state, team) {
  return (state.chefs || []).filter((chef) => chef.team === team).slice(0, 4).map((chef) => ({
    id: chef.id,
    name: chef.name || 'Chef',
    species: chef.species || 'raccoon',
    hat: chef.hat || 'toque',
    apronColor: chef.apronColor || TEAM_COLORS[team].hex,
    avatarUrl: chef.avatarUrl || null,
    isAI: chef.isAI,
    restaurantId: chef.restaurantId || state.restaurantId,
  }));
}

function nameplates(chefs, playerId) {
  const plates = element('div', 'versus-intro-names');
  plates.style.setProperty('--chef-count', chefs.length);
  for (const chef of chefs) {
    const plate = element('span', 'versus-intro-name', chef.name);
    plate.title = chef.name;
    if (chef.id === playerId) plate.classList.add('is-self');
    plates.append(plate);
  }
  return plates;
}

function fallback(host, chefs) {
  host.replaceChildren();
  host.classList.add('versus-intro-fallback');
  for (const chef of chefs) {
    const portrait = element('span', 'versus-intro-portrait', chef.name[0]);
    const src = resolveAvatarSource(chef.avatarUrl);
    if (src) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = src;
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => image.remove(), { once: true });
      portrait.append(image);
    }
    host.append(portrait);
  }
}

function releaseStage(stage) {
  stage.pause();
  // Prevent an asynchronous model preload from rebuilding a retired showcase.
  // Release its GPU context, not the shared pilot assets.
  stage.lastChefSpecs = null;
  stage.onPilotsReady = null;
  stage.renderer.dispose();
  stage.renderer.forceContextLoss();
}

export class VersusIntro {
  constructor(parent = document.getElementById('app') || document.body) {
    this.root = element('div', 'versus-intro');
    this.root.hidden = true;
    this.root.setAttribute('role', 'img');
    parent.append(this.root);
    this.stages = [];
    this.played = false;
    this.exitTimer = null;
    this.endTimer = null;
  }

  // Only game_started arms the next match in the app. Rejoining a room gets
  // game_state alone, so returning to the lobby (including a disconnect) disarms it.
  reset(arm = false) {
    this._clear();
    this.played = !arm;
  }

  update(state, playerId) {
    const versus = state.isVersus || String(state.mode || '').startsWith('versus');
    if (!versus || state.phase !== 'countdown') {
      this.played = true;
      if (!this.root.hidden) this._clear();
      return;
    }

    const remaining = Number.isFinite(state.countdownTimer) ? state.countdownTimer : INTRO_SECONDS;
    if (this.played) {
      if (!this.root.hidden && remaining <= EXIT_MS / 1000) this._leave();
      return;
    }

    this.played = true;
    if (remaining <= EXIT_MS / 1000) return;
    this._show(state, playerId, remaining);
  }

  _show(state, playerId, remaining) {
    const startedAt = performance.now();
    const lineups = TEAMS.map((team) => lineup(state, team));
    this.root.setAttribute('aria-label', TEAMS.map((team, index) =>
      `${TEAM_COLORS[team].name}: ${lineups[index].map((chef) => chef.name).join(', ')}`).join(' versus '));

    const side = (team, chefs) => {
      const panel = element('section', `versus-intro-team ${team}`);
      panel.dataset.count = chefs.length;
      const title = element('h2', 'versus-intro-title', TEAM_COLORS[team].name);
      const roster = element('div', 'versus-intro-roster');
      panel.append(title, roster);

      // LobbyStage3D positions a pair of chefs, so use two independent pairs
      // for larger teams rather than overlapping a third/fourth model.
      const groups = [];
      for (let i = 0; i < chefs.length; i += 2) {
        const pair = chefs.slice(i, i + 2);
        const group = element('div', 'versus-intro-pair');
        const host = element('div', 'versus-intro-models');
        group.append(host, nameplates(pair, playerId));
        roster.append(group);
        groups.push({ host, chefs: pair });
      }
      if (!chefs.length) roster.append(element('p', 'versus-intro-empty', 'No chefs'));
      return { panel, groups };
    };

    const sides = TEAMS.map((team, index) => side(team, lineups[index]));
    const badge = element('div', 'versus-intro-vs');
    badge.append(element('span', 'versus-intro-vs-word', 'VS'));
    this.root.replaceChildren(sides[0].panel, badge, sides[1].panel);
    this.root.hidden = false;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { groups } of sides) {
      for (const { host, chefs } of groups) {
        let stage;
        try {
          stage = new LobbyStage3D();
          this.stages.push(stage);
          stage.setChefs(chefs);
          stage.mount(host);
          if (reducedMotion) {
            stage.pause();
            const repaint = () => {
              if (!this.stages.includes(stage)) return;
              stage.resize(true);
              stage.renderer.render(stage.scene, stage.camera);
            };
            stage.onPilotsReady = repaint;
            repaint();
            Promise.allSettled(chefs.filter((c) => c.avatarUrl).map((c) => loadAvatarTexture(c.avatarUrl))).then(repaint);
          }
        } catch {
          if (stage) {
            this.stages = this.stages.filter((s) => s !== stage);
            releaseStage(stage);
          }
          // The matchup stays legible on a device without a WebGL context.
          fallback(host, chefs);
        }
      }
    }
    const remainingMs = Math.min(remaining, INTRO_SECONDS) * 1000 - (performance.now() - startedAt);
    this.exitTimer = setTimeout(() => this._leave(), Math.max(0, remainingMs - EXIT_MS));
  }

  _leave() {
    if (this.root.hidden || this.root.classList.contains('is-leaving')) return;
    this.root.classList.add('is-leaving');
    this.endTimer = setTimeout(() => this._clear(), EXIT_MS);
  }

  _clear() {
    clearTimeout(this.exitTimer);
    clearTimeout(this.endTimer);
    this.exitTimer = this.endTimer = null;
    for (const stage of this.stages) releaseStage(stage);
    this.stages = [];
    this.root.hidden = true;
    this.root.classList.remove('is-leaving');
    this.root.replaceChildren();
  }
}
