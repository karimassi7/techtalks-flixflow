const STORAGE_PREFIX = 'fixflow_recent_requests_'
const MAX_RECENT = 10

function storageKey(userId) {
  return `${STORAGE_PREFIX}${userId}`
}

export function getRecentRequests(userId) {
  if (!userId) {
    return []
  }
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveRecentRequest(userId, item) {
  if (!userId || !item?.id) {
    return
  }
  const existing = getRecentRequests(userId).filter(
    (entry) => entry.id !== item.id,
  )
  const updated = [item, ...existing].slice(0, MAX_RECENT)
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(updated))
  } catch {
    // Ignore storage quota errors
  }
}
