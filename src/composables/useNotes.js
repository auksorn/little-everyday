import { computed, ref, watch } from 'vue'
import { loadArray, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.notes.v1'
const MAX_LENGTH = 500

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function sanitizeNote(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.text !== 'string') return null
  const text = raw.text.trim().slice(0, MAX_LENGTH)
  if (!text) return null

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    text,
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
  }
}

const notes = ref(loadArray(STORAGE_KEY).map(sanitizeNote).filter(Boolean))

watch(
  notes,
  (value) => {
    saveValue(STORAGE_KEY, value)
  },
  { deep: true },
)

const sortedNotes = computed(() =>
  [...notes.value].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
)

function addNote(text) {
  const clean = String(text).trim().slice(0, MAX_LENGTH)
  if (!clean) return null

  const now = Date.now()
  const note = {
    id: uid(),
    text: clean,
    createdAt: now,
    updatedAt: now,
  }
  notes.value.unshift(note)
  return note
}

function updateNote(id, text) {
  const clean = String(text).trim().slice(0, MAX_LENGTH)
  if (!clean) return null

  const note = notes.value.find((entry) => entry.id === id)
  if (!note) return null
  note.text = clean
  note.updatedAt = Date.now()
  return note
}

function removeNote(id) {
  const index = notes.value.findIndex((note) => note.id === id)
  if (index === -1) return null
  const [removed] = notes.value.splice(index, 1)
  return removed
}

function restoreNote(note) {
  if (!note || notes.value.some((entry) => entry.id === note.id)) return
  notes.value.push(note)
}

export function useNotes() {
  return {
    notes,
    sortedNotes,
    maxLength: MAX_LENGTH,
    addNote,
    updateNote,
    removeNote,
    restoreNote,
  }
}
