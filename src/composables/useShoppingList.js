import { computed, ref, watch } from 'vue'
import { guessEmoji, guessListEmoji } from '../lib/emoji'
import { colorFor, normalizeColor } from '../lib/listStyle'
import { monthLabel } from '../lib/date'
import { loadArray, loadValue, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.shopping.v2'
const LEGACY_KEY = 'khong-jod.shopping.v1'
const ITEM_HISTORY_KEY = 'khong-jod.shopping.itemHistory.v1'
const TEMPLATES_KEY = 'khong-jod.shopping.templates.v1'
const RECURRING_KEY = 'khong-jod.shopping.recurring.v1'
const MAX_LIST_NAME = 40
const MAX_ITEM_NAME = 80
const DAY_MS = 86_400_000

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

function sanitizeTemplate(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') return null
  const name = raw.name.trim().slice(0, MAX_LIST_NAME)
  if (!name) return null

  const seen = new Set()
  const items = []
  if (Array.isArray(raw.items)) {
    for (const entry of raw.items) {
      if (!entry || typeof entry !== 'object' || typeof entry.name !== 'string') continue
      const itemName = entry.name.trim().slice(0, MAX_ITEM_NAME)
      const key = itemName.toLowerCase()
      if (!itemName || seen.has(key)) continue
      seen.add(key)
      items.push({
        name: itemName,
        emoji: typeof entry.emoji === 'string' && entry.emoji ? entry.emoji.slice(0, 8) : guessEmoji(itemName),
      })
    }
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : guessListEmoji(name),
    color: normalizeColor(raw.color, name),
    items,
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
  }
}

const templates = ref(loadArray(TEMPLATES_KEY).map(sanitizeTemplate).filter(Boolean))

watch(
  templates,
  (value) => {
    saveValue(TEMPLATES_KEY, value)
  },
  { deep: true },
)

function listNameTaken(name, excludeId = '') {
  const key = String(name).trim().toLowerCase()
  return lists.value.some((list) => list.id !== excludeId && list.name.toLowerCase() === key)
}

function uniqueListName(base) {
  const clean = String(base).trim().slice(0, MAX_LIST_NAME) || 'ซื้อของ'
  if (!listNameTaken(clean)) return clean
  let index = 2
  while (true) {
    const suffix = ` ${index}`
    const candidate = `${clean.slice(0, MAX_LIST_NAME - suffix.length)}${suffix}`
    if (!listNameTaken(candidate)) return candidate
    index += 1
  }
}

function saveListAsTemplate(listId) {
  const list = getList(listId)
  if (!list || !list.items.length) return null

  const seen = new Set()
  const items = []
  for (const item of list.items) {
    const key = item.name.trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    items.push({ name: item.name, emoji: item.emoji || guessEmoji(item.name) })
  }

  const existing = templates.value.find(
    (template) => template.name.toLowerCase() === list.name.toLowerCase(),
  )
  if (existing) {
    existing.emoji = list.emoji
    existing.color = list.color
    existing.items = items
    return { template: existing, updated: true }
  }

  const template = {
    id: uid(),
    name: list.name,
    emoji: list.emoji,
    color: list.color,
    items,
    createdAt: Date.now(),
  }
  templates.value.push(template)
  return { template, updated: false }
}

function createListFromTemplate(templateId) {
  const template = templates.value.find((entry) => entry.id === templateId)
  if (!template) return null

  const list = createListRecord(uniqueListName(template.name))
  list.emoji = template.emoji
  list.color = template.color
  list.items = template.items.map((entry) => ({
    id: uid(),
    name: entry.name,
    emoji: entry.emoji || guessEmoji(entry.name),
    createdAt: Date.now(),
    picked: false,
    qty: 0,
    unitPrice: 0,
    total: 0,
    pickedAt: null,
  }))
  lists.value.push(list)
  return { ok: true, list, template }
}

function removeTemplate(templateId) {
  const index = templates.value.findIndex((entry) => entry.id === templateId)
  if (index === -1) return null
  const [removed] = templates.value.splice(index, 1)
  return removed
}

function restoreTemplate(template) {
  if (!template || templates.value.some((entry) => entry.id === template.id)) return
  templates.value.push(template)
}

function sanitizeRecurringRule(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.listId !== 'string') return null
  if (typeof raw.name !== 'string') return null
  const name = raw.name.trim().slice(0, MAX_ITEM_NAME)
  if (!name) return null

  const intervalDays = [7, 14, 30].includes(Number(raw.intervalDays))
    ? Number(raw.intervalDays)
    : 30
  const listName = typeof raw.listName === 'string' && raw.listName.trim()
    ? raw.listName.trim().slice(0, MAX_LIST_NAME)
    : 'ซื้อของ'

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    listId: raw.listId,
    listName,
    listEmoji: typeof raw.listEmoji === 'string' && raw.listEmoji ? raw.listEmoji.slice(0, 8) : guessListEmoji(listName),
    listColor: normalizeColor(raw.listColor, listName),
    name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji.slice(0, 8) : guessEmoji(name),
    intervalDays,
    nextAt: Number.isFinite(Number(raw.nextAt)) ? Number(raw.nextAt) : Date.now(),
    lastAddedAt: Number.isFinite(Number(raw.lastAddedAt)) ? Number(raw.lastAddedAt) : null,
  }
}

const recurringRules = ref(loadArray(RECURRING_KEY).map(sanitizeRecurringRule).filter(Boolean))

watch(
  recurringRules,
  (value) => {
    saveValue(RECURRING_KEY, value)
  },
  { deep: true },
)

function recurringDaysFor(listId, name) {
  const key = historyKey(name)
  if (!key) return 0
  const rule = recurringRules.value.find(
    (entry) => entry.listId === listId && historyKey(entry.name) === key,
  )
  return rule ? rule.intervalDays : 0
}

function setRecurring(listId, itemId, days) {
  const list = getList(listId)
  if (!list) return null
  const item = list.items.find((entry) => entry.id === itemId)
  if (!item) return null

  const key = historyKey(item.name)
  const index = recurringRules.value.findIndex(
    (entry) => entry.listId === listId && historyKey(entry.name) === key,
  )
  const safeDays = [7, 14, 30].includes(Number(days)) ? Number(days) : 0

  if (!safeDays) {
    if (index !== -1) recurringRules.value.splice(index, 1)
    return null
  }

  const existing = index !== -1 ? recurringRules.value[index] : null
  const nextAt =
    existing && existing.intervalDays === safeDays && existing.nextAt > Date.now()
      ? existing.nextAt
      : Date.now() + safeDays * DAY_MS

  if (existing) {
    existing.listName = list.name
    existing.listEmoji = list.emoji
    existing.listColor = list.color
    existing.name = item.name
    existing.emoji = item.emoji || guessEmoji(item.name)
    existing.intervalDays = safeDays
    existing.nextAt = nextAt
    return existing
  }

  const rule = {
    id: uid(),
    listId: list.id,
    listName: list.name,
    listEmoji: list.emoji,
    listColor: list.color,
    name: item.name,
    emoji: item.emoji || guessEmoji(item.name),
    intervalDays: safeDays,
    nextAt,
    lastAddedAt: null,
  }
  recurringRules.value.push(rule)
  return rule
}

function updateRecurringName(listId, oldName, item) {
  const oldKey = historyKey(oldName)
  const rule = recurringRules.value.find(
    (entry) => entry.listId === listId && historyKey(entry.name) === oldKey,
  )
  if (!rule) return
  rule.name = item.name
  rule.emoji = item.emoji || guessEmoji(item.name)
}

function processRecurring(now = Date.now()) {
  const added = []
  const createdLists = []
  let changed = false

  for (const rule of recurringRules.value) {
    if (rule.nextAt > now) continue

    let target = lists.value.find((list) => list.id === rule.listId && !list.completedAt)
    if (!target) {
      target = lists.value.find(
        (list) => !list.completedAt && list.name.toLowerCase() === rule.listName.toLowerCase(),
      )
    }
    if (!target) {
      target = createListRecord(uniqueListName(rule.listName))
      target.emoji = rule.listEmoji || guessListEmoji(rule.listName)
      target.color = rule.listColor || colorFor(rule.listName)
      lists.value.push(target)
      createdLists.push(target)
    }

    const exists = target.items.some(
      (item) => !item.picked && item.name.trim().toLowerCase() === rule.name.toLowerCase(),
    )
    if (!exists) {
      target.items.push({
        id: uid(),
        name: rule.name,
        emoji: rule.emoji || guessEmoji(rule.name),
        createdAt: Date.now(),
        picked: false,
        qty: 0,
        unitPrice: 0,
        total: 0,
        pickedAt: null,
      })
      added.push({ list: target, name: rule.name })
    }

    rule.listId = target.id
    rule.listName = target.name
    rule.listEmoji = target.emoji
    rule.listColor = target.color

    const step = rule.intervalDays * DAY_MS
    let next = rule.nextAt
    while (next <= now) next += step
    rule.nextAt = next
    rule.lastAddedAt = Date.now()
    changed = true
  }

  return { added, createdLists }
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

const monthlySpending = computed(() => {
  const groups = new Map()

  for (const list of lists.value) {
    if (!list.completedAt) continue
    const date = new Date(list.completedAt)
    if (Number.isNaN(date.getTime())) continue

    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const stats = statsFor(list)
    const existing = groups.get(key)
    if (existing) {
      existing.total = roundMoney(existing.total + stats.totalSpent)
      existing.listCount += 1
      existing.itemCount += stats.pickedCount
      existing.latestAt = Math.max(existing.latestAt, list.completedAt || 0)
    } else {
      groups.set(key, {
        key,
        label: monthLabel(list.completedAt),
        total: roundMoney(stats.totalSpent),
        listCount: 1,
        itemCount: stats.pickedCount,
        latestAt: list.completedAt || 0,
        monthStart: new Date(date.getFullYear(), date.getMonth(), 1).getTime(),
      })
    }
  }

  return [...groups.values()].sort((a, b) => b.monthStart - a.monthStart)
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
  const removedRules = []
  for (let ruleIndex = recurringRules.value.length - 1; ruleIndex >= 0; ruleIndex -= 1) {
    if (recurringRules.value[ruleIndex].listId === id) {
      removedRules.unshift(recurringRules.value.splice(ruleIndex, 1)[0])
    }
  }
  return { list, index, recurringRules: removedRules }
}

function restoreList(entry) {
  if (!entry?.list) return
  if (lists.value.some((list) => list.id === entry.list.id)) return

  const index = Math.min(Math.max(0, Number(entry.index) || 0), lists.value.length)
  lists.value.splice(index, 0, entry.list)

  if (Array.isArray(entry.recurringRules)) {
    for (const rule of entry.recurringRules) {
      if (!recurringRules.value.some((existing) => existing.id === rule.id)) {
        recurringRules.value.push(rule)
      }
    }
  }
}

function completeList(id) {
  const list = getList(id)
  if (!list || list.completedAt) return null

  const stats = statsFor(list)
  if (!stats.itemCount || stats.pendingCount) return null

  list.completedAt = Date.now()
  return { list, stats }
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

function updateItemName(listId, itemId, name) {
  const list = getList(listId)
  if (!list) return { ok: false, reason: 'missing' }
  const item = list.items.find((entry) => entry.id === itemId)
  if (!item) return { ok: false, reason: 'missing' }

  const clean = String(name).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = list.items.some(
    (entry) =>
      entry.id !== itemId &&
      entry.picked === item.picked &&
      entry.name.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  const oldName = item.name
  item.name = clean.slice(0, MAX_ITEM_NAME)
  updateRecurringName(listId, oldName, item)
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

function updatePickedItem(listId, itemId, payload = {}) {
  const list = getList(listId)
  if (!list) return { ok: false, reason: 'missing' }
  const item = list.items.find((entry) => entry.id === itemId)
  if (!item) return { ok: false, reason: 'missing' }

  let nextName = item.name
  if (payload.name !== undefined) {
    const clean = String(payload.name).trim().replace(/\s+/g, ' ').slice(0, MAX_ITEM_NAME)
    if (!clean) return { ok: false, reason: 'empty' }
    const duplicate = list.items.some(
      (entry) =>
        entry.id !== itemId &&
        entry.picked &&
        entry.name.toLowerCase() === clean.toLowerCase(),
    )
    if (duplicate) return { ok: false, reason: 'duplicate' }
    nextName = clean
  }

  const safeQty = Math.min(999, Math.max(1, Math.round(Number(payload.qty) || 1)))
  const safePrice = Math.max(0, Number(payload.unitPrice) || 0)
  const oldName = item.name
  item.name = nextName
  item.picked = true
  item.qty = safeQty
  item.unitPrice = roundMoney(safePrice)
  item.total = roundMoney(safeQty * safePrice)
  item.pickedAt = item.pickedAt || Date.now()
  updateRecurringName(listId, oldName, item)
  return { ok: true, item }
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
    monthlySpending,
    templates,
    recurringRules,
    createList,
    updateListStyle,
    completeList,
    reopenList,
    removeList,
    restoreList,
    saveListAsTemplate,
    createListFromTemplate,
    removeTemplate,
    restoreTemplate,
    recurringDaysFor,
    setRecurring,
    processRecurring,
    addItem,
    updateItemName,
    removeItem,
    pickItem,
    updatePickedItem,
    undoPick,
    clearBought,
    clearList,
    restoreItems,
  }
}
