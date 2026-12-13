/**
 * PlayingCard.jsx — Realistic playing card component.
 * Matches the reference Ugandan Matatu card style:
 * white face, large rank + suit, red/black colouring.
 */

export const SUIT_SYMBOLS = { '♠': '♠', '♥': '♥', '♦': '♦', '♣': '♣' }
export const RED_SUITS    = new Set(['♥', '♦'])
export const SPECIAL_RANKS = new Set(['2','7','8','J','Q','K','A'])

function suitColor(suit) {
  return RED_SUITS.has(suit) ? '#DC2626' : '#1a1a2e'
}

/** Face-down card back */
export function CardBack({ width = 72, height = 100, small }) {
  const w = small ? 48 : width
  const h = small ? 68 : height
  return (
    <div style={{
      width: w, height: h,
      borderRadius: 8,
      background: 'linear-gradient(135deg, #8B1A1A 0%, #C0392B 50%, #8B1A1A 100%)',
      border: '2.5px solid #FFD700',
      boxShadow: '0 3px 8px rgba(0,0,0,0.5)',
      flexShrink: 0,
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* inner border pattern */}
      <div style={{
        position: 'absolute', inset: 4,
        border: '1.5px solid rgba(255,215,0,0.4)',
        borderRadius: 5,
      }} />
      {/* dot pattern */}
      <div style={{
        position: 'absolute', inset: 8,
        backgroundImage: 'radial-gradient(circle, rgba(255,215,0,0.15) 1px, transparent 1px)',
        backgroundSize: '8px 8px',
        borderRadius: 4,
      }} />
    </div>
  )
}

/**
 * Face-up playing card.
 * Props:
 *   card        { rank, suit } | { isJoker: true }
 *   selected    bool — lifts the card up
 *   playable    bool — highlights with glow
 *   onClick     fn
 *   small       bool — smaller size
 *   animClass   CSS animation class
 */
export default function PlayingCard({ card, selected, playable, onClick, small, animClass }) {
  if (!card) return null

  const w = small ? 48 : 72
  const h = small ? 68 : 100

  if (card.isJoker) {
    return (
      <button
        onClick={onClick}
        className={animClass || ''}
        style={{
          width: w, height: h,
          borderRadius: 8,
          background: selected ? '#1a1a2e' : '#fff',
          border: `2.5px solid ${selected ? '#F59E0B' : playable ? '#8B5CF6' : '#ddd'}`,
          boxShadow: selected
            ? '0 8px 24px rgba(245,158,11,0.6)'
            : playable ? '0 4px 16px rgba(139,92,246,0.4)' : '0 2px 6px rgba(0,0,0,0.3)',
          cursor: onClick && playable ? 'pointer' : 'default',
          transform: selected ? 'translateY(-18px) scale(1.08)' : playable ? 'translateY(-4px)' : 'none',
          transition: 'all 180ms cubic-bezier(0.34,1.56,0.64,1)',
          flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: small ? '1.2rem' : '2rem',
          opacity: !onClick || playable ? 1 : 0.5,
          fontWeight: 900,
        }}
      >
        🃏
      </button>
    )
  }

  const color   = suitColor(card.suit)
  const isRed   = RED_SUITS.has(card.suit)
  const special = SPECIAL_RANKS.has(card.rank)

  return (
    <button
      onClick={onClick}
      className={animClass || ''}
      style={{
        width: w, height: h,
        borderRadius: 8,
        background: selected ? '#fffdf0' : '#fff',
        border: `2.5px solid ${
          selected  ? '#F59E0B'
          : playable && special ? '#8B5CF6'
          : playable ? '#3B82F6'
          : '#d1d5db'
        }`,
        boxShadow: selected
          ? '0 10px 28px rgba(245,158,11,0.7), 0 2px 4px rgba(0,0,0,0.2)'
          : playable && special
          ? '0 4px 16px rgba(139,92,246,0.5)'
          : playable
          ? '0 4px 12px rgba(59,130,246,0.4)'
          : '0 2px 6px rgba(0,0,0,0.25)',
        cursor: onClick && playable ? 'pointer' : onClick ? 'pointer' : 'default',
        transform: selected
          ? 'translateY(-18px) scale(1.08)'
          : playable ? 'translateY(-5px)' : 'none',
        transition: 'all 180ms cubic-bezier(0.34,1.56,0.64,1)',
        flexShrink: 0,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: !onClick || playable ? 1 : 0.5,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Top-left rank + suit */}
      <div style={{
        position: 'absolute', top: 3, left: 5,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', lineHeight: 1,
      }}>
        <span style={{
          fontSize: small ? '0.75rem' : '1rem',
          fontWeight: 900,
          color,
          fontFamily: 'Georgia, serif',
          lineHeight: 1,
        }}>
          {card.rank}
        </span>
        <span style={{
          fontSize: small ? '0.6rem' : '0.75rem',
          color,
          lineHeight: 1,
        }}>
          {card.suit}
        </span>
      </div>

      {/* Centre suit — large */}
      <span style={{
        fontSize: small ? '1.5rem' : '2.2rem',
        color,
        lineHeight: 1,
        textShadow: isRed ? '0 1px 2px rgba(220,38,38,0.2)' : '0 1px 2px rgba(0,0,0,0.1)',
      }}>
        {card.suit}
      </span>

      {/* Centre rank for face cards */}
      {!small && ['J','Q','K','A'].includes(card.rank) && (
        <span style={{
          fontSize: '0.65rem',
          fontWeight: 800,
          color,
          marginTop: 2,
          fontFamily: 'Georgia, serif',
          letterSpacing: '0.05em',
        }}>
          {card.rank === 'J' ? 'JACK' : card.rank === 'Q' ? 'QUEEN' : card.rank === 'K' ? 'KING' : 'ACE'}
        </span>
      )}

      {/* Bottom-right rank + suit (upside down) */}
      <div style={{
        position: 'absolute', bottom: 3, right: 5,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', lineHeight: 1,
        transform: 'rotate(180deg)',
      }}>
        <span style={{
          fontSize: small ? '0.75rem' : '1rem',
          fontWeight: 900,
          color,
          fontFamily: 'Georgia, serif',
          lineHeight: 1,
        }}>
          {card.rank}
        </span>
        <span style={{
          fontSize: small ? '0.6rem' : '0.75rem',
          color,
          lineHeight: 1,
        }}>
          {card.suit}
        </span>
      </div>

      {/* Special card indicator dot */}
      {special && !small && (
        <div style={{
          position: 'absolute', top: 4, right: 4,
          width: 7, height: 7,
          borderRadius: '50%',
          background: card.rank === '7' ? '#10B981'
            : card.rank === '8' ? '#F59E0B'
            : card.rank === '2' ? '#EF4444'
            : '#8B5CF6',
          boxShadow: `0 0 6px ${card.rank === '8' ? '#F59E0B' : '#8B5CF6'}`,
        }} />
      )}
    </button>
  )
}
