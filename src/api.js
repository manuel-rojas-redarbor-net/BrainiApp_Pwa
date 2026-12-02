const API_URL = import.meta.env.VITE_API_URL || 'https://localhost:7050/api'
const TOKEN_KEY = 'brainiapp-token'
const USER_KEY = 'brainiapp-user'

export const session = {
  get token() { return sessionStorage.getItem(TOKEN_KEY) },
  get user() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null') } catch { return null } },
  save(data) { sessionStorage.setItem(TOKEN_KEY, data.token); localStorage.setItem(USER_KEY, JSON.stringify(data.user)) },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY)
    const user = this.user
    localStorage.removeItem(USER_KEY)
    if (user?.id) Object.keys(localStorage).filter(key => key.startsWith(`brainiapp-cache-${user.id}-`)).forEach(key => localStorage.removeItem(key))
  },
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {})
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (session.token) headers.set('Authorization', `Bearer ${session.token}`)
  const cacheKey = `brainiapp-cache-${session.user?.id || 'guest'}-${path}`
  try {
    if (!navigator.onLine && (!options.method || options.method === 'GET') && localStorage.getItem(cacheKey)) return JSON.parse(localStorage.getItem(cacheKey))
    const response = await fetch(`${API_URL}${path}`, { ...options, headers })
    if (response.status === 401) { session.clear(); window.dispatchEvent(new Event('session-expired')) }
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.message || `Error ${response.status}: no se pudo completar la solicitud.`)
    }
    if (response.status === 204) return null
    const data = await response.json()
    if ((!options.method || options.method === 'GET') && session.token) localStorage.setItem(cacheKey, JSON.stringify(data))
    return data
  } catch (error) {
    if (error.message.startsWith('Error 401')) throw error
    if ((!options.method || options.method === 'GET') && localStorage.getItem(cacheKey)) {
      try { return JSON.parse(localStorage.getItem(cacheKey)) } catch { localStorage.removeItem(cacheKey) }
    }
    if (!navigator.onLine || error instanceof TypeError) throw new Error('Sin conexión con BrainiApp. Revisa la API o tu red.')
    throw error
  }
}

export const offline = {
  key() { return `brainiapp-outbox-${session.user?.id || 'guest'}` },
  all() { try { return JSON.parse(localStorage.getItem(this.key()) || '[]') } catch { return [] } },
  add(item) { const items = this.all(); items.push({ ...item, queuedAt: new Date().toISOString() }); localStorage.setItem(this.key(), JSON.stringify(items)) },
  remove(index) { const items = this.all(); items.splice(index, 1); localStorage.setItem(this.key(), JSON.stringify(items)) },
}

export function listPath(type, projectId) {
  const routes = { error: 'errors', configuration: 'configurations', adr: 'adr-decisions' }
  return `/${routes[type]}/project/${projectId}`
}

export function createPath(type) {
  const routes = { error: 'errors', configuration: 'configurations', adr: 'adr-decisions' }
  return `/${routes[type]}`
}
