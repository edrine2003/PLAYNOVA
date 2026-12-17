/**
 * matatuValidation.js — server-side legal move validation (matatu.pro rules)
 */

/**
 * Can this card be played on the current discard?
 */
function canPlayCard(state, card, rules) {
  if (state.awaitingSuitPick) return false

  // During a pending pick-2 penalty, player must stack a 2 or accept
  if (state.pendingDraws > 0) {
    if (rules.twoStackable && card.rank === '2') return true
    return false // must draw penalty or stack a 2
  }

  // Ace plays on anything
  if (card.rank === 'A') return true

  // 8 and J always playable (skip cards)
  if (card.rank === '8') return true
  if (card.rank === 'J') return true

  // Normal match: same suit or same rank
  return card.rank === state.activeRank || card.suit === state.activeSuit
}

/**
 * Can a player cut (play the chopper 7)?
 * matatu.pro: only 7 — no threshold enforced (host overrides to Infinity)
 */
function canCut(state, playerId, rules) {
  if (!rules.sevenCutting) return { can: false, reason: 'Cutting disabled' }

  const hand = state.hands[playerId]
  if (!hand) return { can: false, reason: 'Player not found' }

  // Must hold any 7
  const hasSeven = hand.some(c => c.rank === '7')
  if (!hasSeven) return { can: false, reason: 'You need a 7 to chop' }

  // Check threshold (Infinity = no limit)
  const threshold = rules.cutThreshold ?? Infinity
  if (threshold < Infinity) {
    const total = handPoints(hand, rules.cardValues)
    if (total > threshold) {
      return { can: false, reason: `Hand total (${total}) must be ${threshold} or less to chop` }
    }
  }

  return { can: true }
}

/**
 * Calculate hand points for scoring.
 */
function handPoints(hand, cardValues) {
  if (!hand) return 0
  return hand.reduce((sum, c) => sum + (cardValues[c.rank] || 0), 0)
}

/**
 * Validate a player owns the card they claim to play.
 */
function playerOwnsCard(state, playerId, card) {
  const hand = state.hands[playerId]
  if (!hand) return false
  return hand.some(c => c.rank === card.rank && c.suit === card.suit)
}

module.exports = { canPlayCard, canCut, handPoints, playerOwnsCard }
