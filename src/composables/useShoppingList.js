import { computed, ref, watch } from 'vue'
import { guessEmoji, guessListEmoji } from '../lib/emoji'
import { colorFor, normalizeColor } from '../lib/listStyle'
import { loadArray, loadValue, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.shopping.v2'
const LEGACY_KEY = 'khong-jod.shopping.v1'
const ITEM_HISTORY_KEY = 'khong-jod.shopping.itemHistory.v1'
const MAX_LIST_NAME = 40
const MAX_ITEM_NAME = 80

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

function sanitizeItem(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') return null
  const name = raw.name.trim().slice(0, MAX_ITEM_NAME)
  if (!name) return null

  const number = Number(raw.unitPrice)
  const qty = Number(raw.qty)
  const picked = Boolean(raw.picked)

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : guessEmoji(name),
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    picked,
    qty: picked && Number.isFinite(qty) ? Math.max(1, Math.round(qty)) : 0,
    unitPrice: picked && Number.isFinite(number) ? Math.max(0, number) : 0,
    total: picked && Number.isFinite(number) && Number.isFinite(qty) ? roundMoney(qty * number) : 0,
    pickedAt: picked && Number.isFinite(Number(raw.pickedAt)) ? Number(raw.pickedAt) : picked ? Date.now() : null,
  }
}

function createListRecord(name, items = []) {
  const clean = String(name).trim().replace(/\s+/g, ' ').slice(0, MAX_LIST_NAME) || 'ซื้อของ'
  return {
    id: uid(),
    name: clean,
    emoji: guessListEmoji(clean),
    color: colorFor(clean),
    createdAt: Date.now(),
    completedAt: null,
    items,
  }
}

function sanitizeList(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') return null
  const name = raw.name.trim().slice(0, MAX_LIST_NAME)
  if (!name) return null

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : guessListEmoji(name),
    color: normalizeColor(raw.color, name),
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    completedAt:
      raw.completedAt && Number.isFinite(Number(raw.completedAt)) ? Number(raw.completedAt) : null,
    items: Array.isArray(raw.items) ? raw.items.map(sanitizeItem).filter(Boolean) : [],
  }
}

function loadLists() {
  const stored = loadValue(STORAGE_KEY, null)
  if (Array.isArray(stored)) return stored.map(sanitizeList).filter(Boolean)

  const legacyItems = loadArray(LEGACY_KEY).map(sanitizeItem).filter(Boolean)
  const initial = [createListRecord('ซื้อของ', legacyItems)]
  saveValue(STORAGE_KEY, initial)
  return initial
}

const lists = ref(loadLists())

watch(
  lists,
  (value) => {
    saveValue(STORAGE_KEY, value)
  },
  { deep: true },
)

function historyKey(name) {
  return String(name).trim().replace(/\s+/g, ' ').toLowerCase()
}

function sanitizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') return null
  const name = raw.name.trim().slice(0, MAX_ITEM_NAME)
  if (!name) return null

  return {
    name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji.slice(0, 8) : guessEmoji(name),
    count: Math.max(1, Math.round(Number(raw.count) || 1)),
    lastAt: Number.isFinite(Number(raw.lastAt)) ? Number(raw.lastAt) : Date.now(),
  }
}

function loadItemHistory() {
  return loadArray(ITEM_HISTORY_KEY).map(sanitizeHistoryEntry).filter(Boolean)
}

function historyFromLists(source) {
  const totals = new Map()

  for (const list of source) {
    for (const item of list.items) {
      const key = historyKey(item.name)
      if (!key) continue

      const entry = totals.get(key)
      if (entry) {
        entry.count += 1
        entry.lastAt = Math.max(entry.lastAt, item.createdAt || 0)
      } else {
        totals.set(key, {
          name: item.name,
          emoji: item.emoji,
          count: 1,
          lastAt: item.createdAt || 0,
        })
      }
    }
  }

  return [...totals.values()]
}

const itemHistory = ref(loadItemHistory())

watch(
  itemHistory,
  (value) => {
    saveValue(ITEM_HISTORY_KEY, value)
  },
  { deep: true },
)

// ผู้ใช้เดิมมีรายการอยู่ใน list แล้วแต่ยังไม่มีประวัติ — เริ่มนับจากของที่มีอยู่ก่อน
if (!itemHistory.value.length) {
  const seeded = historyFromLists(lists.value)
  if (seeded.length) {
    itemHistory.value = seeded
    saveValue(ITEM_HISTORY_KEY, seeded)
  }
}

function recordItemUse(name, emoji) {
  const clean = String(name).trim().replace(/\s+/g, ' ').slice(0, MAX_ITEM_NAME)
  const key = historyKey(clean)
  if (!key) return

  const entry = itemHistory.value.find((row) => historyKey(row.name) === key)
  if (entry) {
    entry.count += 1
    entry.lastAt = Date.now()
    if (emoji) entry.emoji = emoji
    return
  }

  itemHistory.value.push({
    name: clean,
    emoji: emoji || guessEmoji(clean),
    count: 1,
    lastAt: Date.now(),
  })
}

const frequentItems = computed(() =>
  [...itemHistory.value].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt),
)

function statsFor(list) {
  if (!list) return { itemCount: 0, pickedCount: 0, pendingCount: 0, totalSpent: 0, progress: 0 }

  let pickedCount = 0
  let totalSpent = 0
  for (const item of list.items) {
    if (item.picked) {
      pickedCount += 1
      totalSpent += item.total
    }
  }

  const itemCount = list.items.length
  return {
    itemCount,
    pickedCount,
    pendingCount: itemCount - pickedCount,
    totalSpent: roundMoney(totalSpent),
    progress: itemCount ? Math.round((pickedCount / itemCount) * 100) : 0,
  }
}

const listsWithStats = computed(() =>
  [...lists.value]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((list) => ({ list, stats: statsFor(list) })),
)

const activeListsWithStats = computed(() =>
  listsWithStats.value.filter(({ list }) => !list.completedAt),
)

const completedListsWithStats = computed(() =>
  listsWithStats.value
    .filter(({ list }) => list.completedAt)
    .sort((a, b) => (b.list.completedAt || 0) - (a.list.completedAt || 0)),
)

const summary = computed(() => {
  let itemCount = 0
  let pickedCount = 0
  let totalSpent = 0
  let listCount = 0

  for (const list of lists.value) {
    if (list.completedAt) continue
    listCount += 1
    const stats = statsFor(list)
    itemCount += stats.itemCount
    pickedCount += stats.pickedCount
    totalSpent += stats.totalSpent
  }

  return {
    listCount,
    itemCount,
    pickedCount,
    pendingCount: itemCount - pickedCount,
    totalSpent: roundMoney(totalSpent),
    progress: itemCount ? Math.round((pickedCount / itemCount) * 100) : 0,
  }
})

function getList(id) {
  return lists.value.find((list) => list.id === id) || null
}

function getStats(id) {
  return statsFor(getList(id))
}

function createList(name) {
  const clean = String(name).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = lists.value.some(
    (list) => list.name.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  const list = createListRecord(clean)
  lists.value.push(list)
  return { ok: true, list }
}

function updateListStyle(id, { emoji, color } = {}) {
  const list = getList(id)
  if (!list) return null

  const nextEmoji = String(emoji ?? '').trim()
  if (nextEmoji) list.emoji = nextEmoji.slice(0, 8)
  list.color = normalizeColor(color, list.name)
  return list
}

function removeList(id) {
  const index = lists.value.findIndex((list) => list.id === id)
  if (index === -1) return null

  const [list] = lists.value.splice(index, 1)
  return { list, index }
}

function restoreList(entry) {
  if (!entry?.list) return
  if (lists.value.some((list) => list.id === entry.list.id)) return

  const index = Math.min(Math.max(0, Number(entry.index) || 0), lists.value.length)
  lists.value.splice(index, 0, entry.list)
}

function completeList(id) {
  const list = getList(id)
  if (!list || list.completedAt) return null

  const stats = statsFor(list)
  if (!stats.pickedCount) return null

  if (stats.pendingCount) {
    const historyList = {
      ...list,
      id: uid(),
      completedAt: Date.now(),
      items: list.items.filter((item) => item.picked).map((item) => ({ ...item })),
    }
    list.items = list.items.filter((item) => !item.picked)
    lists.value.push(historyList)

    return {
      list,
      record: historyList,
      stats: statsFor(historyList),
      partial: true,
      remainingCount: list.items.length,
    }
  }

  list.completedAt = Date.now()
  return { list, record: list, stats, partial: false, remainingCount: 0 }
}

function reopenList(id) {
  const list = getList(id)
  if (!list || !list.completedAt) return null

  list.completedAt = null
  return list
}

function addItem(listId, name, emoji = '') {
  const list = getList(listId)
  if (!list) return { ok: false, reason: 'missing' }

  const clean = String(name).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = list.items.some(
    (item) => !item.picked && item.name.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  const item = {
    id: uid(),
    name: clean.slice(0, MAX_ITEM_NAME),
    emoji: String(emoji || '').trim().slice(0, 8) || guessEmoji(clean),
    createdAt: Date.now(),
    picked: false,
    qty: 0,
    unitPrice: 0,
    total: 0,
    pickedAt: null,
  }
  list.items.push(item)
  recordItemUse(item.name, item.emoji)
  return { ok: true, item }
}

function removeItem(listId, itemId) {
  const list = getList(listId)
  if (!list) return null

  const index = list.items.findIndex((item) => item.id === itemId)
  if (index === -1) return null

  const [removed] = list.items.splice(index, 1)
  return removed
}

function pickItem(listId, itemId, qty, unitPrice) {
  const list = getList(listId)
  if (!list) return null
  const item = list.items.find((entry) => entry.id === itemId)
  if (!item) return null

  const safeQty = Math.min(999, Math.max(1, Math.round(Number(qty) || 1)))
  const safePrice = Math.max(0, Number(unitPrice) || 0)

  item.picked = true
  item.qty = safeQty
  item.unitPrice = roundMoney(safePrice)
  item.total = roundMoney(safeQty * safePrice)
  item.pickedAt = Date.now()
  return item
}

function undoPick(listId, itemId) {
  const list = getList(listId)
  if (!list) return
  const item = list.items.find((entry) => entry.id === itemId)
  if (!item) return

  item.picked = false
  item.qty = 0
  item.unitPrice = 0
  item.total = 0
  item.pickedAt = null
}

function clearBought(listId) {
  const list = getList(listId)
  if (!list) return []

  const removed = list.items.filter((item) => item.picked)
  if (!removed.length) return []
  list.items = list.items.filter((item) => !item.picked)
  return removed
}

function clearList(listId) {
  const list = getList(listId)
  if (!list || !list.items.length) return []

  const removed = [...list.items]
  list.items = []
  return removed
}

function restoreItems(listId, items = []) {
  const list = getList(listId)
  if (!list) return

  const existingIds = new Set(list.items.map((item) => item.id))
  for (const item of items) {
    if (item && !existingIds.has(item.id)) {
      list.items.push(item)
      existingIds.add(item.id)
    }
  }
  list.items.sort((a, b) => a.createdAt - b.createdAt)
}

export function useShoppingList() {
  return {
    lists,
    listsWithStats,
    activeListsWithStats,
    completedListsWithStats,
    summary,
    itemHistory,
    frequentItems,
    getList,
    getStats,
    statsFor,
    createList,
    updateListStyle,
    completeList,
    reopenList,
    removeList,
    restoreList,
    addItem,
    removeItem,
    pickItem,
    undoPick,
    clearBought,
    clearList,
    restoreItems,
  }
}
