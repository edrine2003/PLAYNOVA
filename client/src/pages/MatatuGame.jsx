/**
 * MatatuGame.jsx â€” full Matatu game screen
 *
 * Receives socket events:
 *   matatu:starting   â†’ { roomCode, playerIds, startingPlayerId }
 *   matatu:state      â†’ { roomCode, view } or { roomCode, generic }
 *   matatu:gameover   â†’ { roomCode, winnerId, reason, newRatings }
 *   matatu:error      â†’ { message }
 *
 * Emits:
 *   matatu:start      â†’ { roomCode }
 *   matatu:rejoin     â†’ { roomCode }
 *   matatu:beginTurn  â†’ { roomCode }
 *   matatu:play       ï¿½ï¿½ { roomCode, card, suitChoice? }
 *   matatu:chooseSuit â†’ { roomCode, suit }
 *   matatu:draw       â†’ { roomCode }
 *   matatu:forfeit    â†’ { roomCode }
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import { getSocket } from '../lib/socket'
import api from '../lib/api'
import { toast } from '../store/uiStore'
import SpectatorBanner from '../components/SpectatorBanner'
import InGameChat from '../components/InGameChat'
import SoundToggle from '../components/SoundToggle'
import PlayingCard, { CardBack } from '../components/PlayingCard'
import { getPreferences, getTableBg, getCardBackStyle } from '../lib/matatuPrefs'
import '../components/CardAnimations.css'

import { sounds } from '../lib/sounds'

// â”€â”€â”€ SUIT / CARD HELPERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const SPECIAL_RANKS = new Set(['2','7','8','J','Q','K','A','1'])
// CardFace â†’ use PlayingCard component (imported above)
// CardBack  â†’ imported from PlayingCard

function CardStack({ count, small }) {
  const w = small ? 48 : 72
  const h = small ? 68 : 100
  return (
    <div style={{ position: 'relative', width: w + 6, height: h }}>
      {[...Array(Math.min(count, 3))].map((_, i) => (
        <div key={i} style={{
          position: 'absolute', top: i * 2, left: i * 2,
          width: w, height: h,
          borderRadius: 8,
          background: `linear-gradient(135deg, ${i === 0 ? '#8B1A1A' : '#7a1515'} 0%, #C0392B 100%)`,
          border: '2px solid #FFD700',
        }} />
      ))}
      {count > 0 && (
        <span style={{
          position: 'absolute', bottom: 4, right: 2,
          background: 'rgba(0,0,0,0.7)',
          color: '#FFD700',
          fontSize: '0.65rem', fontWeight: 800,
          borderRadius: 4, padding: '0 3px',
          zIndex: 10,
        }}>
          {count}
        </span>
      )}
    </div>
  )
}

// â”€â”€â”€ suit picker overlay â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const SUITS = ['\u2660', '\u2665', '\u2666', '\u2663']
const SUIT_COLOR = { '\u2660': '#E2E8F0', '\u2665': '#EF4444', '\u2666': '#EF4444', '\u2663': '#E2E8F0' }
function SuitPicker({ onPick }) {
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 320, textAlign: 'center' }}>
        <h3 style={{ marginBottom: '1rem' }}>Pick a suit</h3>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          {SUITS.map((s) => (
            <button
              key={s}
              onClick={() => onPick(s)}
              style={{
                width: 60,
                height: 80,
                borderRadius: 10,
                border: '1.5px solid #2a3a55',
                background: '#111827',
                fontSize: '2rem',
                cursor: 'pointer',
                color: SUIT_COLOR[s],
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 150ms',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#f59e0b')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#2a3a55')}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// â”€â”€â”€ game-over overlay â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function GameOverScreen({ result, myId, navigate, roomCode }) {
  const isWinner = result.winnerId === myId
  const ratingChange = result.newRatings?.[myId]
  return (
    <div className="overlay">
      <div className="modal" style={{ textAlign: 'center', maxWidth: 360 }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>
          {isWinner ? 'ðŸ†' : 'ðŸ’€'}
        </div>
        <h2 style={{ color: isWinner ? 'var(--gold)' : 'var(--red)', marginBottom: '0.25rem' }}>
          {isWinner ? 'You Win!' : 'You Lost'}
        </h2>
        <p className="text-secondary text-sm" style={{ marginBottom: '1rem' }}>
          {result.reason === 'forfeit' ? 'Opponent forfeited.' : isWinner ? 'You shed all your cards!' : 'Opponent shed all their cards.'}
        </p>
        {ratingChange !== undefined && (
          <div className="badge badge-gold" style={{ marginBottom: '1.25rem', fontSize: '0.9rem' }}>
            New rating: {ratingChange}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/room/${roomCode}`)}
          >
            Rematch
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => navigate('/lobby')}
          >
            Lobby
          </button>
        </div>
      </div>
    </div>
  )
}

// â”€â”€â”€ opponent strip â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function OpponentStrip({ playerId, handCount, isActive, users }) {
  const u = users?.[playerId]
  const isBot = playerId?.startsWith('bot_')
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '0.35rem',
      padding: '0.5rem 0.75rem',
      borderRadius: 12,
      background: isActive ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.3)',
      border: isActive ? '2px solid #FFD700' : '1px solid rgba(255,255,255,0.1)',
      minWidth: 90,
      transition: 'all 250ms',
      backdropFilter: 'blur(8px)',
    }}>
      {/* Opponent face-down cards */}
      <div style={{ display: 'flex', gap: 3, marginBottom: 2 }}>
        {Array.from({ length: Math.min(handCount, 7) }).map((_, i) => (
          <CardBack key={i} small />
        ))}
      </div>
      {/* Avatar + name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <span
          className="avatar avatar-sm"
          style={{ background: isBot ? '#6366f1' : (u?.avatar?.color || '#333'), width: 28, height: 28, fontSize: '0.8rem' }}
        >
          {isBot ? 'ðŸ¤–' : (u?.avatar?.emoji || 'ðŸ‘¤')}
        </span>
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isActive ? '#FFD700' : '#fff' }}>
            {isBot ? (u?.username || 'Computer') : (u?.username || playerId?.slice(0, 6))}
          </div>
          <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.6)' }}>
            {handCount} card{handCount !== 1 ? 's' : ''}
          </div>
        </div>
      </div>
      {isActive && (
        <span style={{ fontSize: '0.62rem', color: '#FFD700', fontWeight: 700 }}>â— thinkingâ€¦</span>
      )}
    </div>
  )
}

// â”€â”€â”€ main component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function MatatuGame() {
  const { code } = useParams()
  const me = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  // Game view state
  const [view, setView] = useState(null)
  const [generic, setGeneric] = useState(null)
  const [gameResult, setGameResult] = useState(null)

  // Local UI state
  const [selectedCard, setSelectedCard] = useState(null)
  const [log, setLog] = useState([])
  const [starting, setStarting] = useState(false)
  const [turnBegun, setTurnBegun] = useState(false)
  const [lastPlayedCard, setLastPlayedCard] = useState(null)
  const [prefs] = useState(() => getPreferences())
  const logEndRef = useRef(null)

  // Room data for user info
  const { data: roomData } = useQuery({
    queryKey: ['room', code],
    queryFn: () => api.get(`/rooms/${code}`),
  })
  const room = roomData?.room

  // Build a userId -> { avatar, username } map from room members
  const users = {}
  room?.members?.forEach((m) => {
    users[m.id] = { avatar: m.avatar, username: m.username }
  })

  const socket = getSocket()
  const isMyTurn = view ? view.turnPlayerId === me?.id : false

  // â”€â”€ Socket events â”€â”€
  useEffect(() => {
    if (!socket) return
    // Track active game for auto-reconnect
    sessionStorage.setItem('pz_active_room', code)
    sessionStorage.setItem('pz_active_game', 'matatu')
    socket.emit('matatu:rejoin', { roomCode: code })
    return () => {
      sessionStorage.removeItem('pz_active_room')
      sessionStorage.removeItem('pz_active_game')
    }
  }, [socket, code])

  // â”€â”€ Socket event handlers â”€â”€
  useEffect(() => {
    if (!socket) return

    const onState = ({ roomCode: rc, view: v, generic: g }) => {
      if (rc !== code) return
      if (v) {
        setView(v)
        setLog(v.log || [])
        setSelectedCard(null)
        setTurnBegun(false)
      }
      if (g) setGeneric(g)
    }

    const onStarting = ({ roomCode: rc }) => {
      if (rc !== code) return
      sounds.countdown()
      toast.info('Game is starting!')
      setStarting(false)
    }

    const onGameover = (result) => {
      if (result.roomCode !== code) return
      result.winnerId === me?.id ? sounds.win() : sounds.lose()
      setGameResult(result)
    }

    const onError = ({ message }) => {
      toast.error(message)
    }

    socket.on('matatu:state', onState)
    socket.on('matatu:starting', onStarting)
    socket.on('matatu:gameover', onGameover)
    socket.on('matatu:error', onError)

    return () => {
      socket.off('matatu:state', onState)
      socket.off('matatu:starting', onStarting)
      socket.off('matatu:gameover', onGameover)
      socket.off('matatu:error', onError)
    }
  }, [socket, code])

  // Auto-scroll log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [log])

  // â”€â”€ Actions â”€â”€
  const handleStart = () => {
    setStarting(true)
    socket.emit('matatu:start', { roomCode: code })
  }

  const handleBeginTurn = () => {
    socket.emit('matatu:beginTurn', { roomCode: code })
    setTurnBegun(true)
  }

  const handleCardClick = (card) => {
    if (!isMyTurn || !turnBegun) return
    if (!view) return
    const playable = isCardPlayable(card)
    if (!playable) return
    if (selectedCard && selectedCard.rank === card.rank && selectedCard.suit === card.suit) {
      setSelectedCard(null)
    } else {
      setSelectedCard(card)
    }
  }

  const handlePlaySelected = () => {
    if (!selectedCard) return
    setLastPlayedCard(selectedCard)
    setTimeout(() => setLastPlayedCard(null), 500)
    const isSpecial = ['8','J','Q','K','A','1'].includes(selectedCard.rank)
    isSpecial ? sounds.specialCard() : sounds.cardPlay()
    if (selectedCard.rank === '8') {
      socket.emit('matatu:play', { roomCode: code, card: selectedCard })
    } else {
      socket.emit('matatu:play', { roomCode: code, card: selectedCard })
    }
    setSelectedCard(null)
  }

  const handleDraw = () => {
    sounds.cardDraw()
    socket.emit('matatu:draw', { roomCode: code })
    setSelectedCard(null)
  }

  const handleSuitPick = (suit) => {
    socket.emit('matatu:chooseSuit', { roomCode: code, suit })
  }

  const handleForfeit = () => {
    if (window.confirm('Forfeit this game? You will lose.')) {
      socket.emit('matatu:forfeit', { roomCode: code })
    }
  }

  const isCardPlayable = (card) => {
    if (!view || !isMyTurn || !turnBegun) return false
    if (view.awaitingSuitPick) return false
    if (card.rank === '8') return true
    return card.rank === view.activeRank || card.suit === view.activeSuit
  }

  // â”€â”€ Render: waiting for game to start â”€â”€
  if (!view && !gameResult) {
    return (
      <div className="page flex-center flex-col gap-lg" style={{ minHeight: 'calc(100dvh - 60px)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>ðŸƒ</div>
          <h2 style={{ marginBottom: '0.5rem' }}>Matatu</h2>
          <p className="text-secondary">Waiting for the host to startâ€¦</p>
          {room?.isHost && (
            <div style={{ marginTop: '1.5rem' }}>
              {!room?.members?.every((m) => m.isReady) && (
                <p className="text-sm text-muted" style={{ marginBottom: '0.75rem' }}>
                  All players must be ready before starting.
                </p>
              )}
              <button
                className="btn btn-primary btn-lg"
                onClick={handleStart}
                disabled={starting || !room?.members?.every((m) => m.isReady)}
              >
                {starting ? <span className="spinner spinner-sm" /> : 'â–¶ Start Game'}
              </button>
            </div>
          )}
          <div style={{ marginTop: '1rem' }}>
            <Link to={`/room/${code}`} className="btn btn-ghost btn-sm">â† Back to Room</Link>
          </div>
        </div>
      </div>
    )
  }

  const myHand = view?.yourHand || []
  const opponents = view?.playerIds?.filter((p) => p !== me?.id) || []
  const isSpectator = view && !view.playerIds?.includes(me?.id)
  const drawPileCount = view?.drawPileSize ?? 0
  const topCard = view?.topCard
  const activeSuit    = view?.activeSuit
  const tableBg       = getTableBg(prefs.tableBg)
  const cardBackStyle = getCardBackStyle(prefs.cardBack)

  return (
    <div style={{
      height: '100dvh',
      background: tableBg,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      position: 'relative',
      userSelect: 'none',
    }}>

      {/* â•â•â• OVERLAYS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {gameResult && <GameOverScreen result={gameResult} myId={me?.id} navigate={navigate} roomCode={code} />}
      {view?.awaitingSuitPick && isMyTurn && <SuitPicker onPick={handleSuitPick} />}

      {/* â•â•â• TOP BAR â€” minimal, stays out of the way â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.5rem 0.75rem',
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(8px)',
        flexShrink: 0,
        zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link to="/matatu" style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>â† </Link>
          <span style={{ fontFamily: 'Orbitron, sans-serif', fontWeight: 800, fontSize: '0.8rem', color: '#FFD700', letterSpacing: '0.08em' }}>MATATU</span>
          <span style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.1)', borderRadius: 4, padding: '1px 5px', color: 'rgba(255,255,255,0.5)' }}>{code}</span>
          {isSpectator && <span style={{ fontSize: '0.65rem', color: '#3B82F6' }}>ðŸ‘ï¸ Watching</span>}
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {view?.ruleMode === 'joker_challenge' && (
            <span style={{ fontSize: '0.65rem', background: 'rgba(139,92,246,0.3)', borderRadius: 4, padding: '1px 5px', color: '#A78BFA' }}>JOKER</span>
          )}
          <SoundToggle size="xs" />
          {!isSpectator && (
            <button
              onClick={handleForfeit}
              style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              âœ• Quit
            </button>
          )}
        </div>
      </div>

      {/* â•â•â• SECTION 1 â€” OPPONENT (top) â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div style={{
        flexShrink: 0,
        padding: '0.5rem 0.75rem 0.25rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.35rem',
        zIndex: 5,
      }}>
        {opponents.map((pid) => {
          const u = users[pid]
          const isBot = pid?.startsWith('bot_')
          const handCount = view?.others?.[pid] ?? 0
          const isActive = view?.turnPlayerId === pid
          return (
            <div key={pid} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem', width: '100%', maxWidth: 400 }}>
              {/* Opponent profile */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                background: isActive ? 'rgba(255,215,0,0.15)' : 'rgba(0,0,0,0.4)',
                backdropFilter: 'blur(8px)',
                borderRadius: 20,
                padding: '0.3rem 0.75rem',
                border: isActive ? '1.5px solid rgba(255,215,0,0.5)' : '1px solid rgba(255,255,255,0.1)',
                transition: 'all 300ms',
              }}>
                <span style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: isBot ? '#6366f1' : (u?.avatar?.color || '#333'),
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.85rem', border: '1.5px solid rgba(255,255,255,0.3)',
                }}>
                  {isBot ? 'ðŸ¤–' : (u?.avatar?.emoji || 'ðŸ‘¤')}
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: isActive ? '#FFD700' : '#fff' }}>
                  {isBot ? (u?.username || 'Computer') : (u?.username || pid?.slice(0,8))}
                </span>
                {isActive && <span style={{ fontSize: '0.62rem', color: '#FFD700', animation: 'pulse 1.5s ease infinite' }}>â— thinking</span>}
                <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.5)', marginLeft: 'auto' }}>{handCount} ðŸƒ</span>
              </div>

              {/* Opponent face-down hand */}
              <div style={{
                display: 'flex',
                justifyContent: 'center',
                gap: Math.max(2, Math.min(6, 180 / Math.max(handCount, 1))) + 'px',
                height: 68,
                position: 'relative',
              }}>
                {Array.from({ length: Math.min(handCount, 10) }).map((_, i) => (
                  <div key={i} style={{
                    width: 46, height: 64,
                    borderRadius: 7,
                    background: cardBackStyle.bg,
                    border: `2px solid ${cardBackStyle.border}`,
                    boxShadow: '0 3px 10px rgba(0,0,0,0.5)',
                    flexShrink: 0,
                    transform: `rotate(${(i - (Math.min(handCount,10)-1)/2) * 2.5}deg) translateY(${Math.abs(i - (Math.min(handCount,10)-1)/2) * 1}px)`,
                  }} />
                ))}
                {handCount > 10 && (
                  <div style={{
                    position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)',
                    background: 'rgba(0,0,0,0.6)', color: '#FFD700',
                    borderRadius: 6, padding: '2px 6px', fontSize: '0.68rem', fontWeight: 800,
                  }}>+{handCount-10}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* â•â•â• SECTION 2 â€” CENTRE TABLE â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1.5rem',
        position: 'relative',
        minHeight: 0,
      }}>
        {/* Watermark */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none',
          opacity: 0.06,
          fontFamily: 'Orbitron, sans-serif',
          fontSize: 'clamp(2rem, 10vw, 5rem)',
          fontWeight: 900,
          color: '#fff',
          letterSpacing: '0.3em',
        }}>MATATU</div>

        {/* â”€â”€ Suit selector (left) â”€â”€ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {['\u2660','\u2665','\u2666','\u2663'].map(s => (
            <button
              key={s}
              onClick={view?.awaitingSuitPick && isMyTurn ? () => handleSuitPick(s) : undefined}
              style={{
                width: 36, height: 36,
                borderRadius: 8,
                background: activeSuit === s
                  ? ((['\u2665','\u2666'].includes(s)) ? 'rgba(220,38,38,0.3)' : 'rgba(26,26,46,0.6)')
                  : 'rgba(0,0,0,0.3)',
                border: activeSuit === s
                  ? `2px solid ${['\u2665','\u2666'].includes(s) ? '#EF4444' : '#94A3B8'}`
                  : '1px solid rgba(255,255,255,0.15)',
                cursor: view?.awaitingSuitPick && isMyTurn ? 'pointer' : 'default',
                fontSize: '1.1rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: ['\u2665','\u2666'].includes(s) ? '#EF4444' : '#E2E8F0',
                fontWeight: 700,
                transform: view?.awaitingSuitPick && isMyTurn ? 'scale(1.1)' : 'scale(1)',
                boxShadow: view?.awaitingSuitPick && isMyTurn
                  ? `0 0 12px ${['\u2665','\u2666'].includes(s) ? 'rgba(239,68,68,0.5)' : 'rgba(148,163,184,0.5)'}`
                  : activeSuit === s ? '0 0 8px rgba(255,215,0,0.4)' : 'none',
                transition: 'all 150ms',
              }}
            >
              {s}
            </button>
          ))}
          {view?.awaitingSuitPick && isMyTurn && (
            <div style={{ fontSize: '0.6rem', color: '#FFD700', textAlign: 'center', fontWeight: 700, marginTop: 2 }}>
              PICK
            </div>
          )}
        </div>

        {/* â”€â”€ Draw pile â”€â”€ */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
          <button
            onClick={isMyTurn && turnBegun && !view?.awaitingSuitPick ? handleDraw : undefined}
            style={{
              position: 'relative', background: 'none', border: 'none', cursor: isMyTurn && turnBegun ? 'pointer' : 'default',
              transform: isMyTurn && turnBegun ? 'scale(1.02)' : 'scale(1)',
              transition: 'transform 150ms',
            }}
          >
            {/* Stack effect */}
            {[2,1,0].map(offset => (
              <div key={offset} style={{
                position: offset > 0 ? 'absolute' : 'relative',
                top: offset > 0 ? offset * 2 : 0,
                left: offset > 0 ? offset * 2 : 0,
                width: 60, height: 84,
                borderRadius: 8,
                background: cardBackStyle.bg,
                border: `2.5px solid ${cardBackStyle.border}`,
                boxShadow: offset === 0
                  ? isMyTurn && turnBegun ? `0 0 20px rgba(255,215,0,0.4), 0 4px 16px rgba(0,0,0,0.6)` : '0 4px 16px rgba(0,0,0,0.6)'
                  : 'none',
                zIndex: 3 - offset,
              }}>
                {offset > 0 && (
                  <div style={{
                    position: 'absolute', inset: 4,
                    border: `1px solid rgba(255,215,0,0.25)`,
                    borderRadius: 5,
                  }} />
                )}
                {offset === 0 && (
                  <>
                    <div style={{ position: 'absolute', inset: 4, border: `1px solid ${cardBackStyle.border}44`, borderRadius: 5 }} />
                    <div style={{
                      position: 'absolute', bottom: 3, right: 4,
                      background: 'rgba(0,0,0,0.75)', color: '#FFD700',
                      fontSize: '0.65rem', fontWeight: 800, borderRadius: 4, padding: '1px 4px',
                    }}>
                      {drawPileCount}
                    </div>
                  </>
                )}
              </div>
            ))}
          </button>
          <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>DRAW</span>
        </div>

        {/* â”€â”€ Discard pile (top card) â”€â”€ */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', position: 'relative' }}>
          {/* Glow ring */}
          <div style={{
            padding: 5,
            borderRadius: 14,
            background: 'rgba(0,0,0,0.2)',
            border: '2.5px solid #FFD700',
            boxShadow: '0 0 24px rgba(255,215,0,0.4), inset 0 0 12px rgba(0,0,0,0.3)',
          }}>
            <PlayingCard card={topCard} animClass="card-anim-opp" />
          </div>
          <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>DISCARD</span>
        </div>

        {/* â”€â”€ Pending penalty warning â”€â”€ */}
        {view?.pendingDraws > 0 && (
          <div style={{
            position: 'absolute',
            top: 8, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(239,68,68,0.9)',
            border: '1.5px solid #EF4444',
            borderRadius: 20,
            padding: '0.3rem 1rem',
            fontSize: '0.78rem',
            fontWeight: 800,
            color: '#fff',
            boxShadow: '0 0 16px rgba(239,68,68,0.5)',
            animation: 'pulse 1s ease infinite',
            whiteSpace: 'nowrap',
          }}>
            âš ï¸ Pick {view.pendingDraws} cards!
          </div>
        )}

        {/* â”€â”€ Turn indicator â”€â”€ */}
        <div style={{
          position: 'absolute',
          bottom: 6, left: '50%', transform: 'translateX(-50%)',
          pointerEvents: 'none',
        }}>
          {isMyTurn ? (
            <div style={{
              background: 'rgba(255,215,0,0.15)',
              border: '1px solid rgba(255,215,0,0.5)',
              borderRadius: 20, padding: '0.2rem 0.9rem',
              fontSize: '0.75rem', color: '#FFD700', fontWeight: 700,
            }}>
              â­ YOUR TURN
            </div>
          ) : (
            <div style={{
              background: 'rgba(0,0,0,0.4)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 20, padding: '0.2rem 0.9rem',
              fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)',
            }}>
              {users[view?.turnPlayerId]?.username || 'â€¦'}'s turn
            </div>
          )}
        </div>
      </div>

      {/* â•â•â• SECTION 3 â€” PLAYER HAND (bottom) â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div style={{
        flexShrink: 0,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        zIndex: 10,
      }}>
        {/* Player info + action buttons */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.5rem 0.75rem 0.3rem',
          gap: '0.5rem',
        }}>
          {/* My profile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
            <span style={{
              width: 30, height: 30, borderRadius: '50%',
              background: me?.avatar?.color || '#8B5CF6',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.85rem', border: '2px solid rgba(255,255,255,0.3)',
              flexShrink: 0,
            }}>
              {me?.avatar?.emoji || 'ðŸ‘¤'}
            </span>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#fff', lineHeight: 1 }}>
                {me?.username || 'You'}
              </div>
              <div style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.4)' }}>
                {myHand.length} cards
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {isMyTurn && !turnBegun && (
              <button
                onClick={handleBeginTurn}
                style={{
                  padding: '0.4rem 0.9rem',
                  borderRadius: 20,
                  background: 'linear-gradient(135deg,#F59E0B,#EF4444)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(245,158,11,0.5)',
                  animation: 'pulse 1.5s ease infinite',
                }}
              >
                TAP TO PLAY
              </button>
            )}
            {isMyTurn && turnBegun && selectedCard && (
              <button
                onClick={handlePlaySelected}
                style={{
                  padding: '0.4rem 0.9rem',
                  borderRadius: 20,
                  background: 'linear-gradient(135deg,#10B981,#059669)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(16,185,129,0.5)',
                }}
              >
                PLAY {selectedCard.rank}{selectedCard.suit}
              </button>
            )}
            {isMyTurn && turnBegun && !selectedCard && !view?.awaitingSuitPick && (
              <button
                onClick={handleDraw}
                style={{
                  padding: '0.4rem 0.9rem',
                  borderRadius: 20,
                  background: 'rgba(255,255,255,0.1)',
                  color: 'rgba(255,255,255,0.7)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600,
                }}
              >
                Draw
              </button>
            )}
            {isMyTurn && turnBegun && view?.canCut && (
              <button
                onClick={() => socket?.emit('matatu:cut', { roomCode: code })}
                style={{
                  padding: '0.4rem 0.9rem',
                  borderRadius: 20,
                  background: 'linear-gradient(135deg,#F59E0B,#EF4444)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(245,158,11,0.5)',
                }}
                title="Cut the round with your 7"
              >
                âœ‚ï¸ CUT!
              </button>
            )}
          </div>
        </div>

        {/* Hand â€” horizontal fan */}
        <div style={{
          display: 'flex',
          gap: '0.35rem',
          overflowX: 'auto',
          padding: '0.25rem 0.75rem 0.6rem',
          scrollbarWidth: 'none',
          WebkitOverflowScrolling: 'touch',
          justifyContent: myHand.length <= 5 ? 'center' : 'flex-start',
        }}>
          {myHand.map((card, i) => {
            const playable = isCardPlayable(card)
            const sel = selectedCard?.rank === card.rank && selectedCard?.suit === card.suit
            const wasPlayed = lastPlayedCard?.rank === card.rank && lastPlayedCard?.suit === card.suit
            return (
              <PlayingCard
                key={`${card.rank}${card.suit}-${i}`}
                card={card}
                onClick={() => handleCardClick(card)}
                selected={sel}
                playable={isMyTurn && turnBegun && playable}
                animClass={wasPlayed ? 'card-anim-play' : 'card-anim-deal'}
              />
            )
          })}
          {myHand.length === 0 && (
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.3)', alignSelf: 'center', padding: '1rem' }}>
              No cards
            </p>
          )}
        </div>
      </div>

      {/* Floating chat */}
      <InGameChat roomCode={code} users={users} />
    </div>
  )
}
