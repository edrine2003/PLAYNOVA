import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import api from '../lib/api'
import { toast } from '../store/uiStore'
import NotificationSettings from '../components/NotificationSettings'
import { toggleMute, isSoundMuted } from '../lib/sounds'

export default function Settings() {
  const user    = useAuthStore(s => s.user)
  const logout  = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const [muted, setMuted] = useState(isSoundMuted())

  const [pwForm, setPwForm] = useState({ current: '', newPw: '', confirm: '' })
  const [pwError, setPwError] = useState('')

  const changePw = useMutation({
    mutationFn: data => api.patch('/users/me/password', data),
    onSuccess: () => { toast.success('Password changed!'); setPwForm({ current: '', newPw: '', confirm: '' }) },
    onError: e => setPwError(e.message),
  })

  const handlePwSubmit = e => {
    e.preventDefault()
    setPwError('')
    if (pwForm.newPw.length < 6) return setPwError('New password must be at least 6 characters')
    if (pwForm.newPw !== pwForm.confirm) return setPwError('Passwords do not match')
    changePw.mutate({ currentPassword: pwForm.current, newPassword: pwForm.newPw })
  }

  const handleLogout = () => { logout(); navigate('/') }

  const Section = ({ title, icon, children }) => (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: '1.2rem' }}>{icon}</span>
        <h3 style={{ marginBottom: 0 }}>{title}</h3>
      </div>
      {children}
    </div>
  )

  return (
    <div className="page">
      <div className="container" style={{ paddingTop: '1.5rem', paddingBottom: '2rem', maxWidth: 580 }}>

        <div style={{ marginBottom: '2rem' }}>
          <span className="badge badge-blue" style={{ marginBottom: '0.75rem' }}>ACCOUNT</span>
          <h2 className="font-display"><span className="gradient-text">SETTINGS</span></h2>
        </div>

        {/* Account info */}
        <Section title="Account Info" icon="👤">
          <div className="flex-col gap-sm">
            <div className="flex-between" style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              <span className="text-sm text-secondary">Username</span>
              <span className="font-semibold">{user?.username}</span>
            </div>
            <div className="flex-between" style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              <span className="text-sm text-secondary">Phone</span>
              <span className="font-semibold">{user?.phone || '—'}</span>
            </div>
            <div className="flex-between" style={{ padding: '0.5rem 0' }}>
              <span className="text-sm text-secondary">Email</span>
              <span className="font-semibold">{user?.email || '—'}</span>
            </div>
          </div>
        </Section>

        {/* Change password */}
        {!user?.isGuest && (
          <Section title="Change Password" icon="🔑">
            {pwError && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-sm)', padding: '0.6rem 0.9rem', marginBottom: '1rem', color: 'var(--red)', fontSize: '0.85rem' }}>
                ⚠️ {pwError}
              </div>
            )}
            <form onSubmit={handlePwSubmit} className="flex-col gap-md">
              <div className="input-group">
                <label className="input-label">Current Password</label>
                <input className="input" type="password" value={pwForm.current} onChange={e => setPwForm(p => ({ ...p, current: e.target.value }))} />
              </div>
              <div className="input-group">
                <label className="input-label">New Password</label>
                <input className="input" type="password" placeholder="Min. 6 characters" value={pwForm.newPw} onChange={e => setPwForm(p => ({ ...p, newPw: e.target.value }))} />
              </div>
              <div className="input-group">
                <label className="input-label">Confirm New Password</label>
                <input className="input" type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} />
              </div>
              <button className="btn btn-primary btn-sm" disabled={changePw.isPending}>
                {changePw.isPending ? <span className="spinner spinner-sm" /> : 'Update Password'}
              </button>
            </form>
          </Section>
        )}

        {/* Notifications */}
        <NotificationSettings />

        {/* Sound settings */}
        <div className="card" style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
            <span style={{ fontSize: '1.2rem' }}>🔊</span>
            <h3 style={{ marginBottom: 0 }}>Sound Effects</h3>
            <span className={`badge ${muted ? 'badge-muted' : 'badge-green'}`}>
              {muted ? 'Off' : 'On'}
            </span>
          </div>
          <p className="text-sm text-secondary" style={{ marginBottom: '1rem' }}>
            In-game sounds: card plays, dice rolls, win fanfare, achievement unlocks.
          </p>
          <button
            className={`btn btn-sm ${muted ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => { const next = toggleMute(); setMuted(next) }}
          >
            {muted ? '🔊 Enable Sounds' : '🔇 Mute Sounds'}
          </button>
        </div>

        {/* Danger zone */}
        <div className="card" style={{ marginTop: '1rem', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
            <span style={{ fontSize: '1.2rem' }}>⚠️</span>
            <h3 style={{ marginBottom: 0, color: 'var(--red)' }}>Danger Zone</h3>
          </div>
          <button className="btn btn-danger btn-sm" onClick={handleLogout}>
            Sign Out of All Devices
          </button>
        </div>
      </div>
    </div>
  )
}
