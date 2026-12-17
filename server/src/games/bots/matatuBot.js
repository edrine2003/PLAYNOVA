/**
 * matatuBot.js — AI opponent (matatu.pro rules)
 *
 * difficulty: easy | medium | hard
 */
const engine  = require('../matatu/engine')
const manager = require('../matatu/manager')
const { scheduleBotAction, thinkTime } = require('./botManager')
const { handPoints } = require('../matatu/matatuValidation')

// Score a card — higher = play it sooner
function scoreCard(card, state, botId, oppHandSize) {
  const r = card.rank
  if (r === '2') return oppHandSize <= 4 ? 85 : 55   // attack when opp is low
  if (r === '8') return 65                             // skip — always useful
  if (r === 'J') return 60
  if (r === 'A') return 50                             // suit control
  if (r === '7') return state.canCut ? 100 : 5        // only use 7 to cut
  if (r === state.activeRank) return 40               // chain plays
  return 20
}

function pickCard(hand, state, botId, difficulty) {
  const playable = engine.playableCards(state, botId)
  if (!playable.length) return null

  if (difficulty === 'easy') {
    return playable[Math.floor(Math.random() * playable.length)]
  }

  const opp        = state.playerIds.find(p => p !== botId)
  const oppHandSize = (state.hands[opp] || []).length

  // Hard: don't play 2 if opponent can stack back
  let candidates = playable
  if (difficulty === 'hard') {
    const oppCanStack = (state.hands[opp] || []).some(c => c.rank === '2')
    candidates = playable.filter(c => !(c.rank === '2' && oppCanStack))
    if (!candidates.length) candidates = playable
  }

  // Always avoid playing 7 unless cutting
  candidates = candidates.filter(c => c.rank !== '7' || state.canCut)
  if (!candidates.length) candidates = playable.filter(c => c.rank !== '7')
  if (!candidates.length) candidates = playable

  const scored = candidates
    .map(c => ({ card: c, score: scoreCard(c, state, botId, oppHandSize) }))
    .sort((a, b) => b.score - a.score)

  if (difficulty === 'medium' && scored.length > 1 && Math.random() < 0.2) {
    return scored[1].card
  }
  return scored[0].card
}

function bestSuit(hand) {
  const suits = ['\u2660', '\u2665', '\u2666', '\u2663']
  const counts = {}
  for (const c of hand) if (suits.includes(c.suit)) counts[c.suit] = (counts[c.suit] || 0) + 1
  return suits.sort((a, b) => (counts[b] || 0) - (counts[a] || 0))[0] || '\u2660'
}

function startMatatuBot(session, botId, difficulty) {
  const roomId = session.roomId

  async function botTurn() {
    const sess = manager.sessions.get(roomId)
    if (!sess) return null

    const state = sess.state
    if (state.winner) return null
    if (engine.currentPlayer(state) !== botId) return thinkTime(difficulty)

    // Handle suit pick after Ace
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

    // Begin turn (apply pending penalties)
    const beginResult = engine.beginTurn(state, botId)
    if (beginResult.error) return thinkTime(difficulty)

    // Was skipped?
    if (engine.currentPlayer(state) !== botId) {
      await saveState(sess)
      manager.broadcastState(sess)
      return thinkTime(difficulty)
    }

    const hand = state.hands[botId] || []

    // Check if we should cut
    if (state.canCut && difficulty !== 'easy') {
      const opp      = state.playerIds.find(p => p !== botId)
      const myTotal  = handPoints(hand, state.rules.cardValues)
      const oppTotal = handPoints(state.hands[opp] || [], state.rules.cardValues)
      if (myTotal < oppTotal) {
        const result = engine.attemptCut(state, botId)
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

    // Pick and play a card
    const card = pickCard(hand, state, botId, difficulty)
    let result

    if (card) {
      const suitChoice = card.rank === 'A' ? bestSuit(hand) : undefined
      result = engine.playCard(state, botId, card, suitChoice)
    } else {
      result = engine.drawCard(state, botId)
    }

    if (result?.error) engine.drawCard(state, botId)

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
  if (session.inMemoryOnly) return
  const prisma = require('../../db')
  await prisma.match.update({
    where: { id: session.matchId },
    data:  { gameState: JSON.stringify(session.state) },
  })
}

module.exports = { startMatatuBot }
