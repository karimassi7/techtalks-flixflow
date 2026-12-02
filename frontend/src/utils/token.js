const TOKEN_STORAGE_KEY = 'fixflow_access_token'

export function getStoredToken() {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token) {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export function decodeTokenPayload(token) {
  if (!token || typeof token !== 'string') {
    return null
  }
  const parts = token.split('.')
  if (parts.length !== 3) {
    return null
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const json = window.atob(padded)
    return JSON.parse(json)
  } catch {
    return null
  }
}

export function isTokenExpired(payload) {
  if (!payload || typeof payload.exp !== 'number') {
    return true
  }
  return Date.now() >= payload.exp * 1000
}

export function getUserFromToken(token) {
  const payload = decodeTokenPayload(token)
  if (!payload || isTokenExpired(payload)) {
    return null
  }
  const id = Number(payload.sub)
  if (!Number.isInteger(id) || typeof payload.role !== 'string') {
    return null
  }
  return { id, role: payload.role }
}
