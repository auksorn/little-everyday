<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import CongratsOverlay from '../components/CongratsOverlay.vue'
import ProgressRing from '../components/ProgressRing.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useTasks } from '../composables/useTasks'
import { useSettings } from '../composables/useSettings'
import { useToast } from '../composables/useToast'
import { dueStatus, relativeTime } from '../lib/date'
import { toneFor } from '../lib/emoji'

defineEmits(['back', 'open'])

const {
  activeGoalsWithStats,
  completedGoalsWithStats,
  createGoal,
  completeGoal,
  reopenGoal,
  removeGoal,
  restoreGoal,
} = useTasks()
const { showToast } = useToast()
const { settings } = useSettings()

const historyQuery = ref('')
const filteredCompletedGoals = computed(() => {
  const query = historyQuery.value.trim().toLowerCase()
  if (!query) return completedGoalsWithStats.value
  return completedGoalsWithStats.value.filter(({ goal }) => {
    if (goal.title.toLowerCase().includes(query)) return true
    return goal.todos.some((todo) => todo.text.toLowerCase().includes(query))
  })
})

const presets = [
  { emoji: '🧹', name: 'งานบ้าน' },
  { emoji: '📚', name: 'อ่านหนังสือ' },
  { emoji: '🏃', name: 'ออกกำลังกาย' },
  { emoji: '💻', name: 'งาน/โปรเจกต์' },
]

const newTitle = ref('')
const titleInput = ref(null)
const congratsOpen = ref(false)
const completedSummary = ref(null)
const historySection = ref(null)

function handleCreate(title = newTitle.value) {
  const result = createGoal(title)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มีเป้าหมายชื่อนี้อยู่แล้ว')
    return
  }

  newTitle.value = ''
  titleInput.value?.focus()
  showToast(`สร้างเป้าหมาย “${result.goal.title}” แล้ว`)
}

function handleDelete(goal) {
  const removed = removeGoal(goal.id)
  if (!removed) return

  showToast(`ลบเป้าหมาย “${removed.goal.title}” แล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreGoal(removed),
  })
}

function handleFinish(goal) {
  const result = completeGoal(goal.id)
  if (!result) return

  if (!settings.value.celebrate) {
    showToast(`เก็บเป้าหมาย “${result.goal.title}” เข้าประวัติแล้ว`)
    nextTick(() => historySection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    return
  }

  completedSummary.value = {
    name: result.goal.title,
    itemCount: result.stats.todoCount,
  }
  congratsOpen.value = true
}

async function handleCongratsClose() {
  congratsOpen.value = false
  await nextTick()
  historySection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function handleReopen(goal) {
  const reopened = reopenGoal(goal.id)
  if (!reopened) return

  showToast(`ย้าย “${reopened.title}” กลับมาที่เป้าหมายของฉันแล้ว`, {
    label: 'เลิกทำ',
    run: () => completeGoal(goal.id),
  })
}
</script>

<template>
  <main class="app app--shopping-lists">
    <ToolTopbar @back="$emit('back')" />

    <header class="hero">
      <h1>
        อยากทำอะไร<br />
        <span class="accent">
          ให้สำเร็จ?
          <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 7c22-6 42 4 62-1s42-5 64 0 44 3 70-3" />
          </svg>
        </span>
      </h1>
      <p class="hero-sub">แยกเป็นเป้าหมาย แล้วค่อย ๆ ติ๊กทีละข้อ</p>
    </header>

    <form class="add-card" @submit.prevent="handleCreate()">
      <div class="add-row">
        <div class="add-input-wrap">
          <input
            ref="titleInput"
            v-model="newTitle"
            class="add-input"
            type="text"
            maxlength="40"
            placeholder="ตั้งชื่อเป้าหมายใหม่…"
            aria-label="ชื่อเป้าหมายใหม่"
            autocomplete="off"
          />
        </div>
        <button class="add-btn" type="submit" :disabled="!newTitle.trim()" aria-label="สร้างเป้าหมาย">
          <AppIcon name="plus" :size="21" />
        </button>
      </div>

      <div class="quick-block">
        <span class="quick-label">เริ่มจาก</span>
        <div class="quick-row quick-row--grid">
          <button
            v-for="preset in presets"
            :key="preset.name"
            type="button"
            class="chip"
            @click="handleCreate(preset.name)"
          >
            <span aria-hidden="true">{{ preset.emoji }}</span>
            {{ preset.name }}
          </button>
        </div>
      </div>
    </form>

    <section class="section" aria-labelledby="goals-heading">
      <div class="section-head">
        <h2 id="goals-heading">
          เป้าหมายของฉัน
          <span class="count-badge">{{ activeGoalsWithStats.length }}</span>
        </h2>
      </div>

      <TransitionGroup name="list" tag="ul" class="list-cards">
        <li v-for="{ goal, stats } in activeGoalsWithStats" :key="goal.id" class="list-card">
          <button
            type="button"
            class="list-card-link"
            :aria-label="
              stats.todoCount
                ? `เปิดเป้าหมาย ${goal.title} ทำแล้ว ${stats.doneCount} จาก ${stats.todoCount} ข้อ`
                : `เปิดเป้าหมาย ${goal.title}`
            "
            @click="$emit('open', goal.id)"
          ></button>

          <div class="list-card-body">
            <div class="list-card-info">
              <div class="list-card-head">
                <span
                  class="list-card-emoji"
                  :class="`tone-${toneFor(goal.title)}`"
                  aria-hidden="true"
                >{{ goal.emoji }}</span>
                <span class="list-card-name">{{ goal.title }}</span>
              </div>

              <span class="list-card-sub">
                <template v-if="!stats.todoCount">ยังไม่มีสิ่งที่ต้องทำ</template>
                <template v-else-if="!stats.pendingCount">ทำครบทุกข้อแล้ว</template>
                <template v-else>เหลือ {{ stats.pendingCount }} ข้อ</template>
              </span>

              <span v-if="stats.todoCount" class="list-card-foot">
                <span class="list-spent">ทำแล้ว {{ stats.doneCount }}/{{ stats.todoCount }} ข้อ</span>
              </span>
              <span v-else class="list-card-hint">แตะเพื่อเริ่มจด</span>

              <span
                v-if="goal.dueDate"
                class="due-badge"
                :class="`due-badge--${dueStatus(goal.dueDate)?.state || 'upcoming'}`"
              >
                <AppIcon name="calendar" :size="11" />
                {{ dueStatus(goal.dueDate)?.label }}
              </span>
            </div>

            <span class="list-card-side">
              <ProgressRing :value="stats.progress" :size="56" :stroke="5" />
            </span>
          </div>

          <button
            v-if="stats.todoCount && !stats.pendingCount"
            type="button"
            class="list-card-finish"
            @click="handleFinish(goal)"
          >
            <AppIcon name="check" :size="15" />
            ทำรายการเสร็จสิ้น
          </button>

          <button
            type="button"
            class="list-card-delete"
            :aria-label="`ลบเป้าหมาย ${goal.title}`"
            @click="handleDelete(goal)"
          >
            <AppIcon name="trash" :size="14" />
          </button>
        </li>
      </TransitionGroup>

      <Transition name="fade" mode="out-in">
        <div v-if="!activeGoalsWithStats.length" class="empty empty--slim">
          <span class="empty-icon empty-icon--peach"><AppIcon name="checklist" :size="28" /></span>
          <p class="empty-title">ยังไม่มีเป้าหมายเลย</p>
          <p class="empty-text">ตั้งชื่อเป้าหมายด้านบน หรือเลือกจากปุ่มเริ่มจากก็ได้</p>
        </div>
      </Transition>
    </section>

    <section
      v-if="completedGoalsWithStats.length"
      ref="historySection"
      class="section history-section"
      aria-labelledby="goal-history-heading"
    >
      <div class="section-head">
        <h2 id="goal-history-heading">
          ประวัติการทำรายการ
          <span class="count-badge count-badge--peach">{{ completedGoalsWithStats.length }}</span>
        </h2>
      </div>

      <div class="search-field">
        <AppIcon name="search" :size="15" />
        <input
          v-model="historyQuery"
          type="search"
          placeholder="ค้นหาชื่อเป้าหมายหรือข้อที่ทำในประวัติ…"
          aria-label="ค้นหาประวัติเป้าหมาย"
        />
        <button
          v-if="historyQuery"
          type="button"
          class="search-clear"
          aria-label="ล้างคำค้นหา"
          @click="historyQuery = ''"
        >
          <AppIcon name="x" :size="12" />
        </button>
      </div>

      <TransitionGroup name="list" tag="ul" class="history-list">
        <li v-for="{ goal, stats } in filteredCompletedGoals" :key="goal.id" class="history-card">
          <span class="history-emoji" :class="`tone-${toneFor(goal.title)}`" aria-hidden="true">
            {{ goal.emoji }}
          </span>

          <div class="history-info">
            <span class="history-name">{{ goal.title }}</span>
            <span class="history-meta">
              เสร็จ {{ relativeTime(goal.completedAt) }} · {{ stats.doneCount }} ข้อ
            </span>
          </div>

          <div class="history-actions">
            <button
              type="button"
              class="history-reopen"
              :aria-label="`เปิดอีกครั้ง เป้าหมาย ${goal.title}`"
              @click="handleReopen(goal)"
            >
              <AppIcon name="undo" :size="13" />
              เปิดอีกครั้ง
            </button>
            <button
              type="button"
              class="history-delete"
              :aria-label="`ลบเป้าหมาย ${goal.title} ออกจากประวัติ`"
              @click="handleDelete(goal)"
            >
              <AppIcon name="trash" :size="14" />
            </button>
          </div>
        </li>
      </TransitionGroup>

      <p v-if="!filteredCompletedGoals.length" class="search-empty">ไม่พบประวัติที่ค้นหา</p>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>

    <CongratsOverlay
      :open="congratsOpen"
      kind="tasks"
      :name="completedSummary?.name || ''"
      :item-count="completedSummary?.itemCount || 0"
      @close="handleCongratsClose"
    />
  </main>
</template>
