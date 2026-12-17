/**
 * engine.js — Matatu game engine (matatu.pro rules)
 *
 * Rules summary:
 *   52 cards, no jokers. 7 cards per player.
 *   Match by suit or rank.
 *   2  → Pick 2 (stackable)
 *   8  → Skip opponent (play again)
 *   J  → Skip opponent (play again)
 *   A  → Change suit (plays on anything)
 *   7  → Chopper — ends round; lowest hand total wins
 *   All other cards → normal
 *
 * Server-authoritative: all logic runs here, clients receive only their view.
 */

const { buildDeck, cardId, sameCard } = require('./matatuDeck')
const { getRules }                     = require('./matatuRules')
const { canPlayCard, canCut, playerOwnsCard } = require('./matatuValidation')

// ---------------------------------------------------------------------------
// Game creation
// ---------------------------------------------------------------------------
function newGame(playerIds, options = {}) {
  const ruleMode = options.ruleMode || 'classic'
  const rules    = getRules(ruleMode)
  const deck     = buildDeck(false) // no jokers

  const hands = {}
  for (const pid of playerIds) {
    hands[pid] = deck.splice(0, rules.handSize)
  }

  // First discard — avoid specials
  const startIdx = deck.findIndex(c => !rules.invalidStartCards.includes(c.rank))
  const first    = deck.splice(startIdx === -1 ? 0 : startIdx, 1)[0]

  return {
    playerIds:        [...playerIds],
    hands,
    drawPile:         deck,
    matchPile:        [first],
    activeSuit:       first.suit,
    activeRank:       first.rank,
    turnIndex:        0,
    direction:        1,
    pendingDraws:     0,
    pendingSkip:      false,
    awaitingSuitPick: false,
    winner:           null,
    cutResult:        null,
    rules,
    ruleMode,
    lastEvent:        null,
    log:              [`Game started. First card: ${cardId(first)}`],
    moveLog:          [{ type: 'start', card: first, ts: Date.now() }],
  }
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
function currentPlayer(state) {
  return state.playerIds[state.turnIndex]
}

function topCard(state) {
  return state.matchPile[state.matchPile.length - 1]
}

function playableCards(state, playerId) {
  return (state.hands[playerId] || []).filter(c => canPlayCard(state, c, state.rules))
}

function viewFor(state, viewerId) {
  const others = {}
  for (const pid of state.playerIds) {
    if (pid !== viewerId) others[pid] = state.hands[pid]?.length || 0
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
    canCut:           viewerId === currentPlayer(state)
                        ? canCut(state, viewerId, state.rules).can
                        : false,
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------
function drawFrom(state, pid, count) {
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      // Recycle discard pile
      const top = state.matchPile.pop()
      state.drawPile = [...state.matchPile].reverse()
      state.matchPile = [top]
      if (state.drawPile.length === 0) break
    }
    state.hands[pid].push(state.drawPile.pop())
  }
}

function advanceTurn(state, steps = 1) {
  const n = state.playerIds.length
  state.turnIndex = ((state.turnIndex + steps * state.direction) % n + n) % n
}

function applySpecialEffect(state, card, playedBy) {
  switch (card.rank) {
    case '2':
      state.pendingDraws += 2
      state.pendingSkip   = true
      advanceTurn(state, 2)
      state.log.push(`2 played — next player picks ${state.pendingDraws}.`)
      state.lastEvent = { type: 'pick2', by: playedBy, pending: state.pendingDraws }
      break

    case '8':
    case 'J':
      advanceTurn(state, 2)
      state.log.push(`${card.rank} played — opponent skipped.`)
      state.lastEvent = { type: 'skip', by: playedBy }
      break

    case 'A':
      state.awaitingSuitPick = true
      state.log.push(`Ace played — pick a suit.`)
      state.lastEvent = { type: 'awaitSuit', by: playedBy }
      break

    default:
      // Normal card
      advanceTurn(state, 1)
  }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * beginTurn — apply any pending penalties at the start of a player's turn.
 */
function beginTurn(state, playerId) {
  if (state.winner)                      return { error: 'Game is over' }
  if (currentPlayer(state) !== playerId) return { error: 'Not your turn' }

  let drew = 0
  if (state.pendingDraws > 0) {
    drew = state.pendingDraws
    drawFrom(state, playerId, drew)
    state.pendingDraws = 0
    state.log.push(`${playerId} drew ${drew} penalty card(s).`)
  }
  if (state.pendingSkip) {
    state.pendingSkip = false
    advanceTurn(state, 1)
    state.log.push(`${playerId}'s turn was skipped.`)
    return { state, skipped: true, drew }
  }
  return { state, drew }
}

/**
 * playCard — play a card from the player's hand.
 */
function playCard(state, playerId, card, suitChoice) {
  if (state.winner)                            return { error: 'Game is over' }
  if (currentPlayer(state) !== playerId)       return { error: 'Not your turn' }
  if (state.awaitingSuitPick)                  return { error: 'Choose a suit first' }
  if (!playerOwnsCard(state, playerId, card))  return { error: 'Card not in your hand' }
  if (!canPlayCard(state, card, state.rules))  return { error: `Cannot play that card` }

  // Remove from hand
  const hand = state.hands[playerId]
  const idx  = hand.findIndex(c => sameCard(c, card))
  hand.splice(idx, 1)

  // Add to discard
  state.matchPile.push(card)
  state.activeRank = card.rank
  state.activeSuit = card.suit

  state.log.push(`${playerId} played ${cardId(card)}`)
  if (!state.moveLog) state.moveLog = []
  state.moveLog.push({ type: 'play', playerId, card, ts: Date.now() })

  // Win by empty hand
  if (hand.length === 0) {
    state.winner    = playerId
    state.lastEvent = { type: 'win', by: playerId }
    state.log.push(`${playerId} wins by emptying hand!`)
    return { state }
  }

  applySpecialEffect(state, card, playerId)

  // Inline suit choice for Ace
  if (state.awaitingSuitPick && suitChoice) {
    return chooseSuit(state, playerId, suitChoice)
  }

  return { state }
}

/**
 * chooseSuit — called after playing an Ace.
 */
function chooseSuit(state, playerId, suit) {
  const VALID = ['\u2660', '\u2665', '\u2666', '\u2663']
  if (!state.awaitingSuitPick)           return { error: 'No suit pick pending' }
  if (currentPlayer(state) !== playerId) return { error: 'Not your turn' }
  if (!VALID.includes(suit))             return { error: 'Invalid suit' }

  state.activeSuit       = suit
  state.awaitingSuitPick = false
  state.log.push(`${playerId} called ${suit}.`)
  advanceTurn(state, 1)
  return { state }
}

/**
 * drawCard — draw one card when no legal play is available.
 */
function drawCard(state, playerId) {
  if (state.winner)                      return { error: 'Game is over' }
  if (currentPlayer(state) !== playerId) return { error: 'Not your turn' }
  if (state.awaitingSuitPick)            return { error: 'Choose a suit first' }

  drawFrom(state, playerId, 1)
  state.log.push(`${playerId} drew a card.`)
  if (!state.moveLog) state.moveLog = []
  state.moveLog.push({ type: 'draw', playerId, ts: Date.now() })

  const drawn = state.hands[playerId][state.hands[playerId].length - 1]
  if (canPlayCard(state, drawn, state.rules)) {
    state.lastEvent = { type: 'drewPlayable', by: playerId }
    return { state, drewPlayable: true }
  }

  advanceTurn(state, 1)
  return { state }
}

/**
 * attemptCut — play the chopper (7) to end the round.
 */
function attemptCut(state, playerId) {
  if (state.winner)                      return { error: 'Game is over' }
  if (currentPlayer(state) !== playerId) return { error: 'Not your turn' }

  const check = canCut(state, playerId, state.rules)
  if (!check.can) return { error: check.reason }

  // Remove the 7 from hand and play it
  const hand     = state.hands[playerId]
  const sevenIdx = hand.findIndex(c => c.rank === '7')
  const seven    = hand.splice(sevenIdx, 1)[0]
  state.matchPile.push(seven)
  state.log.push(`${playerId} played the CHOPPER (${cardId(seven)})!`)

  const { resolveCut } = require('./matatuScoring')
  const result = resolveCut(state, playerId, state.rules)
  if (!result) return { error: 'Cut resolution failed' }

  state.winner    = result.winnerId
  state.cutResult = result
  state.lastEvent = { type: 'cut', by: playerId, result }
  state.log.push(result.reason)

  return { state, cutResult: result }
}

// ---------------------------------------------------------------------------
const { updateElo } = require('./matatuScoring')

module.exports = {
  newGame, playCard, chooseSuit, drawCard, beginTurn, attemptCut,
  canPlayCard, playableCards, viewFor, currentPlayer, topCard, updateElo,
}
