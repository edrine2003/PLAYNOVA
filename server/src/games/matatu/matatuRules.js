/**
 * matatuRules.js — matatu.pro ruleset
 *
 * Rules (matatu.pro/how-to-play):
 *   - 52 cards, no jokers
 *   - 7 cards dealt per player
 *   - Match by suit or rank
 *   - 2  → Pick 2 (opponent draws 2, or counters with another 2)
 *   - 8  → Jump/Skip (opponent skipped, play again)
 *   - J  → Jump/Skip (opponent skipped, play again)
 *   - A  → Change suit (plays on any card, pick next suit)
 *   - 7  → Chopper — ends round immediately; lowest hand total wins
 *   - 3,4,5,6,9,10,Q,K → normal cards
 *
 * Card values for chopper scoring:
 *   A=15, K=13, Q=12, J=11, 2–10=face value
 *
 * Cut tie rule: cutter LOSES on equal totals (must be strictly lower)
 * Cut threshold: NONE — any hand total may play the chopper (host override)
 */

const CLASSIC = {
  id:          'classic',
  name:        'Classic',
  description: 'Standard Matatu. Match suit or rank. 2 attacks, 8/J skip, Ace changes suit, 7 chops.',

  handSize:      7,
  includeJokers: false,

  // 2: pick 2, stackable with another 2
  twoCardEffect: 'pick2',
  twoStackable:  true,

  // 3: normal card — no special effect
  threeCardEffect: 'none',
  threeStackable:  false,

  // 8: skip opponent (play again)
  eightEffect: 'skip',

  // J: skip opponent (play again)
  jackEffect: 'skip',

  // A: change suit, plays on anything
  aceEffect:         'suit_pick',
  aceOfSpadesEffect: 'none',   // no special A♠ mechanic

  // K, Q: normal
  kingEffect:  'none',
  queenEffect: 'none',

  // 7: chopper — any hand total (no threshold)
  sevenCutting: true,
  cutterCard:   { rank: '7', suit: null }, // any 7
  cutThreshold: Infinity,                  // no limit (host rule)

  // Cut tie: cutter loses
  cutTieRule: 'cutter_loses',

  // Card point values
  cardValues: {
    'A': 15, 'K': 13, 'Q': 12, 'J': 11,
    '10': 10, '9': 9, '8': 8, '7': 7,
    '6': 6, '5': 5, '4': 4, '3': 3, '2': 2,
  },

  turnTimeLimit: 30,

  // Avoid dealing specials as the opening discard
  invalidStartCards: ['8', 'J', 'A', '2', '7'],
}

const RULE_PRESETS = { classic: CLASSIC }

function getRules(modeId) {
  return RULE_PRESETS[modeId] || CLASSIC
}

function buildRules(presetId, overrides = {}) {
  return { ...getRules(presetId), ...overrides }
}

module.exports = { getRules, buildRules, RULE_PRESETS, CLASSIC }
