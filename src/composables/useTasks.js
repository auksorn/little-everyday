import { computed, ref, watch } from 'vue'
import { guessGoalEmoji } from '../lib/emoji'
import { loadArray, loadValue, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.tasks.v2'
const LEGACY_KEY = 'khong-jod.tasks.v1'
const MAX_GOAL_NAME = 40

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function sanitizeDueDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

function sanitizeTodo(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.text !== 'string') return null
  const text = raw.text.trim().slice(0, 160)
  if (!text) return null

  const done = Boolean(raw.done)
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    text,
    done,
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    doneAt: done && Number.isFinite(Number(raw.doneAt)) ? Number(raw.doneAt) : done ? Date.now() : null,
    dueDate: sanitizeDueDate(raw.dueDate),
  }
}

function createGoalRecord(title, todos = []) {
  const clean = String(title).trim().replace(/\s+/g, ' ').slice(0, MAX_GOAL_NAME) || 'เป้าหมายของฉัน'
  return {
    id: uid(),
    title: clean,
    emoji: guessGoalEmoji(clean),
    createdAt: Date.now(),
    completedAt: null,
    dueDate: null,
    todos,
  }
}

function sanitizeGoal(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.title !== 'string') return null
  const title = raw.title.trim().slice(0, MAX_GOAL_NAME)
  if (!title) return null

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    title,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : guessGoalEmoji(title),
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    completedAt:
      raw.completedAt && Number.isFinite(Number(raw.completedAt)) ? Number(raw.completedAt) : null,
    dueDate: sanitizeDueDate(raw.dueDate),
    todos: Array.isArray(raw.todos) ? raw.todos.map(sanitizeTodo).filter(Boolean) : [],
  }
}

function loadGoals() {
  const stored = loadValue(STORAGE_KEY, null)
  if (Array.isArray(stored)) return stored.map(sanitizeGoal).filter(Boolean)

  const legacyTodos = loadArray(LEGACY_KEY).map(sanitizeTodo).filter(Boolean)
  const initial = [createGoalRecord('งานวันนี้', legacyTodos)]
  saveValue(STORAGE_KEY, initial)
  return initial
}

const goals = ref(loadGoals())

watch(
  goals,
  (value) => {
    saveValue(STORAGE_KEY, value)
  },
  { deep: true },
)

function statsFor(goal) {
  if (!goal) return { todoCount: 0, doneCount: 0, pendingCount: 0, progress: 0 }

  let doneCount = 0
  for (const todo of goal.todos) {
    if (todo.done) doneCount += 1
  }

  const todoCount = goal.todos.length
  return {
    todoCount,
    doneCount,
    pendingCount: todoCount - doneCount,
    progress: todoCount ? Math.round((doneCount / todoCount) * 100) : 0,
  }
}

const goalsWithStats = computed(() =>
  [...goals.value]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((goal) => ({ goal, stats: statsFor(goal) })),
)

const activeGoalsWithStats = computed(() =>
  goalsWithStats.value.filter(({ goal }) => !goal.completedAt),
)

const completedGoalsWithStats = computed(() =>
  goalsWithStats.value
    .filter(({ goal }) => goal.completedAt)
    .sort((a, b) => (b.goal.completedAt || 0) - (a.goal.completedAt || 0)),
)

const summary = computed(() => {
  let todoCount = 0
  let doneCount = 0
  let goalCount = 0

  for (const goal of goals.value) {
    if (goal.completedAt) continue
    goalCount += 1
    const stats = statsFor(goal)
    todoCount += stats.todoCount
    doneCount += stats.doneCount
  }

  return {
    goalCount,
    todoCount,
    doneCount,
    pendingCount: todoCount - doneCount,
    progress: todoCount ? Math.round((doneCount / todoCount) * 100) : 0,
  }
})

function getGoal(id) {
  return goals.value.find((goal) => goal.id === id) || null
}

function getStats(id) {
  return statsFor(getGoal(id))
}

function createGoal(title) {
  const clean = String(title).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = goals.value.some(
    (goal) => goal.title.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  const goal = createGoalRecord(clean)
  goals.value.push(goal)
  return { ok: true, goal }
}

function removeGoal(id) {
  const index = goals.value.findIndex((goal) => goal.id === id)
  if (index === -1) return null

  const [goal] = goals.value.splice(index, 1)
  return { goal, index }
}

function restoreGoal(entry) {
  if (!entry?.goal) return
  if (goals.value.some((goal) => goal.id === entry.goal.id)) return

  const index = Math.min(Math.max(0, Number(entry.index) || 0), goals.value.length)
  goals.value.splice(index, 0, entry.goal)
}

function completeGoal(id) {
  const goal = getGoal(id)
  if (!goal || goal.completedAt) return null

  const stats = statsFor(goal)
  if (!stats.todoCount || stats.pendingCount) return null

  goal.completedAt = Date.now()
  return { goal, stats }
}

function reopenGoal(id) {
  const goal = getGoal(id)
  if (!goal || !goal.completedAt) return null

  goal.completedAt = null
  return goal
}

function addTodo(goalId, text, dueDate = null) {
  const goal = getGoal(goalId)
  if (!goal) return { ok: false, reason: 'missing' }

  const clean = String(text).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = goal.todos.some(
    (todo) => !todo.done && todo.text.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  const todo = {
    id: uid(),
    text: clean.slice(0, 160),
    done: false,
    createdAt: Date.now(),
    doneAt: null,
    dueDate: sanitizeDueDate(dueDate),
  }
  goal.todos.push(todo)
  return { ok: true, todo }
}

function updateTodo(goalId, todoId, text) {
  const goal = getGoal(goalId)
  if (!goal) return { ok: false, reason: 'missing' }
  const todo = goal.todos.find((entry) => entry.id === todoId)
  if (!todo) return { ok: false, reason: 'missing' }

  const clean = String(text).trim().replace(/\s+/g, ' ')
  if (!clean) return { ok: false, reason: 'empty' }

  const duplicate = goal.todos.some(
    (entry) =>
      entry.id !== todoId &&
      entry.done === todo.done &&
      entry.text.toLowerCase() === clean.toLowerCase(),
  )
  if (duplicate) return { ok: false, reason: 'duplicate' }

  todo.text = clean.slice(0, 160)
  return { ok: true, todo }
}

function setTodoDue(goalId, todoId, dueDate) {
  const goal = getGoal(goalId)
  if (!goal) return null
  const todo = goal.todos.find((entry) => entry.id === todoId)
  if (!todo) return null

  todo.dueDate = sanitizeDueDate(dueDate)
  return todo
}

function setGoalDue(goalId, dueDate) {
  const goal = getGoal(goalId)
  if (!goal) return null
  goal.dueDate = sanitizeDueDate(dueDate)
  return goal
}

function toggleTodo(goalId, todoId) {
  const goal = getGoal(goalId)
  if (!goal) return null
  const todo = goal.todos.find((entry) => entry.id === todoId)
  if (!todo) return null

  todo.done = !todo.done
  todo.doneAt = todo.done ? Date.now() : null
  return todo
}

function removeTodo(goalId, todoId) {
  const goal = getGoal(goalId)
  if (!goal) return null

  const index = goal.todos.findIndex((todo) => todo.id === todoId)
  if (index === -1) return null

  const [removed] = goal.todos.splice(index, 1)
  return removed
}

function clearDone(goalId) {
  const goal = getGoal(goalId)
  if (!goal) return []

  const removed = goal.todos.filter((todo) => todo.done)
  if (!removed.length) return []
  goal.todos = goal.todos.filter((todo) => !todo.done)
  return removed
}

function clearTodos(goalId) {
  const goal = getGoal(goalId)
  if (!goal || !goal.todos.length) return []

  const removed = [...goal.todos]
  goal.todos = []
  return removed
}

function restoreTodos(goalId, todos = []) {
  const goal = getGoal(goalId)
  if (!goal) return

  const existingIds = new Set(goal.todos.map((todo) => todo.id))
  for (const todo of todos) {
    if (todo && !existingIds.has(todo.id)) {
      goal.todos.push(todo)
      existingIds.add(todo.id)
    }
  }
  goal.todos.sort((a, b) => a.createdAt - b.createdAt)
}

export function useTasks() {
  return {
    goals,
    goalsWithStats,
    activeGoalsWithStats,
    completedGoalsWithStats,
    summary,
    getGoal,
    getStats,
    statsFor,
    createGoal,
    completeGoal,
    reopenGoal,
    removeGoal,
    restoreGoal,
    addTodo,
    updateTodo,
    setTodoDue,
    setGoalDue,
    toggleTodo,
    removeTodo,
    clearDone,
    clearTodos,
    restoreTodos,
  }
}
