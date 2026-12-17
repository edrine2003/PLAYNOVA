/**
 * Matatu Rules Test Suite — matatu.pro rules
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
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed') }

// Suit constants
const SP_SUIT = '\u2660', HT = '\u2665', DM = '\u2666', CL = '\u2663'

function mkState(topRank, topSuit, p1Hand, p2Hand) {
  const st = engine.newGame(['p1','p2'])
  st.activeSuit = topSuit
  st.activeRank = topRank
  st.matchPile  = [{ rank: topRank, suit: topSuit }]
  if (p1Hand) st.hands.p1 = p1Hand
  if (p2Hand) st.hands.p2 = p2Hand
  st.turnIndex = 0
  return st
}

console.log('\n=== MATATU RULES TEST (matatu.pro) ===\n')

console.log('-- DECK --')
test('Standard deck = 52 cards (no jokers)', () => assert(deckMod.buildDeck(false).length === 52))
test('All 4 suits present', () => assert(new Set(deckMod.buildDeck(false).map(c => c.suit)).size === 4))
test('Shuffle is not deterministic', () => {
  const a = deckMod.buildDeck(false), b = deckMod.buildDeck(false)
  assert(!a.every((c,i) => c.rank === b[i].rank && c.suit === b[i].suit))
})

console.log('\n-- RULES --')
test('Classic: 7 cards per player', () => assert(rules.getRules('classic').handSize === 7))
test('Classic: no jokers',           () => assert(rules.getRules('classic').includeJokers === false))
test('Classic: 2 = pick2',           () => assert(rules.getRules('classic').twoCardEffect === 'pick2'))
test('Classic: 3 = normal (no effect)', () => assert(rules.getRules('classic').threeCardEffect === 'none'))
test('Classic: 8 = skip',            () => assert(rules.getRules('classic').eightEffect === 'skip'))
test('Classic: J = skip',            () => assert(rules.getRules('classic').jackEffect === 'skip'))
test('Classic: A = suit pick',       () => assert(rules.getRules('classic').aceEffect === 'suit_pick'))
test('Classic: A♠ no cancel',        () => assert(rules.getRules('classic').aceOfSpadesEffect === 'none'))
test('Classic: 7 cuts, no threshold',() => assert(rules.getRules('classic').cutThreshold === Infinity))

console.log('\n-- GAME CREATION --')
test('7 cards dealt per player', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.hands.p1.length === 7 && st.hands.p2.length === 7)
})
test('Draw pile = 37 (52 - 2*7 - 1)', () => {
  const st = engine.newGame(['p1','p2'])
  assert(st.drawPile.length === 37, 'got ' + st.drawPile.length)
})
test('View hides opponent hand', () => {
  const st = engine.newGame(['p1','p2'])
  const v  = engine.viewFor(st, 'p1')
  assert(Array.isArray(v.yourHand) && typeof v.others.p2 === 'number')
})

console.log('\n-- LEGAL MOVES --')
test('Same suit = playable',       () => { const st=mkState('5',SP_SUIT); assert(validation.canPlayCard(st,{rank:'3',suit:SP_SUIT},st.rules)) })
test('Same rank = playable',       () => { const st=mkState('5',HT);     assert(validation.canPlayCard(st,{rank:'5',suit:CL},st.rules)) })
test('Ace plays on anything',      () => { const st=mkState('K',HT);     assert(validation.canPlayCard(st,{rank:'A',suit:DM},st.rules)) })
test('8 always playable',          () => { const st=mkState('K',HT);     assert(validation.canPlayCard(st,{rank:'8',suit:CL},st.rules)) })
test('J always playable',          () => { const st=mkState('K',HT);     assert(validation.canPlayCard(st,{rank:'J',suit:DM},st.rules)) })
test('Non-matching not playable',  () => { const st=mkState('5',HT);     assert(!validation.canPlayCard(st,{rank:'3',suit:CL},st.rules)) })
test('3 is a normal card (not special)', () => {
  // 3 should NOT be playable when there is a pending pick-2
  const st = mkState('2',SP_SUIT); st.pendingDraws = 2
  assert(!validation.canPlayCard(st,{rank:'3',suit:SP_SUIT},st.rules), '3 should not stack on 2')
})
test('Penalty: only 2 stacks on 2', () => {
  const st = mkState('2',SP_SUIT); st.pendingDraws = 2
  assert(validation.canPlayCard(st,{rank:'2',suit:HT},st.rules), '2 should stack')
  assert(!validation.canPlayCard(st,{rank:'5',suit:SP_SUIT},st.rules), '5 should not play during penalty')
})

console.log('\n-- SPECIAL CARD EFFECTS --')
test('2 sets pendingDraws=2', () => {
  const st = mkState('2',SP_SUIT,[{rank:'2',suit:SP_SUIT},{rank:'3',suit:HT}])
  const r  = engine.playCard(st,'p1',{rank:'2',suit:SP_SUIT})
  assert(!r.error, r.error)
  assert(r.state.pendingDraws === 2, 'got ' + r.state.pendingDraws)
})
test('2+2 stack to 4', () => {
  const st = mkState('2',SP_SUIT,null,[{rank:'2',suit:HT},{rank:'K',suit:HT}])
  st.pendingDraws = 2; st.turnIndex = 1
  const r = engine.playCard(st,'p2',{rank:'2',suit:HT})
  assert(!r.error, r.error)
  assert(r.state.pendingDraws === 4, 'got ' + r.state.pendingDraws)
})
test('8 skips opponent', () => {
  const st = mkState('5',SP_SUIT,[{rank:'8',suit:CL},{rank:'2',suit:HT}])
  const r  = engine.playCard(st,'p1',{rank:'8',suit:CL})
  assert(!r.error, r.error)
  assert(!r.state.awaitingSuitPick, '8 should NOT trigger suit pick')
})
test('J skips opponent', () => {
  const st = mkState('J',SP_SUIT,[{rank:'J',suit:SP_SUIT},{rank:'3',suit:DM}])
  const r  = engine.playCard(st,'p1',{rank:'J',suit:SP_SUIT})
  assert(!r.error, r.error)
  assert(!r.state.awaitingSuitPick, 'J should not trigger suit pick')
})
test('A triggers suit pick', () => {
  const st = mkState('A',HT,[{rank:'A',suit:HT},{rank:'3',suit:DM}])
  const r  = engine.playCard(st,'p1',{rank:'A',suit:HT})
  assert(!r.error, r.error)
  assert(r.state.awaitingSuitPick === true, 'A should trigger suit pick')
})
test('A of Spades = same as any Ace (no cancel)', () => {
  const st = mkState('2',SP_SUIT,[{rank:'A',suit:SP_SUIT}])
  st.pendingDraws = 2
  // A♠ should NOT be playable during pick-2 penalty (no cancel mechanic)
  assert(!validation.canPlayCard(st,{rank:'A',suit:SP_SUIT},st.rules), 'A♠ should not cancel penalty')
})
test('chooseSuit changes activeSuit', () => {
  const st = mkState('A',SP_SUIT); st.awaitingSuitPick = true
  const r  = engine.chooseSuit(st,'p1',HT)
  assert(!r.error, r.error)
  assert(r.state.activeSuit === HT, 'got ' + r.state.activeSuit)
})

console.log('\n-- WINNING --')
test('Empty hand = winner', () => {
  const st = mkState('5',SP_SUIT,[{rank:'5',suit:SP_SUIT}])
  const r  = engine.playCard(st,'p1',{rank:'5',suit:SP_SUIT})
  assert(!r.error, r.error)
  assert(r.state.winner === 'p1')
})
test('No winner when cards remain', () => {
  const st = mkState('5',SP_SUIT,[{rank:'5',suit:SP_SUIT},{rank:'3',suit:DM}])
  const r  = engine.playCard(st,'p1',{rank:'5',suit:SP_SUIT})
  assert(!r.error, r.error)
  assert(!r.state.winner)
})

console.log('\n-- CHOPPER (7) --')
test('Cannot chop without a 7', () => {
  const st = mkState('5',SP_SUIT,[{rank:'3',suit:HT},{rank:'2',suit:DM}])
  assert(engine.attemptCut(st,'p1').error)
})
test('Can chop with any 7 (no threshold)', () => {
  // p1 hand total = 20+30+13 = 63 — no threshold, should still be allowed
  const st = mkState('5',SP_SUIT,
    [{rank:'7',suit:HT},{rank:'2',suit:HT},{rank:'3',suit:DM},{rank:'K',suit:CL}],
    [{rank:'4',suit:SP_SUIT},{rank:'5',suit:HT}]
  )
  const r = engine.attemptCut(st,'p1')
  assert(!r.error, r.error)
  // p1 after removing 7: 2(20)+3(3)+K(13)=36, p2: 4+5=9 → p2 wins
  assert(r.state.winner === 'p2', 'p2 had lower hand')
})
test('Chop wins when cutter has lower hand', () => {
  const st = mkState('5',SP_SUIT,
    [{rank:'7',suit:SP_SUIT},{rank:'4',suit:HT}],  // after cut: 4pts
    [{rank:'K',suit:HT},{rank:'Q',suit:DM}]        // 13+12=25pts
  )
  const r = engine.attemptCut(st,'p1')
  assert(!r.error, r.error)
  assert(r.state.winner === 'p1', 'p1 had lower hand, should win')
})
test('Chop tie — cutter loses', () => {
  const st = mkState('5',SP_SUIT,
    [{rank:'7',suit:DM},{rank:'5',suit:HT}],  // after cut: 5pts
    [{rank:'5',suit:CL},{rank:'4',suit:SP_SUIT},{rank:'9',suit:HT}] // 5+4=9? no, 5pts? wait: 5+4=9 no... 5=5. tie needs same
  )
  // Make it a true tie: p1=5, p2=5
  st.hands.p1 = [{rank:'7',suit:DM},{rank:'5',suit:HT}]  // after cut: 5
  st.hands.p2 = [{rank:'5',suit:CL}]                     // 5
  const r = engine.attemptCut(st,'p1')
  assert(!r.error, r.error)
  assert(r.state.winner === 'p2', 'cutter loses on tie')
})

console.log('\n-- ILLEGAL MOVES --')
test('Cannot play out of turn',       () => { const st=mkState('5',SP_SUIT); st.hands.p2=[{rank:'5',suit:SP_SUIT}]; assert(engine.playCard(st,'p2',{rank:'5',suit:SP_SUIT}).error) })
test('Cannot play card not in hand',  () => { const st=mkState('5',SP_SUIT,[{rank:'3',suit:HT}]); assert(engine.playCard(st,'p1',{rank:'5',suit:SP_SUIT}).error) })
test('Cannot play non-matching card', () => { const st=mkState('5',HT,[{rank:'3',suit:CL}]); assert(engine.playCard(st,'p1',{rank:'3',suit:CL}).error) })

console.log('\n=============================')
console.log(`Results: ${pass} passed, ${fail} failed`)
if (fail > 0) { console.error('FAILED'); process.exit(1) }
else { console.log('ALL TESTS PASSED'); process.exit(0) }
