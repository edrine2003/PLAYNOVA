/**
 * ProgressionToast — listens for progression:update socket events
 * and shows XP gained, level ups and achievement unlocks.
 */
import { useEffect, useState } from 'react'
import { getSocket } from '../lib/socket'
import useAuthStore from '../store/authStore'
import { sounds } from '../lib/sounds'

export default function ProgressionToast() {
  const [events, setEvents] = useState([])
  const user = useAuthStore(s => s.user)

  useEffect(() => {
    const socket = getSocket()
    if (!socket || user?.isGuest) return

    const handler = data => {
      const id = Date.now()
      setEvents(p => [...p, { ...data, id }])
      setTimeout(() => setEvents(p => p.filter(e => e.id !== id)), 5000)
      if (data.levelUp) sounds.achievement()
      else if (data.unlockedAchievements?.length) sounds.achievement()
      else sounds.notify()
    }
    socket.on('progression:update', handler)
    // Also listen for challenge completions
    socket.on('challenge:completed', ({ title, xpReward }) => {
      const id = Date.now()
      setEvents(p => [...p, { id, xpGained: xpReward, newLevel: null, levelUp: false, unlockedAchievements: [], challengeTitle: title }])
      setTimeout(() => setEvents(p => p.filter(e => e.id !== id)), 5000)
    })
    return () => {
      socket.off('progression:update', handler)
      socket.off('challenge:completed')
    }
  }, [user])

  if (!events.length) return null

  return (
    <div style={{
      position: 'fixed',
      top: '5rem',
      right: '1rem',
      zIndex: 9000,
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
      pointerEvents: 'none',
    }}>
      {events.map(e => (
        <div key={e.id} style={{
          background: 'var(--bg-card)',
          border: '1px solid rgba(139,92,246,0.4)',
          borderRadius: 'var(--radius-md)',
          padding: '0.9rem 1.1rem',
          minWidth: 240,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5), var(--glow-purple)',
          animation: 'slideUp 300ms var(--spring)',
          backdropFilter: 'blur(16px)',
        }}>
          {/* XP */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: e.levelUp || e.unlockedAchievements?.length ? '0.6rem' : 0 }}>
            <span style={{ fontSize: '1.1rem' }}>⚡</span>
            <span className="font-semibold text-sm">
              <span style={{ color: 'var(--purple-lt)' }}>+{e.xpGained} XP</span>
              {' earned'}
            </span>
          </div>

          {/* Level up */}
          {e.levelUp && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              marginBottom: e.unlockedAchievements?.length ? '0.5rem' : 0,
              padding: '0.4rem 0.6rem',
              background: 'rgba(34,211,238,0.1)',
              border: '1px solid rgba(34,211,238,0.3)',
              borderRadius: 'var(--radius-sm)',
            }}>
              <span style={{ fontSize: '1.1rem' }}>🎉</span>
              <span className="font-semibold text-sm" style={{ color: 'var(--cyan)' }}>
                Level Up! → Level {e.newLevel}
              </span>
            </div>
          )}

          {/* Achievements */}
          {e.unlockedAchievements?.map(a => (
            <div key={a.key} style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              marginTop: '0.4rem',
              padding: '0.4rem 0.6rem',
              background: 'rgba(245,158,11,0.1)',
              border: '1px solid rgba(245,158,11,0.3)',
              borderRadius: 'var(--radius-sm)',
            }}>
              <span style={{ fontSize: '1.1rem' }}>{a.icon}</span>
              <div>
                <div className="font-semibold text-xs" style={{ color: 'var(--gold-lt)' }}>
                  Achievement: {a.name}
                </div>
                <div className="text-xs text-muted">+{a.xpReward} XP bonus</div>
              </div>
            </div>
          ))}

          {/* Challenge completed */}
          {e.challengeTitle && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.4rem 0.6rem',
              background: 'rgba(34,211,238,0.1)',
              border: '1px solid rgba(34,211,238,0.3)',
              borderRadius: 'var(--radius-sm)',
            }}>
              <span style={{ fontSize: '1.1rem' }}>🎯</span>
              <div>
                <div className="font-semibold text-xs" style={{ color: 'var(--cyan)' }}>
                  Challenge: {e.challengeTitle}
                </div>
                <div className="text-xs text-muted">+{e.xpGained} XP</div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
