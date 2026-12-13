/**
 * MatatuRules.jsx — How to play Matatu (authentic Ugandan rules).
 */
import { Link } from 'react-router-dom'

const CARDS = [
  { rank: '2', color: '#EF4444', effect: 'Pick 2', desc: 'Next player draws 2 cards. Stack 2s to pass the penalty on.' },
  { rank: '3', color: '#F97316', effect: 'Pick 3', desc: 'Next player draws 3 cards. Stacks with 2s (total adds up).' },
  { rank: '7', color: '#10B981', effect: 'Cut!',   desc: 'Play a 7 to cut the round. Everyone counts their hand — lowest total wins.' },
  { rank: '8', color: '#3B82F6', effect: 'Skip',   desc: 'Next player\'s turn is skipped completely.' },
  { rank: 'J', color: '#8B5CF6', effect: 'Skip',   desc: 'Next player\'s turn is skipped completely.' },
  { rank: 'A', color: '#F59E0B', effect: 'Call suit', desc: 'Pick the next suit. Ace of Spades also cancels any pending pick penalty.' },
  { rank: '🃏', color: '#EC4899', effect: 'Pick 5', desc: 'Joker mode only. Next player draws 5 cards. Cannot be blocked.' },
]

export default function MatatuRules() {
  return (
    <div style={{ minHeight: '100dvh', background: '#080B18', paddingBottom: 80 }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        <Link to="/matatu" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>← Back</Link>
        <span style={{ fontFamily: 'Orbitron, sans-serif', fontWeight: 700, fontSize: '0.9rem', color: 'var(--gold)' }}>
          HOW TO PLAY
        </span>
        <div />
      </div>

      <div className="container" style={{ paddingTop: '1.5rem', maxWidth: 640 }}>

        {/* Basics */}
        <div style={{ marginBottom: '2rem' }}>
          <h2 style={{ marginBottom: '0.5rem' }}>The Goal</h2>
          <p>Be the first player to empty your hand — or cut the round with a 7 when you hold the lowest total points.</p>
        </div>

        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '0.75rem', color: 'var(--cyan)' }}>The Deal</h3>
          <div className="card" style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '1.6rem' }}>🃏</span>
            <div>
              <p>Each player receives <strong style={{ color: '#fff' }}>7 cards</strong>. One card is flipped face-up to start the discard pile. The rest become the draw pile.</p>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '0.75rem', color: 'var(--cyan)' }}>Taking Your Turn</h3>
          <div className="flex-col gap-sm">
            {[
              { n:1, text: 'Play a card that matches the top card by SUIT or by RANK.' },
              { n:2, text: 'If you have no matching card, tap the draw pile to pick a card.' },
              { n:3, text: 'If the drawn card is playable, you may play it immediately.' },
            ].map(s => (
              <div key={s.n} className="card" style={{ display: 'flex', gap: '0.75rem' }}>
                <span style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg,#F59E0B,#EF4444)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 800, fontSize: '0.85rem', color: '#fff',
                }}>{s.n}</span>
                <p style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Special cards */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '0.75rem', color: 'var(--cyan)' }}>Attack Cards</h3>
          <div className="flex-col gap-xs">
            {CARDS.map(c => (
              <div key={c.rank} style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.75rem 1rem',
                background: `${c.color}12`,
                border: `1px solid ${c.color}33`,
                borderRadius: 10,
              }}>
                {/* Mini card */}
                <div style={{
                  width: 36, height: 50, flexShrink: 0,
                  borderRadius: 6,
                  background: '#fff',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
                }}>
                  <span style={{ fontSize: c.rank === '🃏' ? '1rem' : '0.9rem', fontWeight: 900, color: c.color, lineHeight: 1 }}>
                    {c.rank}
                  </span>
                  {c.rank !== '🃏' && <span style={{ fontSize: '0.7rem', color: c.color }}>♠</span>}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: c.color, marginBottom: '0.15rem' }}>
                    {c.effect}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{c.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cutting */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '0.75rem', color: 'var(--cyan)' }}>The Cut (7)</h3>
          <div className="card" style={{ borderLeft: '3px solid #10B981' }}>
            <p style={{ marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
              When you hold <strong style={{ color: '#10B981' }}>any 7</strong>, you can cut the round at any time on your turn.
            </p>
            <p style={{ marginBottom: '0.5rem' }}>
              1. Slam the 7 down on the discard pile.<br />
              2. All players count the total value of their remaining cards.<br />
              3. The player with the <strong style={{ color: '#fff' }}>lowest total wins</strong>.<br />
              4. If you cut but someone else has fewer points — you lose!
            </p>
            <div style={{
              background: 'rgba(16,185,129,0.1)',
              borderRadius: 8, padding: '0.6rem 0.8rem',
              fontSize: '0.78rem', color: '#6EE7B7',
            }}>
              💡 Card values: A=11, K/Q/J/10=10, number cards = face value
            </div>
          </div>
        </div>

        {/* Stacking */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '0.75rem', color: 'var(--cyan)' }}>Stacking Penalties</h3>
          <div className="card">
            <p>When a 2 or 3 is played, the next player can stack another 2 or 3 to pass the growing penalty on. The penalty keeps adding until someone cannot block it and must draw all accumulated cards.</p>
            <div style={{ marginTop: '0.75rem', background: 'rgba(239,68,68,0.1)', borderRadius: 8, padding: '0.6rem 0.8rem', fontSize: '0.78rem', color: '#FCA5A5' }}>
              ⚠️ Ace of Spades (A♠) cancels the entire pending penalty — play it to escape!
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <Link to="/matatu" className="btn btn-primary btn-lg" style={{ background: 'linear-gradient(135deg,#F59E0B,#EF4444)', border: 'none' }}>
            🃏 Start Playing
          </Link>
        </div>
      </div>
    </div>
  )
}
