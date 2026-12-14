/**
 * Matatu Bot — drives an AI opponent in a Matatu game.
 *
 * Difficulty levels:
 *   easy   — plays a random valid card
 *   medium — prefers attack cards, avoids feeding penalties, picks best suit
 *   hard   — full strategic play: shed fast, punish low-hand opponents, cut wisely
 */
const engine = require('../matatu/engine')
const manager = require('../matatu/manager')
const { scheduleBotAction, stopBot, thinkTime } = require('./botManager')

const PENALTY_RANKS = new Set(['2', '3'])
const SKIP_RANKS    = new Set(['8', 'J'])
const ATTACK_RANKS  = new Set(['2', '3', '8', 'J', 'A'])

// ── Card scoring (higher = play sooner) ──────────────────────────────────────
function cardScore(card, state, botId, oppHandSize) {
  const r = card.rank
  // Penalty cards — great when opponent has few cards
  if (r === '3') return oppHandSize <= 4 ? 90 : 60
  if (r === '2') return oppHandSize <= 5 ? 80 : 55
  // Skip — great when opponent has few cards
  if (r === 'J') return oppHandSize <= 3 ? 85 : 50
  if (r === '8') return 70   // suit control, always useful
  // Ace — saves us from pending penalty OR lets us pick best suit
  if (r === 'A') {
    if (state.pendingDraws > 0 && card.suit === '\u2660') return 95  // A♠ cancels penalty
    return 65
  }
  // 7 — only worth playing if we can win (canCut)
  if (r === '7') return state.canCut ? 100 : 10
  // Normal cards — prefer ones matching the active rank (chain plays)
  if (r === state.activeRank) return 40
  return 20
}

// ── Pick the best card from playable list ────────────────────────────────────
function pickCard(hand, state, botId, difficulty) {
  const playable = engine.playableCards(state, botId)
  if (!playable.length) return null

  if (difficulty === 'easy') {
    return playable[Math.floor(Math.random() * playable.length)]
  }

  // Don't play penalty cards if the penalty would come back to us
  // (only 2 players — playing 2/3 when opponent has a 2/3 is risky)
  const opponent  = state.playerIds.find(p => p !== botId)
  const oppHand   = state.hands[opponent] || []
  const oppHandSize = oppHand.length

  let candidates = playable

  if (difficulty === 'medium') {
    // Filter out 7 unless canCut
    candidates = playable.filter(c => c.rank !== '7' || state.canCut)
  }

  if (difficulty === 'hard') {
    // Don't play 2 or 3 if opponent can stack back (has 2 or 3 in hand)
    const oppCanStack = oppHand.some(c => PENALTY_RANKS.has(c.rank))
    candidates = playable.filter(c => {
      if (PENALTY_RANKS.has(c.rank) && oppCanStack) return false
      if (c.rank === '7' && !state.canCut) return false
      return true
    })
    // If filtering removed all options, fall back to full playable list
    if (!candidates.length) candidates = playable
  }

  // Score and pick best
  const scored = candidates.map(c => ({ card: c, score: cardScore(c, state, botId, oppHandSize) }))
  scored.sort((a, b) => b.score - a.score)

  // Add slight randomness on medium to feel less robotic
  if (difficulty === 'medium' && scored.length > 1 && Math.random() < 0.25) {
    return scored[1].card
  }

  return scored[0].card
}

// ── Pick the best suit when playing 8 or Ace ────────────────────────────────
function bestSuit(hand) {
  const counts = {}
  const suits = ['\u2660', '\u2665', '\u2666', '\u2663']
  for (const c of hand) {
    if (suits.includes(c.suit)) counts[c.suit] = (counts[c.suit] || 0) + 1
  }
  // Prefer suits we have most of
  return suits.sort((a, b) => (counts[b] || 0) - (counts[a] || 0))[0] || '\u2660'
}

// ── Main bot session loop ────────────────────────────────────────────────────
function startMatatuBot(session, botId, difficulty) {
  const roomId = session.roomId

  async function botTurn() {
    const sess = manager.sessions.get(roomId)
    if (!sess) return null  // game ended / room gone

    const state = sess.state
    if (state.winner) return null
    if (engine.currentPlayer(state) !== botId) return thinkTime(difficulty)

    // ── Handle suit pick (after playing 8 or Ace) ──
    if (state.awaitingSuitPick) {
      const hand = state.hands[botId] || []
      const suit = bestSuit(hand)
      const result = engine.chooseSuit(state, botId, suit)
      if (!result.error) {
        await saveState(sess)
        manager.broadcastState(sess)
      }
      return thinkTime(difficulty)
    }

    // ── Begin turn (applies pending penalties) ──
    const beginResult = engine.beginTurn(state, botId)
    if (beginResult.error) return thinkTime(difficulty)

    // Were we skipped by a pending effect?
    if (engine.currentPlayer(state) !== botId) {
      await saveState(sess)
      manager.broadcastState(sess)
      return thinkTime(difficulty)
    }

    // ── Decide: cut, play card, or draw ──
    const hand = state.hands[botId] || []

    // Check cut opportunity (only on hard/medium when it makes sense)
    if (state.canCut && difficulty !== 'easy') {
      const myTotal = hand.reduce((s, c) => s + (parseInt(c.rank) || 10), 0)
      const opponent = state.playerIds.find(p => p !== botId)
      const oppTotal = (state.hands[opponent] || []).reduce((s, c) => s + (parseInt(c.rank) || 10), 0)
      // Cut only if we'd win
      if (myTotal <= oppTotal) {
        const result = engine.cutRound(state, botId)
        if (!result.error) {
          await saveState(sess)
          if (state.winner) {
            manager.broadcastState(sess)
            await manager.finishGame(sess, state.winner, 'win')
            return null
          }
          manager.broadcastState(sess)
          return null
        }
      }
    }

    // Pick a card to play
    const card = pickCard(hand, state, botId, difficulty)
    let result

    if (card) {
      const suitChoice = (card.rank === '8' || card.rank === 'A') ? bestSuit(hand) : undefined
      result = engine.playCard(state, botId, card, suitChoice)
    } else {
      result = engine.drawCard(state, botId)
    }

    if (result?.error) {
      // Fallback: just draw
      engine.drawCard(state, botId)
    }

    await saveState(sess)

    if (state.winner) {
      manager.broadcastState(sess)
      await manager.finishGame(sess, state.winner, 'win')
      return null
    }

    manager.broadcastState(sess)
    return thinkTime(difficulty)
  }

  scheduleBotAction(roomId, botId, botTurn, thinkTime(difficulty))
}

async function saveState(session) {
  if (session.inMemoryOnly) return  // guest bot session — no DB
  const prisma = require('../../db')
  await prisma.match.update({
    where: { id: session.matchId },
    data:  { gameState: JSON.stringify(session.state) },
  })
}

module.exports = { startMatatuBot }
