/**
 * MatatuHome.jsx — Dedicated Matatu game hub.
 * Modes, leaderboard preview, player stats, customization.
 */
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import api from '../lib/api'
import { getSocket } from '../lib/socket'
import { toast } from '../store/uiStore'
import VsBotModal from '../components/VsBotModal'
import MatchmakingModal from '../components/MatchmakingModal'

// ── Mode cards ────────────────────────────────────────────────────────────────
const MODES = [
  {
    id:    'classic',
    label: 'Classic',
    icon:  '🃏',
    desc:  'Traditional Ugandan rules. 7 cards. 2s & 3s attack, 7 cuts.',
    color: '#F59E0B',
    grad:  'linear-gradient(135deg,#F59E0B 0%,#B45309 100%)',
  },
  {
    id:    'joker',
    label: 'Joker Challenge',
    icon:  '🃏✨',
    desc:  'Classic rules + Jokers. Joker forces opponent to pick 5.',
    color: '#8B5CF6',
    grad:  'linear-gradient(135deg,#8B5CF6 0%,#5B21B6 100%)',
  },
  {
    id:    'computer',
    label: 'vs Computer',
    icon:  '🤖',
    desc:  'Practice against AI. Choose Easy, Medium or Hard.',
    color: '#06B6D4',
    grad:  'linear-gradient(135deg,#06B6D4 0%,#0E7490 100%)',
  },
  {
    id:    'online',
    label: 'Online Multiplayer',
    icon:  '🌍',
    desc:  'Play against real opponents from Uganda and beyond.',
    color: '#10B981',
    grad:  'linear-gradient(135deg,#10B981 0%,#047857 100%)',
  },
  {
    id:    'private',
    label: 'Private Room',
    icon:  '🔒',
    desc:  'Create a room and invite a friend with a code.',
    color: '#EC4899',
    grad:  'linear-gradient(135deg,#EC4899 0%,#9D174D 100%)',
  },
  {
    id:    'twoplayer',
    label: 'Pass & Play',
    icon:  '👥',
    desc:  'Two players on one device. Classic local multiplayer.',
    color: '#F97316',
    grad:  'linear-gradient(135deg,#F97316 0%,#C2410C 100%)',
  },
]

// ── Leaderboard mini ──────────────────────────────────────────────────────────
function MiniLeaderboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['leaderboard', 'matatu'],
    queryFn: () => api.get('/leaderboard?game=matatu'),
  })
  const entries = (data?.leaderboard || []).slice(0, 5)
  if (isLoading) return <div className="flex-center" style={{ padding: '1rem' }}><span className="spinner" /></div>
  return (
    <div className="flex-col gap-xs">
      {entries.length === 0 ? (
        <p className="text-xs text-muted" style={{ textAlign: 'center', padding: '0.5rem' }}>
          No rankings yet — play a match!
        </p>
      ) : entries.map((e, i) => (
        <div key={e.player.id} style={{
          display: 'flex', alignItems: 'center', gap: '0.6rem',
          padding: '0.4rem 0.6rem',
          background: i === 0 ? 'rgba(245,158,11,0.1)' : 'rgba(255,255,255,0.03)',
          borderRadius: 8,
          border: i === 0 ? '1px solid rgba(245,158,11,0.3)' : '1px solid transparent',
        }}>
          <span style={{ width: 20, fontWeight: 800, fontSize: '0.8rem',
            color: ['#FCD34D','#94A3B8','#D97706'][i] || 'var(--text-muted)' }}>
            {i + 1}
          </span>
          <span className="avatar avatar-sm" style={{ background: e.player.avatar?.color, width: 24, height: 24, fontSize: '0.65rem' }}>
            {e.player.avatar?.emoji}
          </span>
          <span style={{ flex: 1, fontSize: '0.82rem', fontWeight: 600 }}>{e.player.username}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--gold)' }}>{e.gameWins}W</span>
          <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{e.rating}</span>
        </div>
      ))}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function MatatuHome() {
  const navigate  = useNavigate()
  const user      = useAuthStore(s => s.user)
  const loginAsGuest = useAuthStore(s => s.loginAsGuest)

  const [showBot,     setShowBot]     = useState(false)
  const [showMM,      setShowMM]      = useState(false)
  const [creating,    setCreating]    = useState(false)

  const { data: profileData } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/users/me'),
    enabled: !!user && !user.isGuest,
  })
  const profile = profileData?.user || user
  const stats   = profile?.stats

  const handleMode = async (mode) => {
    // Guest users need a session first
    if (!user) {
      try { await loginAsGuest() } catch { toast.error('Could not start session'); return }
    }

    switch (mode) {
      case 'computer':
        setShowBot(true)
        break
      case 'online':
        setShowMM(true)
        break
      case 'private': {
        setCreating(true)
        try {
          const data = await api.post('/rooms', { gameType: 'matatu', isPrivate: true, maxPlayers: 2 })
          navigate(`/room/${data.room.code}`)
        } catch (err) {
          toast.error(err.message)
        } finally {
          setCreating(false)
        }
        break
      }
      case 'classic':
      case 'joker': {
        setCreating(true)
        try {
          const ruleMode = mode === 'joker' ? 'joker_challenge' : 'classic_uganda'
          const data = await api.post('/rooms', { gameType: 'matatu', isPrivate: false, maxPlayers: 2, ruleMode })
          navigate(`/room/${data.room.code}`)
        } catch (err) {
          toast.error(err.message)
        } finally {
          setCreating(false)
        }
        break
      }
      case 'twoplayer': {
        setCreating(true)
        try {
          const data = await api.post('/rooms', { gameType: 'matatu', isPrivate: true, maxPlayers: 2 })
          navigate(`/room/${data.room.code}`)
        } catch (err) {
          toast.error(err.message)
        } finally {
          setCreating(false)
        }
        break
      }
      default:
        toast.info('Coming soon!')
    }
  }

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'radial-gradient(ellipse 100% 60% at 50% -10%, rgba(139,92,246,0.2) 0%, transparent 60%), #080B18',
      paddingBottom: 80,
    }}>
      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        <Link to="/lobby" style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          ← Back
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link to="/matatu/customize" className="btn btn-ghost btn-sm">🎨 Customize</Link>
          <Link to="/help" className="btn btn-ghost btn-sm">❓</Link>
        </div>
      </div>

      <div className="container" style={{ paddingTop: '1.5rem', maxWidth: 760 }}>

        {/* ── Logo + player stats ── */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          {/* Logo */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            background: 'linear-gradient(135deg, #F59E0B, #EF4444)',
            borderRadius: 16, padding: '0.5rem 1.25rem',
            marginBottom: '0.75rem',
            boxShadow: '0 0 32px rgba(245,158,11,0.4)',
          }}>
            <span style={{ fontSize: '1.6rem' }}>🃏</span>
            <span style={{
              fontFamily: 'Orbitron, sans-serif',
              fontWeight: 900,
              fontSize: '1.4rem',
              color: '#fff',
              letterSpacing: '0.08em',
            }}>
              MATATU
            </span>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
            East Africa's favourite card game — now online
          </p>

          {/* Player stats strip */}
          {user && !user.isGuest && (
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '1.5rem',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 12, padding: '0.6rem 1.25rem',
              backdropFilter: 'blur(8px)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="avatar avatar-sm" style={{ background: profile?.avatar?.color }}>
                  {profile?.avatar?.emoji}
                </span>
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{profile?.username}</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--gold)' }}>
                  {stats?.matatu?.wins ?? 0}
                </div>
                <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Wins</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--cyan)' }}>
                  {stats?.rating ?? 1000}
                </div>
                <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ELO</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--purple-lt)' }}>
                  {stats?.level ?? 1}
                </div>
                <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Level</div>
              </div>
            </div>
          )}
        </div>

        {/* ── Mode grid ── */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '0.75rem',
          marginBottom: '2rem',
        }}>
          {MODES.map(m => (
            <button
              key={m.id}
              onClick={() => handleMode(m.id)}
              disabled={creating}
              style={{
                padding: '1rem',
                borderRadius: 14,
                background: `linear-gradient(135deg, ${m.color}18 0%, rgba(0,0,0,0.3) 100%)`,
                border: `1.5px solid ${m.color}44`,
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 200ms cubic-bezier(0.34,1.56,0.64,1)',
                position: 'relative',
                overflow: 'hidden',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-3px)'
                e.currentTarget.style.borderColor = m.color
                e.currentTarget.style.boxShadow = `0 8px 24px ${m.color}33`
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = ''
                e.currentTarget.style.borderColor = `${m.color}44`
                e.currentTarget.style.boxShadow = ''
              }}
            >
              {/* Gradient corner */}
              <div style={{
                position: 'absolute', top: 0, right: 0,
                width: 60, height: 60,
                background: `radial-gradient(circle, ${m.color}22, transparent)`,
                pointerEvents: 'none',
              }} />
              <div style={{ fontSize: '1.6rem', marginBottom: '0.4rem' }}>{m.icon}</div>
              <div style={{
                fontFamily: 'Orbitron, sans-serif',
                fontWeight: 700,
                fontSize: '0.85rem',
                color: m.color,
                marginBottom: '0.25rem',
                letterSpacing: '0.04em',
              }}>
                {m.label}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                {m.desc}
              </div>
            </button>
          ))}
        </div>

        {/* ── Bottom row: Leaderboard + Quick links ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>

          {/* Weekly top 5 */}
          <div style={{
            background: 'rgba(17,21,40,0.8)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 14,
            padding: '1rem',
            backdropFilter: 'blur(8px)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>🏆 Weekly Top 5</span>
              <Link to="/leaderboard" style={{ fontSize: '0.72rem', color: 'var(--cyan)' }}>See all →</Link>
            </div>
            <MiniLeaderboard />
          </div>

          {/* Quick links */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <Link to="/history" style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.75rem 1rem',
              background: 'rgba(17,21,40,0.8)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              backdropFilter: 'blur(8px)',
              transition: 'border-color 150ms',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--cyan)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
            >
              <span style={{ fontSize: '1.1rem' }}>📋</span> Match History
            </Link>
            <Link to="/tournaments" style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.75rem 1rem',
              background: 'rgba(17,21,40,0.8)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              backdropFilter: 'blur(8px)',
              transition: 'border-color 150ms',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--purple)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
            >
              <span style={{ fontSize: '1.1rem' }}>🎖️</span> Tournaments
            </Link>
            <Link to="/challenges" style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.75rem 1rem',
              background: 'rgba(17,21,40,0.8)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              backdropFilter: 'blur(8px)',
              transition: 'border-color 150ms',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--gold)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
            >
              <span style={{ fontSize: '1.1rem' }}>🎯</span> Daily Challenges
            </Link>
            <Link to="/matatu/rules" style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.75rem 1rem',
              background: 'rgba(17,21,40,0.8)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              backdropFilter: 'blur(8px)',
              transition: 'border-color 150ms',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.3)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
            >
              <span style={{ fontSize: '1.1rem' }}>❓</span> How to Play
            </Link>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showBot && (
        <VsBotModal
          onClose={() => setShowBot(false)}
          defaultGame="matatu"
        />
      )}
      {showMM && (
        <MatchmakingModal
          gameType="matatu"
          onClose={() => setShowMM(null)}
          onMatched={(code) => { setShowMM(false); navigate(`/room/${code}`) }}
        />
      )}
    </div>
  )
}
