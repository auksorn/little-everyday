export function loadValue(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function loadArray(key) {
  const parsed = loadValue(key, [])
  return Array.isArray(parsed) ? parsed : []
}

export function saveValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage might be full or unavailable — the app still works in memory */
  }
}
