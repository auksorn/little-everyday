import { ref, watch } from 'vue'
import { loadValue, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.settings.v1'

const defaults = {
  reduceMotion: false,
  celebrate: true,
  quickCount: 6,
  notifyDue: false,
}

function sanitize(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const quickCount = Number(source.quickCount)

  return {
    reduceMotion: Boolean(source.reduceMotion),
    celebrate: source.celebrate !== false,
    quickCount: [3, 6, 9].includes(quickCount) ? quickCount : defaults.quickCount,
    notifyDue: Boolean(source.notifyDue),
  }
}

function applyReduceMotion(value) {
  if (typeof document === 'undefined') return
  if (value) document.documentElement.dataset.reduceMotion = 'true'
  else delete document.documentElement.dataset.reduceMotion
}

const settings = ref(sanitize(loadValue(STORAGE_KEY, {})))

applyReduceMotion(settings.value.reduceMotion)

watch(
  settings,
  (value) => {
    saveValue(STORAGE_KEY, value)
    applyReduceMotion(value.reduceMotion)
  },
  { deep: true },
)

export function useSettings() {
  return { settings, defaults }
}
