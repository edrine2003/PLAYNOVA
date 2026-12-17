/**
 * matatuScoring.js — chopper (cut) resolution and ELO
 *
 * Cut winner = player with LOWEST hand total.
 * Tie rule: cutter LOSES (must be strictly lower to win).
 */
const { handPoints } = require('./matatuValidation')

function resolveCut(state, cutterId, rules) {
  const scores = {}
  for (const pid of state.playerIds) {
    // 7 already removed from cutter's hand before this is called
    scores[pid] = handPoints(state.hands[pid] || [], rules.cardValues)
  }

  const cutterScore = scores[cutterId]
  const opponents   = state.playerIds.filter(p => p !== cutterId)

  // Cutter wins ONLY if strictly lower than all opponents
  const cutterWins = opponents.every(pid => cutterScore < scores[pid])

  if (cutterWins) {
    return {
      winnerId: cutterId,
      scores,
      reason: `${cutterId} chopped and wins with ${cutterScore} pts!`,
    }
  }

  // Opponent with lowest score wins
  const winner = opponents.reduce((best, pid) =>
    scores[pid] <= scores[best] ? pid : best,
    opponents[0]
  )

  return {
    winnerId:  winner,
    scores,
    reason:    `Chop failed! ${cutterId} had ${cutterScore} pts — ${winner} wins with ${scores[winner]} pts.`,
    cutFailed: true,
  }
}

function updateElo(players, winnerId) {
  const K = 32
  const out = {}
  for (const p of players) {
    let delta = 0, count = 0
    for (const o of players) {
      if (o.id === p.id) continue
      const exp    = 1 / (1 + Math.pow(10, (o.rating - p.rating) / 400))
      const actual = p.id === winnerId ? 1 : 0
      delta += K * (actual - exp)
      count++
    }
    out[p.id] = Math.round(p.rating + (count ? delta / count : 0))
  }
  return out
}

module.exports = { resolveCut, updateElo }
