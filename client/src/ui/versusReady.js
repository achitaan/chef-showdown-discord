// Mirror Room.startGame for feedback only. The server validates the live roster.
export function versusReady({ mode, lobby, isHost, locked, pending }) {
  if (mode !== 'versus_shared') return null;
  const blocked = !isHost || locked || pending;
  if (!lobby) return { action: blocked ? null : 'play-with-friends' };

  let chili = 0;
  let berry = 0;
  for (const member of lobby.members) {
    if (member.role !== 'chef') continue;
    if (member.team === 'red') chili++;
    if (member.team === 'blue') berry++;
  }

  const issues = [];
  for (const [name, count] of [['Chili', chili], ['Berry', berry]]) {
    if (!count) issues.push(`${name} needs a chef`);
    if (count > 4) issues.push(`${name} has ${count - 4} too many`);
  }
  const action = blocked ? null : issues.length ? 'manage-teams' : 'start-game';
  return { chili, berry, hint: issues.join(' · '), action };
}
