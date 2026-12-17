/**
 * MatatuRules.jsx — How to play (matatu.pro rules)
 */
import { Link } from 'react-router-dom'

const SPECIAL_CARDS = [
  {
    rank: '2', color: '#EF4444',
    effect: 'Pick Two',
    desc: 'The next player must draw 2 cards — unless they counter with another 2, which passes the penalty on.',
  },
  {
    rank: '8', color: '#3B82F6',
    effect: 'Jump / Skip',
    desc: 'Skip the opponent\'s turn. You play again immediately.',
  },
  {
    rank: 'J', color: '#8B5CF6',
    effect: 'Jump / Skip',
    desc: 'Same as 8 — skip the opponent\'s turn. You play again.',
  },
  {
    rank: 'A', color: '#F59E0B',
    effect: 'Change Suit',
    desc: 'Play on any card. After playing, choose the new suit for everyone to follow.',
  },
  {
    rank: '7', color: '#10B981',
    effect: 'Chopper',
    desc: 'Ends the round immediately. Everyone counts the total value of their remaining cards. Lowest total wins.',
  },
]

const CARD_VALUES = [
  { rank: 'Ace',      value: 15 },
  { rank: 'King',     value: 13 },
  { rank: 'Queen',    value: 12 },
  { rank: 'Jack',     value: 11 },
  { rank: '2 – 10',   value: 'Face value' },
]

export default function MatatuRules() {
  return (
    <div style={{ minHeight: '100dvh', background: '#080B18', paddingBottom: 80 }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        <Link to="/matatu" style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>
          {'\u2190'} Back
        </Link>
        <span style={{
          fontFamily: 'Orbitron, sans-serif', fontWeight: 700,
          fontSize: '0.9rem', color: '#A78BFA',
        }}>
          HOW TO PLAY
        </span>
        <div />
      </div>

      <div className="container" style={{ paddingTop: '1.5rem', maxWidth: 600 }}>

        {/* The Basics */}
        <section style={{ marginBottom: '2rem' }}>
          <h3 style={{ color: '#A78BFA', fontFamily: 'Orbitron, sans-serif', fontSize: '0.82rem', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
            THE BASICS
          </h3>
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 12, padding: '1rem',
          }}>
            {[
              { n: 1, text: 'Each player is dealt 7 cards. The remaining cards form the draw pile. One card is turned face-up to start the discard pile.' },
              { n: 2, text: 'On your turn, play a card that matches the top of the discard pile by suit or rank.' },
              { n: 3, text: "If you can't play, draw one card from the pile. If the drawn card is playable you may play it; otherwise your turn ends." },
              { n: 4, text: 'First player to empty their hand wins outright.' },
            ].map(s => (
              <div key={s.n} style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.65rem' }}>
                <div style={{
                  width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
                  background: 'rgba(167,139,250,0.2)',
                  border: '1px solid rgba(167,139,250,0.4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.72rem', fontWeight: 800, color: '#A78BFA',
                }}>
                  {s.n}
                </div>
                <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5, margin: 0 }}>
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Special cards */}
        <section style={{ marginBottom: '2rem' }}>
          <h3 style={{ color: '#A78BFA', fontFamily: 'Orbitron, sans-serif', fontSize: '0.82rem', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
            SPECIAL CARDS
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {SPECIAL_CARDS.map(c => (
              <div key={c.rank} style={{
                display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                background: 'rgba(255,255,255,0.03)',
                border: `1px solid ${c.color}33`,
                borderRadius: 12, padding: '0.75rem 1rem',
              }}>
                <div style={{
                  width: 40, height: 56, borderRadius: 7, flexShrink: 0,
                  background: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.1rem', fontWeight: 900,
                  color: ['2','7'].includes(c.rank) ? '#1a1a1a' : c.color === '#EF4444' ? '#EF4444' : '#1a1a1a',
                  border: `2px solid ${c.color}`,
                  boxShadow: `0 0 10px ${c.color}44`,
                }}>
                  {c.rank}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: c.color, marginBottom: '0.2rem' }}>
                    {c.effect}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.55)', lineHeight: 1.5 }}>
                    {c.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Two ways to win */}
        <section style={{ marginBottom: '2rem' }}>
          <h3 style={{ color: '#A78BFA', fontFamily: 'Orbitron, sans-serif', fontSize: '0.82rem', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
            TWO WAYS TO WIN
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div style={{
              background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: 12, padding: '0.85rem',
            }}>
              <div style={{ fontSize: '1.4rem', marginBottom: '0.3rem' }}>✅</div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#10B981', marginBottom: '0.2rem' }}>Empty Your Hand</div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>Play all your cards before your opponent.</div>
            </div>
            <div style={{
              background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)',
              borderRadius: 12, padding: '0.85rem',
            }}>
              <div style={{ fontSize: '1.4rem', marginBottom: '0.3rem' }}>{'\u2702\uFE0F'}</div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#F59E0B', marginBottom: '0.2rem' }}>Play the Chopper</div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>Play a 7 to end the round. Lowest hand total wins.</div>
            </div>
          </div>
        </section>

        {/* Card values */}
        <section>
          <h3 style={{ color: '#A78BFA', fontFamily: 'Orbitron, sans-serif', fontSize: '0.82rem', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
            CARD VALUES (for Chopper scoring)
          </h3>
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 12, overflow: 'hidden',
          }}>
            {CARD_VALUES.map((v, i) => (
              <div key={v.rank} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '0.6rem 1rem',
                borderBottom: i < CARD_VALUES.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
              }}>
                <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>{v.rank}</span>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#A78BFA' }}>{v.value}</span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.3)', marginTop: '0.6rem', textAlign: 'center' }}>
            Lower total = better. Hold low cards before playing the Chopper.
          </p>
        </section>

      </div>
    </div>
  )
}
