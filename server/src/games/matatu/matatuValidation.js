/**
 * matatuValidation.js
 * Server-side legal move validation.
 * All validation runs on the server — clients never decide legality.
 */

/**
 * Can a card be played given the current game state and rules?
 */
function canPlayCard(state, card, rules) {
  if (state.awaitingSuitPick) return false;
  if (card.isJoker) return true;
  if (card.rank === '8') return true; // skip card — always playable

  // If there is a pending penalty, player MUST stack or accept
  if (state.pendingDraws > 0) {
    if (rules.twoStackable   && card.rank === '2') return true;
    if (rules.threeStackable && card.rank === '3') return true;
    if (rules.twoStackable   && card.rank === '3') return true; // 3 stacks on 2
    if (rules.aceOfSpadesEffect === 'cancel_penalty' && card.rank === 'A' && card.suit === '♠') return true;
    return false; // must draw or stack
  }

  return card.rank === state.activeRank || card.suit === state.activeSuit;
}

/**
 * Can a player cut? (Seven cutting mechanism)
 */
function canCut(state, playerId, rules) {
  if (!rules.sevenCutting) return { can: false, reason: 'Cutting disabled in this mode' };

  const hand = state.hands[playerId];
  if (!hand) return { can: false, reason: 'Player not found' };

  // Must have any 7 (or the configured cutter card)
  const cutter = rules.cutterCard;
  const hasCutter = hand.some(c =>
    c.rank === '7' && (cutter.suit === null || c.suit === cutter.suit)
  );
  if (!hasCutter) return { can: false, reason: 'You need a 7 to cut the round' };

  return { can: true };
}

/**
 * Calculate hand points for a player (used in cutting/scoring).
 */
function handPoints(hand, cardValues) {
  return hand.reduce((sum, c) => {
    if (c.isJoker) return sum + 15; // Jokers are highest penalty
    return sum + (cardValues[c.rank] || 0);
  }, 0);
}

/**
 * Validate that a player owns the card they claim to play.
 */
function playerOwnsCard(state, playerId, card) {
  const hand = state.hands[playerId];
  if (!hand) return false;
  return hand.some(c => {
    if (c.isJoker && card.isJoker) return true;
    return c.rank === card.rank && c.suit === card.suit;
  });
}

module.exports = { canPlayCard, canCut, handPoints, playerOwnsCard };
