import axios from 'axios'

// Force rebuild v2 — direct backend, no Worker
function getBaseURL() {
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL.replace('/api', '').replace(/\/$/, '')
    const base = url.startsWith('http') ? url : `https://${url}`
    return `${base}/api`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://playnova-api.onrender.com/api'
  }
  return '/api'
}

export const WS_BASE_URL = (() => {
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL.replace('/api', '').replace(/\/$/, '')
    return url.startsWith('http') ? url : `https://${url}`
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://playnova-api.onrender.com'
  }
  return window.location.origin
})()

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 90000, // 90s — Render free tier can take 50s+ to wake from sleep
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
