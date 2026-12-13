/**
 * matatuRules.js
 * Rules configuration for Matatu game modes.
 *
 * Different households in Uganda play Matatu with different house rules.
 * This module defines verifiable rule presets and a configuration validator.
 *
 * IMPORTANT: Rules marked [UNVERIFIED] are common but not universally agreed.
 * They are configurable so hosts can select the variant they play.
 */

/**
 * Classic Uganda — 7 cards, authentic East African Matatu rules
 * Based on matatuug.com and matatu.alo.ug verified ruleset.
 */
const CLASSIC_UGANDA = {
  id:          'classic_uganda',
  name:        'Classic Uganda',
  description: 'Standard 7-card Matatu. Match suit or rank. Attack cards apply.',

  handSize:         7,
  includeJokers:    false,

  // 2: forces next player to pick 2 cards (stackable)
  twoCardEffect:    'pick2',
  twoStackable:     true,

  // 3: forces next player to pick 3 cards (stackable with 2s)
  threeCardEffect:  'pick3',
  threeStackable:   true,

  // 8: skips the next player's turn entirely
  eightEffect:      'skip',

  // J: skips the next player's turn entirely
  jackEffect:       'skip',

  // A: lets current player call the next suit
  // Ace of Spades additionally cancels any pending pick penalty
  aceEffect:        'suit_pick',
  aceOfSpadesEffect: 'cancel_penalty',

  // K: no special effect in standard play
  kingEffect:       'none',

  // Q: no special effect in standard play
  queenEffect:      'none',

  // 7: cutting card — ends the round, lowest hand wins
  sevenCutting:     true,
  cutterCard:       { rank: '7', suit: null }, // any 7 can cut
  cutThreshold:     100, // any hand can cut with a 7

  // Card point values for cut scoring
  cardValues: {
    'A': 11, 'K': 10, 'Q': 10, 'J': 10,
    '10': 10, '9': 9, '8': 8, '7': 7,
    '6': 6, '5': 5, '4': 4, '3': 3, '2': 2,
  },

  turnTimeLimit:    30,

  // Starting card restrictions
  invalidStartCards: ['8', 'J', 'A', '2', '3', '7'],
};

/**
 * Joker Challenge — Classic rules + Jokers
 */
const JOKER_CHALLENGE = {
  ...CLASSIC_UGANDA,
  id:            'joker_challenge',
  name:          'Joker Challenge',
  description:   'Classic Matatu with Jokers. Jokers force opponents to pick 5 cards.',
  includeJokers:  true,
  jokerPenalty:   5,
  jokerStackable: false,
};

const RULE_PRESETS = { classic_uganda: CLASSIC_UGANDA, joker_challenge: JOKER_CHALLENGE };

function getRules(modeId = 'classic_uganda') {
  return RULE_PRESETS[modeId] || CLASSIC_UGANDA;
}

/**
 * Merge custom overrides on top of a preset.
 * Used by the host's rules configuration panel.
 */
function buildRules(presetId, overrides = {}) {
  const base = getRules(presetId);
  const merged = { ...base, ...overrides };
  return validateRules(merged);
}

function validateRules(rules) {
  if (typeof rules.handSize !== 'number' || rules.handSize < 3 || rules.handSize > 10) {
    throw new Error('handSize must be between 3 and 10');
  }
  const validTwo   = ['pick2', 'none'];
  const validEight = ['suit_pick_only', 'suit_pick_and_extra_turn'];
  const validJack  = ['draw2_skip', 'extra_turn'];
  const validAce   = ['suit_pick_skip', 'suit_pick_only'];
  if (!validTwo.includes(rules.twoCardEffect))   throw new Error('Invalid twoCardEffect');
  if (!validEight.includes(rules.eightEffect))   throw new Error('Invalid eightEffect');
  if (!validJack.includes(rules.jackEffect))     throw new Error('Invalid jackEffect');
  if (!validAce.includes(rules.aceEffect))       throw new Error('Invalid aceEffect');
  return rules;
}

module.exports = { getRules, buildRules, validateRules, RULE_PRESETS, CLASSIC_UGANDA, JOKER_CHALLENGE };
