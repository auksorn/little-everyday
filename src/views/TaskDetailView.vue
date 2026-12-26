<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import CongratsOverlay from '../components/CongratsOverlay.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useTasks } from '../composables/useTasks'
import { useSettings } from '../composables/useSettings'
import { useToast } from '../composables/useToast'
import { dueStatus, relativeTime } from '../lib/date'
import { toneFor } from '../lib/emoji'
import { formatGoalText, shareText } from '../lib/share'

const props = defineProps({
  goalId: { type: String, required: true },
})

const emit = defineEmits(['back'])

const {
  getGoal,
  getStats,
  addTodo,
  updateTodo,
  setTodoDue,
  setGoalDue,
  toggleTodo,
  removeTodo,
  clearDone,
  clearTodos,
  restoreTodos,
  completeGoal,
  reopenGoal,
} = useTasks()

const { showToast } = useToast()
const { settings } = useSettings()

const goal = computed(() => getGoal(props.goalId))
const stats = computed(() => getStats(props.goalId))

const pendingTodos = computed(() =>
  goal.value
    ? [...goal.value.todos]
        .filter((todo) => !todo.done)
        .sort((a, b) => a.createdAt - b.createdAt)
    : [],
)
const doneTodos = computed(() =>
  goal.value
    ? [...goal.value.todos]
        .filter((todo) => todo.done)
        .sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))
    : [],
)

const allDone = computed(() => Boolean(goal.value?.todos.length) && !pendingTodos.value.length)
const hasDone = computed(() => doneTodos.value.length > 0)
const tone = computed(() => toneFor(goal.value?.title || ''))
const isCompleted = computed(() => Boolean(goal.value?.completedAt))
const canComplete = computed(
  () => Boolean(goal.value) && !isCompleted.value && stats.value.todoCount > 0 && !stats.value.pendingCount,
)

const newTodo = ref('')
const newTodoDue = ref('')
const inputEl = ref(null)
const congratsOpen = ref(false)
const completedSummary = ref(null)
const editingTodoId = ref(null)
const editingText = ref('')
const editingDueDate = ref('')

function handleComplete() {
  const result = completeGoal(props.goalId)
  if (!result) return

  if (!settings.value.celebrate) {
    showToast(`เก็บเป้าหมาย “${result.goal.title}” เข้าประวัติแล้ว`)
    return
  }

  completedSummary.value = {
    name: result.goal.title,
    itemCount: result.stats.todoCount,
  }
  congratsOpen.value = true
}

function handleCongratsClose() {
  congratsOpen.value = false
  emit('back')
}

function handleReopen() {
  const reopened = reopenGoal(props.goalId)
  if (!reopened) return
  showToast(`เปิดเป้าหมาย “${reopened.title}” อีกครั้ง`)
}

function handleAdd() {
  const result = addTodo(props.goalId, newTodo.value, newTodoDue.value || null)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มีสิ่งที่ต้องทำข้อนี้อยู่แล้ว')
    return
  }

  newTodo.value = ''
  newTodoDue.value = ''
  inputEl.value?.focus()
  showToast('เพิ่มสิ่งที่ต้องทำแล้ว')
}

function handleGoalDue(value) {
  setGoalDue(props.goalId, value || null)
  showToast(value ? 'ตั้งวันครบกำหนดเป้าหมายแล้ว' : 'ล้างวันครบกำหนดเป้าหมายแล้ว')
}

function startEditTodo(todo) {
  editingTodoId.value = todo.id
  editingText.value = todo.text
  editingDueDate.value = todo.dueDate || ''
  nextTick(() => document.querySelector('.task-edit-input')?.focus({ preventScroll: true }))
}

function cancelEditTodo() {
  editingTodoId.value = null
  editingText.value = ''
  editingDueDate.value = ''
}

function saveEditTodo(todo) {
  const result = updateTodo(props.goalId, todo.id, editingText.value)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มีสิ่งที่ต้องทำข้อนี้อยู่แล้ว')
    else if (result.reason === 'empty') showToast('พิมพ์สิ่งที่ต้องทำก่อนบันทึก')
    return
  }
  setTodoDue(props.goalId, todo.id, editingDueDate.value || null)
  showToast('บันทึกการแก้ไขแล้ว')
  cancelEditTodo()
}

async function handleShare() {
  if (!goal.value) return
  const result = await shareText(formatGoalText(goal.value), goal.value.title)
  if (result === 'copied') showToast('คัดลอกเป้าหมายลงคลิปบอร์ดแล้ว')
  else if (result === 'failed') showToast('คัดลอกไม่สำเร็จ ลองใหม่อีกครั้ง')
}

function handleToggle(todo) {
  toggleTodo(props.goalId, todo.id)
}

function handleRemove(todo) {
  const removed = removeTodo(props.goalId, todo.id)
  if (!removed) return

  showToast(`ลบ “${removed.text}” แล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreTodos(props.goalId, [removed]),
  })
}

function handleClearDone() {
  const removed = clearDone(props.goalId)
  if (!removed.length) return

  showToast(`ล้างข้อที่ทำแล้ว ${removed.length} ข้อ`, {
    label: 'เลิกทำ',
    run: () => restoreTodos(props.goalId, removed),
  })
}

function handleClearTodos() {
  const removed = clearTodos(props.goalId)
  if (!removed.length) return

  showToast(`ล้างทั้งเป้าหมายแล้ว ${removed.length} ข้อ`, {
    label: 'เลิกทำ',
    run: () => restoreTodos(props.goalId, removed),
  })
}
</script>

<template>
  <main
    v-if="goal"
    class="app"
    :class="{ 'app--tasks': stats.todoCount, 'app--tasks-complete': canComplete }"
  >
    <ToolTopbar back-label="กลับไปหน้าเป้าหมาย" @back="$emit('back')" />

    <header class="list-hero">
      <span class="list-hero-emoji" :class="`tone-${tone}`" aria-hidden="true">
        {{ goal.emoji }}
      </span>
      <div class="list-hero-text">
        <p class="list-hero-eyebrow">{{ isCompleted ? 'ประวัติการทำรายการ' : 'เป้าหมาย' }}</p>
        <h1>{{ goal.title }}</h1>
        <p class="list-hero-sub">
          {{ stats.todoCount }} สิ่งที่ต้องทำ
          <template v-if="stats.doneCount"> · ทำแล้ว {{ stats.doneCount }}/{{ stats.todoCount }}</template>
        </p>
      </div>
    </header>

    <div v-if="isCompleted" class="history-banner">
      <span class="history-banner-icon" aria-hidden="true">
        <AppIcon name="check" :size="16" />
      </span>
      <div class="history-banner-text">
        <strong>เป้าหมายนี้เสร็จแล้ว</strong>
        <span>เก็บไว้ในประวัติ {{ relativeTime(goal.completedAt) }}</span>
      </div>
      <button type="button" class="history-banner-btn" @click="handleReopen">
        เปิดอีกครั้ง
      </button>
    </div>

    <div v-if="stats.todoCount && !isCompleted" class="list-toolbar">
      <span class="list-toolbar-count">
        <template v-if="stats.pendingCount">เหลือ {{ stats.pendingCount }} ข้อ</template>
        <template v-else>ทำครบแล้ว</template>
      </span>
      <div class="list-toolbar-actions">
        <button type="button" class="compare-list-btn" @click="handleShare">
          <AppIcon name="share" :size="13" />
          แชร์
        </button>
        <button type="button" class="clear-list-btn" @click="handleClearTodos">
          <AppIcon name="trash" :size="13" />
          ล้างรายการ
        </button>
      </div>
    </div>

    <div v-if="!isCompleted" class="goal-due-row">
      <label class="goal-due-label">
        <AppIcon name="calendar" :size="14" />
        <span>กำหนดเสร็จเป้าหมาย</span>
        <input
          class="date-input"
          type="date"
          :value="goal.dueDate || ''"
          aria-label="วันครบกำหนดเป้าหมาย"
          @change="handleGoalDue($event.target.value)"
        />
      </label>
      <button
        v-if="goal.dueDate"
        type="button"
        class="icon-btn"
        aria-label="ล้างวันครบกำหนดเป้าหมาย"
        @click="handleGoalDue('')"
      >
        <AppIcon name="x" :size="13" />
      </button>
      <span
        v-if="goal.dueDate"
        class="due-badge"
        :class="`due-badge--${dueStatus(goal.dueDate)?.state || 'upcoming'}`"
      >
        {{ dueStatus(goal.dueDate)?.label }}
      </span>
    </div>

    <form v-if="!isCompleted" class="add-card add-card--simple" @submit.prevent="handleAdd">
      <div class="add-row">
        <div class="add-input-wrap">
          <input
            ref="inputEl"
            v-model="newTodo"
            class="add-input"
            type="text"
            maxlength="160"
            placeholder="พิมพ์สิ่งที่ต้องทำ…"
            aria-label="เพิ่มสิ่งที่ต้องทำ"
            autocomplete="off"
          />
        </div>
        <button class="add-btn" type="submit" :disabled="!newTodo.trim()" aria-label="เพิ่มสิ่งที่ต้องทำ">
          <AppIcon name="plus" :size="21" />
        </button>
      </div>
      <div class="add-due-row">
        <label class="add-due-label">
          <AppIcon name="calendar" :size="13" />
          กำหนดเสร็จ
        </label>
        <input
          v-model="newTodoDue"
          class="date-input date-input--sm"
          type="date"
          aria-label="วันครบกำหนดของสิ่งที่ต้องทำ"
        />
        <button v-if="newTodoDue" type="button" class="text-btn" @click="newTodoDue = ''">ล้าง</button>
      </div>
    </form>

    <section v-if="!isCompleted" class="section" aria-labelledby="goal-todo-heading">
      <div class="section-head">
        <h2 id="goal-todo-heading">
          ต้องทำ
          <span class="count-badge">{{ pendingTodos.length }}</span>
        </h2>
        <button v-if="hasDone" type="button" class="text-btn" @click="handleClearDone">
          ล้างที่ทำแล้ว
        </button>
      </div>

      <TransitionGroup name="list" tag="ul" class="list">
        <li v-for="todo in pendingTodos" :key="todo.id" class="task-item">
          <form
            v-if="editingTodoId === todo.id"
            class="task-edit-form"
            @submit.prevent="saveEditTodo(todo)"
          >
            <div class="task-edit-row">
              <input
                v-model="editingText"
                class="task-edit-input"
                type="text"
                maxlength="160"
                aria-label="แก้ไขข้อความสิ่งที่ต้องทำ"
                autocomplete="off"
                @keydown.esc.prevent="cancelEditTodo"
              />
              <button type="submit" class="task-delete task-save" aria-label="บันทึกการแก้ไข">
                <AppIcon name="check" :size="15" />
              </button>
              <button type="button" class="task-delete" aria-label="ยกเลิกการแก้ไข" @click="cancelEditTodo">
                <AppIcon name="x" :size="15" />
              </button>
            </div>
            <div class="task-edit-due">
              <label class="add-due-label">
                <AppIcon name="calendar" :size="13" />
                กำหนดเสร็จ
              </label>
              <input
                v-model="editingDueDate"
                class="date-input date-input--sm"
                type="date"
                aria-label="วันครบกำหนดของสิ่งที่ต้องทำ"
              />
              <button v-if="editingDueDate" type="button" class="text-btn" @click="editingDueDate = ''">
                ล้าง
              </button>
            </div>
          </form>

          <template v-else>
            <button type="button" class="task-main" @click="handleToggle(todo)">
              <span class="task-check" aria-hidden="true"></span>
              <span class="task-text">
                <span class="task-name">{{ todo.text }}</span>
                <span
                  v-if="todo.dueDate"
                  class="due-badge due-badge--sm"
                  :class="`due-badge--${dueStatus(todo.dueDate)?.state || 'upcoming'}`"
                >
                  <AppIcon name="calendar" :size="10" />
                  {{ dueStatus(todo.dueDate)?.shortLabel }}
                </span>
              </span>
            </button>
            <button
              type="button"
              class="task-delete"
              :aria-label="`แก้ไข ${todo.text}`"
              @click="startEditTodo(todo)"
            >
              <AppIcon name="pencil" :size="14" />
            </button>
            <button
              type="button"
              class="task-delete"
              :aria-label="`ลบ ${todo.text}`"
              @click="handleRemove(todo)"
            >
              <AppIcon name="trash" :size="15" />
            </button>
          </template>
        </li>
      </TransitionGroup>

      <Transition name="fade" mode="out-in">
        <div v-if="!pendingTodos.length" class="empty empty--slim" :class="{ 'empty--done': allDone }">
          <span class="empty-icon" :class="{ 'empty-icon--done': allDone }">
            <AppIcon :name="allDone ? 'check' : 'checklist'" :size="28" />
          </span>
          <p class="empty-title">{{ allDone ? 'ทำครบทุกข้อแล้ว!' : 'ยังไม่มีสิ่งที่ต้องทำ' }}</p>
          <p class="empty-text">
            {{
              allDone
                ? 'เก็บงานเรียบร้อยแล้ว พักผ่อนได้เต็มที่'
                : 'พิมพ์สิ่งที่ต้องทำด้านบน แล้วค่อยไล่ทีละข้อ'
            }}
          </p>
        </div>
      </Transition>
    </section>

    <section v-if="hasDone" class="section" aria-labelledby="goal-done-heading">
      <div class="section-head">
        <h2 id="goal-done-heading">
          ทำแล้ว
          <span class="count-badge count-badge--peach">{{ doneTodos.length }}</span>
        </h2>
      </div>

      <TransitionGroup name="list" tag="ul" class="list list--bought">
        <li v-for="todo in doneTodos" :key="todo.id" class="task-item task-item--done">
          <form
            v-if="editingTodoId === todo.id"
            class="task-edit-form"
            @submit.prevent="saveEditTodo(todo)"
          >
            <div class="task-edit-row">
              <input
                v-model="editingText"
                class="task-edit-input"
                type="text"
                maxlength="160"
                aria-label="แก้ไขข้อความสิ่งที่ต้องทำ"
                autocomplete="off"
                @keydown.esc.prevent="cancelEditTodo"
              />
              <button type="submit" class="task-delete task-save" aria-label="บันทึกการแก้ไข">
                <AppIcon name="check" :size="15" />
              </button>
              <button type="button" class="task-delete" aria-label="ยกเลิกการแก้ไข" @click="cancelEditTodo">
                <AppIcon name="x" :size="15" />
              </button>
            </div>
            <div class="task-edit-due">
              <label class="add-due-label">
                <AppIcon name="calendar" :size="13" />
                กำหนดเสร็จ
              </label>
              <input
                v-model="editingDueDate"
                class="date-input date-input--sm"
                type="date"
                aria-label="วันครบกำหนดของสิ่งที่ต้องทำ"
              />
              <button v-if="editingDueDate" type="button" class="text-btn" @click="editingDueDate = ''">
                ล้าง
              </button>
            </div>
          </form>

          <template v-else>
            <button type="button" class="task-main" :disabled="isCompleted" @click="handleToggle(todo)">
              <span class="task-check task-check--done" aria-hidden="true">
                <AppIcon name="check" :size="13" />
              </span>
              <span class="task-text">
                <span class="task-name">{{ todo.text }}</span>
                <span
                  v-if="todo.dueDate"
                  class="due-badge due-badge--sm"
                  :class="`due-badge--${dueStatus(todo.dueDate)?.state || 'upcoming'}`"
                >
                  <AppIcon name="calendar" :size="10" />
                  {{ dueStatus(todo.dueDate)?.shortLabel }}
                </span>
              </span>
            </button>
            <button
              v-if="!isCompleted"
              type="button"
              class="task-delete"
              :aria-label="`แก้ไข ${todo.text}`"
              @click="startEditTodo(todo)"
            >
              <AppIcon name="pencil" :size="14" />
            </button>
            <button
              v-if="!isCompleted"
              type="button"
              class="task-delete"
              :aria-label="`ลบ ${todo.text}`"
              @click="handleRemove(todo)"
            >
              <AppIcon name="trash" :size="15" />
            </button>
          </template>
        </li>
      </TransitionGroup>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      {{ isCompleted ? 'เป้าหมายนี้ถูกเก็บไว้ในประวัติแล้ว' : 'แตะที่งานเพื่อทำเครื่องหมายว่าเสร็จ' }}
    </footer>
  </main>

  <main v-else class="app">
    <ToolTopbar back-label="กลับไปหน้าเป้าหมาย" @back="$emit('back')" />

    <div class="empty empty--slim">
      <span class="empty-icon empty-icon--peach"><AppIcon name="checklist" :size="28" /></span>
      <p class="empty-title">ไม่พบเป้าหมายนี้</p>
      <p class="empty-text">อาจถูกลบไปแล้ว กลับไปเลือกเป้าหมายอื่นได้เลย</p>
    </div>
  </main>

  <Transition name="dock">
    <div v-if="goal && stats.todoCount && !isCompleted && !congratsOpen" class="dock-wrap">
      <div class="dock" aria-label="สรุปความคืบหน้าของเป้าหมาย">
        <div class="dock-main">
          <div class="dock-total">
            <span class="dock-label">เป้าหมายนี้</span>
            <strong class="dock-amount">{{ stats.doneCount }}/{{ stats.todoCount }} ข้อ</strong>
          </div>

          <div class="dock-progress">
            <span class="dock-count">
              {{ allDone ? 'ครบแล้ว!' : 'ทำแล้ว' }}
              <strong>{{ stats.doneCount }}/{{ stats.todoCount }}</strong>
            </span>
            <div class="dock-bar">
              <i :style="{ width: `${stats.progress}%` }" />
            </div>
          </div>
        </div>

        <button v-if="canComplete" type="button" class="dock-complete" @click="handleComplete">
          <AppIcon name="check" :size="17" />
          ทำรายการเสร็จสิ้น
        </button>
      </div>
    </div>
  </Transition>

  <CongratsOverlay
    :open="congratsOpen"
    kind="tasks"
    :name="completedSummary?.name || ''"
    :item-count="completedSummary?.itemCount || 0"
    @close="handleCongratsClose"
  />
</template>
