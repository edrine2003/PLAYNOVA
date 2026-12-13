import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import './index.css'
import { registerServiceWorker } from './lib/pushManager'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

// Register push notification service worker (non-blocking)
registerServiceWorker()

// Wake up the backend on app load (Render free tier spins down after inactivity)
// This runs silently in the background so it's ready when the user registers/logs in
setTimeout(() => {
  fetch(`https://${import.meta.env.VITE_API_URL || 'playnova.edrinehero.workers.dev'}/api/health`)
    .catch(() => {}) // ignore errors — just warming up
}, 500)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
)
