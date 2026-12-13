/**
 * matatuScoring.js
 * Scoring and cutting result calculation.
 */
const { handPoints } = require('./matatuValidation');

/**
 * Calculate the result of a cut action.
 * The cutter wins if their remaining hand has the lowest point value.
 * On a tie, the cutter wins (they took the risk).
 *
 * @param {object} state  Current game state
 * @param {string} cutterId  Player who cut
 * @param {object} rules  Current ruleset
 * @returns {{ winnerId, scores, reason }}
 */
function resolveCut(state, cutterId, rules) {
  const scores = {};
  for (const pid of state.playerIds) {
    const hand = state.hands[pid] || [];
    // Cutter: exclude their cutter card from hand value
    if (pid === cutterId) {
      const cutter = rules.cutterCard;
      const otherCards = hand.filter(c => !(c.rank === cutter.rank && c.suit === cutter.suit));
      scores[pid] = handPoints(otherCards, rules.cardValues);
    } else {
      scores[pid] = handPoints(hand, rules.cardValues);
    }
  }

  const cutterScore = scores[cutterId];
  const opponents   = state.playerIds.filter(p => p !== cutterId);

  // Cutter wins if their score < all opponents (or tied — cutter wins ties)
  const cutterWins = opponents.every(pid => scores[pid] >= cutterScore);

  if (cutterWins) {
    return {
      winnerId: cutterId,
      scores,
      reason: `Cut successful! ${cutterId} had ${cutterScore} points vs opponents.`,
    };
  }

  // Cutter loses — the opponent with lowest score wins
  const winner = opponents.reduce((best, pid) =>
    scores[pid] < scores[best] ? pid : best
  , opponents[0]);

  return {
    winnerId: winner,
    scores,
    reason: `Cut failed! ${cutterId} had ${cutterScore} points but ${winner} had ${scores[winner]}.`,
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
      const exp = 1 / (1 + Math.pow(10, (o.rating - p.rating) / 400));
      const actual = p.id === winnerId ? 1 : 0;
      delta += K * (actual - exp);
      count++;
    }
    out[p.id] = Math.round(p.rating + (count ? delta / count : 0));
  }
  return out;
}

module.exports = { resolveCut, updateElo };
