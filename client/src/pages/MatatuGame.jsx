/**
 * MatatuGame.jsx — full Matatu game screen
 *
 * Receives socket events:
 *   matatu:starting   → { roomCode, playerIds, startingPlayerId }
 *   matatu:state      → { roomCode, view } or { roomCode, generic }
 *   matatu:gameover   → { roomCode, winnerId, reason, newRatings }
 *   matatu:error      → { message }
 *
 * Emits:
 *   matatu:start      → { roomCode }
 *   matatu:rejoin     → { roomCode }
 *   matatu:beginTurn  → { roomCode }
 *   matatu:play       �� { roomCode, card, suitChoice? }
 *   matatu:chooseSuit → { roomCode, suit }
 *   matatu:draw       → { roomCode }
 *   matatu:forfeit    → { roomCode }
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
import { sounds } from '../lib/sounds'
import '../components/CardAnimations.css'

// ─── card appearance helpers ─────────────────────────────────────────────────
const SUIT_COLOR = { '♠': '#e2e8f0', '♣': '#e2e8f0', '♥': '#f87171', '♦': '#f87171' }
const SPECIAL_RANKS = new Set(['8', 'J', 'Q', 'K', 'A', '1'])

function CardFace({ card, onClick, selected, playable, small, animClass }) {
  if (!card) return null
  const color   = SUIT_COLOR[card.suit] || '#e2e8f0'
  const isSpecial = SPECIAL_RANKS.has(card.rank)
  const size    = small ? 44 : 70
  return (
    <button
      onClick={onClick}
      className={animClass || ''}
      style={{
        width: size, height: size * 1.4,
        borderRadius: 8,
        border: selected
          ? '2.5px solid var(--cyan)'
          : playable
          ? '1.5px solid rgba(139,92,246,0.6)'
          : '1.5px solid #2a3a55',
        background: selected
          ? 'rgba(34,211,238,0.15)'
          : playable
          ? 'rgba(139,92,246,0.1)'
          : '#111827',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        cursor: onClick && playable ? 'pointer' : 'default',
        transform: selected ? 'translateY(-12px) scale(1.08)' : playable ? 'translateY(-3px)' : 'none',
        transition: 'transform 150ms var(--spring), border 150ms ease, box-shadow 150ms ease',
        flexShrink: 0,
        boxShadow: selected
          ? '0 6px 24px rgba(34,211,238,0.5)'
          : playable && isSpecial
          ? '0 0 12px rgba(245,158,11,0.4)'
          : playable
          ? '0 2px 10px rgba(139,92,246,0.3)'
          : '0 2px 6px rgba(0,0,0,0.4)',
        opacity: !onClick || playable ? 1 : 0.5,
        position: 'relative',
      }}
    >
      {/* Special card corner indicator */}
      {isSpecial && !small && (
        <div style={{
          position: 'absolute', top: 2, right: 3,
          width: 6, height: 6, borderRadius: '50%',
          background: 'var(--gold)',
          boxShadow: '0 0 4px var(--gold)',
        }} />
      )}
      <span style={{ fontSize: small ? '0.75rem' : '1.1rem', fontWeight: 700, color, lineHeight: 1 }}>
        {card.rank}
      </span>
      <span style={{ fontSize: small ? '1rem' : '1.4rem', lineHeight: 1 }}>{card.suit}</span>
    </button>
  )
}

function CardBack({ small }) {
  const size = small ? 44 : 70
  return (
    <div
      style={{
        width: size,
        height: size * 1.4,
        borderRadius: 8,
        border: '1.5px solid #2a3a55',
        background: 'repeating-linear-gradient(45deg,#1a2235 0px,#1a2235 4px,#111827 4px,#111827 8px)',
        flexShrink: 0,
      }}
    />
  )
}

function CardStack({ count, small }) {
  return (
    <div style={{ position: 'relative', width: small ? 44 : 70, height: (small ? 44 : 70) * 1.4 }}>
      {[...Array(Math.min(count, 3))].map((_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: i * 3,
            left: i * 2,
            width: '100%',
            height: '100%',
            borderRadius: 8,
            border: '1.5px solid #2a3a55',
            background: 'repeating-linear-gradient(45deg,#1a2235 0px,#1a2235 4px,#111827 4px,#111827 8px)',
          }}
        />
      ))}
      {count > 0 && (
        <span
          style={{
            position: 'absolute',
            bottom: 4,
            right: 4,
            background: '#1a2235',
            color: '#94a3b8',
            fontSize: '0.6rem',
            fontWeight: 700,
            borderRadius: 4,
            padding: '0 3px',
          }}
        >
          {count}
        </span>
      )}
    </div>
  )
}

// ─── suit picker overlay ─────────────────────────────────────────────────────
const SUITS = ['♠', '♥', '♦', '♣']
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

// ─── game-over overlay ───────────────────────────────────────────────────────
function GameOverScreen({ result, myId, navigate, roomCode }) {
  const isWinner = result.winnerId === myId
  const ratingChange = result.newRatings?.[myId]
  return (
    <div className="overlay">
      <div className="modal" style={{ textAlign: 'center', maxWidth: 360 }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>
          {isWinner ? '🏆' : '💀'}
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

// ─── opponent strip ──────────────────────────────────────────────────────────
function OpponentStrip({ playerId, handCount, isActive, users }) {
  const u = users?.[playerId]
  const isBot = playerId?.startsWith('bot_')
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.5rem 1rem',
        borderRadius: 12,
        background: isActive ? 'rgba(245,158,11,.12)' : 'transparent',
        border: isActive ? '1.5px solid rgba(245,158,11,.4)' : '1.5px solid transparent',
        minWidth: 80,
        transition: 'all 250ms',
      }}
    >
      <span
        className="avatar"
        style={{ background: isBot ? '#6366f1' : (u?.avatar?.color || '#333'), width: 36, height: 36, fontSize: '1rem' }}
      >
        {isBot ? '🤖' : (u?.avatar?.emoji || '👤')}
      </span>
      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: isActive ? 'var(--gold)' : 'var(--text-secondary)' }}>
        {isBot ? (u?.username || 'Computer') : (u?.username || playerId?.slice(0, 6))}
      </span>
      {isBot && <span className="badge badge-purple text-xs" style={{ fontSize: '0.6rem' }}>🤖 BOT</span>}
      <CardStack count={handCount} small />
    </div>
  )
}

// ─── main component ──────────────────────────────────────────────────────────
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

  // ── Socket events ──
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

  // ── Socket event handlers ──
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

  // ── Actions ──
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

  // ── Render: waiting for game to start ──
  if (!view && !gameResult) {
    return (
      <div className="page flex-center flex-col gap-lg" style={{ minHeight: 'calc(100dvh - 60px)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🃏</div>
          <h2 style={{ marginBottom: '0.5rem' }}>Matatu</h2>
          <p className="text-secondary">Waiting for the host to start…</p>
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
                {starting ? <span className="spinner spinner-sm" /> : '▶ Start Game'}
              </button>
            </div>
          )}
          <div style={{ marginTop: '1rem' }}>
            <Link to={`/room/${code}`} className="btn btn-ghost btn-sm">← Back to Room</Link>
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
  const activeSuit = view?.activeSuit

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: '#080c14',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* ── Game over overlay ── */}
      {gameResult && (
        <GameOverScreen
          result={gameResult}
          myId={me?.id}
          navigate={navigate}
          roomCode={code}
        />
      )}

      {/* ── Suit picker overlay ── */}
      {view?.awaitingSuitPick && isMyTurn && (
        <SuitPicker onPick={handleSuitPick} />
      )}

      {/* ── Top bar ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1rem',
          borderBottom: '1px solid #1a2235',
          background: 'rgba(8,12,20,.95)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.2rem' }}>🃏</span>
          <span style={{ fontWeight: 700, color: 'var(--gold)' }}>Matatu</span>
          <span className="badge badge-muted text-xs">{code}</span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {isSpectator && <SpectatorBanner />}
          {!isSpectator && <button className="btn btn-ghost btn-sm" onClick={handleForfeit}>Forfeit</button>}
          <SoundToggle />
        </div>
      </div>

      {/* ── Opponents row ── */}
      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          overflowX: 'auto',
          padding: '0.75rem 1rem',
          borderBottom: '1px solid #1a2235',
          flexShrink: 0,
          scrollbarWidth: 'none',
        }}
      >
        {opponents.map((pid) => (
          <OpponentStrip
            key={pid}
            playerId={pid}
            handCount={view?.others?.[pid] ?? 0}
            isActive={view?.turnPlayerId === pid}
            users={users}
          />
        ))}
      </div>

      {/* ── Centre table ── */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1.5rem',
          padding: '1rem',
          position: 'relative',
        }}
      >
        {/* Active suit indicator */}
        {activeSuit && topCard?.rank === '8' && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              background: '#1a2235',
              border: '1px solid #2a3a55',
              borderRadius: 8,
              padding: '0.3rem 0.75rem',
              fontSize: '0.8rem',
              color: SUIT_COLOR[activeSuit],
              fontWeight: 700,
            }}
          >
            Suit: {activeSuit}
          </div>
        )}

        {/* Draw pile */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
          <CardStack count={drawPileCount} />
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Draw pile</span>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{drawPileCount} left</span>
        </div>

        {/* Match pile (top card) */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
          <div style={{
            padding: 4, borderRadius: 12,
            border: '2px solid rgba(34,211,238,0.35)',
            background: 'rgba(34,211,238,0.06)',
          }}>
            <CardFace card={topCard} animClass="card-anim-opp" />
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Match pile</span>
          {activeSuit && (
            <span style={{ fontSize: '0.8rem', color: SUIT_COLOR[activeSuit], fontWeight: 700 }}>
              {activeSuit}
            </span>
          )}
        </div>

        {/* Turn / action status */}
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {isMyTurn ? (
            <span
              style={{
                background: 'rgba(245,158,11,.15)',
                border: '1px solid rgba(245,158,11,.4)',
                borderRadius: 20,
                padding: '0.25rem 0.9rem',
                fontSize: '0.8rem',
                color: 'var(--gold)',
                fontWeight: 700,
              }}
            >
              ⭐ Your turn
            </span>
          ) : (
            <span
              style={{
                background: 'rgba(255,255,255,.04)',
                border: '1px solid #2a3a55',
                borderRadius: 20,
                padding: '0.25rem 0.9rem',
                fontSize: '0.8rem',
                color: 'var(--text-muted)',
              }}
            >
              Waiting for {users[view?.turnPlayerId]?.username || '…'}
            </span>
          )}
        </div>
      </div>

      {/* ── Log strip ── */}
      <div
        style={{
          height: 48,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '0 1rem',
          borderTop: '1px solid #1a2235',
          background: '#0b0f1a',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          flexShrink: 0,
          scrollbarWidth: 'none',
        }}
      >
        {log.slice(-4).map((l, i) => (
          <p key={i} style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {l}
          </p>
        ))}
        <div ref={logEndRef} />
      </div>

      {/* ── My hand + controls ── */}
      <div
        style={{
          borderTop: '1px solid #1a2235',
          background: 'rgba(8,12,20,.98)',
          padding: '0.75rem 1rem',
          flexShrink: 0,
        }}
      >
        {/* Controls row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.6rem',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Step 1: begin turn (apply any pending penalties) */}
            {isMyTurn && !turnBegun && (
              <button className="btn btn-primary btn-sm" onClick={handleBeginTurn}>
                Begin Turn
              </button>
            )}
            {/* Step 2: play selected card */}
            {isMyTurn && turnBegun && selectedCard && (
              <button className="btn btn-primary btn-sm" onClick={handlePlaySelected}>
                Play {selectedCard.rank}{selectedCard.suit}
              </button>
            )}
            {/* Draw */}
            {isMyTurn && turnBegun && !view?.awaitingSuitPick && (
              <button className="btn btn-ghost btn-sm" onClick={handleDraw}>
                Draw
              </button>
            )}
            {/* Cut — only shown when canCut is true */}
            {isMyTurn && turnBegun && view?.canCut && (
              <button
                className="btn btn-sm"
                style={{ background: 'linear-gradient(135deg,#F59E0B,#EF4444)', color:'#fff', border:'none' }}
                onClick={() => socket?.emit('matatu:cut', { roomCode: code })}
                title="Use 7 of Spades to cut and win if your hand is lowest"
              >
                ✂️ Cut!
              </button>
            )}
            {/* Pending penalty indicator */}
            {view?.pendingDraws > 0 && (
              <span className="badge badge-red" style={{ alignSelf:'center' }}>
                Pick {view.pendingDraws} cards!
              </span>
            )}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {myHand.length} card{myHand.length !== 1 ? 's' : ''} in hand
          </span>
        </div>

        {/* Hand */}
        <div
          style={{
            display: 'flex',
            gap: '0.4rem',
            overflowX: 'auto',
            paddingBottom: '0.25rem',
            scrollbarWidth: 'thin',
          }}
        >
          {myHand.map((card, i) => {
            const playable = isCardPlayable(card)
            const sel = selectedCard?.rank === card.rank && selectedCard?.suit === card.suit
            const wasPlayed = lastPlayedCard?.rank === card.rank && lastPlayedCard?.suit === card.suit
            return (
              <CardFace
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
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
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
