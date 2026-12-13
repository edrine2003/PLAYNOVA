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

  // Joker is always playable
  if (card.isJoker) return true;

  // 8 is always playable (wild card)
  if (card.rank === '8') return true;

  // If there is a pending penalty (from 2 or J), player MUST stack or accept
  if (state.pendingDraws > 0) {
    if (rules.twoStackable && card.rank === '2') return true;
    if (rules.jackEffect === 'draw2_skip' && card.rank === 'J') return true;
    // Can also stack a Joker if penalty is active [configurable future]
    return false; // must draw unless stacking
  }

  // Standard matching: same suit OR same rank
  return card.rank === state.activeRank || card.suit === state.activeSuit;
}

/**
 * Can a player cut? (Seven cutting mechanism)
 */
function canCut(state, playerId, rules) {
  if (!rules.sevenCutting) return { can: false, reason: 'Cutting disabled in this mode' };

  const hand = state.hands[playerId];
  if (!hand) return { can: false, reason: 'Player not found' };

  // Must have the cutter card
  const cutter = rules.cutterCard;
  const hasCutter = hand.some(c => c.rank === cutter.rank && c.suit === cutter.suit);
  if (!hasCutter) return { can: false, reason: `You need the ${cutter.rank}${cutter.suit} to cut` };

  // Hand must be ≤ threshold (excluding the cutter card)
  const otherCards = hand.filter(c => !(c.rank === cutter.rank && c.suit === cutter.suit));
  const handValue = otherCards.reduce((sum, c) => sum + (rules.cardValues[c.rank] || 0), 0);
  if (handValue > rules.cutThreshold) {
    return { can: false, reason: `Hand value ${handValue} exceeds cut threshold ${rules.cutThreshold}` };
  }

  return { can: true, handValue, otherCards };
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
