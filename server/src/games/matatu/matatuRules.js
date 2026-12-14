/**
 * matatuRules.js
 * Rules configuration for Matatu game modes.
 *
 * Card values per matatu.alo.ug/matatu-rules/:
 *   4-10=face value, J=11, Q=12, K=13, A=15, 2=20, 3=30, Joker=50, A♠=60
 *
 * Cut tie rule: cutter loses on tie (must be strictly lower to win).
 * Cut threshold: none — any hand total can cut (configurable).
 */

const CLASSIC_UGANDA = {
  id:          'classic_uganda',
  name:        'Classic Uganda',
  description: 'Standard 7-card Matatu. Match suit or rank. Attack cards apply.',

  handSize:      7,
  includeJokers: false,

  // 2: pick 2 (stackable)
  twoCardEffect:   'pick2',
  twoStackable:    true,

  // 3: pick 3 (stackable with 2s) — included in this variation
  threeCardEffect: 'pick3',
  threeStackable:  true,

  // 8: skip the next player (you play again)
  eightEffect: 'skip',

  // J: skip the next player (you play again)
  jackEffect: 'skip',

  // A: pick any suit; A♠ also cancels pending penalty
  aceEffect:        'suit_pick',
  aceOfSpadesEffect: 'cancel_penalty',

  // K, Q: no special effect
  kingEffect:  'none',
  queenEffect: 'none',

  // 7: cutting card — no point threshold (any hand can cut)
  sevenCutting: true,
  cutterCard:   { rank: '7', suit: null }, // any 7
  cutThreshold: Infinity,                  // no limit

  // Cut tie: cutter loses on equal totals
  cutTieRule: 'cutter_loses',

  // Card point values for cut scoring (matatu.alo.ug/matatu-rules/)
  cardValues: {
    'A':  15, 'K': 13, 'Q': 12, 'J': 11,
    '10': 10, '9': 9,  '8': 8,  '7': 7,
    '6':  6,  '5': 5,  '4': 4,  '3': 30, '2': 20,
  },

  turnTimeLimit: 30,

  // Starting card restrictions — avoid specials for first discard
  invalidStartCards: ['8', 'J', 'A', '2', '3', '7'],
};

/**
 * Joker Challenge — Classic rules + Jokers.
 * In Joker mode: 3 keeps pick-3, A♠ is worth 60 in cut scoring.
 */
const JOKER_CHALLENGE = {
  ...CLASSIC_UGANDA,
  id:            'joker_challenge',
  name:          'Joker Challenge',
  description:   'Classic Matatu with Jokers. Joker forces next player to pick 5.',
  includeJokers:  true,
  jokerPenalty:   5,
  jokerStackable: false,
  // Override card values: Joker=50, A♠=60 (handled in handPoints via isJoker flag)
  cardValues: {
    ...CLASSIC_UGANDA.cardValues,
    // A♠ special value handled separately in handPoints
  },
};

const RULE_PRESETS = {
  classic_uganda:  CLASSIC_UGANDA,
  joker_challenge: JOKER_CHALLENGE,
};

function getRules(modeId = 'classic_uganda') {
  return RULE_PRESETS[modeId] || CLASSIC_UGANDA;
}

function buildRules(presetId, overrides = {}) {
  const base = getRules(presetId);
  return { ...base, ...overrides };
}

module.exports = { getRules, buildRules, RULE_PRESETS, CLASSIC_UGANDA, JOKER_CHALLENGE };
