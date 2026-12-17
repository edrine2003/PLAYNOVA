/**
 * MatatuGame.jsx -- PlayZone Uganda Matatu game screen
 * Reference: matatuug.com Android app (video reference Bei9aLGkfDI)
 *
 * Layout:
 *   TOP    - opponent profile + face-down cards
 *   CENTRE - discard pile | draw pile | suit selector
 *   BOTTOM - player hand + action controls
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import { getSocket } from '../lib/socket'
import api from '../lib/api'
import { toast } from '../store/uiStore'
import InGameChat from '../components/InGameChat'
import SoundToggle from '../components/SoundToggle'
import PlayingCard from '../components/PlayingCard'
import { getPreferences, getTableBg, getCardBackStyle } from '../lib/matatuPrefs'
import '../components/CardAnimations.css'
import { sounds } from '../lib/sounds'

// ---------------------------------------------------------------------------
// Suit constants
// ---------------------------------------------------------------------------
const SPADE   = '\u2660'
const HEART   = '\u2665'
const DIAMOND = '\u2666'
const CLUB    = '\u2663'
const SUITS   = [SPADE, HEART, DIAMOND, CLUB]

function suitColor(s) {
  return s === HEART || s === DIAMOND ? '#EF4444' : '#E2E8F0'
}
function isRedSuit(s) {
  return s === HEART || s === DIAMOND
}

// ---------------------------------------------------------------------------
// Card point values (for display only - scoring happens server-side)
// J=11, Q=12, K=13, A=15, 2=20, 3=30, Joker=50
// ---------------------------------------------------------------------------
const CARD_POINTS = {
  'A': 15, 'K': 13, 'Q': 12, 'J': 11,
  '10': 10, '9': 9, '8': 8, '7': 7,
  '6': 6, '5': 5, '4': 4, '3': 30, '2': 20,
}
function handTotal(hand) {
  if (!hand) return 0
  return hand.reduce((s, c) => s + (c.isJoker ? 50 : (CARD_POINTS[c.rank] || 0)), 0)
}

// ---------------------------------------------------------------------------
// Special card notification banner
// ---------------------------------------------------------------------------
const SPECIAL_MSGS = {
  pick2:    { icon: '⚠️', text: 'Pick 2 cards!',   color: '#EF4444' },
  pick3:    { icon: '⚠️', text: 'Pick 3 cards!',   color: '#EF4444' },
  skip:     { icon: '⏭️', text: 'Turn skipped!',   color: '#F59E0B' },
  awaitSuit:{ icon: '♠️', text: 'Picking a suit…', color: '#A78BFA' },
  joker:    { icon: '🃏', text: 'JOKER — Pick 5!', color: '#EC4899' },
  cut:      { icon: '\u2702\uFE0F', text: 'Round cut with 7!', color: '#10B981' },
  win:      { icon: '🏆', text: 'Player wins!',    color: '#FFD700' },
}

function SpecialNotification({ event }) {
  const msg = event && SPECIAL_MSGS[event.type]
  if (!msg) return null
  return (
    <div style={{
      position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
      background: `${msg.color}ee`,
      border: `1.5px solid ${msg.color}`,
      borderRadius: 24, padding: '0.3rem 1.1rem',
      fontSize: '0.82rem', fontWeight: 800, color: '#fff',
      boxShadow: `0 0 20px ${msg.color}66`,
      animation: 'pulse 0.6s ease',
      whiteSpace: 'nowrap', zIndex: 20, pointerEvents: 'none',
    }}>
      {msg.icon} {msg.text}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Draw pile stack visual
// ---------------------------------------------------------------------------
function CardStack({ count, cardBackStyle }) {
  return (
    <div style={{ position: 'relative', width: 66, height: 90 }}>
      {[2, 1, 0].map((offset) => (
        <div key={offset} style={{
          position: offset > 0 ? 'absolute' : 'relative',
          top: offset > 0 ? offset * 2 : 0,
          left: offset > 0 ? offset * 2 : 0,
          width: 60, height: 84, borderRadius: 8,
          background: cardBackStyle.bg,
          border: `2px solid ${cardBackStyle.border}`,
          boxShadow: offset === 0
            ? '0 4px 16px rgba(0,0,0,0.6)'
            : 'none',
          zIndex: 3 - offset,
        }}>
          {offset === 0 && (
            <div style={{
              position: 'absolute', bottom: 3, right: 4,
              background: 'rgba(0,0,0,0.75)', color: '#FFD700',
              fontSize: '0.65rem', fontWeight: 800,
              borderRadius: 4, padding: '1px 4px',
            }}>
              {count}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Suit picker overlay
// ---------------------------------------------------------------------------
function SuitPicker({ onPick }) {
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 300, textAlign: 'center' }}>
        <h3 style={{ marginBottom: '0.5rem', fontFamily: 'Orbitron, sans-serif', fontSize: '0.9rem', color: '#A78BFA' }}>
          CHOOSE A SUIT
        </h3>
        <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginBottom: '1rem' }}>
          Pick the next suit to play
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          {SUITS.map((s) => (
            <button
              key={s}
              onClick={() => onPick(s)}
              style={{
                width: 60, height: 72, borderRadius: 10,
                border: '2px solid rgba(167,139,250,0.3)',
                background: 'linear-gradient(135deg,#1a1535,#0d0b20)',
                fontSize: '2rem', cursor: 'pointer',
                color: suitColor(s),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 150ms',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = suitColor(s)
                e.currentTarget.style.transform = 'scale(1.12)'
                e.currentTarget.style.boxShadow = `0 0 16px ${suitColor(s)}66`
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(167,139,250,0.3)'
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = 'none'
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Game over overlay — with scores (reference: video results screen)
// ---------------------------------------------------------------------------
function GameOverScreen({ result, myId, navigate, roomCode, users }) {
  const isWinner = result.winnerId === myId
  const isCut    = result.cutResult != null
  const scores   = result.cutResult?.scores || {}
  const ratingChange = result.newRatings?.[myId]

  // Share result text
  const handleShare = () => {
    const text = isWinner
      ? `I just won a game of Matatu on PlayZone Uganda! \uD83C\uDFC6 Play now: https://playnova-pages.pages.dev`
      : `Just played Matatu on PlayZone Uganda! \uD83C\uDCCF Play now: https://playnova-pages.pages.dev`
    if (navigator.share) {
      navigator.share({ text }).catch(() => {})
    } else {
      navigator.clipboard?.writeText(text)
      toast.info('Result copied to clipboard!')
    }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ textAlign: 'center', maxWidth: 380, padding: '2rem' }}>
        {/* Result icon */}
        <div style={{ fontSize: '4.5rem', marginBottom: '0.4rem' }}>
          {isWinner ? '🏆' : '💀'}
        </div>

        {/* Result title */}
        <h2 style={{
          fontFamily: 'Orbitron, sans-serif',
          color: isWinner ? '#FFD700' : '#EF4444',
          marginBottom: '0.25rem', fontSize: '1.4rem',
        }}>
          {isWinner ? 'YOU WIN!' : 'YOU LOST'}
        </h2>

        {/* Reason */}
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.82rem', marginBottom: '1.25rem' }}>
          {result.reason === 'forfeit'
            ? 'Opponent forfeited the game.'
            : isCut
              ? (result.cutResult?.cutFailed
                  ? 'Cut failed — opponent had a lower hand.'
                  : 'Round ended by 7 cut — lowest hand wins.')
              : isWinner
                ? 'You shed all your cards first!'
                : 'Opponent shed all their cards first.'}
        </p>

        {/* Cut scores (shown when round ended by 7) */}
        {isCut && Object.keys(scores).length > 0 && (
          <div style={{
            background: 'rgba(0,0,0,0.3)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 12, padding: '0.75rem 1rem',
            marginBottom: '1rem',
          }}>
            <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Hand Points
            </div>
            {Object.entries(scores).map(([pid, pts]) => {
              const isMe = pid === myId
              const u = users?.[pid]
              const isWin = pid === result.winnerId
              return (
                <div key={pid} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '0.3rem 0.25rem',
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                }}>
                  <span style={{ fontSize: '0.82rem', color: isMe ? '#fff' : 'rgba(255,255,255,0.6)', fontWeight: isMe ? 700 : 400 }}>
                    {isMe ? 'You' : (u?.username || pid?.slice(0, 8))}
                    {isWin && ' \uD83C\uDFC6'}
                  </span>
                  <span style={{
                    fontSize: '0.88rem', fontWeight: 800,
                    color: isWin ? '#10B981' : '#EF4444',
                  }}>
                    {pts} pts
                  </span>
                </div>
              )
            })}
          </div>
        )}

        {/* Rating change */}
        {ratingChange !== undefined && (
          <div style={{
            display: 'inline-block',
            background: 'rgba(255,215,0,0.12)',
            border: '1px solid rgba(255,215,0,0.3)',
            borderRadius: 20, padding: '0.3rem 1rem',
            color: '#FFD700', fontWeight: 700, fontSize: '0.82rem',
            marginBottom: '1.25rem',
          }}>
            New rating: {ratingChange}
          </div>
        )}

        {/* Action buttons — New Game / Main Menu / Share */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={() => navigate(`/room/${roomCode}`)}
          >
            New Game
          </button>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-ghost"
              style={{ flex: 1 }}
              onClick={() => navigate('/matatu')}
            >
              Main Menu
            </button>
            <button
              className="btn btn-ghost"
              style={{ flex: 1 }}
              onClick={handleShare}
            >
              Share \uD83D\uDCE4
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Opponent strip
// ---------------------------------------------------------------------------
function OpponentStrip({ playerId, handCount, isActive, users, cardBackStyle }) {
  const u = users?.[playerId]
  const isBot = playerId?.startsWith('bot_')
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem',
      width: '100%', maxWidth: 440,
    }}>
      {/* Profile pill */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.5rem',
        background: isActive ? 'rgba(167,139,250,0.2)' : 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(8px)',
        borderRadius: 20, padding: '0.3rem 0.75rem',
        border: isActive ? '1.5px solid rgba(167,139,250,0.6)' : '1px solid rgba(255,255,255,0.08)',
        transition: 'all 300ms',
      }}>
        <span style={{
          width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
          background: isBot ? '#6366f1' : (u?.avatar?.color || '#4c1d95'),
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '0.8rem', border: '1.5px solid rgba(255,255,255,0.2)',
        }}>
          {isBot ? '🤖' : (u?.avatar?.emoji || '👤')}
        </span>
        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: isActive ? '#A78BFA' : '#fff' }}>
          {isBot ? (u?.username || 'Computer') : (u?.username || playerId?.slice(0, 8))}
        </span>
        {isActive && (
          <span style={{ fontSize: '0.6rem', color: '#A78BFA', animation: 'pulse 1.5s ease infinite' }}>
            thinking...
          </span>
        )}
        <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.35)', marginLeft: 'auto' }}>
          {handCount} cards
        </span>
      </div>

      {/* Face-down hand */}
      <div style={{
        display: 'flex', justifyContent: 'center',
        height: 66, position: 'relative', maxWidth: '100%', overflow: 'hidden',
      }}>
        {Array.from({ length: Math.min(handCount, 10) }).map((_, i) => {
          const total = Math.min(handCount, 10)
          const rot = (i - (total - 1) / 2) * 2.5
          return (
            <div key={i} style={{
              width: 44, height: 62, borderRadius: 7, flexShrink: 0,
              background: cardBackStyle.bg,
              border: `2px solid ${cardBackStyle.border}`,
              boxShadow: '0 3px 8px rgba(0,0,0,0.5)',
              transform: `rotate(${rot}deg) translateY(${Math.abs(rot) * 0.4}px)`,
              marginLeft: i > 0 ? -18 : 0,
              transition: 'transform 300ms',
            }} />
          )
        })}
        {handCount > 10 && (
          <div style={{
            position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)',
            background: 'rgba(0,0,0,0.7)', color: '#A78BFA',
            borderRadius: 6, padding: '2px 6px', fontSize: '0.65rem', fontWeight: 800,
          }}>
            +{handCount - 10}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function MatatuGame() {
  const { code } = useParams()
  const me = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  const [view,         setView]         = useState(null)
  const [gameResult,   setGameResult]   = useState(null)
  const [selectedCard, setSelectedCard] = useState(null)
  const [log,          setLog]          = useState([])
  const [starting,     setStarting]     = useState(false)
  const [turnBegun,    setTurnBegun]    = useState(false)
  const [lastPlayedCard, setLastPlayedCard] = useState(null)
  const [notification, setNotification]   = useState(null)
  const [prefs]        = useState(() => getPreferences())
  const logEndRef      = useRef(null)
  const notifTimer     = useRef(null)

  const { data: roomData } = useQuery({
    queryKey: ['room', code],
    queryFn: () => api.get(`/rooms/${code}`),
  })
  const room = roomData?.room
  const users = {}
  room?.members?.forEach((m) => { users[m.id] = { avatar: m.avatar, username: m.username } })

  const socket    = getSocket()
  const isMyTurn  = view ? view.turnPlayerId === me?.id : false

  // Show a timed notification banner
  const showNotif = useCallback((type) => {
    setNotification({ type })
    clearTimeout(notifTimer.current)
    notifTimer.current = setTimeout(() => setNotification(null), 2200)
  }, [])

  // --- Socket setup ---------------------------------------------------------
  useEffect(() => {
    if (!socket) return
    sessionStorage.setItem('pz_active_room', code)
    sessionStorage.setItem('pz_active_game', 'matatu')
    socket.emit('matatu:rejoin', { roomCode: code })
    return () => {
      sessionStorage.removeItem('pz_active_room')
      sessionStorage.removeItem('pz_active_game')
    }
  }, [socket, code])

  useEffect(() => {
    if (!socket) return

    const onState = ({ roomCode: rc, view: v, generic: g }) => {
      if (rc !== code) return
      if (v) {
        setView(v)
        setLog(v.log || [])
        setSelectedCard(null)
        setTurnBegun(false)
        // Show notification for last event
        if (v.lastEvent?.type) showNotif(v.lastEvent.type)
      }
      if (g) {}
    }
    const onStarting = ({ roomCode: rc }) => {
      if (rc !== code) return
      sounds.countdown?.()
      toast.info('Game is starting!')
      setStarting(false)
    }
    const onGameover = (result) => {
      if (result.roomCode !== code) return
      result.winnerId === me?.id ? sounds.win?.() : sounds.lose?.()
      setGameResult(result)
    }
    const onError = ({ message }) => toast.error(message)

    socket.on('matatu:state',    onState)
    socket.on('matatu:starting', onStarting)
    socket.on('matatu:gameover', onGameover)
    socket.on('matatu:error',    onError)

    return () => {
      socket.off('matatu:state',    onState)
      socket.off('matatu:starting', onStarting)
      socket.off('matatu:gameover', onGameover)
      socket.off('matatu:error',    onError)
    }
  }, [socket, code, me?.id, showNotif])

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [log])

  // --- Actions --------------------------------------------------------------
  const handleStart = () => {
    setStarting(true)
    socket.emit('matatu:start', { roomCode: code })
  }
  const handleBeginTurn = () => {
    socket.emit('matatu:beginTurn', { roomCode: code })
    setTurnBegun(true)
  }
  const handleCardClick = (card) => {
    if (!isMyTurn || !turnBegun || !view || view.awaitingSuitPick) return
    if (!isCardPlayable(card)) return
    const sel = selectedCard?.rank === card.rank && selectedCard?.suit === card.suit
    setSelectedCard(sel ? null : card)
  }
  const handlePlaySelected = () => {
    if (!selectedCard) return
    setLastPlayedCard(selectedCard)
    setTimeout(() => setLastPlayedCard(null), 600)
    const isSpecial = ['8','J','Q','K','A'].includes(selectedCard.rank)
    isSpecial ? sounds.specialCard?.() : sounds.cardPlay?.()
    socket.emit('matatu:play', { roomCode: code, card: selectedCard })
    setSelectedCard(null)
  }
  const handleDraw = () => {
    sounds.cardDraw?.()
    socket.emit('matatu:draw', { roomCode: code })
    setSelectedCard(null)
  }
  const handleSuitPick = (suit) => {
    socket.emit('matatu:chooseSuit', { roomCode: code, suit })
  }
  const handleCut = () => {
    socket.emit('matatu:cut', { roomCode: code })
  }
  const handleForfeit = () => {
    if (window.confirm('Forfeit this game? You will lose.')) {
      socket.emit('matatu:forfeit', { roomCode: code })
    }
  }

  const isCardPlayable = (card) => {
    if (!view || !isMyTurn || !turnBegun || view.awaitingSuitPick) return false
    if (card.rank === '8') return true
    if (view.pendingDraws > 0) {
      if (card.rank === '2' || card.rank === '3') return true
      if (card.rank === 'A' && card.suit === SPADE) return true
      return false
    }
    return card.rank === view.activeRank || card.suit === view.activeSuit
  }

  // --- Waiting screen -------------------------------------------------------
  if (!view && !gameResult) {
    return (
      <div style={{
        minHeight: '100dvh',
        background: 'radial-gradient(ellipse at center,#1a1535 0%,#0d0b20 50%,#050408 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>🃏</div>
          <h2 style={{ fontFamily: 'Orbitron, sans-serif', color: '#A78BFA', marginBottom: '0.5rem' }}>
            MATATU
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '1.5rem' }}>
            Waiting for the host to start...
          </p>
          {room?.isHost && (
            <button
              className="btn btn-primary btn-lg"
              onClick={handleStart}
              disabled={starting}
            >
              {starting ? <span className="spinner spinner-sm" /> : '\u25B6 Start Game'}
            </button>
          )}
          <div style={{ marginTop: '1rem' }}>
            <Link to={`/room/${code}`} className="btn btn-ghost btn-sm">
              {'\u2190'} Back to Room
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const myHand        = view?.yourHand || []
  const opponents     = view?.playerIds?.filter((p) => p !== me?.id) || []
  const isSpectator   = view && !view.playerIds?.includes(me?.id)
  const drawPileCount = view?.drawPileSize ?? 0
  const topCard       = view?.topCard
  const activeSuit    = view?.activeSuit
  const tableBg       = getTableBg(prefs.tableBg)
  const cardBackStyle = getCardBackStyle(prefs.cardBack)
  const myHandTotal   = handTotal(myHand)

  return (
    <div style={{
      height: '100dvh',
      background: tableBg,
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden', position: 'relative', userSelect: 'none',
    }}>

      {/* === OVERLAYS === */}
      {gameResult && (
        <GameOverScreen
          result={gameResult}
          myId={me?.id}
          navigate={navigate}
          roomCode={code}
          users={users}
        />
      )}
      {view?.awaitingSuitPick && isMyTurn && (
        <SuitPicker onPick={handleSuitPick} />
      )}

      {/* === TOP BAR === */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.4rem 0.75rem',
        background: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(167,139,250,0.12)',
        flexShrink: 0, zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link to="/matatu" style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', textDecoration: 'none' }}>
            {'\u2190'}
          </Link>
          <span style={{
            fontFamily: 'Orbitron, sans-serif', fontWeight: 800,
            fontSize: '0.78rem', color: '#A78BFA', letterSpacing: '0.1em',
          }}>
            MATATU
          </span>
          <span style={{
            fontSize: '0.62rem', background: 'rgba(167,139,250,0.12)',
            borderRadius: 4, padding: '1px 5px', color: 'rgba(255,255,255,0.35)',
          }}>
            {code}
          </span>
          {view?.ruleMode === 'joker_challenge' && (
            <span style={{
              fontSize: '0.6rem', background: 'rgba(236,72,153,0.2)',
              borderRadius: 4, padding: '1px 5px', color: '#EC4899',
            }}>
              JOKER
            </span>
          )}
          {isSpectator && (
            <span style={{ fontSize: '0.62rem', color: '#38BDF8' }}>Watching</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <SoundToggle size="xs" />
          {!isSpectator && (
            <button
              onClick={handleForfeit}
              style={{
                fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)',
                background: 'none', border: 'none', cursor: 'pointer',
              }}
            >
              Quit
            </button>
          )}
        </div>
      </div>

      {/* === SECTION 1 — OPPONENT === */}
      <div style={{
        flexShrink: 0, padding: '0.4rem 0.75rem 0.2rem',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '0.3rem', zIndex: 5,
      }}>
        {opponents.map((pid) => (
          <OpponentStrip
            key={pid}
            playerId={pid}
            handCount={view?.others?.[pid] ?? 0}
            isActive={view?.turnPlayerId === pid}
            users={users}
            cardBackStyle={cardBackStyle}
          />
        ))}
      </div>

      {/* === SECTION 2 — CENTRE TABLE === */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: '1.25rem', position: 'relative', minHeight: 0,
      }}>

        {/* Watermark */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none', opacity: 0.04,
          fontFamily: 'Orbitron, sans-serif',
          fontSize: 'clamp(2rem,10vw,5rem)', fontWeight: 900,
          color: '#A78BFA', letterSpacing: '0.3em',
        }}>
          MATATU
        </div>

        {/* Special card notification */}
        <SpecialNotification event={notification} />

        {/* Pending penalty */}
        {view?.pendingDraws > 0 && !notification && (
          <div style={{
            position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(239,68,68,0.9)', border: '1.5px solid #EF4444',
            borderRadius: 20, padding: '0.25rem 0.9rem',
            fontSize: '0.78rem', fontWeight: 800, color: '#fff',
            boxShadow: '0 0 16px rgba(239,68,68,0.5)',
            animation: 'pulse 1s ease infinite', whiteSpace: 'nowrap', zIndex: 20,
          }}>
            Pick {view.pendingDraws} cards!
          </div>
        )}

        {/* Suit selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {SUITS.map((s) => (
            <button
              key={s}
              onClick={view?.awaitingSuitPick && isMyTurn ? () => handleSuitPick(s) : undefined}
              style={{
                width: 34, height: 34, borderRadius: 8,
                background: activeSuit === s
                  ? (isRedSuit(s) ? 'rgba(239,68,68,0.25)' : 'rgba(167,139,250,0.2)')
                  : 'rgba(0,0,0,0.4)',
                border: activeSuit === s
                  ? `2px solid ${isRedSuit(s) ? '#EF4444' : '#A78BFA'}`
                  : '1px solid rgba(255,255,255,0.1)',
                cursor: view?.awaitingSuitPick && isMyTurn ? 'pointer' : 'default',
                fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: suitColor(s), fontWeight: 700,
                transform: view?.awaitingSuitPick && isMyTurn ? 'scale(1.15)' : 'scale(1)',
                boxShadow: activeSuit === s
                  ? `0 0 10px ${isRedSuit(s) ? 'rgba(239,68,68,0.4)' : 'rgba(167,139,250,0.4)'}`
                  : 'none',
                transition: 'all 150ms',
              }}
            >
              {s}
            </button>
          ))}
          {view?.awaitingSuitPick && isMyTurn && (
            <div style={{ fontSize: '0.56rem', color: '#A78BFA', textAlign: 'center', fontWeight: 700 }}>
              PICK
            </div>
          )}
        </div>

        {/* Draw pile */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
          <button
            onClick={isMyTurn && turnBegun && !view?.awaitingSuitPick ? handleDraw : undefined}
            style={{
              background: 'none', border: 'none',
              cursor: isMyTurn && turnBegun ? 'pointer' : 'default',
              transform: isMyTurn && turnBegun ? 'scale(1.04)' : 'scale(1)',
              transition: 'transform 150ms',
              filter: isMyTurn && turnBegun
                ? 'drop-shadow(0 0 12px rgba(167,139,250,0.5))'
                : 'none',
            }}
          >
            <CardStack count={drawPileCount} cardBackStyle={cardBackStyle} />
          </button>
          <span style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', fontWeight: 600 }}>
            DRAW
          </span>
        </div>

        {/* Discard pile */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', position: 'relative' }}>
          <div style={{
            padding: 5, borderRadius: 14,
            background: 'rgba(0,0,0,0.3)',
            border: '2.5px solid rgba(167,139,250,0.4)',
            boxShadow: '0 0 24px rgba(167,139,250,0.25), inset 0 0 10px rgba(0,0,0,0.3)',
          }}>
            <PlayingCard card={topCard} animClass="card-anim-opp" />
          </div>
          {/* Active suit badge */}
          {activeSuit && (
            <div style={{
              position: 'absolute', top: -8, right: -8,
              width: 26, height: 26, borderRadius: '50%',
              background: isRedSuit(activeSuit) ? '#EF4444' : '#1e1b4b',
              border: '2px solid rgba(255,255,255,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.85rem', color: isRedSuit(activeSuit) ? '#fff' : '#A78BFA',
              fontWeight: 800, zIndex: 5,
            }}>
              {activeSuit}
            </div>
          )}
          <span style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', fontWeight: 600 }}>
            DISCARD
          </span>
        </div>

        {/* Turn indicator */}
        <div style={{
          position: 'absolute', bottom: 6, left: '50%', transform: 'translateX(-50%)',
          pointerEvents: 'none',
        }}>
          {isMyTurn ? (
            <div style={{
              background: 'rgba(167,139,250,0.15)',
              border: '1px solid rgba(167,139,250,0.5)',
              borderRadius: 20, padding: '0.18rem 0.8rem',
              fontSize: '0.72rem', color: '#A78BFA', fontWeight: 700,
            }}>
              YOUR TURN
            </div>
          ) : (
            <div style={{
              background: 'rgba(0,0,0,0.4)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 20, padding: '0.18rem 0.8rem',
              fontSize: '0.68rem', color: 'rgba(255,255,255,0.35)',
            }}>
              {users[view?.turnPlayerId]?.username || '...'}
            </div>
          )}
        </div>
      </div>

      {/* === SECTION 3 — PLAYER HAND === */}
      <div style={{
        flexShrink: 0,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(167,139,250,0.1)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        zIndex: 10,
      }}>
        {/* Player info + action buttons */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.4rem 0.75rem 0.25rem', gap: '0.5rem',
        }}>
          {/* My profile + hand total */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
            <span style={{
              width: 28, height: 28, borderRadius: '50%',
              background: me?.avatar?.color || '#4c1d95',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.8rem', border: '2px solid rgba(255,255,255,0.2)', flexShrink: 0,
            }}>
              {me?.avatar?.emoji || '👤'}
            </span>
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#fff', lineHeight: 1 }}>
                {me?.username || 'You'}
              </div>
              <div style={{ fontSize: '0.58rem', color: 'rgba(255,255,255,0.35)' }}>
                {myHand.length} cards &middot; {myHandTotal} pts
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {isMyTurn && !turnBegun && (
              <button
                onClick={handleBeginTurn}
                style={{
                  padding: '0.35rem 0.85rem', borderRadius: 20,
                  background: 'linear-gradient(135deg,#7c3aed,#4c1d95)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.75rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(124,58,237,0.6)',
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
                  padding: '0.35rem 0.85rem', borderRadius: 20,
                  background: 'linear-gradient(135deg,#10B981,#059669)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.75rem', fontWeight: 800,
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
                  padding: '0.35rem 0.85rem', borderRadius: 20,
                  background: 'rgba(255,255,255,0.08)',
                  color: 'rgba(255,255,255,0.6)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600,
                }}
              >
                Draw
              </button>
            )}
            {isMyTurn && turnBegun && view?.canCut && (
              <button
                onClick={handleCut}
                style={{
                  padding: '0.35rem 0.85rem', borderRadius: 20,
                  background: 'linear-gradient(135deg,#F59E0B,#EF4444)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.75rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(245,158,11,0.5)',
                }}
                title="Cut the round with your 7 — lowest hand points wins"
              >
                {'\u2702\uFE0F'} CUT!
              </button>
            )}
          </div>
        </div>

        {/* Hand — horizontal scrollable */}
        <div style={{
          display: 'flex', gap: '0.3rem', overflowX: 'auto',
          padding: '0.2rem 0.75rem 0.55rem',
          scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch',
          justifyContent: myHand.length <= 5 ? 'center' : 'flex-start',
        }}>
          {myHand.map((card, i) => {
            const playable = isCardPlayable(card)
            const sel = selectedCard?.rank === card.rank && selectedCard?.suit === card.suit
            const wasPlayed = lastPlayedCard?.rank === card.rank && lastPlayedCard?.suit === card.suit
            return (
              <div
                key={`${card.rank}${card.suit}-${i}`}
                style={{
                  transform: sel ? 'translateY(-10px)' : 'translateY(0)',
                  transition: 'transform 150ms cubic-bezier(0.34,1.56,0.64,1)',
                  opacity: isMyTurn && turnBegun && !playable && !sel ? 0.45 : 1,
                  filter: playable && isMyTurn && turnBegun
                    ? 'drop-shadow(0 0 8px rgba(167,139,250,0.7))'
                    : 'none',
                  flexShrink: 0,
                }}
              >
                <PlayingCard
                  card={card}
                  onClick={() => handleCardClick(card)}
                  selected={sel}
                  playable={isMyTurn && turnBegun && playable}
                  animClass={wasPlayed ? 'card-anim-play' : 'card-anim-deal'}
                />
              </div>
            )
          })}
          {myHand.length === 0 && (
            <p style={{
              fontSize: '0.78rem', color: 'rgba(255,255,255,0.2)',
              alignSelf: 'center', padding: '1rem',
            }}>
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
