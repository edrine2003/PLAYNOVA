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
 * Classic Uganda — 7 cards, traditional rules
 * Based on the most widely reported Ugandan Matatu ruleset.
 */
const CLASSIC_UGANDA = {
  id:          'classic_uganda',
  name:        'Classic Uganda',
  description: 'Standard 7-card Matatu. Match suit or rank. Special cards apply.',

  // Deck
  handSize:         7,          // 7 cards per player (spec §4)
  includeJokers:    false,

  // Special card effects
  // 2: forces next player to pick 2 cards [VERIFIED — widely consistent]
  twoCardEffect:    'pick2',    // 'pick2' | 'none'
  // 2s can be stacked: if next player also has a 2, they play it and penalty passes on
  twoStackable:     true,       // [UNVERIFIED — house rule variation]

  // 8: wild card — player picks the new suit
  // Extra-turn on 8: [UNVERIFIED — some play it as extra turn, some just suit change]
  eightEffect:      'suit_pick_only',  // 'suit_pick_only' | 'suit_pick_and_extra_turn'

  // J: [UNVERIFIED — major variation between households]
  // Some play J = draw 2 + skip (similar to 2 but higher penalty)
  // Some play J = extra turn for the player who played it
  jackEffect:       'draw2_skip',  // 'draw2_skip' | 'extra_turn'

  // A: next player's suit selection (Ace allows suit change + skips next)
  aceEffect:        'suit_pick_skip',   // 'suit_pick_skip' | 'suit_pick_only'

  // K: Kampala — all opponents draw 1 [VERIFIED]
  kingEffect:       'kampala',

  // Q: Reverse direction [VERIFIED for multiplayer]
  // In 2-player Q acts as skip
  queenEffect:      'reverse',

  // 7: Cutting mechanism
  sevenCutting:     true,
  // Only the 7 of Spades qualifies as a cutter [UNVERIFIED — varies by region]
  cutterCard:       { rank: '7', suit: '♠' },
  // A player can only cut if their hand total points ≤ this threshold
  cutThreshold:     10,
  // Card point values for cutting scoring
  cardValues: {
    'A': 11, 'K': 10, 'Q': 10, 'J': 10,
    '10': 10, '9': 9, '8': 8, '7': 7,
    '6': 6, '5': 5, '4': 4, '3': 3, '2': 2,
  },

  // Turn timer (seconds). null = untimed.
  turnTimeLimit:    30,

  // Starting card restrictions
  // Avoid starting on special cards
  invalidStartCards: ['8', 'J', 'A', '2', '7'],
};

/**
 * Joker Challenge — Classic rules + Jokers
 */
const JOKER_CHALLENGE = {
  ...CLASSIC_UGANDA,
  id:           'joker_challenge',
  name:         'Joker Challenge',
  description:  'Classic Matatu with Jokers. Jokers are wild and force heavy penalties.',
  includeJokers: true,
  // Joker: forces next player to pick 5 cards [UNVERIFIED — configurable]
  jokerPenalty:  5,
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
