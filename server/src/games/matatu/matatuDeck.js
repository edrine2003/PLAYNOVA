/**
 * matatuDeck.js
 * Deck creation and cryptographically secure shuffling.
 * Uses crypto.randomBytes so the shuffle cannot be predicted by clients.
 */
const crypto = require('crypto');

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

/**
 * Build a standard 52-card deck.
 * @param {boolean} includeJokers  Add 2 Jokers (for Joker Challenge mode)
 */
function buildDeck(includeJokers = false) {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  if (includeJokers) {
    deck.push({ suit: 'JOKER', rank: 'JOKER', isJoker: true });
    deck.push({ suit: 'JOKER', rank: 'JOKER', isJoker: true });
  }
  return secureShuffle(deck);
}

/**
 * Cryptographically secure Fisher-Yates shuffle.
 * Uses crypto.randomBytes to generate unbiased random indices.
 */
function secureShuffle(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    // Generate a random index in [0, i] using rejection sampling for uniformity
    const j = secureRandInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function secureRandInt(max) {
  if (max <= 1) return 0;
  const min = 2 ** 32 % max;
  let rand;
  do {
    rand = crypto.randomBytes(4).readUInt32BE(0);
  } while (rand < min);
  return rand % max;
}

function cardId(card) {
  if (!card) return null;
  if (card.isJoker) return 'JOKER';
  return `${card.rank}${card.suit}`;
}

function sameCard(a, b) {
  if (!a || !b) return false;
  if (a.isJoker && b.isJoker) return true;
  return a.rank === b.rank && a.suit === b.suit;
}

module.exports = { buildDeck, secureShuffle, cardId, sameCard, SUITS, RANKS };
