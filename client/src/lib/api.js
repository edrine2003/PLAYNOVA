import axios from 'axios'

/**
 * API base URL resolution:
 *
 * 1. VITE_API_URL env var (set at build time by Render/Cloudflare) → use that
 * 2. Running on localhost → use Vite proxy (/api)
 * 3. Production fallback → use the known backend URL
 *
 * If a Cloudflare Worker proxy is deployed, set VITE_API_URL to the
 * worker URL (e.g. playnova-api-proxy.workers.dev) so all traffic goes
 * through Cloudflare — which is not blocked by Ugandan ISPs.
 */
function getBaseURL() {
  if (import.meta.env.VITE_API_URL) {
    // Could be a Cloudflare Worker URL or direct backend URL
    const url = import.meta.env.VITE_API_URL
    // If it already includes /api, use as-is
    if (url.includes('/api')) return url.startsWith('http') ? url : `https://${url}`
    return `https://${url}/api`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://playnova-api.onrender.com/api'
  }
  return '/api'
}

function getWSBaseURL() {
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL
    // Strip /api suffix for WebSocket base
    const base = url.replace('/api', '').replace(/\/$/, '')
    return base.startsWith('http') ? base.replace(/^http/, 'https') : `https://${base}`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://playnova-api.onrender.com'
  }
  return window.location.origin
}

export const WS_BASE_URL = getWSBaseURL()

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 60000, // 60 second timeout — allows Render free tier to wake up
})

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('pz_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

api.interceptors.response.use(
  (r) => r.data,
  (err) => {
    const msg = err.response?.data?.error || err.message
    return Promise.reject(new Error(msg))
  }
)

export default api
