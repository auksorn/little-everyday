import { watch } from 'vue'
import { useTasks } from './useTasks'
import { useSettings } from './useSettings'
import { loadValue, saveValue } from '../lib/storage'
import { toDateInputValue } from '../lib/date'

const NOTIFIED_KEY = 'khong-jod.tasks.notified.v1'
const CHECK_INTERVAL = 60_000

let timer = null
let started = false
let notified = loadValue(NOTIFIED_KEY, {})

if (!notified || typeof notified !== 'object' || Array.isArray(notified)) notified = {}

function saveNotified() {
  saveValue(NOTIFIED_KEY, notified)
}

function canNotify() {
  return typeof window !== 'undefined' && 'Notification' in window
}

function fireNotification(title, body) {
  if (!canNotify() || Notification.permission !== 'granted') return
  try {
    const note = new Notification(title, { body, tag: `${title}-${body}` })
    note.onclick = () => {
      window.focus()
      note.close()
    }
  } catch {
    /* notification might fail on some mobile browsers without a service worker */
  }
}

function checkDueReminders() {
  const { goals } = useTasks()
  const { settings } = useSettings()
  if (!settings.value.notifyDue) return

  const today = toDateInputValue(new Date())

  for (const goal of goals.value) {
    if (goal.completedAt) continue

    if (goal.dueDate && goal.dueDate <= today) {
      const key = `goal:${goal.id}:${goal.dueDate}`
      if (!notified[key]) {
        const overdue = goal.dueDate < today
        fireNotification(
          overdue ? 'เป้าหมายเลยกำหนดแล้ว' : 'เป้าหมายครบกำหนดวันนี้',
          `“${goal.title}” ${overdue ? 'เลยกำหนดมาแล้ว' : 'ครบกำหนดวันนี้'}`,
        )
        notified[key] = Date.now()
        saveNotified()
      }
    }

    for (const todo of goal.todos) {
      if (todo.done || !todo.dueDate || todo.dueDate > today) continue
      const key = `todo:${todo.id}:${todo.dueDate}`
      if (notified[key]) continue
      const overdue = todo.dueDate < today
      fireNotification(
        overdue ? 'สิ่งที่ต้องทำเลยกำหนดแล้ว' : 'สิ่งที่ต้องทำครบกำหนดวันนี้',
        `${todo.text} · ${goal.title}`,
      )
      notified[key] = Date.now()
      saveNotified()
    }
  }
}

function pruneNotified() {
  const { goals } = useTasks()
  const validKeys = new Set()
  for (const goal of goals.value) {
    if (goal.dueDate) validKeys.add(`goal:${goal.id}:${goal.dueDate}`)
    for (const todo of goal.todos) {
      if (todo.dueDate) validKeys.add(`todo:${todo.id}:${todo.dueDate}`)
    }
  }
  let changed = false
  for (const key of Object.keys(notified)) {
    if (!validKeys.has(key)) {
      delete notified[key]
      changed = true
    }
  }
  if (changed) saveNotified()
}

export function startReminders() {
  if (started || typeof window === 'undefined') return () => {}
  started = true
  pruneNotified()
  checkDueReminders()
  timer = window.setInterval(checkDueReminders, CHECK_INTERVAL)

  const { goals } = useTasks()
  const stopWatch = watch(goals, checkDueReminders, { deep: true })

  const onVisible = () => {
    if (document.visibilityState === 'visible') checkDueReminders()
  }
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    started = false
    window.clearInterval(timer)
    timer = null
    stopWatch()
    document.removeEventListener('visibilitychange', onVisible)
  }
}
