/**
 * Round-Robin bracket engine.
 *
 * Every player plays every other player exactly once.
 * Points: Win = 2, Draw = 1, Loss = 0.
 * Final rankings by points, then by wins, then by player order.
 *
 * Returns a bracket object compatible with the existing tournament schema.
 */

function createRoundRobin(playerIds, gameType) {
  const n = playerIds.length;
  if (n < 2) throw new Error('Need at least 2 players');

  // Generate all pairs using round-robin scheduling
  const matches = [];
  let matchIdx = 0;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      matches.push({
        id:      `rrm${matchIdx++}`,
        player1: playerIds[i],
        player2: playerIds[j],
        winner:  null,
        isDraw:  false,
        roomCode: null,
        status:  'pending',
      });
    }
  }

  // Build standings
  const standings = playerIds.map(id => ({
    playerId: id,
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    played: 0,
  }));

  return {
    type: 'round-robin',
    gameType,
    matches,
    standings,
    rounds: [],       // round-robin doesn't have elimination rounds
    champion: null,
    currentRound: 0,  // tracks how many rounds completed (cosmetic)
  };
}

/**
 * Record a match result and update standings.
 */
function recordRRResult(bracket, matchId, winnerId, isDraw = false) {
  const match = bracket.matches.find(m => m.id === matchId);
  if (!match || match.status === 'done') return bracket;

  match.winner  = isDraw ? null : winnerId;
  match.isDraw  = isDraw;
  match.status  = 'done';

  // Update standings
  const p1 = bracket.standings.find(s => s.playerId === match.player1);
  const p2 = bracket.standings.find(s => s.playerId === match.player2);

  if (p1) p1.played++;
  if (p2) p2.played++;

  if (isDraw) {
    if (p1) { p1.points += 1; p1.draws++; }
    if (p2) { p2.points += 1; p2.draws++; }
  } else {
    const winner  = bracket.standings.find(s => s.playerId === winnerId);
    const loser   = bracket.standings.find(s => s.playerId === (winnerId === match.player1 ? match.player2 : match.player1));
    if (winner) { winner.points += 2; winner.wins++; }
    if (loser)  { loser.losses++; }
  }

  // Check if all matches done → crown champion
  const allDone = bracket.matches.every(m => m.status === 'done');
  if (allDone) {
    const sorted = [...bracket.standings].sort((a, b) =>
      b.points - a.points || b.wins - a.wins
    );
    bracket.champion = sorted[0]?.playerId || null;
    bracket.standings = sorted;
  }

  return bracket;
}

/**
 * Pending matches that need a room assigned (player1 & player2 known, no roomCode).
 */
function pendingRRMatches(bracket) {
  return bracket.matches.filter(m => m.status === 'pending' && m.player1 && m.player2 && !m.roomCode);
}

module.exports = { createRoundRobin, recordRRResult, pendingRRMatches };
