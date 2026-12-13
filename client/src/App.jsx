import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import BottomNav from './components/BottomNav'
import Toasts from './components/Toasts'
import RequireAuth from './components/RequireAuth'
import GuestSignupPrompt from './components/GuestSignupPrompt'
import useAuthStore from './store/authStore'
import { useState } from 'react'

import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Lobby from './pages/Lobby'
import Room from './pages/Room'
import Profile from './pages/Profile'
import Leaderboard from './pages/Leaderboard'
import Wallet from './pages/Wallet'
import Friends from './pages/Friends'
import Tournaments from './pages/Tournaments'

// Game screens (no Navbar/BottomNav — full-screen)
import MatatuGame from './pages/MatatuGame'
import MatatuHome from './pages/MatatuHome'
import MatatuCustomize from './pages/MatatuCustomize'
import MatatuRules from './pages/MatatuRules'
import LudoGame from './pages/LudoGame'
import ChessGame from './pages/ChessGame'

// History & Replay
import History from './pages/History'
import ChessReplay from './pages/ChessReplay'

// Admin
import Admin from './pages/Admin'

// New Phase 2 pages
import ForgotPassword from './pages/ForgotPassword'
import Settings from './pages/Settings'
import Help from './pages/Help'

import ProgressionToast from './components/ProgressionToast'

// Phase 4+5 pages
import Messages from './pages/Messages'
import Challenges from './pages/Challenges'

const GAME_PATHS = ['/play/matatu/:code', '/play/ludo/:code', '/play/chess/:code', '/matatu', '/matatu/customize', '/matatu/rules']

function isGamePath(pathname) {
  return pathname.startsWith('/play/')
}

export default function App() {
  const user = useAuthStore((s) => s.user)
  const [showGuestPrompt, setShowGuestPrompt] = useState(true)
  const isGuest = user?.isGuest

  return (
    <>
      {/* Nav only on non-game pages */}
      <Routes>
        {GAME_PATHS.map(p => <Route key={p} path={p} element={null} />)}
        <Route path="*" element={
          <>
            <Navbar />
            {user && <BottomNav />}
          </>
        } />
      </Routes>

      <Routes>
        {/* Public */}
        <Route path="/"         element={user ? <Navigate to="/dashboard" replace /> : <Landing />} />
        <Route path="/login"    element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />

        {/* Protected shell pages */}
        <Route path="/dashboard"   element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/lobby"       element={<RequireAuth><Lobby /></RequireAuth>} />
        <Route path="/room/:code"  element={<RequireAuth><Room /></RequireAuth>} />
        <Route path="/profile"     element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/leaderboard" element={<RequireAuth><Leaderboard /></RequireAuth>} />
        <Route path="/wallet"      element={<RequireAuth><Wallet /></RequireAuth>} />
        <Route path="/friends"     element={<RequireAuth><Friends /></RequireAuth>} />
        <Route path="/tournaments" element={<RequireAuth><Tournaments /></RequireAuth>} />
        <Route path="/history"     element={<RequireAuth><History /></RequireAuth>} />
        <Route path="/history/:matchId/replay" element={<RequireAuth><ChessReplay /></RequireAuth>} />
        <Route path="/admin"       element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="/settings"    element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="/help"        element={<Help />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/messages"    element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="/challenges"  element={<RequireAuth><Challenges /></RequireAuth>} />

        {/* Matatu hub pages (full-screen, no shell) */}
        <Route path="/matatu"           element={<RequireAuth><MatatuHome /></RequireAuth>} />
        <Route path="/matatu/customize" element={<RequireAuth><MatatuCustomize /></RequireAuth>} />
        <Route path="/matatu/rules"     element={<MatatuRules />} />

        {/* Full-screen game pages (no layout wrapper) */}
        <Route path="/play/matatu/:code" element={<RequireAuth><MatatuGame /></RequireAuth>} />
        <Route path="/play/ludo/:code"   element={<RequireAuth><LudoGame /></RequireAuth>} />
        <Route path="/play/chess/:code"  element={<RequireAuth><ChessGame /></RequireAuth>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toasts />
      <ProgressionToast />      {/* Guest signup prompt — shown on game pages for guest users */}
      {isGuest && showGuestPrompt && (
        <Routes>
          {GAME_PATHS.map(p => (
            <Route key={p} path={p} element={
              <GuestSignupPrompt onDismiss={() => setShowGuestPrompt(false)} />
            } />
          ))}
        </Routes>
      )}
    </>
  )
}
