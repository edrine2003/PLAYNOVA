/**
 * Matatu engine — authentic Ugandan Matatu card game.
 *
 * Key differences from generic shedding games:
 *  - 7 cards per player (Classic Uganda)
 *  - 2 forces next player to pick 2 (stackable)
 *  - 7 (of Spades) enables the cutting mechanism
 *  - 8 is wild (suit pick, configurable extra turn)
 *  - J: configurable (draw2+skip OR extra turn)
 *  - A: suit pick + skip next player
 *  - K: Kampala (all opponents pick 1)
 *  - Q: Reverse direction
 *  - Cryptographically secure shuffle
 *
 * All game state lives server-side. Clients receive only their own hand.
 */

const { buildDeck, cardId, sameCard } = require('./matatuDeck');
const { getRules }                     = require('./matatuRules');
const { canPlayCard, canCut, playerOwnsCard } = require('./matatuValidation');

// ---------------------------------------------------------------------------
// Game creation
// ---------------------------------------------------------------------------

function newGame(playerIds, options = {}) {
  const rules    = getRules(options.ruleMode || 'classic_uganda');
  const deck     = buildDeck(rules.includeJokers);

  // Deal hands
  const hands = {};
  for (const pid of playerIds) {
    hands[pid] = deck.splice(0, rules.handSize);
  }

  // First card for the discard pile — avoid special cards
  let first;
  const startIdx = deck.findIndex(c => !rules.invalidStartCards.includes(c.rank) && !c.isJoker);
  first = deck.splice(startIdx === -1 ? 0 : startIdx, 1)[0];

  return {
    // Players
    playerIds:      [...playerIds],
    hands,
    // Piles
    drawPile:       deck,
    matchPile:      [first],
    // Active state
    activeSuit:     first.suit,
    activeRank:     first.rank,
    // Turn state
    turnIndex:      0,
    direction:      1,
    pendingDraws:   0,     // accumulated draw penalty
    pendingSkip:    false,
    awaitingSuitPick: false,
    // Cut state
    cutAttempted:   false,
    // Result
    winner:         null,
    cutResult:      null,
    // Rules
    rules,
    ruleMode:       options.ruleMode || 'classic_uganda',
    // Logs
    log:      [`Game started (${rules.name}). First card: ${cardId(first)}`],
    moveLog:  [{ type: 'start', card: first, ts: Date.now() }],
  };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

function currentPlayer(state) {
  return state.playerIds[state.turnIndex];
}

function topCard(state) {
  return state.matchPile[state.matchPile.length - 1];
}

function playableCards(state, playerId) {
  const rules = state.rules;
  return (state.hands[playerId] || []).filter(c => canPlayCard(state, c, rules));
}

function viewFor(state, viewerId) {
  const others = {};
  for (const pid of state.playerIds) {
    if (pid !== viewerId) others[pid] = state.hands[pid]?.length || 0;
  }
  return {
    playerIds:        state.playerIds,
    yourHand:         state.hands[viewerId] ? [...state.hands[viewerId]] : [],
    others,
    drawPileSize:     state.drawPile.length,
    topCard:          topCard(state),
    activeSuit:       state.activeSuit,
    activeRank:       state.activeRank,
    turnPlayerId:     currentPlayer(state),
    direction:        state.direction,
    awaitingSuitPick: state.awaitingSuitPick,
    pendingDraws:     state.pendingDraws,
    winner:           state.winner,
    cutResult:        state.cutResult,
    lastEvent:        state.lastEvent || null,
    log:              state.log.slice(-30),
    ruleMode:         state.ruleMode,
    rules: {
      handSize:      state.rules.handSize,
      twoCardEffect: state.rules.twoCardEffect,
      jackEffect:    state.rules.jackEffect,
      sevenCutting:  state.rules.sevenCutting,
    },
    // Can current player cut?
    canCut: viewerId === currentPlayer(state)
      ? canCut(state, viewerId, state.rules).can
      : false,
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function drawFrom(state, pid, count) {
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      // Recycle discard pile — keep the top card
      const top = state.matchPile.pop();
      const { buildDeck: _, secureShuffle } = require('./matatuDeck');
      // Simple recycle without re-shuffle for speed; could add shuffle here
      state.drawPile = [...state.matchPile].reverse();
      state.matchPile = [top];
      if (state.drawPile.length === 0) break;
    }
    state.hands[pid].push(state.drawPile.pop());
  }
}

function advanceTurn(state, steps = 1) {
  const n = state.playerIds.length;
  state.turnIndex = (state.turnIndex + steps * state.direction + n * 100) % n;
}

function applySpecialEffect(state, card, playedBy) {
  const { rules } = state;
  const n = state.playerIds.length;

  switch (card.rank) {
    case '2':
      if (rules.twoCardEffect === 'pick2') {
        state.pendingDraws += 2;
        state.pendingSkip  = true;
        advanceTurn(state, 2);
        state.log.push(`2 played — next player picks ${state.pendingDraws} cards.`);
        state.lastEvent = { type: 'draw2', by: playedBy, pending: state.pendingDraws };
      } else {
        advanceTurn(state, 1);
      }
      break;

    case '8':
      // Suit pick — handled separately (awaitingSuitPick)
      state.awaitingSuitPick = true;
      state.lastEvent = { type: 'awaitSuit', by: playedBy };
      if (rules.eightEffect === 'suit_pick_and_extra_turn') {
        // Stay on same player — they pick suit then get another turn
        state.log.push(`8 played — pick a suit for an extra turn.`);
      } else {
        state.log.push(`8 played — pick a suit.`);
      }
      break;

    case 'J':
      if (rules.jackEffect === 'draw2_skip') {
        state.pendingDraws += 2;
        state.pendingSkip  = true;
        advanceTurn(state, 2);
        state.log.push(`J played — next player draws 2 and is skipped.`);
        state.lastEvent = { type: 'draw2', by: playedBy };
      } else {
        // extra_turn — same player goes again
        state.log.push(`J played — extra turn.`);
        state.lastEvent = { type: 'extra_turn', by: playedBy };
        // Don't advance turn
      }
      break;

    case 'A':
      state.awaitingSuitPick = true;
      state.lastEvent = { type: 'awaitSuit', by: playedBy };
      if (rules.aceEffect === 'suit_pick_skip') {
        // After suit is picked, next player is skipped — handled in chooseSuit
        state._aceSkip = true;
      }
      state.log.push(`A played — pick a suit.`);
      break;

    case 'K':
      for (const pid of state.playerIds) {
        if (pid !== playedBy) drawFrom(state, pid, 1);
      }
      advanceTurn(state, 1);
      state.log.push(`K (kampala) — all opponents pick 1.`);
      state.lastEvent = { type: 'kampala', by: playedBy };
      break;

    case 'Q':
      if (n === 2) {
        advanceTurn(state, 2); // skip in 2-player
        state.log.push(`Q played — skip (2-player).`);
      } else {
        state.direction = -state.direction;
        advanceTurn(state, 1);
        state.log.push(`Q played — direction reversed.`);
      }
      state.lastEvent = { type: 'reverse', by: playedBy };
      break;

    case 'JOKER':
      if (rules.includeJokers) {
        state.pendingDraws += (rules.jokerPenalty || 5);
        state.pendingSkip  = true;
        advanceTurn(state, 2);
        state.log.push(`JOKER played — next player picks ${rules.jokerPenalty} cards!`);
        state.lastEvent = { type: 'joker', by: playedBy };
      }
      break;

    default:
      advanceTurn(state, 1);
  }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * Called at the start of a player's turn to apply any pending penalties.
 */
function beginTurn(state, playerId) {
  if (state.winner)                       return { error: 'Game is over' };
  if (currentPlayer(state) !== playerId)  return { error: 'Not your turn' };

  let drew = 0;
  if (state.pendingDraws > 0) {
    drew = state.pendingDraws;
    drawFrom(state, playerId, drew);
    state.pendingDraws = 0;
    state.log.push(`${playerId} drew ${drew} penalty card(s).`);
  }
  if (state.pendingSkip) {
    state.pendingSkip = false;
    advanceTurn(state, 1);
    state.log.push(`${playerId} was skipped.`);
    return { state, skipped: true, drew };
  }
  return { state, drew };
}

/**
 * Play a card from a player's hand.
 */
function playCard(state, playerId, card, suitChoice) {
  if (state.winner)                       return { error: 'Game is over' };
  if (currentPlayer(state) !== playerId)  return { error: 'Not your turn' };
  if (state.awaitingSuitPick)             return { error: 'Choose a suit first' };
  if (!playerOwnsCard(state, playerId, card)) return { error: 'Card not in your hand' };
  if (!canPlayCard(state, card, state.rules))  return { error: `Cannot play that card — must match ${state.activeRank} or ${state.activeSuit}` };

  // Remove from hand
  const hand = state.hands[playerId];
  const idx  = hand.findIndex(c => sameCard(c, card));
  hand.splice(idx, 1);

  // Add to discard pile
  state.matchPile.push(card);
  if (!card.isJoker) {
    state.activeRank = card.rank;
    state.activeSuit = card.suit;
  }
  state.log.push(`${playerId} played ${cardId(card)}`);
  if (!state.moveLog) state.moveLog = [];
  state.moveLog.push({ type: 'play', playerId, card, ts: Date.now() });

  // Win check — empty hand
  if (hand.length === 0) {
    state.winner = playerId;
    state.log.push(`${playerId} shed all cards — WINNER!`);
    state.lastEvent = { type: 'win', by: playerId };
    return { state };
  }

  // Apply special card effect
  applySpecialEffect(state, card, playerId);

  // If 8 or A was played with an inline suitChoice, resolve immediately
  if (state.awaitingSuitPick && suitChoice) {
    return chooseSuit(state, playerId, suitChoice);
  }

  return { state };
}

/**
 * Choose a suit after playing an 8 or Ace.
 */
function chooseSuit(state, playerId, suit) {
  const SUITS = ['♠', '♥', '♦', '♣'];
  if (!state.awaitingSuitPick)            return { error: 'No suit pick pending' };
  if (currentPlayer(state) !== playerId)  return { error: 'Not your turn' };
  if (!SUITS.includes(suit))              return { error: 'Invalid suit' };

  state.activeSuit     = suit;
  state.awaitingSuitPick = false;
  state.log.push(`${playerId} chose ${suit}.`);

  // For Ace with skip effect
  const skipNext = state._aceSkip;
  delete state._aceSkip;

  if (state.rules.eightEffect === 'suit_pick_and_extra_turn' && topCard(state)?.rank === '8') {
    // Player gets another turn — don't advance
  } else if (skipNext) {
    advanceTurn(state, 2); // skip next player
  } else {
    advanceTurn(state, 1);
  }

  return { state };
}

/**
 * Draw a card when the player has no playable cards (or chooses to draw).
 */
function drawCard(state, playerId) {
  if (state.winner)                       return { error: 'Game is over' };
  if (currentPlayer(state) !== playerId)  return { error: 'Not your turn' };
  if (state.awaitingSuitPick)             return { error: 'Choose a suit first' };

  drawFrom(state, playerId, 1);
  state.log.push(`${playerId} drew a card.`);
  if (!state.moveLog) state.moveLog = [];
  state.moveLog.push({ type: 'draw', playerId, ts: Date.now() });

  // If the drawn card is playable, player may still play this turn
  const drawn = state.hands[playerId][state.hands[playerId].length - 1];
  if (canPlayCard(state, drawn, state.rules)) {
    state.lastEvent = { type: 'drewPlayable', by: playerId };
    return { state, drewPlayable: true };
  }

  advanceTurn(state, 1);
  return { state };
}

/**
 * Attempt a cut using the 7 of Spades (or configured cutter card).
 */
function attemptCut(state, playerId) {
  if (state.winner)                       return { error: 'Game is over' };
  if (currentPlayer(state) !== playerId)  return { error: 'Not your turn' };

  const cutCheck = canCut(state, playerId, state.rules);
  if (!cutCheck.can)  return { error: cutCheck.reason };

  const { resolveCut } = require('./matatuScoring');
  const result = resolveCut(state, playerId, state.rules);
  if (!result) return { error: 'Cut resolution failed' };

  state.winner       = result.winnerId;
  state.cutResult    = result;
  state.cutAttempted = true;
  state.log.push(result.reason);
  state.lastEvent = { type: 'cut', by: playerId, result };

  return { state, cutResult: result };
}

// ---------------------------------------------------------------------------
// ELO (re-exported from scoring)
// ---------------------------------------------------------------------------
const { updateElo } = require('./matatuScoring');

module.exports = {
  newGame, playCard, chooseSuit, drawCard, beginTurn, attemptCut,
  canPlayCard, playableCards, viewFor, currentPlayer, topCard,
  updateElo,
};
