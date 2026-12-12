import { io } from 'socket.io-client'

let socket = null

/**
 * WebSocket URL resolution — same logic as API URL.
 * If VITE_API_URL points to a Cloudflare Worker, WebSockets
 * go through Cloudflare too (no ISP blocking in Uganda).
 */
function getWSURL() {
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL.replace('/api', '').replace(/\/$/, '')
    return url.startsWith('http') ? url : `https://${url}`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://playnova-api.onrender.com'
  }
  return window.location.origin
}

export function getSocket() {
  return socket
}

export function connectSocket(token) {
  if (socket) socket.disconnect()
  socket = io(getWSURL(), {
    auth: { token },
    // Try WebSocket first, fall back to long-polling
    // Long-polling works even when WebSocket ports are blocked
    transports: ['websocket', 'polling'],
    // Aggressive reconnection for Ugandan mobile networks
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    randomizationFactor: 0.5,
    // Extended timeouts for high-latency mobile data
    timeout: 30000,
    upgrade: true,
    rememberUpgrade: true,
    pingTimeout: 60000,
    pingInterval: 25000,
  })

  socket.on('connect', () => {
    console.log('[socket] connected:', socket.id, 'via', socket.io.engine.transport.name)
    // Auto-rejoin active game on reconnect
    const activeRoom = sessionStorage.getItem('pz_active_room')
    const activeGame = sessionStorage.getItem('pz_active_game')
    if (activeRoom && activeGame) {
      socket.emit(`${activeGame}:rejoin`, { roomCode: activeRoom })
      socket.emit('room:join', { roomCode: activeRoom })
    }
  })
  socket.on('disconnect', reason => console.log('[socket] disconnected:', reason))
  socket.on('connect_error', err => console.log('[socket] error:', err.message))

  return socket
}

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null }
}
