import { useState } from 'react'
import api from '../lib/api'
import { toast } from '../store/uiStore'

const GAMES = [
  { slug: 'matatu', label: 'Matatu', emoji: '🃏', color: '#F59E0B', grad: 'linear-gradient(135deg,#F59E0B,#EF4444)', max: 4 },
  { slug: 'ludo',   label: 'Ludo',   emoji: '🎲', color: '#10B981', grad: 'linear-gradient(135deg,#10B981,#22D3EE)', max: 4 },
  { slug: 'chess',  label: 'Chess',  emoji: '♟️', color: '#8B5CF6', grad: 'linear-gradient(135deg,#8B5CF6,#3B82F6)', max: 2 },
]

const TIME_CONTROLS = [
  { label: 'Untimed',   value: null },
  { label: '1+0',       value: { minutes: 1,  incrementSecs: 0 } },
  { label: '3+2 Blitz', value: { minutes: 3,  incrementSecs: 2 } },
  { label: '5+3 Blitz', value: { minutes: 5,  incrementSecs: 3 } },
  { label: '10+0',      value: { minutes: 10, incrementSecs: 0 } },
  { label: '15+10',     value: { minutes: 15, incrementSecs: 10 } },
]

export default function CreateRoomModal({ onClose, onCreated }) {
  const [gameType,     setGameType]     = useState('matatu')
  const [isPrivate,    setIsPrivate]    = useState(false)
  const [maxPlayers,   setMaxPlayers]   = useState(4)
  const [timeControl,  setTimeControl]  = useState(null)
  const [ruleMode,     setRuleMode]     = useState('classic_uganda')
  const [loading,      setLoading]      = useState(false)

  const pickGame = g => { setGameType(g.slug); setMaxPlayers(g.max); if (g.slug !== 'chess') setTimeControl(null) }

  const submit = async () => {
    setLoading(true)
    try {
      const body = { gameType, isPrivate, maxPlayers }
      if (gameType === 'chess' && timeControl) body.timeControl = timeControl
      if (gameType === 'matatu') body.ruleMode = ruleMode
      const data = await api.post('/rooms', body)
      toast.success(`Room ${data.room.code} created!`)
      onCreated(data.room.code)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const selGame = GAMES.find(g => g.slug === gameType)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h3 className="font-display" style={{ marginBottom: '0.25rem', letterSpacing: '0.05em' }}>
          Create Room
        </h3>
        <p className="text-sm text-secondary" style={{ marginBottom: '1.5rem' }}>
          Set up a private or public game room
        </p>

        {/* Game picker */}
        <span className="input-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Game</span>
        <div className="grid-3" style={{ marginBottom: '1.25rem', gap: '0.5rem' }}>
          {GAMES.map(g => (
            <button
              key={g.slug}
              onClick={() => pickGame(g)}
              style={{
                padding: '0.75rem 0.5rem',
                borderRadius: 'var(--radius-md)',
                border: gameType === g.slug ? `2px solid ${g.color}` : '1px solid var(--border)',
                background: gameType === g.slug
                  ? `linear-gradient(135deg, ${g.color}15, ${g.color}08)`
                  : 'var(--bg-raised)',
                textAlign: 'center', cursor: 'pointer',
                transition: 'all var(--fast)',
                boxShadow: gameType === g.slug ? `0 0 16px ${g.color}33` : 'none',
              }}
            >
              <div style={{
                width: 36, height: 36,
                background: g.grad,
                borderRadius: 'var(--radius-sm)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.1rem', margin: '0 auto 0.4rem',
              }}>
                {g.emoji}
              </div>
              <div className="text-xs font-semibold" style={{ color: gameType === g.slug ? g.color : 'var(--text-secondary)' }}>
                {g.label}
              </div>
            </button>
          ))}
        </div>

        {/* Max players */}
        <div style={{ marginBottom: '1.25rem' }}>
          <span className="input-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Max Players</span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {[2, 3, 4].map(n => (
              <button
                key={n}
                onClick={() => setMaxPlayers(n)}
                className={`btn btn-sm ${maxPlayers === n ? 'btn-primary' : 'btn-ghost'}`}
              >
                {n}P
              </button>
            ))}
            {gameType === 'chess' && (
              <span className="text-xs text-muted" style={{ alignSelf: 'center', marginLeft: '0.25rem' }}>
                Chess is always 2P
              </span>
            )}
          </div>
        </div>

        {/* Matatu rule mode */}
        {gameType === 'matatu' && (
          <div style={{ marginBottom: '1.25rem' }}>
            <span className="input-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Matatu Mode</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => setRuleMode('classic_uganda')}
                className={`btn btn-sm ${ruleMode === 'classic_uganda' ? 'btn-primary' : 'btn-ghost'}`}
              >
                🃏 Classic Uganda
              </button>
              <button
                onClick={() => setRuleMode('joker_challenge')}
                className={`btn btn-sm ${ruleMode === 'joker_challenge' ? 'btn-primary' : 'btn-ghost'}`}
              >
                🃏 Joker Challenge
              </button>
            </div>
            <p className="text-xs text-muted" style={{ marginTop:'0.4rem' }}>
              {ruleMode === 'classic_uganda'
                ? '7 cards, 2-picks-2, 7♠ cutting, Ace picks suit'
                : '7 cards + Jokers, Joker forces 5-card penalty'}
            </p>
          </div>
        )}

        {/* Chess time control */}
        {gameType === 'chess' && (
          <div style={{ marginBottom: '1.25rem' }}>
            <span className="input-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Time Control</span>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {TIME_CONTROLS.map((tc, i) => (
                <button
                  key={i}
                  onClick={() => setTimeControl(tc.value)}
                  className={`btn btn-sm ${JSON.stringify(timeControl) === JSON.stringify(tc.value) ? 'btn-primary' : 'btn-ghost'}`}
                >
                  {tc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Private toggle */}
        <label
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0.85rem 1rem',
            background: 'var(--bg-raised)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            marginBottom: '1.5rem',
          }}
        >
          <div>
            <div className="font-semibold text-sm">Private Room</div>
            <div className="text-xs text-secondary">Only players with the code can join</div>
          </div>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={e => setIsPrivate(e.target.checked)}
            style={{ width: 20, height: 20, accentColor: 'var(--purple)' }}
          />
        </label>

        <button
          className="btn btn-primary btn-block btn-lg"
          onClick={submit}
          disabled={loading}
          style={{ background: selGame?.grad, border: 'none' }}
        >
          {loading ? <span className="spinner spinner-sm" /> : `Create ${selGame?.label} Room`}
        </button>
      </div>
    </div>
  )
}
