/**
 * MatatuHome.jsx — Matatu game hub (matatu.pro rules)
 */
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import api from '../lib/api'
import { toast } from '../store/uiStore'
import VsBotModal from '../components/VsBotModal'
import MatchmakingModal from '../components/MatchmakingModal'

const MODES = [
  {
    id:    'computer',
    label: 'vs Computer',
    icon:  '🤖',
    desc:  'Play against the AI. Easy, Medium or Hard.',
    color: '#A78BFA',
    primary: true,
  },
  {
    id:    'online',
    label: 'Online',
    icon:  '\uD83C\uDF0D',
    desc:  'Play against real opponents online.',
    color: '#10B981',
    primary: true,
  },
  {
    id:    'private',
    label: 'Private Room',
    icon:  '\uD83D\uDD12',
    desc:  'Invite a friend with a room code.',
    color: '#EC4899',
    primary: true,
  },
]

function MiniLeaderboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['leaderboard', 'matatu'],
    queryFn: () => api.get('/leaderboard?game=matatu'),
  })
  const entries = (data?.leaderboard || []).slice(0, 5)
  if (isLoading) return <div className="flex-center" style={{ padding: '1rem' }}><span className="spinner" /></div>
  if (!entries.length) return (
    <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '0.5rem' }}>
      No rankings yet — play a match!
    </p>
  )
  return (
    <div className="flex-col gap-xs">
      {entries.map((e, i) => (
        <div key={e.player.id} style={{
          display: 'flex', alignItems: 'center', gap: '0.6rem',
          padding: '0.4rem 0.5rem',
          background: i === 0 ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.02)',
          borderRadius: 8,
        }}>
          <span style={{
            width: 20, fontWeight: 800, fontSize: '0.78rem',
            color: ['#FCD34D','#94A3B8','#D97706'][i] || 'rgba(255,255,255,0.3)',
          }}>
            {i + 1}
          </span>
          <span style={{
            width: 24, height: 24, borderRadius: '50%',
            background: e.player.avatar?.color || '#4c1d95',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.65rem',
          }}>
            {e.player.avatar?.emoji || '👤'}
          </span>
          <span style={{ flex: 1, fontSize: '0.8rem', fontWeight: 600 }}>{e.player.username}</span>
          <span style={{ fontSize: '0.72rem', color: '#FFD700' }}>{e.gameWins}W</span>
          <span style={{
            fontSize: '0.65rem', background: 'rgba(167,139,250,0.2)',
            color: '#A78BFA', borderRadius: 10, padding: '1px 6px',
          }}>
            {e.rating}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function MatatuHome() {
  const navigate     = useNavigate()
  const user         = useAuthStore(s => s.user)
  const loginAsGuest = useAuthStore(s => s.loginAsGuest)

  const [showBot,  setShowBot]  = useState(false)
  const [showMM,   setShowMM]   = useState(false)
  const [creating, setCreating] = useState(false)

  const { data: profileData } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/users/me'),
    enabled: !!user && !user.isGuest,
  })
  const profile = profileData?.user || user
  const stats   = profile?.stats

  const handleMode = async (mode) => {
    if (!user) {
      try { await loginAsGuest() } catch { toast.error('Could not start session'); return }
    }
    switch (mode) {
      case 'computer': setShowBot(true); break
      case 'online':   setShowMM(true);  break
      case 'private': {
        setCreating(true)
        try {
          const data = await api.post('/rooms', { gameType: 'matatu', isPrivate: true, maxPlayers: 2, ruleMode: 'classic' })
          navigate(`/room/${data.room.code}`)
        } catch (err) { toast.error(err.message) }
        finally { setCreating(false) }
        break
      }
      default: toast.info('Coming soon!')
    }
  }

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'radial-gradient(ellipse 100% 60% at 50% -10%, rgba(139,92,246,0.18) 0%, transparent 60%), #080B18',
      paddingBottom: 80,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <Link to="/lobby" style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>
          {'\u2190'} Back
        </Link>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/matatu/customize" className="btn btn-ghost btn-sm">\uD83C\uDFA8</Link>
          <Link to="/matatu/rules"     className="btn btn-ghost btn-sm">Rules</Link>
        </div>
      </div>

      <div className="container" style={{ paddingTop: '1.5rem', maxWidth: 680 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.6rem',
            background: 'linear-gradient(135deg,#7c3aed,#4c1d95)',
            borderRadius: 16, padding: '0.6rem 1.5rem',
            boxShadow: '0 0 32px rgba(124,58,237,0.5)',
            marginBottom: '0.75rem',
          }}>
            <span style={{ fontSize: '1.6rem' }}>🃏</span>
            <span style={{
              fontFamily: 'Orbitron, sans-serif', fontWeight: 900,
              fontSize: '1.5rem', color: '#fff', letterSpacing: '0.08em',
            }}>
              MATATU
            </span>
          </div>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>
            East Africa's favourite card game
          </p>

          {/* Player stats */}
          {user && !user.isGuest && (
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '1.5rem',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12, padding: '0.6rem 1.25rem',
              marginTop: '1rem',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: profile?.avatar?.color || '#4c1d95',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.85rem',
                }}>
                  {profile?.avatar?.emoji || '👤'}
                </span>
                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{profile?.username}</span>
              </div>
              {[
                { label: 'Wins',  value: stats?.matatuWins  ?? 0, color: '#FFD700' },
                { label: 'ELO',   value: stats?.rating      ?? 1000, color: '#A78BFA' },
                { label: 'Level', value: stats?.level       ?? 1, color: '#38BDF8' },
              ].map(s => (
                <div key={s.label} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase' }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mode buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '2rem' }}>
          {MODES.map(m => (
            <button
              key={m.id}
              onClick={() => handleMode(m.id)}
              disabled={creating}
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 14,
                background: `${m.color}14`,
                border: `1.5px solid ${m.color}44`,
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '1rem',
                transition: 'all 180ms',
                textAlign: 'left',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = `${m.color}22`
                e.currentTarget.style.borderColor = m.color
                e.currentTarget.style.transform = 'translateY(-2px)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = `${m.color}14`
                e.currentTarget.style.borderColor = `${m.color}44`
                e.currentTarget.style.transform = ''
              }}
            >
              <div style={{
                width: 46, height: 46, borderRadius: 12, flexShrink: 0,
                background: `${m.color}22`,
                border: `1.5px solid ${m.color}44`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.4rem',
              }}>
                {m.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: 'Orbitron, sans-serif', fontWeight: 700, fontSize: '0.95rem', color: m.color }}>
                  {m.label}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.1rem' }}>
                  {m.desc}
                </div>
              </div>
              <span style={{ color: m.color, fontSize: '1.2rem', opacity: 0.6 }}>{'\u203A'}</span>
            </button>
          ))}
        </div>

        {/* Bottom: leaderboard + links */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div style={{
            background: 'rgba(17,21,40,0.8)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 14, padding: '1rem',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>🏆 Top 5</span>
              <Link to="/leaderboard" style={{ fontSize: '0.7rem', color: '#A78BFA' }}>See all</Link>
            </div>
            <MiniLeaderboard />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {[
              { to: '/history',     icon: '📋', label: 'Match History',   color: '#38BDF8' },
              { to: '/tournaments', icon: '\uD83C\uDF96\uFE0F', label: 'Tournaments',    color: '#A78BFA' },
              { to: '/challenges',  icon: '\uD83C\uDFAF', label: 'Daily Challenges', color: '#FFD700' },
              { to: '/matatu/rules',icon: '❓', label: 'How to Play',    color: 'rgba(255,255,255,0.5)' },
            ].map(l => (
              <Link
                key={l.to} to={l.to}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.6rem',
                  padding: '0.65rem 1rem',
                  background: 'rgba(17,21,40,0.8)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: 11, fontSize: '0.82rem', fontWeight: 600,
                  color: '#fff', transition: 'border-color 150ms',
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = l.color}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'}
              >
                <span>{l.icon}</span> {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {showBot && <VsBotModal onClose={() => setShowBot(false)} defaultGame="matatu" />}
      {showMM && (
        <MatchmakingModal
          gameType="matatu"
          onClose={() => setShowMM(false)}
          onMatched={(code) => { setShowMM(false); navigate(`/room/${code}`) }}
        />
      )}
    </div>
  )
}
