/**
 * MatatuCustomize.jsx — Card back, table background, animation preferences.
 * Preferences saved to localStorage.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  TABLE_THEMES,
  CARD_BACKS,
  getPreferences,
  savePreferences,
} from '../lib/matatuPrefs'

// Re-export so any existing import of these from MatatuCustomize still works.
export { TABLE_THEMES, CARD_BACKS, getPreferences, getCardBackStyle, getTableBg } from '../lib/matatuPrefs'

// ── Component ─────────────────────────────────────────────────────────────────
export default function MatatuCustomize() {
  const [prefs, setPrefs] = useState(() => ({
    cardBack:   'purple_neon',
    tableBg:    'dark',
    animations: true,
    sounds:     true,
    ...getPreferences(),
  }))

  const update = (key, val) => {
    const next = { ...prefs, [key]: val }
    setPrefs(next)
    savePreferences(next)
  }

  const Section = ({ title, children }) => (
    <div style={{ marginBottom: '2rem' }}>
      <h3 style={{ marginBottom: '1rem', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif', fontSize: '0.85rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        {title}
      </h3>
      {children}
    </div>
  )

  const selectedTable = TABLE_THEMES.find(t => t.id === prefs.tableBg)
  const selectedBack  = CARD_BACKS.find(c => c.id === prefs.cardBack)

  return (
    <div style={{
      minHeight: '100dvh',
      background: '#080B18',
      paddingBottom: 80,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.25rem',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        <Link to="/matatu" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>← Back</Link>
        <span style={{ fontFamily: 'Orbitron, sans-serif', fontWeight: 700, fontSize: '0.9rem', color: 'var(--gold)' }}>
          🎨 CUSTOMIZE
        </span>
        <div />
      </div>

      <div className="container" style={{ paddingTop: '1.5rem', maxWidth: 600 }}>

        {/* Preview */}
        <div style={{
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.1)',
          marginBottom: '2rem',
          height: 160,
          background: selectedTable?.bg || TABLE_THEMES[0].bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: '1.5rem',
          position: 'relative',
        }}>
          <div style={{ opacity: 0.3, fontSize: '1.5rem', color: '#fff', position: 'absolute', fontFamily: 'Orbitron, sans-serif', letterSpacing: '0.3em' }}>
            MATATU
          </div>
          {/* Show 3 card backs */}
          {[0, -8, 8].map((rot, i) => (
            <div key={i} style={{ transform: `rotate(${rot}deg) translateY(${i === 0 ? 0 : -4}px)`, zIndex: i === 0 ? 3 : 1 }}>
              <div style={{
                width: 60, height: 84,
                borderRadius: 8,
                background: selectedBack?.preview.bg || CARD_BACKS[0].preview.bg,
                border: `2.5px solid ${selectedBack?.preview.border || '#FFD700'}`,
                boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
              }} />
            </div>
          ))}
        </div>

        {/* Card backs */}
        <Section title="Card Back">
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {CARD_BACKS.map(c => (
              <button
                key={c.id}
                onClick={() => update('cardBack', c.id)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                  padding: '0.5rem',
                  background: 'transparent',
                  border: 'none', cursor: 'pointer',
                }}
              >
                <div style={{
                  width: 48, height: 68,
                  borderRadius: 8,
                  background: c.preview.bg,
                  border: `2.5px solid ${prefs.cardBack === c.id ? 'var(--gold)' : c.preview.border}`,
                  boxShadow: prefs.cardBack === c.id ? '0 0 16px rgba(245,158,11,0.6)' : '0 2px 8px rgba(0,0,0,0.4)',
                  transition: 'all 200ms',
                  outline: prefs.cardBack === c.id ? '2px solid var(--gold)' : 'none',
                  outlineOffset: 3,
                }} />
                <span style={{ fontSize: '0.68rem', color: prefs.cardBack === c.id ? 'var(--gold)' : 'var(--text-muted)' }}>
                  {c.label}
                </span>
              </button>
            ))}
          </div>
        </Section>

        {/* Table */}
        <Section title="Table Background">
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {TABLE_THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => update('tableBg', t.id)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                }}
              >
                <div style={{
                  width: 64, height: 40,
                  borderRadius: 8,
                  background: t.bg,
                  border: prefs.tableBg === t.id ? '2.5px solid var(--gold)' : '1.5px solid rgba(255,255,255,0.15)',
                  boxShadow: prefs.tableBg === t.id ? '0 0 12px rgba(245,158,11,0.5)' : 'none',
                  transition: 'all 200ms',
                }} />
                <span style={{ fontSize: '0.68rem', color: prefs.tableBg === t.id ? 'var(--gold)' : 'var(--text-muted)' }}>
                  {t.label}
                </span>
              </button>
            ))}
          </div>
        </Section>

        {/* Toggles */}
        <Section title="Preferences">
          <div className="flex-col gap-sm">
            {[
              { key: 'animations', label: 'Card animations', desc: 'Smooth dealing and play animations' },
              { key: 'sounds',     label: 'Sound effects',   desc: 'Card plays, special cards, win fanfare' },
            ].map(opt => (
              <div key={opt.key} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.85rem 1rem',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 10,
              }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{opt.label}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{opt.desc}</div>
                </div>
                <button
                  onClick={() => update(opt.key, !prefs[opt.key])}
                  style={{
                    width: 44, height: 24,
                    borderRadius: 12,
                    background: prefs[opt.key] ? 'var(--grad-primary)' : 'rgba(255,255,255,0.1)',
                    border: 'none', cursor: 'pointer',
                    position: 'relative', transition: 'background 200ms',
                  }}
                >
                  <div style={{
                    position: 'absolute',
                    top: 3, left: prefs[opt.key] ? 23 : 3,
                    width: 18, height: 18,
                    borderRadius: '50%',
                    background: '#fff',
                    transition: 'left 200ms cubic-bezier(0.34,1.56,0.64,1)',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
                  }} />
                </button>
              </div>
            ))}
          </div>
        </Section>

      </div>
    </div>
  )
}
