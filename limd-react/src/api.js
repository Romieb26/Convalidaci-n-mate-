const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const KEY = 'limd_token'

export const getToken = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
const setToken = (t) => { try { sessionStorage.setItem(KEY, t) } catch { /* sin almacenamiento */ } }
export const clearToken = () => { try { sessionStorage.removeItem(KEY) } catch { /* noop */ } }

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

const formatDetail = (d) => {
  if (Array.isArray(d)) return d.map(x => x.msg).join('. ')
  return typeof d === 'string' ? d : 'Error inesperado del servidor'
}

async function request(method, path, body) {
  const headers = {}
  const t = getToken()
  if (t) headers.Authorization = `Bearer ${t}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, formatDetail(data?.detail))
  return data
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
  async login(email, password) {
    const data = await request('POST', '/auth/login', { email, password })
    setToken(data.access_token)
    return data.user
  },
}
