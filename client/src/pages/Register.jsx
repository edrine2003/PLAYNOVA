import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useAuthStore from '../store/authStore'
import { toast } from '../store/uiStore'

const AVATARS = [
  { index: 0,  emoji: '🦁', color: '#F59E0B' },
  { index: 1,  emoji: '🐅', color: '#10B981' },
  { index: 2,  emoji: '🦅', color: '#3B82F6' },
  { index: 3,  emoji: '🐘', color: '#8B5CF6' },
  { index: 4,  emoji: '🦍', color: '#EF4444' },
  { index: 5,  emoji: '🦏', color: '#14B8A6' },
  { index: 6,  emoji: '🐆', color: '#EAB308' },
  { index: 7,  emoji: '🦓', color: '#22C55E' },
  { index: 8,  emoji: '🦒', color: '#6366F1' },
  { index: 9,  emoji: '🐃', color: '#EC4899' },
  { index: 10, emoji: '🦜', color: '#0EA5E9' },
  { index: 11, emoji: '🐊', color: '#F97316' },
]

export default function Register() {
  const [mode, setMode] = useState('phone')
  const [form, setForm] = useState({ phone: '', email: '', username: '', password: '', avatarIndex: 0 })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [slowNetwork, setSlowNetwork] = useState(false)
  const register = useAuthStore(s => s.register)
  const navigate = useNavigate()

  const change = (k, v) => { setForm(p => ({ ...p, [k]: v })); setErrors(p => ({ ...p, [k]: '' })) }

  const validate = () => {
    const e = {}
    if (mode === 'phone') {
      const digits = form.phone.replace(/\D/g, '')
      if (digits.length < 9) e.phone = 'Enter a valid Ugandan number (e.g. 0771234567)'
    } else {
      if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Enter a valid email address'
    }
    if (form.username.length < 3)              e.username = 'At least 3 characters'
    if (!/^[a-zA-Z0-9_]+$/.test(form.username)) e.username = 'Letters, numbers and _ only'
    if (form.password.length < 6)              e.password = 'At least 6 characters'
    return e
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) return setErrors(errs)
    setLoading(true)
    setSlowNetwork(false)
    // Show "waking up" message if server takes >5s (Render free tier sleep)
    const slowTimer = setTimeout(() => setSlowNetwork(true), 5000)
    try {
      await register({
        username: form.username,
        password: form.password,
        avatarIndex: Number(form.avatarIndex),
        ...(mode === 'phone' ? { phone: form.phone } : { email: form.email }),
      })
      toast.success('Welcome to PlayZone Uganda! 🎮')
      navigate('/dashboard')
    } catch (err) {
      const msg = err.message?.toLowerCase()
      const isNetwork = msg?.includes('network') || msg?.includes('timeout') || msg?.includes('econnrefused')
      toast.error(isNetwork ? 'Server is waking up — please try again in 10 seconds' : err.message)
      setErrors({ form: isNetwork ? '⏳ Server is starting up. Wait 10 seconds and try again.' : err.message })
    } finally {
      clearTimeout(slowTimer)
      setSlowNetwork(false)
      setLoading(false)
    }
  }

  const selected = AVATARS[form.avatarIndex]

  return (
    <div
      className="flex-center"
      style={{
        minHeight: 'calc(100dvh - 60px)',
        padding: '2rem 1rem',
        background: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(34,211,238,0.07) 0%, transparent 60%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 460 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          {/* Selected avatar preview */}
          <div style={{
            width: 72, height: 72,
            background: selected.color,
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2.2rem',
            margin: '0 auto 1rem',
            border: '3px solid rgba(255,255,255,0.15)',
            boxShadow: `0 0 24px ${selected.color}66`,
            transition: 'all 300ms var(--spring)',
          }}>
            {selected.emoji}
          </div>
          <h2 className="font-display" style={{ marginBottom: '0.25rem' }}>Create Account</h2>
          <p className="text-sm text-secondary">Join PlayZone Uganda for free</p>
        </div>

        <div className="card card-glass" style={{ padding: '2rem' }}>
          {errors.form && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 'var(--radius-sm)', padding: '0.65rem 1rem',
              marginBottom: '1.25rem', fontSize: '0.85rem', color: 'var(--red)',
            }}>
              ⚠️ {errors.form}
            </div>
          )}

          <form onSubmit={submit} className="flex-col gap-md">
            {/* Avatar picker */}
            <div className="input-group">
              <label className="input-label">Choose Your Fighter</label>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {AVATARS.map(a => (
                  <button
                    key={a.index}
                    type="button"
                    onClick={() => change('avatarIndex', a.index)}
                    style={{
                      width: 36, height: 36,
                      borderRadius: '50%',
                      background: a.color,
                      border: `2px solid ${form.avatarIndex === a.index ? '#fff' : 'transparent'}`,
                      outline: form.avatarIndex === a.index ? `2px solid ${a.color}` : 'none',
                      outlineOffset: 2,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'transform 150ms var(--spring)',
                      transform: form.avatarIndex === a.index ? 'scale(1.2)' : 'scale(1)',
                      boxShadow: form.avatarIndex === a.index ? `0 0 12px ${a.color}` : 'none',
                    }}
                  >
                    {a.emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Phone / Email toggle */}
            <div>
              <label className="input-label" style={{ marginBottom: '0.5rem', display: 'block' }}>Sign Up With</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setMode('phone')}
                  className={`btn btn-sm flex-1 ${mode === 'phone' ? 'btn-primary' : 'btn-ghost'}`}
                >
                  📱 Phone Number
                </button>
                <button
                  type="button"
                  onClick={() => setMode('email')}
                  className={`btn btn-sm flex-1 ${mode === 'email' ? 'btn-primary' : 'btn-ghost'}`}
                >
                  📧 Email
                </button>
              </div>
            </div>

            {/* Phone or email input */}
            {mode === 'phone' ? (
              <div className="input-group">
                <label className="input-label">Phone Number</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', padding: '0 0.75rem',
                    background: 'var(--bg-raised)', border: '1.5px solid var(--border)',
                    borderRadius: 'var(--radius-sm)', fontSize: '0.88rem',
                    whiteSpace: 'nowrap', color: 'var(--text-secondary)',
                  }}>
                    🇺🇬 +256
                  </div>
                  <input
                    className={`input ${errors.phone ? 'input-error' : ''}`}
                    type="tel"
                    placeholder="771 234 567"
                    value={form.phone}
                    onChange={e => change('phone', e.target.value)}
                  />
                </div>
                {errors.phone && <span className="form-error">⚠️ {errors.phone}</span>}
              </div>
            ) : (
              <div className="input-group">
                <label className="input-label">Email Address</label>
                <input
                  className={`input ${errors.email ? 'input-error' : ''}`}
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={e => change('email', e.target.value)}
                />
                {errors.email && <span className="form-error">⚠️ {errors.email}</span>}
              </div>
            )}

            <div className="input-group">
              <label className="input-label">Username</label>
              <input
                className={`input ${errors.username ? 'input-error' : ''}`}
                type="text"
                autoComplete="username"
                placeholder="CoolPlayer256"
                value={form.username}
                onChange={e => change('username', e.target.value)}
              />
              {errors.username && <span className="form-error">⚠️ {errors.username}</span>}
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <input
                className={`input ${errors.password ? 'input-error' : ''}`}
                type="password"
                autoComplete="new-password"
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={e => change('password', e.target.value)}
              />
              {errors.password && <span className="form-error">⚠️ {errors.password}</span>}
            </div>

            <button className="btn btn-primary btn-block btn-lg" disabled={loading} style={{ marginTop: '0.5rem' }}>
              {loading
                ? slowNetwork
                  ? <><span className="spinner spinner-sm" /> Waking up server… please wait</>
                  : <><span className="spinner spinner-sm" /> Creating account…</>
                : '🚀 Create Account'}
            </button>
          </form>

          <div className="separator" style={{ margin: '1.5rem 0' }} />

          <p className="text-sm text-secondary" style={{ textAlign: 'center' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold" style={{ color: 'var(--cyan)' }}>
              Sign in →
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
