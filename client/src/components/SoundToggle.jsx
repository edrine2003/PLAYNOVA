import { useState } from 'react'
import { toggleMute, isSoundMuted } from '../lib/sounds'
import { sounds } from '../lib/sounds'

export default function SoundToggle({ size = 'sm' }) {
  const [muted, setMuted] = useState(isSoundMuted)

  const handleToggle = () => {
    const nowMuted = toggleMute()
    setMuted(nowMuted)
    if (!nowMuted) sounds.click()
  }

  return (
    <button
      onClick={handleToggle}
      className={`btn btn-ghost btn-${size}`}
      title={muted ? 'Unmute sounds' : 'Mute sounds'}
      style={{ fontSize: '1rem', padding: '0.4rem' }}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )
}
