<script setup>
import { computed } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import { useShoppingList } from '../composables/useShoppingList'
import { useTasks } from '../composables/useTasks'
import { useNotes } from '../composables/useNotes'
import { formatBaht } from '../lib/format'
import { greeting, thaiDate } from '../lib/date'

defineEmits(['open'])

const { summary: shoppingSummary } = useShoppingList()
const { summary: taskSummary } = useTasks()
const { notes } = useNotes()

const dateLabel = thaiDate()
const hello = greeting()

const shoppingCount = computed(() => shoppingSummary.value.pendingCount)
const shoppingPicked = computed(() => shoppingSummary.value.pickedCount)
const shoppingSpent = computed(() => shoppingSummary.value.totalSpent)
const shoppingLists = computed(() => shoppingSummary.value.listCount)
const taskCount = computed(() => taskSummary.value.pendingCount)
const noteCount = computed(() => notes.value.length)

const shoppingLabel = computed(() => {
  if (shoppingCount.value) return `เหลือ ${shoppingCount.value} อย่าง`
  if (shoppingPicked.value) return 'หยิบครบแล้ว'
  if (!shoppingLists.value) return 'ยังไม่มี list'
  return 'ลิสต์ว่างอยู่'
})

const taskLabel = computed(() => {
  if (taskCount.value) return `${taskCount.value} ข้อรออยู่`
  if (taskSummary.value.doneCount) return 'ทำครบแล้ว'
  if (!taskSummary.value.goalCount) return 'ยังไม่มีเป้าหมาย'
  return 'ว่างแล้ว เยี่ยม!'
})

const noteLabel = computed(() => {
  if (noteCount.value) return `${noteCount.value} โน้ตในเครื่อง`
  return 'ยังไม่มีโน้ต'
})
</script>

<template>
  <main class="app app--home">
    <header class="hero home-hero">
      <div class="brand-row">
        <span class="brand">
          <span class="brand-mark" aria-hidden="true"><AppIcon name="bag" :size="14" /></span>
          ของจด
          <span class="brand-en">little everyday</span>
        </span>
        <span class="home-top-actions">
          <span class="date">{{ dateLabel }}</span>
          <button
            type="button"
            class="home-settings"
            aria-label="เปิดหน้าตั้งค่า"
            @click="$emit('open', 'settings')"
          >
            <AppIcon name="settings" :size="15" />
          </button>
        </span>
      </div>

      <p class="home-greeting">{{ hello }} <span aria-hidden="true">☀️</span></p>
      <h1>
        วันนี้จะเริ่ม<br />
        <span class="accent">
          จากอะไรดี?
          <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 7c22-6 42 4 62-1s42-5 64 0 44 3 70-3" />
          </svg>
        </span>
      </h1>
      <p class="hero-sub">รวมทุกเรื่องเล็ก ๆ ของวันไว้ในที่เดียว</p>
    </header>

    <section class="section tools-section" aria-labelledby="tools-heading">
      <div class="section-head">
        <h2 id="tools-heading">
          เครื่องมือของฉัน
          <span class="count-badge">3</span>
        </h2>
      </div>

      <div class="tools">
        <button type="button" class="tool-hero" @click="$emit('open', 'shopping')">
          <span class="tool-doodle" aria-hidden="true"><AppIcon name="bag" :size="112" /></span>

          <span class="tool-hero-top">
            <span class="tool-icon tool-icon--sage"><AppIcon name="bag" :size="22" /></span>
            <span class="tool-badge" :class="{ 'tool-badge--done': !shoppingCount && shoppingPicked }">
              {{ shoppingLabel }}
            </span>
          </span>

          <span class="tool-hero-text">
            <span class="tool-hero-title">ซื้อของ</span>
            <span class="tool-hero-sub">จดของที่ต้องซื้อ หยิบแล้วเก็บยอดให้ครบ</span>
          </span>

          <span class="tool-hero-foot">
            <span class="tool-meta">
              {{
                shoppingPicked
                  ? `หยิบแล้ว ${shoppingPicked} อย่าง · ฿${formatBaht(shoppingSpent)}`
                  : 'เริ่มจดรายการแรกได้เลย'
              }}
            </span>
            <span class="tool-arrow"><AppIcon name="arrowRight" :size="17" /></span>
          </span>
        </button>

        <div class="tool-grid">
          <button type="button" class="tool-card tool-card--tasks" @click="$emit('open', 'tasks')">
            <span class="tool-icon tool-icon--peach"><AppIcon name="checklist" :size="21" /></span>
            <span class="tool-card-title">สิ่งที่ต้องทำ</span>
            <span class="tool-card-sub">{{ taskLabel }}</span>
            <span class="tool-arrow"><AppIcon name="arrowRight" :size="15" /></span>
          </button>

          <button type="button" class="tool-card tool-card--notes" @click="$emit('open', 'notes')">
            <span class="tool-icon tool-icon--butter"><AppIcon name="note" :size="21" /></span>
            <span class="tool-card-title">จดโน้ต</span>
            <span class="tool-card-sub">{{ noteLabel }}</span>
            <span class="tool-arrow"><AppIcon name="arrowRight" :size="15" /></span>
          </button>
        </div>
      </div>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>
  </main>
</template>
