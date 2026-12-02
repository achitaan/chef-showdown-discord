import { RESTAURANTS } from '@shared/recipes.js';
import { getNextLevel } from '@shared/levels.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ResultsUI {
  constructor(rootEl, handlers = {}) {
    this.root = rootEl;
    this.h = handlers;
    this.visible = false;
  }

  hide() {
    this.visible = false;
    this.root.style.display = 'none';
    this.root.innerHTML = '';
  }

  show(state, isHost) {
    this.visible = true;
    this.root.style.display = 'flex';

    const rest = RESTAURANTS[state.restaurantId] || RESTAURANTS.burger_diner;
    const nextLevel = state.levelId ? getNextLevel(state.levelId) : null;
    const levelLabel = state.levelNumber
      ? `LV ${state.levelNumber} • ${state.levelName || rest.name}`
      : rest.name;
    const isVersus = state.isVersus;
    const coop = state.teams.coop;

    let heroHtml = '';
    let statsHtml = '';

    if (isVersus) {
      const r = state.teams.red;
      const b = state.teams.blue;
      const headline = state.winner === 'red'
        ? '🌶️ TEAM CHILI WINS!'
        : state.winner === 'blue'
          ? '🫐 TEAM BERRY WINS!'
          : '🤝 KITCHEN TIE!';
      heroHtml = `
        <div class="res-kicker">SHOWDOWN COMPLETE • ${esc(levelLabel.toUpperCase())}</div>
        <h2 class="res-title ${state.winner}">${headline}</h2>
        <div class="vs-score-compare">
          <div class="vs-box red"><span>🌶️ Team Chili</span><strong>$${r.score.toLocaleString()}</strong><small>${r.ordersCompleted} orders • ${r.maxStreak}x best</small></div>
          <div class="vs-divider">VS</div>
          <div class="vs-box blue"><span>🫐 Team Berry</span><strong>$${b.score.toLocaleString()}</strong><small>${b.ordersCompleted} orders • ${b.maxStreak}x best</small></div>
        </div>
      `;
    } else {
      const stars = state.starsEarned || 0;
      const reasonBadge = state.finishReason === 'hearts_depleted'
        ? '💔 3 STRIKES — KITCHEN CLOSED'
        : state.mode === 'endless'
          ? `REACHED WAVE ${state.wave}`
          : 'SHOWDOWN SHIFT COMPLETE';
      heroHtml = `
        <div class="res-kicker">${reasonBadge} • ${esc(levelLabel.toUpperCase())}</div>
        <div class="stars-row">
          ${[1, 2, 3].map((n) => `<span class="res-star ${n <= stars ? 'lit' : ''}">★</span>`).join('')}
        </div>
        <h2 class="res-score-big">$${(coop?.score || 0).toLocaleString()} <span>CASH EARNED</span></h2>
      `;
      statsHtml = `
        <div class="res-stats-grid">
          <div class="res-stat"><span>Orders Done</span><strong>${coop?.ordersCompleted || 0}</strong></div>
          <div class="res-stat"><span>Dishes Served</span><strong>${coop?.dishesServed || 0}</strong></div>
          <div class="res-stat"><span>Best Streak</span><strong>${coop?.maxStreak || 0}x 🔥</strong></div>
          <div class="res-stat"><span>Walkouts / Burnt</span><strong>${(coop?.customersLost || 0) + (coop?.burntCount || 0)}</strong></div>
        </div>
      `;
    }

    // Discord Chef Showdown Signature 3-Step Winner Podium ("Who's the Best Chef?")
    const podium = (state.podium || []).slice(0, 3);
    let podiumHtml = '';
    if (podium.length > 0) {
      // Arrange classic podium order: #2 left, #1 center, #3 right (when 2+ chefs)
      const ordered = podium.length === 3
        ? [podium[1], podium[0], podium[2]]
        : podium.length === 2
          ? [podium[1], podium[0]]
          : [podium[0]];
      podiumHtml = `
        <div class="podium-section">
          <div class="awards-heading">👑 Top Chef Podium</div>
          <div class="podium-stage">
            ${ordered.map((entry) => {
              const medal = entry.rank === 1 ? '👑 #1' : entry.rank === 2 ? '🥈 #2' : '🥉 #3';
              return `
                <div class="podium-col rank-${entry.rank}">
                  <div class="podium-chef-card" style="border-color:${entry.apronColor || '#ffd147'}">
                    <div class="podium-medal">${medal}</div>
                    ${entry.avatarUrl ? `<img class="podium-avatar" src="${esc(entry.avatarUrl)}" alt="" referrerpolicy="no-referrer" />` : ''}
                    <div class="podium-name">${esc(entry.name)}</div>
                    <div class="podium-cash">$${(entry.cashEarned || 0).toLocaleString()}</div>
                    <div class="podium-sub">${entry.dishesServed || 0} dishes${entry.doubleServes ? ` • ⚡${entry.doubleServes}` : ''}</div>
                  </div>
                  <div class="podium-block rank-${entry.rank}">${entry.rank}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    const awardsHtml = (state.mvpAwards || []).length > 0 ? `
      <div class="awards-section">
        <div class="awards-heading">Chef Showdown Awards</div>
        <div class="awards-grid">
          ${state.mvpAwards.map((a) => `
            <div class="award-pill">
              <span class="award-ic">${a.icon}</span>
              <div>
                <div class="award-title">${esc(a.title)}</div>
                <div class="award-who"><strong>${esc(a.chefName)}</strong> • ${esc(a.value)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    this.root.innerHTML = `
      <div class="results-backdrop">
        <div class="results-card">
          ${heroHtml}
          ${podiumHtml}
          ${statsHtml}
          ${awardsHtml}
          <div class="res-actions">
            ${isHost && nextLevel ? `<button class="btn-primary-launch ready-done" data-res="next-level">➡️ Next: LV ${nextLevel.number} ${esc(nextLevel.name)}</button>` : ''}
            ${isHost ? `<button class="btn-primary-launch" data-res="play-again">🔥 Replay LV ${state.levelNumber || 1}</button>` : `<div class="waiting-banner">Waiting for host…</div>`}
            <button class="btn-secondary" data-res="lobby">${isHost ? '🏪 Level Map' : 'Leave kitchen'}</button>
            <button class="btn-accent" data-res="leaderboard">🏆 Leaderboard</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.res;
        if (act === 'next-level' && nextLevel) this.h.onNextLevel?.(nextLevel);
        else if (act === 'play-again') this.h.onPlayAgain?.();
        else if (act === 'lobby') this.h.onBackToLobby?.();
        else if (act === 'leaderboard') this.h.onOpenLeaderboard?.();
      });
    });
  }
}
