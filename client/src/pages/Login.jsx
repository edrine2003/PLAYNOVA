import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import useAuthStore from '../store/authStore'
import { toast } from '../store/uiStore'

export default function Login() {
  const [form, setForm] = useState({ login: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [slowNetwork, setSlowNetwork] = useState(false)
  const login    = useAuthStore(s => s.login)
  const navigate = useNavigate()
  const location = useLocation()
  const from     = location.state?.from?.pathname || '/dashboard'

  const change = (k, v) => { setForm(p => ({ ...p, [k]: v })); setError('') }

  const submit = async (e) => {
    e.preventDefault()
    if (!form.login || !form.password) return setError('Phone/username and password required')
    setLoading(true)
    setSlowNetwork(false)
    const slowTimer = setTimeout(() => setSlowNetwork(true), 5000)
    try {
      await login(form)
      toast.success('Welcome back!')
      navigate(from, { replace: true })
    } catch (err) {
      const msg = err.message?.toLowerCase()
      const isNetwork = msg?.includes('network') || msg?.includes('timeout') || msg?.includes('econnrefused')
      setError(isNetwork ? '⏳ Server is starting up. Wait 10 seconds and try again.' : err.message)
    } finally {
      clearTimeout(slowTimer)
      setSlowNetwork(false)
      setLoading(false)
    }
  }

  return (
    <div
      className="flex-center"
      style={{
        minHeight: 'calc(100dvh - 60px)',
        padding: '2rem 1rem',
        background: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(139,92,246,0.1) 0%, transparent 60%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: 56, height: 56,
            background: 'linear-gradient(135deg, #8B5CF6, #22D3EE)',
            borderRadius: 'var(--radius-md)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', margin: '0 auto 1rem',
            boxShadow: '0 0 24px rgba(139,92,246,0.4)',
          }}>
            🎮
          </div>
          <h2 className="font-display" style={{ marginBottom: '0.25rem' }}>Welcome Back</h2>
          <p className="text-sm text-secondary">Sign in to your PlayZone account</p>
        </div>

        {/* Card */}
        <div className="card card-glass" style={{ padding: '2rem' }}>
          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.65rem 1rem',
              marginBottom: '1.25rem',
              fontSize: '0.85rem',
              color: 'var(--red)',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
            }}>
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={submit} className="flex-col gap-md">
            <div className="input-group">
              <label className="input-label">Phone, Username or Email</label>
              <input
                className="input"
                type="text"
                autoComplete="username"
                placeholder="0771234567 or YourUsername"
                value={form.login}
                onChange={e => change('login', e.target.value)}
              />
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={form.password}
                onChange={e => change('password', e.target.value)}
              />
            </div>

            <button className="btn btn-primary btn-block btn-lg" disabled={loading} style={{ marginTop: '0.5rem' }}>
              {loading
                ? slowNetwork
                  ? <><span className="spinner spinner-sm" /> Waking up server… please wait</>
                  : <><span className="spinner spinner-sm" /> Signing in…</>
                : '⚡ Sign In'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
            <Link to="/forgot-password" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Forgot your password?
            </Link>
          </div>

          <div className="separator" style={{ margin: '1.5rem 0' }} />

          <p className="text-sm text-secondary" style={{ textAlign: 'center' }}>
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold" style={{ color: 'var(--cyan)' }}>
              Create one free →
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
