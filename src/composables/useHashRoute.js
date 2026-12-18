import { ref } from 'vue'

const baseRoutes = new Set(['home', 'shopping', 'tasks', 'notes', 'settings'])
const detailPattern = /^(shopping|tasks)\/[A-Za-z0-9_-]+$/

function parseHash() {
  if (typeof window === 'undefined') return 'home'
  const value = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  if (baseRoutes.has(value) || detailPattern.test(value)) return value
  return 'home'
}

const route = ref(parseHash())
let listening = false

function syncFromLocation() {
  route.value = parseHash()
  window.scrollTo(0, 0)
}

function startListening() {
  if (listening || typeof window === 'undefined') return
  listening = true

  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual'
  }

  window.addEventListener('popstate', syncFromLocation)
  window.addEventListener('hashchange', syncFromLocation)
}

export function useHashRoute() {
  startListening()

  function go(name) {
    if (!baseRoutes.has(name) && !detailPattern.test(name)) return
    if (route.value === name) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const hash = `#/${name}`
    try {
      window.history.pushState({ route: name }, '', hash)
      route.value = name
      window.scrollTo(0, 0)
    } catch {
      window.location.hash = hash
    }
  }

  return { route, go }
}
