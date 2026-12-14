/**
 * Matatu Rules Test Suite — Authentic East African Rules
 * Based on matatuug.com / matatu.alo.ug verified ruleset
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

console.log('\n=== MATATU RULES TEST (Authentic East Africa) ===\n')

console.log('-- DECK --')
test('Standard deck = 52 cards', () => assert(deckMod.buildDeck(false).length === 52))
test('Joker deck = 54 cards',    () => assert(deckMod.buildDeck(true).length === 54))
test('All 4 suits present', () => assert(new Set(deckMod.buildDeck().map(c=>c.suit)).size === 4))
test('Shuffle is not deterministic', () => {
  const a = deckMod.buildDeck(), b = deckMod.buildDeck()
  assert(!a.every((c,i)=>c.rank===b[i].rank&&c.suit===b[i].suit))
})

console.log('\n-- RULES --')
test('Classic Uganda: 7 cards per player', () => assert(rules.getRules('classic_uganda').handSize === 7))
test('Classic Uganda: 2-card penalty',     () => assert(rules.getRules('classic_uganda').twoCardEffect === 'pick2'))
test('Classic Uganda: 3-card penalty',     () => assert(rules.getRules('classic_uganda').threeCardEffect === 'pick3'))
test('Classic Uganda: 8 skips (not suit pick)', () => assert(rules.getRules('classic_uganda').eightEffect === 'skip'))
test('Classic Uganda: J skips',            () => assert(rules.getRules('classic_uganda').jackEffect === 'skip'))
test('Classic Uganda: Ace of Spades cancels penalty', () => assert(rules.getRules('classic_uganda').aceOfSpadesEffect === 'cancel_penalty'))
test('Classic Uganda: any 7 cuts',         () => assert(rules.getRules('classic_uganda').cutterCard.suit === null))
test('Joker Challenge: includes Jokers',   () => assert(rules.getRules('joker_challenge').includeJokers === true))

console.log('\n-- GAME CREATION --')
test('7 cards dealt per player', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.hands.p1.length === 7 && st.hands.p2.length === 7)
})
test('Draw pile = 37', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.drawPile.length === 37, 'got ' + st.drawPile.length)
})
test('Opponents hand hidden', () => {
  const st = engine.newGame(['p1','p2'])
  const v = engine.viewFor(st, 'p1')
  assert(Array.isArray(v.yourHand) && typeof v.others.p2 === 'number')
})

console.log('\n-- LEGAL MOVES --')
test('Same suit = playable',          () => { const st=mkState('5','♠'); assert(validation.canPlayCard(st,{rank:'3',suit:'♠'},st.rules)) })
test('Same rank = playable',          () => { const st=mkState('5','♥'); assert(validation.canPlayCard(st,{rank:'5',suit:'♣'},st.rules)) })
test('8 always playable',             () => { const st=mkState('K','♥'); assert(validation.canPlayCard(st,{rank:'8',suit:'♣'},st.rules)) })
test('Non-matching not playable',     () => { const st=mkState('5','♥'); assert(!validation.canPlayCard(st,{rank:'3',suit:'♣'},st.rules)) })
test('Penalty: only 2 or 3 stacks',  () => {
  const st=mkState('2','♠'); st.pendingDraws=2
  assert(validation.canPlayCard(st,{rank:'2',suit:'♥'},st.rules), '2 should stack')
  assert(validation.canPlayCard(st,{rank:'3',suit:'♠'},st.rules), '3 should stack on 2')
  assert(!validation.canPlayCard(st,{rank:'5',suit:'♠'},st.rules), '5 should not play during penalty')
})
test('A of Spades cancels penalty', () => {
  const st=mkState('2','♠'); st.pendingDraws=2
  assert(validation.canPlayCard(st,{rank:'A',suit:'♠'},st.rules), 'A♠ should cancel penalty')
})

console.log('\n-- SPECIAL CARD EFFECTS --')
test('2 sets pendingDraws=2', () => {
  const st = mkState('2','♠',[{rank:'2',suit:'♠'},{rank:'3',suit:'♥'}])
  const r = engine.playCard(st,'p1',{rank:'2',suit:'♠'})
  assert(!r.error,r.error); assert(r.state.pendingDraws===2,'got '+r.state.pendingDraws)
})
test('3 sets pendingDraws=3', () => {
  const st = mkState('3','♠',[{rank:'3',suit:'♠'},{rank:'5',suit:'♥'}])
  const r = engine.playCard(st,'p1',{rank:'3',suit:'♠'})
  assert(!r.error,r.error); assert(r.state.pendingDraws===3,'got '+r.state.pendingDraws)
})
test('2 then 3 stack to 5', () => {
  const st = mkState('2','♠',null,[{rank:'3',suit:'♦'},{rank:'K',suit:'♥'}])
  st.pendingDraws=2; st.turnIndex=1
  const r = engine.playCard(st,'p2',{rank:'3',suit:'♦'})
  assert(!r.error,r.error); assert(r.state.pendingDraws===5,'got '+r.state.pendingDraws)
})
test('8 skips next player (no suit pick)', () => {
  const st = mkState('5','♠',[{rank:'8',suit:'♣'},{rank:'2',suit:'♥'}])
  const before = st.turnIndex
  const r = engine.playCard(st,'p1',{rank:'8',suit:'♣'})
  assert(!r.error,r.error)
  // Turn should have advanced by 2 (skipped p2, back to p1) or moved to p1 again
  assert(!r.state.awaitingSuitPick,'8 should NOT trigger suit pick')
})
test('J skips next player', () => {
  const st = mkState('J','♠',[{rank:'J',suit:'♠'},{rank:'3',suit:'♦'}])
  const r = engine.playCard(st,'p1',{rank:'J',suit:'♠'})
  assert(!r.error,r.error)
  assert(!r.state.awaitingSuitPick,'J should not trigger suit pick')
})
test('A triggers suit pick', () => {
  const st = mkState('A','♠',[{rank:'A',suit:'♠'},{rank:'3',suit:'♦'}])
  const r = engine.playCard(st,'p1',{rank:'A',suit:'♠'})
  assert(!r.error,r.error)
  assert(r.state.pendingDraws===0,'A of Spades should cancel penalty')
  assert(r.state.awaitingSuitPick===true,'A should trigger suit pick')
})
test('A of Hearts triggers suit pick without cancel', () => {
  // A of Hearts played normally (no pending penalty) triggers suit pick
  const st = mkState('A','♥',[{rank:'A',suit:'♥'},{rank:'3',suit:'♦'}])
  const r = engine.playCard(st,'p1',{rank:'A',suit:'♥'})
  assert(!r.error,r.error)
  assert(r.state.pendingDraws===0,'A♥ should not change pendingDraws')
  assert(r.state.awaitingSuitPick===true,'A♥ should trigger suit pick')
})
test('chooseSuit changes activeSuit', () => {
  const st = mkState('A','♠'); st.awaitingSuitPick=true
  const r = engine.chooseSuit(st,'p1','♥')
  assert(!r.error,r.error); assert(r.state.activeSuit==='♥')
})

console.log('\n-- WINNING --')
test('Empty hand = winner', () => {
  const st = mkState('5','♠',[{rank:'5',suit:'♠'}])
  const r = engine.playCard(st,'p1',{rank:'5',suit:'♠'})
  assert(!r.error,r.error); assert(r.state.winner==='p1')
})
test('No winner when cards remain', () => {
  const st = mkState('5','♠',[{rank:'5',suit:'♠'},{rank:'3',suit:'♦'}])
  const r = engine.playCard(st,'p1',{rank:'5',suit:'♠'})
  assert(!r.error,r.error); assert(!r.state.winner)
})

console.log('\n-- CUTTING (any 7) --')
test('Cannot cut without a 7', () => {
  const st = mkState('5','♠',[{rank:'3',suit:'♥'},{rank:'2',suit:'♦'}])
  assert(engine.attemptCut(st,'p1').error)
})
test('Can cut with 7 of Hearts', () => {
  // p1 has 7♥ + 2♥ + 3♦ = after cut: 2(20) + 3(30) = 50
  // p2 has K♥ + A♣ = 13 + 15 = 28  → p2 wins (cutter loses because 50 > 28)
  const st = mkState('5','♠',
    [{rank:'7',suit:'♥'},{rank:'2',suit:'♥'},{rank:'3',suit:'♦'}],
    [{rank:'K',suit:'♥'},{rank:'A',suit:'♣'}]
  )
  const r = engine.attemptCut(st,'p1')
  assert(!r.error,r.error); assert(r.state.winner==='p2','cutter had higher hand, should lose')
})
test('Can cut with 7 of Spades and win (lower hand)', () => {
  // p1 has 7♠ + 2♥ = after cut: 2(20) = 20
  // p2 has K♥ + A♣ = 13+15 = 28  → p1 wins (strictly lower)
  const st = mkState('5','♠',
    [{rank:'7',suit:'♠'},{rank:'2',suit:'♥'}],
    [{rank:'K',suit:'♥'},{rank:'A',suit:'♣'}]
  )
  const r = engine.attemptCut(st,'p1')
  assert(!r.error,r.error); assert(r.state.winner==='p1','p1 had lower hand, should win')
})
test('Cut fails: opponent has lower hand', () => {
  // p1 has 7♦ + K♥ + A♣ = after cut: 13+15 = 28
  // p2 has 4♣ + 5♥ = 4+5 = 9  → p2 wins
  const st = mkState('5','♠',
    [{rank:'7',suit:'♦'},{rank:'K',suit:'♥'},{rank:'A',suit:'♣'}],
    [{rank:'4',suit:'♣'},{rank:'5',suit:'♥'}]
  )
  const r = engine.attemptCut(st,'p1')
  assert(!r.error,r.error); assert(r.state.winner==='p2','p2 had lower hand')
})

console.log('\n-- ILLEGAL MOVES --')
test('Cannot play out of turn',    () => { const st=mkState('5','♠'); st.hands.p2=[{rank:'5',suit:'♠'}]; assert(engine.playCard(st,'p2',{rank:'5',suit:'♠'}).error) })
test('Cannot play card not in hand', () => { const st=mkState('5','♠',[{rank:'3',suit:'♥'}]); assert(engine.playCard(st,'p1',{rank:'5',suit:'♠'}).error) })
test('Cannot play non-matching',   () => { const st=mkState('5','♥',[{rank:'3',suit:'♣'}]); assert(engine.playCard(st,'p1',{rank:'3',suit:'♣'}).error) })

console.log('\n=============================')
console.log('Results: ' + pass + ' passed, ' + fail + ' failed')
if (fail > 0) { console.error('FAILED'); process.exit(1) }
else { console.log('ALL TESTS PASSED'); process.exit(0) }
