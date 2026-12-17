/**
 * LudoGame.jsx -- full Ludo board game UI (PlayZone Uganda)
 * Dark purple/navy theme matching PlayZone identity.
 */
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import { getSocket } from '../lib/socket'
import api from '../lib/api'
import { toast } from '../store/uiStore'
import LudoBoard from '../components/LudoBoard'
import InGameChat from '../components/InGameChat'
import DiceRoller from '../components/DiceRoller'
import SoundToggle from '../components/SoundToggle'
import { sounds } from '../lib/sounds'

const COLOR_STYLE = {
  red:    { bg: '#ef4444', glow: 'rgba(239,68,68,0.4)',   text: '#fff' },
  green:  { bg: '#22c55e', glow: 'rgba(34,197,94,0.4)',   text: '#fff' },
  yellow: { bg: '#eab308', glow: 'rgba(234,179,8,0.4)',   text: '#000' },
  blue:   { bg: '#3b82f6', glow: 'rgba(59,130,246,0.4)',  text: '#fff' },
}
const HOME_POS = 999

// --- Game over overlay -------------------------------------------------------
function GameOver({ result, myId, navigate, roomCode }) {
  const isWinner = result.winnerId === myId
  return (
    <div className="overlay">
      <div className="modal" style={{ textAlign: 'center', maxWidth: 340 }}>
        <div style={{ fontSize: '4rem', marginBottom: '0.5rem' }}>
          {isWinner ? '🏆' : '💀'}
        </div>
        <h2 style={{
          color: isWinner ? '#FFD700' : '#EF4444',
          fontFamily: 'Orbitron, sans-serif',
          marginBottom: '0.25rem',
        }}>
          {isWinner ? 'You Win!' : 'You Lost'}
        </h2>
        {result.newRatings?.[myId] && (
          <div style={{
            display: 'inline-block',
            background: 'rgba(255,215,0,0.15)',
            border: '1px solid rgba(255,215,0,0.4)',
            borderRadius: 20, padding: '0.3rem 1rem',
            color: '#FFD700', fontWeight: 700, fontSize: '0.88rem',
            marginBottom: '1.25rem',
          }}>
            New rating: {result.newRatings[myId]}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate(`/room/${roomCode}`)}>
            Rematch
          </button>
          <button className="btn btn-ghost" onClick={() => navigate('/lobby')}>
            Lobby
          </button>
        </div>
      </div>
    </div>
  )
}

// --- Player pill in top bar --------------------------------------------------
function PlayerPill({ pid, color, users, isActive, pieces }) {
  const s = COLOR_STYLE[color] || COLOR_STYLE.red
  const homeCount = (pieces || []).filter(p => p === HOME_POS).length
  const isBot = pid?.startsWith('bot_')
  const u = users[pid]
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '0.4rem',
      padding: '0.3rem 0.6rem', borderRadius: 20,
      background: isActive ? `${s.bg}22` : 'rgba(0,0,0,0.4)',
      border: `1.5px solid ${isActive ? s.bg : 'rgba(255,255,255,0.08)'}`,
      boxShadow: isActive ? `0 0 12px ${s.glow}` : 'none',
      transition: 'all 250ms', flexShrink: 0,
    }}>
      <div style={{
        width: 10, height: 10, borderRadius: '50%',
        background: s.bg, flexShrink: 0,
        boxShadow: isActive ? `0 0 6px ${s.glow}` : 'none',
      }} />
      <span style={{
        fontSize: '0.72rem', fontWeight: 700,
        color: isActive ? s.bg : 'rgba(255,255,255,0.6)',
      }}>
        {isBot ? (u?.username || 'Bot') : (u?.username || pid?.slice(-4))}
      </span>
      {isActive && (
        <span style={{ fontSize: '0.6rem', color: s.bg }}>rolling...</span>
      )}
      <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.35)', marginLeft: 2 }}>
        {homeCount}/4
      </span>
    </div>
  )
}

// --- Main component ----------------------------------------------------------
export default function LudoGame() {
  const { code } = useParams()
  const me = useAuthStore(s => s.user)
  const navigate = useNavigate()

  const [view, setView] = useState(null)
  const [gameResult, setGameResult] = useState(null)
  const [rolling, setRolling] = useState(false)
  const prevViewRef = useRef(null)
  const logEndRef = useRef(null)

  const { data: roomData } = useQuery({
    queryKey: ['room', code],
    queryFn: () => api.get(`/rooms/${code}`),
  })
  const room = roomData?.room
  const users = {}
  room?.members?.forEach(m => { users[m.id] = m })

  const socket = getSocket()
  const myColor = view?.colorOf?.[me?.id]
  const isMyTurn = view?.turnPlayerId === me?.id

  useEffect(() => {
    if (!socket) return
    sessionStorage.setItem('pz_active_room', code)
    sessionStorage.setItem('pz_active_game', 'ludo')
    socket.emit('ludo:rejoin', { roomCode: code })

    const onState = ({ view: v }) => {
      if (!v) return
      // Sound on piece move
      if (prevViewRef.current && v.pieces) {
        const myC = v.colorOf?.[me?.id]
        if (myC && prevViewRef.current.pieces?.[myC]) {
          const prev = prevViewRef.current.pieces[myC]
          const curr = v.pieces[myC]
          if (curr.some((p, i) => p !== prev[i])) sounds.pieceMove?.()
        }
      }
      prevViewRef.current = v
      setView(v)
    }
    const onGameover = g => {
      g.winnerId === me?.id ? sounds.win?.() : sounds.lose?.()
      setGameResult(g)
    }
    const onErr = e => toast.error(e.message)

    socket.on('ludo:state',    onState)
    socket.on('ludo:gameover', onGameover)
    socket.on('ludo:error',    onErr)
    return () => {
      socket.off('ludo:state',    onState)
      socket.off('ludo:gameover', onGameover)
      socket.off('ludo:error',    onErr)
      sessionStorage.removeItem('pz_active_room')
      sessionStorage.removeItem('pz_active_game')
    }
  }, [socket, code, me?.id])

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [view?.log])

  const handleStart = () => socket?.emit('ludo:start', { roomCode: code })
  const handleRoll  = () => {
    if (rolling) return
    setRolling(true)
    sounds.diceRoll?.()
    setTimeout(() => { setRolling(false); sounds.diceLand?.() }, 700)
    socket?.emit('ludo:roll', { roomCode: code })
  }
  const handleMove    = (pieceIndex) => socket?.emit('ludo:move', { roomCode: code, pieceIndex })
  const handleForfeit = () => {
    if (window.confirm('Forfeit this game? You will lose.')) {
      socket?.emit('ludo:forfeit', { roomCode: code })
    }
  }

  // --- Waiting screen --------------------------------------------------------
  if (!view && !gameResult) {
    return (
      <div style={{
        minHeight: '100dvh',
        background: 'radial-gradient(ellipse at center, #1a1535 0%, #0d0b20 50%, #050408 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>🎲</div>
          <h2 style={{ fontFamily: 'Orbitron, sans-serif', color: '#A78BFA', marginBottom: '0.5rem' }}>
            LUDO
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.5)' }}>Waiting for the host to start...</p>
          {room?.isHost && (
            <button
              className="btn btn-primary btn-lg"
              style={{ marginTop: '1.5rem' }}
              onClick={handleStart}
            >
              Start Game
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

  const availableMoves = view?.availableMoves || []
  const canRoll = isMyTurn && view?.dice === null
  const canMove = isMyTurn && view?.dice !== null && availableMoves.length > 0

  return (
    <div style={{
      height: '100dvh',
      background: 'radial-gradient(ellipse at center, #1a1535 0%, #0d0b20 60%, #050408 100%)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {gameResult && (
        <GameOver result={gameResult} myId={me?.id} navigate={navigate} roomCode={code} />
      )}

      {/* === TOP BAR === */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.5rem 0.75rem',
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(167,139,250,0.15)',
        flexShrink: 0, zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link to="/lobby" style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', textDecoration: 'none' }}>
            {'\u2190'}
          </Link>
          <span style={{
            fontFamily: 'Orbitron, sans-serif', fontWeight: 800,
            fontSize: '0.8rem', color: '#A78BFA', letterSpacing: '0.1em',
          }}>
            LUDO
          </span>
          <span style={{
            fontSize: '0.65rem',
            background: 'rgba(167,139,250,0.15)', borderRadius: 4,
            padding: '1px 5px', color: 'rgba(255,255,255,0.4)',
          }}>
            {code}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <SoundToggle size="xs" />
          <button
            onClick={handleForfeit}
            style={{
              fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)',
              background: 'none', border: 'none', cursor: 'pointer',
            }}
          >
            Quit
          </button>
        </div>
      </div>

      {/* === PLAYER STRIPS === */}
      <div style={{
        flexShrink: 0, padding: '0.4rem 0.75rem',
        display: 'flex', gap: '0.4rem', overflowX: 'auto',
        scrollbarWidth: 'none',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
      }}>
        {view?.playerIds?.map(pid => {
          const color = view.colorOf[pid]
          return (
            <PlayerPill
              key={pid}
              pid={pid}
              color={color}
              users={users}
              isActive={view.turnPlayerId === pid}
              pieces={view.pieces?.[color]}
            />
          )
        })}
      </div>

      {/* === BOARD === */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '0.5rem', minHeight: 0,
        position: 'relative',
      }}>
        {/* Watermark */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none', opacity: 0.03,
          fontFamily: 'Orbitron, sans-serif',
          fontSize: 'clamp(2rem, 10vw, 4rem)', fontWeight: 900,
          color: '#A78BFA', letterSpacing: '0.3em',
        }}>
          PLAYZONE
        </div>
        {view && (
          <LudoBoard
            pieces={view.pieces}
            colorOf={view.colorOf}
            myId={me?.id}
            availableMoves={isMyTurn ? availableMoves : []}
            onMove={handleMove}
            isMyTurn={isMyTurn}
          />
        )}
      </div>

      {/* === LOG STRIP === */}
      <div style={{
        height: 36, overflowY: 'auto', overflowX: 'hidden',
        padding: '0 0.75rem',
        background: 'rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
        flexShrink: 0, scrollbarWidth: 'none',
      }}>
        {(view?.log || []).slice(-2).map((l, i) => (
          <p key={i} style={{
            fontSize: '0.65rem', color: 'rgba(255,255,255,0.35)', lineHeight: 1.4, margin: 0,
          }}>
            {l}
          </p>
        ))}
        <div ref={logEndRef} />
      </div>

      {/* === CONTROLS (bottom) === */}
      <div style={{
        flexShrink: 0,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(167,139,250,0.12)',
        padding: '0.6rem 0.75rem',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}>
        {isMyTurn ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* My color indicator */}
            {myColor && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '0.3rem',
                padding: '0.25rem 0.6rem', borderRadius: 20,
                background: `${COLOR_STYLE[myColor]?.bg}22`,
                border: `1px solid ${COLOR_STYLE[myColor]?.bg}66`,
              }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: COLOR_STYLE[myColor]?.bg,
                }} />
                <span style={{ fontSize: '0.7rem', color: COLOR_STYLE[myColor]?.bg, fontWeight: 700 }}>
                  YOUR TURN
                </span>
              </div>
            )}

            {/* Roll button */}
            {canRoll && (
              <button
                onClick={handleRoll}
                disabled={rolling}
                style={{
                  padding: '0.4rem 1rem', borderRadius: 20,
                  background: 'linear-gradient(135deg,#7c3aed,#4c1d95)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  fontSize: '0.82rem', fontWeight: 800,
                  boxShadow: '0 0 16px rgba(124,58,237,0.5)',
                  animation: 'pulse 1.5s ease infinite',
                  opacity: rolling ? 0.7 : 1,
                }}
              >
                {rolling ? 'Rolling...' : '\uD83C\uDFB2 Roll Dice'}
              </button>
            )}

            {/* Dice display */}
            {view?.dice !== null && (
              <DiceRoller
                value={view?.dice || 1}
                rolling={rolling}
                color={myColor || 'red'}
                size={48}
              />
            )}

            {/* Move prompt */}
            {canMove && (
              <span style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: 600 }}>
                Tap a piece to move
              </span>
            )}
            {view?.dice !== null && !canMove && !rolling && (
              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)' }}>
                No valid moves
              </span>
            )}
            {view?.bonusRoll && (
              <span style={{
                padding: '0.2rem 0.6rem', borderRadius: 20,
                background: 'rgba(255,215,0,0.2)',
                border: '1px solid rgba(255,215,0,0.4)',
                color: '#FFD700', fontSize: '0.72rem', fontWeight: 700,
              }}>
                Bonus roll!
              </span>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)' }}>
              Waiting for{' '}
              <span style={{ color: '#A78BFA', fontWeight: 700 }}>
                {users[view?.turnPlayerId]?.username || '...'}
              </span>
              {' '}to roll...
            </span>
            {view?.dice !== null && (
              <DiceRoller
                value={view.dice}
                rolling={false}
                color={view.colorOf?.[view.turnPlayerId] || 'blue'}
                size={40}
              />
            )}
          </div>
        )}
      </div>

      {/* Floating chat */}
      <InGameChat roomCode={code} users={users} />
    </div>
  )
}
