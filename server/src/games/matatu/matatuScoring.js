/**
 * matatuScoring.js
 * Scoring and cutting result calculation.
 *
 * Card values per matatu.alo.ug/matatu-rules/:
 *   4-10  = face value
 *   J     = 11
 *   Q     = 12
 *   K     = 13
 *   A     = 15  (A♠ = 60 in Joker mode)
 *   2     = 20
 *   3     = 30
 *   Joker = 50
 *
 * Cut tie rule: if totals are equal, the cutter LOSES (reference: "never cut
 * unless you're confident your hand is lightest").
 */
const { handPoints } = require('./matatuValidation');

/**
 * Calculate the result of a cut action.
 */
function resolveCut(state, cutterId, rules) {
  const scores = {}
  for (const pid of state.playerIds) {
    scores[pid] = handPoints(state.hands[pid] || [], rules.cardValues, state.ruleMode)
  }

  const cutterScore = scores[cutterId];
  const opponents   = state.playerIds.filter(p => p !== cutterId);

  // Cutter wins ONLY if strictly lower than ALL opponents.
  // On a tie, the cutter loses (per reference rules).
  const cutterWins = opponents.every(pid => cutterScore < scores[pid]);

  if (cutterWins) {
    return {
      winnerId: cutterId,
      scores,
      reason: `${cutterId} cut and wins with ${cutterScore} pts!`,
    };
  }

  // Find opponent with lowest score (they win)
  const winner = opponents.reduce((best, pid) =>
    scores[pid] <= scores[best] ? pid : best
  , opponents[0]);

  return {
    winnerId:  winner,
    scores,
    reason:    `Cut failed! ${cutterId} had ${cutterScore} pts, ${winner} wins with ${scores[winner]} pts.`,
    cutFailed: true,
  };
}

/**
 * Calculate end-of-game ELO updates.
 */
function updateElo(players, winnerId) {
  const K = 32;
  const out = {};
  for (const p of players) {
    let delta = 0, count = 0;
    for (const o of players) {
      if (o.id === p.id) continue;
      const exp    = 1 / (1 + Math.pow(10, (o.rating - p.rating) / 400));
      const actual = p.id === winnerId ? 1 : 0;
      delta += K * (actual - exp);
      count++;
    }
    out[p.id] = Math.round(p.rating + (count ? delta / count : 0));
  }
  return out;
}

module.exports = { resolveCut, updateElo };
