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

function startListening() {
  if (listening || typeof window === 'undefined') return
  listening = true

  window.addEventListener('hashchange', () => {
    route.value = parseHash()
    window.scrollTo(0, 0)
  })
}

export function useHashRoute() {
  startListening()

  function go(name) {
    if (!baseRoutes.has(name) && !detailPattern.test(name)) return
    if (route.value === name) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    window.location.hash = `#/${name}`
  }

  return { route, go }
}
