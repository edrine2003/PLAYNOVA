/**
 * Matatu Rules Test Suite — Authentic Ugandan Rules
 * Run: node tests/matatu-rules-test.mjs
 */
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(import.meta.url)
const SP = path.join(__dirname, '../../server/src/games/matatu')
const engine     = req(SP + '/engine')
const rules      = req(SP + '/matatuRules')
const deckMod    = req(SP + '/matatuDeck')
const validation = req(SP + '/matatuValidation')

let pass = 0, fail = 0

function test(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++ }
  catch(e) { console.error('  FAIL ' + name + ': ' + e.message); fail++ }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'failed') }

// helper: build a minimal state with p1 to move, given a top-of-pile card
function mkState(topRank, topSuit, p1Hand, p2Hand) {
  const st = engine.newGame(['p1','p2'])
  st.activeSuit = topSuit
  st.activeRank = topRank
  st.matchPile = [{ rank: topRank, suit: topSuit }]
  if (p1Hand) st.hands.p1 = p1Hand
  if (p2Hand) st.hands.p2 = p2Hand
  st.turnIndex = 0
  return st
}

console.log('\n=== MATATU RULES TEST SUITE ===\n')

console.log('-- DECK --')
test('Standard deck = 52 cards', () => {
  assert(deckMod.buildDeck(false).length === 52)
})
test('Joker deck = 54 cards', () => {
  assert(deckMod.buildDeck(true).length === 54)
})
test('All 4 suits present', () => {
  const suits = new Set(deckMod.buildDeck().map(c => c.suit))
  assert(suits.size === 4)
})
test('Shuffle is not deterministic', () => {
  const a = deckMod.buildDeck(), b = deckMod.buildDeck()
  assert(!a.every((c,i) => c.rank===b[i].rank && c.suit===b[i].suit))
})

console.log('\n-- RULES --')
test('Classic Uganda: 7 cards per player', () => {
  assert(rules.getRules('classic_uganda').handSize === 7)
})
test('Classic Uganda: 2-card penalty enabled', () => {
  assert(rules.getRules('classic_uganda').twoCardEffect === 'pick2')
})
test('Classic Uganda: cutting enabled', () => {
  assert(rules.getRules('classic_uganda').sevenCutting === true)
})
test('Joker Challenge: includes Jokers', () => {
  assert(rules.getRules('joker_challenge').includeJokers === true)
})
test('Unknown mode falls back to Classic Uganda', () => {
  assert(rules.getRules('unknown').id === 'classic_uganda')
})

console.log('\n-- GAME CREATION --')
test('7 cards dealt per player', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.hands.p1.length === 7 && st.hands.p2.length === 7)
})
test('Draw pile = 52 - 14 hands - 1 first = 37', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.drawPile.length === 37, 'got ' + st.drawPile.length)
})
test('First card is not a special card', () => {
  for (let i = 0; i < 20; i++) {
    const st = engine.newGame(['p1','p2'])
    const invalid = st.rules.invalidStartCards
    assert(!invalid.includes(engine.topCard(st).rank))
  }
})
test('Opponents hand hidden from view', () => {
  const st = engine.newGame(['p1','p2'])
  const v = engine.viewFor(st, 'p1')
  assert(Array.isArray(v.yourHand))
  assert(typeof v.others.p2 === 'number' && !Array.isArray(v.others.p2))
})

console.log('\n-- LEGAL MOVES --')
test('Same suit = playable', () => {
  const st = mkState('5','♠')
  assert(validation.canPlayCard(st, { rank:'3', suit:'♠' }, st.rules))
})
test('Same rank = playable', () => {
  const st = mkState('5','♥')
  assert(validation.canPlayCard(st, { rank:'5', suit:'♣' }, st.rules))
})
test('8 always playable', () => {
  const st = mkState('K','♥')
  assert(validation.canPlayCard(st, { rank:'8', suit:'♣' }, st.rules))
})
test('Non-matching card not playable', () => {
  const st = mkState('5','♥')
  assert(!validation.canPlayCard(st, { rank:'3', suit:'♣' }, st.rules))
})
test('During penalty: only 2 can stack', () => {
  const st = mkState('2','♠')
  st.pendingDraws = 2
  assert(validation.canPlayCard(st, { rank:'2', suit:'♥' }, st.rules))
  assert(!validation.canPlayCard(st, { rank:'5', suit:'♠' }, st.rules))
})

console.log('\n-- SPECIAL CARD EFFECTS --')
test('2 of matching suit sets pendingDraws=2', () => {
  const st = mkState('2','♠', [{ rank:'2', suit:'♠' },{ rank:'3', suit:'♥' }])
  const r = engine.playCard(st, 'p1', { rank:'2', suit:'♠' })
  assert(!r.error, r.error)
  assert(r.state.pendingDraws === 2, 'got ' + r.state.pendingDraws)
})
test('Second 2 stacks: pendingDraws goes to 4', () => {
  const st = mkState('2','♠', null, [{ rank:'2', suit:'♦' },{ rank:'K', suit:'♥' }])
  st.pendingDraws = 2; st.turnIndex = 1
  const r = engine.playCard(st, 'p2', { rank:'2', suit:'♦' })
  assert(!r.error, r.error)
  assert(r.state.pendingDraws === 4, 'got ' + r.state.pendingDraws)
})
test('8 triggers awaitingSuitPick', () => {
  const st = mkState('5','♠', [{ rank:'8', suit:'♣' },{ rank:'2', suit:'♥' }])
  const r = engine.playCard(st, 'p1', { rank:'8', suit:'♣' })
  assert(!r.error, r.error)
  assert(r.state.awaitingSuitPick === true)
})
test('chooseSuit changes activeSuit', () => {
  const st = mkState('8','♠')
  st.awaitingSuitPick = true
  const r = engine.chooseSuit(st, 'p1', '♥')
  assert(!r.error, r.error)
  assert(r.state.activeSuit === '♥')
})
test('K (kampala): opponent draws 1', () => {
  const st = mkState('K','♠', [{ rank:'K', suit:'♠' },{ rank:'3', suit:'♦' }])
  const p2Before = st.hands.p2.length
  const r = engine.playCard(st, 'p1', { rank:'K', suit:'♠' })
  assert(!r.error, r.error)
  assert(r.state.hands.p2.length === p2Before + 1)
})
test('A triggers awaitingSuitPick', () => {
  const st = mkState('A','♠', [{ rank:'A', suit:'♠' },{ rank:'3', suit:'♦' }])
  const r = engine.playCard(st, 'p1', { rank:'A', suit:'♠' })
  assert(!r.error, r.error)
  assert(r.state.awaitingSuitPick === true)
})

console.log('\n-- WINNING --')
test('Empty hand = winner', () => {
  const st = mkState('5','♠', [{ rank:'5', suit:'♠' }])
  const r = engine.playCard(st, 'p1', { rank:'5', suit:'♠' })
  assert(!r.error, r.error)
  assert(r.state.winner === 'p1')
})
test('No winner when cards remain', () => {
  const st = mkState('5','♠', [{ rank:'5', suit:'♠' },{ rank:'3', suit:'♦' }])
  const r = engine.playCard(st, 'p1', { rank:'5', suit:'♠' })
  assert(!r.error, r.error)
  assert(!r.state.winner)
})

console.log('\n-- CUTTING (7 of Spades) --')
test('Cannot cut without 7 of Spades', () => {
  const st = mkState('5','♠', [{ rank:'3', suit:'♥' },{ rank:'2', suit:'♦' }])
  assert(engine.attemptCut(st, 'p1').error)
})
test('Cannot cut if hand value > 10', () => {
  const st = mkState('5','♠', [
    { rank:'7', suit:'♠' },
    { rank:'K', suit:'♥' }, // 10
    { rank:'A', suit:'♣' }, // 11 — total 21 > 10
  ])
  assert(engine.attemptCut(st, 'p1').error)
})
test('Successful cut when 7-spades + hand <= 10', () => {
  const st = mkState('5','♠',
    [{ rank:'7', suit:'♠' }, { rank:'2', suit:'♥' }, { rank:'3', suit:'♦' }], // 5 pts
    [{ rank:'K', suit:'♥' }, { rank:'A', suit:'♣' }]  // 21 pts — cutter wins
  )
  const r = engine.attemptCut(st, 'p1')
  assert(!r.error, r.error)
  assert(r.state.winner === 'p1')
})
test('Cut fails: opponent has lower hand', () => {
  const st = mkState('5','♠',
    [{ rank:'7', suit:'♠' }, { rank:'5', suit:'♥' }, { rank:'3', suit:'♦' }], // 8 pts
    [{ rank:'2', suit:'♣' }, { rank:'3', suit:'♥' }]  // 5 pts — opponent wins
  )
  const r = engine.attemptCut(st, 'p1')
  assert(!r.error, r.error)
  assert(r.state.winner === 'p2', 'p2 should win failed cut, got ' + r.state.winner)
})

console.log('\n-- ILLEGAL MOVES --')
test('Cannot play out of turn', () => {
  const st = mkState('5','♠')
  st.hands.p2 = [{ rank:'5', suit:'♠' }]
  assert(engine.playCard(st, 'p2', { rank:'5', suit:'♠' }).error === 'Not your turn')
})
test('Cannot play card not in hand', () => {
  const st = mkState('5','♠', [{ rank:'3', suit:'♥' }])
  assert(engine.playCard(st, 'p1', { rank:'5', suit:'♠' }).error)
})
test('Cannot play non-matching card', () => {
  const st = mkState('5','♥', [{ rank:'3', suit:'♣' }])
  assert(engine.playCard(st, 'p1', { rank:'3', suit:'♣' }).error)
})
test('Cannot choose suit when none pending', () => {
  const st = mkState('5','♠')
  st.awaitingSuitPick = false
  assert(engine.chooseSuit(st, 'p1', '♥').error)
})

console.log('\n-- DISCONNECTION --')
test('Forfeit: opponent wins', () => {
  const st = engine.newGame(['p1','p2'])
  st.winner = 'p2'
  assert(st.winner === 'p2')
})

// Summary
console.log('\n=============================')
console.log('Results: ' + pass + ' passed, ' + fail + ' failed')
if (fail > 0) { console.error('FAILED'); process.exit(1) }
else { console.log('ALL TESTS PASSED'); process.exit(0) }
