<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useNotes } from '../composables/useNotes'
import { useSettings } from '../composables/useSettings'
import { useShoppingList } from '../composables/useShoppingList'
import { useTasks } from '../composables/useTasks'

defineEmits(['back'])

const { settings } = useSettings()
const { lists } = useShoppingList()
const { goals } = useTasks()
const { notes } = useNotes()

const QUICK_OPTIONS = [3, 6, 9]

const resetOpen = ref(false)
const resetSheet = ref(null)

const counts = computed(() => ({
  lists: lists.value.length,
  goals: goals.value.length,
  notes: notes.value.length,
}))

function toggle(key) {
  settings.value[key] = !settings.value[key]
}

function setQuickCount(value) {
  settings.value.quickCount = value
}

watch(resetOpen, async (open) => {
  document.body.classList.toggle('no-scroll', open)
  if (!open) return

  await nextTick()
  resetSheet.value?.focus({ preventScroll: true })
})

function closeReset() {
  resetOpen.value = false
}

function resetAll() {
  try {
    const keys = Object.keys(localStorage).filter((key) => key.startsWith('khong-jod.'))
    for (const key of keys) localStorage.removeItem(key)

    // เขียนสถานะว่างเริ่มต้นไว้ เพื่อไม่ให้แอปสร้าง list เริ่มต้นกลับมาหลังรีโหลด
    localStorage.setItem('khong-jod.shopping.v2', '[]')
    localStorage.setItem('khong-jod.tasks.v2', '[]')
    localStorage.setItem('khong-jod.notes.v1', '[]')
    localStorage.setItem('khong-jod.shopping.itemHistory.v1', '[]')
  } catch {
    /* storage might be unavailable — reload still resets this session */
  }

  window.location.hash = '#/home'
  window.location.reload()
}

function onKeydown(event) {
  if (!resetOpen.value) return

  if (event.key === 'Escape') {
    event.preventDefault()
    closeReset()
    return
  }

  if (event.key !== 'Tab') return

  const root = resetSheet.value
  if (!root) return

  const focusable = [...root.querySelectorAll(
    'button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
  )].filter((element) => element.offsetParent !== null)

  if (!focusable.length) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.classList.remove('no-scroll')
})
</script>

<template>
  <main class="app app--settings">
    <ToolTopbar back-label="กลับหน้าแรก" @back="$emit('back')" />

    <header class="hero settings-hero">
      <p class="list-hero-eyebrow">ตั้งค่า</p>
      <h1>
        ปรับให้<br />
        <span class="accent">
          เข้ากับคุณ
          <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 7c22-6 42 4 62-1s42-5 64 0 44 3 70-3" />
          </svg>
        </span>
      </h1>
      <p class="hero-sub">ทุกอย่างเก็บไว้ในเครื่องนี้ ปรับได้ตลอดเวลา</p>
    </header>

    <section class="section settings-section" aria-labelledby="display-heading">
      <div class="section-head">
        <h2 id="display-heading">การแสดงผล</h2>
      </div>

      <div class="settings-card">
        <div class="setting-row">
          <div class="setting-copy">
            <span id="reduce-motion-label" class="setting-name">ลดการเคลื่อนไหว</span>
            <span class="setting-desc">ปิด animation และ transition ให้หน้าจอนิ่งขึ้น อ่านง่ายขึ้น</span>
          </div>
          <button
            type="button"
            class="switch"
            role="switch"
            :aria-checked="settings.reduceMotion"
            aria-labelledby="reduce-motion-label"
            @click="toggle('reduceMotion')"
          >
            <span class="switch-knob" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>

    <section class="section settings-section" aria-labelledby="usage-heading">
      <div class="section-head">
        <h2 id="usage-heading">การใช้งาน</h2>
      </div>

      <div class="settings-card">
        <div class="setting-row">
          <div class="setting-copy">
            <span id="celebrate-label" class="setting-name">แสดงหน้าต่างแสดงความยินดี</span>
            <span class="setting-desc">ขึ้นเมื่อทำ list หรือเป้าหมายครบทุกข้อ</span>
          </div>
          <button
            type="button"
            class="switch"
            role="switch"
            :aria-checked="settings.celebrate"
            aria-labelledby="celebrate-label"
            @click="toggle('celebrate')"
          >
            <span class="switch-knob" aria-hidden="true" />
          </button>
        </div>

        <div class="setting-row setting-row--stack">
          <div class="setting-copy">
            <span id="quick-count-label" class="setting-name">จำนวนปุ่มลัด</span>
            <span class="setting-desc">ปุ่ม “เพิ่มเร็ว” จากรายการที่เคยเพิ่มบ่อยในหน้า list</span>
          </div>

          <div class="setting-choice" role="group" aria-labelledby="quick-count-label">
            <button
              v-for="value in QUICK_OPTIONS"
              :key="value"
              type="button"
              class="choice-btn"
              :class="{ 'choice-btn--active': settings.quickCount === value }"
              :aria-pressed="settings.quickCount === value"
              @click="setQuickCount(value)"
            >
              {{ value }} ปุ่ม
            </button>
          </div>
        </div>
      </div>
    </section>

    <section class="section settings-section" aria-labelledby="data-heading">
      <div class="section-head">
        <h2 id="data-heading">ข้อมูลในเครื่อง</h2>
      </div>

      <div class="settings-card settings-card--data">
        <p class="data-summary">
          list {{ counts.lists }} รายการ · เป้าหมาย {{ counts.goals }} รายการ · โน้ต
          {{ counts.notes }} รายการ
        </p>

        <button type="button" class="reset-btn" @click="resetOpen = true">
          <AppIcon name="trash" :size="15" />
          คืนค่าเริ่มต้น
        </button>

        <p class="settings-hint">
          ปุ่มนี้จะล้างข้อมูลทั้งหมดที่เคยทำไว้ในเครื่องนี้ ทั้ง list, เป้าหมาย, โน้ต,
          ประวัติการเพิ่มของ และผลเปรียบเทียบราคา
        </p>
      </div>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>
  </main>

  <Teleport to="body">
    <Transition name="fade">
      <div v-if="resetOpen" class="sheet-backdrop" @click="closeReset" />
    </Transition>

    <Transition name="sheet">
      <section
        v-if="resetOpen"
        ref="resetSheet"
        class="sheet reset-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        tabindex="-1"
      >
        <div class="sheet-grab" aria-hidden="true" />

        <button type="button" class="sheet-close" aria-label="ปิดหน้าต่าง" @click="closeReset">
          <AppIcon name="x" :size="16" />
        </button>

        <header class="sheet-head">
          <span class="sheet-icon sheet-icon--danger" aria-hidden="true">
            <AppIcon name="trash" :size="21" />
          </span>
          <div class="sheet-heading">
            <h2 id="reset-title" class="sheet-title">คืนค่าเริ่มต้นทั้งหมด?</h2>
            <p class="sheet-sub">การกระทำนี้ย้อนกลับไม่ได้</p>
          </div>
        </header>

        <div class="sheet-body">
          <div class="reset-summary">
            <p>ข้อมูลที่จะถูกล้าง</p>
            <ul>
              <li>list ซื้อของ {{ counts.lists }} รายการ พร้อมประวัติการทำรายการ</li>
              <li>เป้าหมาย {{ counts.goals }} รายการ พร้อมประวัติการทำรายการ</li>
              <li>โน้ต {{ counts.notes }} รายการ</li>
              <li>ประวัติการเพิ่มของบ่อยและผลเปรียบเทียบราคา</li>
              <li>การตั้งค่าทั้งหมด จะกลับเป็นค่าเริ่มต้น</li>
            </ul>
          </div>

          <div class="reset-actions">
            <button type="button" class="reset-cancel" @click="closeReset">ยกเลิก</button>
            <button type="button" class="reset-confirm" @click="resetAll">ล้างข้อมูลทั้งหมด</button>
          </div>

          <p class="sheet-note">ข้อมูลจะหายถาวรจากเครื่องนี้</p>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>
