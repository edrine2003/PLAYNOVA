import { io } from 'socket.io-client'

let socket = null

function getWSURL() {
  if (import.meta.env.VITE_API_URL) {
    return `https://${import.meta.env.VITE_API_URL}`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://matatu-king.onrender.com'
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
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  })

  socket.on('connect', () => {
    console.log('[socket] connected:', socket.id)
    // Re-join any active game room on reconnect
    const activeRoom = sessionStorage.getItem('pz_active_room')
    const activeGame = sessionStorage.getItem('pz_active_game')
    if (activeRoom && activeGame) {
      socket.emit(`${activeGame}:rejoin`, { roomCode: activeRoom })
      socket.emit('room:join', { roomCode: activeRoom })
      console.log(`[socket] auto-rejoined ${activeGame} room ${activeRoom}`)
    }
  })
  socket.on('disconnect', (r) => console.log('[socket] disconnected:', r))

  return socket
}

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null }
}
