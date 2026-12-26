<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import CongratsOverlay from '../components/CongratsOverlay.vue'
import ListStyleSheet from '../components/ListStyleSheet.vue'
import ProgressRing from '../components/ProgressRing.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useShoppingList } from '../composables/useShoppingList'
import { useSettings } from '../composables/useSettings'
import { useToast } from '../composables/useToast'
import { relativeTime } from '../lib/date'
import { formatBaht } from '../lib/format'
import { toneMeta } from '../lib/listStyle'

const emit = defineEmits(['back', 'open'])

const {
  activeListsWithStats,
  completedListsWithStats,
  monthlySpending,
  templates,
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
} = useShoppingList()
const { showToast } = useToast()
const { settings } = useSettings()

const historyQuery = ref('')
const filteredCompletedLists = computed(() => {
  const query = historyQuery.value.trim().toLowerCase()
  if (!query) return completedListsWithStats.value
  return completedListsWithStats.value.filter(({ list }) => {
    if (list.name.toLowerCase().includes(query)) return true
    return list.items.some((item) => item.name.toLowerCase().includes(query))
  })
})

const presets = [
  { emoji: '🍎', name: 'ของกิน' },
  { emoji: '🧺', name: 'ของใช้ในบ้าน' },
  { emoji: '🧴', name: 'ของใช้ส่วนตัว' },
  { emoji: '🎁', name: 'ของฝาก' },
]

const newName = ref('')
const nameInput = ref(null)
const editingList = ref(null)
const styleOpen = ref(false)
const congratsOpen = ref(false)
const completedSummary = ref(null)
const historySection = ref(null)

function handleCreate(name = newName.value) {
  const result = createList(name)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มี list ชื่อนี้อยู่แล้ว')
    return
  }

  newName.value = ''
  nameInput.value?.focus()
  showToast(`สร้าง list “${result.list.name}” แล้ว`)
}

function openStyle(list) {
  editingList.value = list
  styleOpen.value = true
}

function handleSaveStyle(payload) {
  if (!editingList.value) return
  updateListStyle(editingList.value.id, payload)
  styleOpen.value = false
  showToast('เปลี่ยนไอคอนและสีแล้ว')
}

function handleDelete(list) {
  const removed = removeList(list.id)
  if (!removed) return

  showToast(`ลบ list “${removed.list.name}” แล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreList(removed),
  })
}

function handleReopen(list) {
  const reopened = reopenList(list.id)
  if (!reopened) return

  showToast(`ย้าย “${reopened.name}” กลับมาที่ลิสต์ของฉันแล้ว`, {
    label: 'เลิกทำ',
    run: () => completeList(list.id),
  })
}

function handleFinish(list) {
  const result = completeList(list.id)
  if (!result) return

  if (!settings.value.celebrate) {
    showToast(`เก็บ list “${result.list.name}” เข้าประวัติแล้ว`)
    nextTick(() => historySection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    return
  }

  completedSummary.value = {
    name: result.list.name,
    itemCount: result.stats.itemCount,
    total: result.stats.totalSpent,
  }
  congratsOpen.value = true
}

async function handleCongratsClose() {
  congratsOpen.value = false
  await nextTick()
  historySection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function handleUseTemplate(template) {
  const result = createListFromTemplate(template.id)
  if (!result) return
  emit('open', result.list.id)
  nextTick(() => showToast(`สร้าง list “${result.list.name}” จากแม่แบบแล้ว`))
}

function handleRemoveTemplate(template) {
  const removed = removeTemplate(template.id)
  if (!removed) return
  showToast(`ลบแม่แบบ “${removed.name}” แล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreTemplate(removed),
  })
}
</script>

<template>
  <main class="app app--shopping-lists">
    <ToolTopbar @back="$emit('back')" />

    <header class="hero">
      <h1>
        จะซื้ออะไร<br />
        <span class="accent">
          ที่ไหนบ้าง?
          <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 7c22-6 42 4 62-1s42-5 64 0 44 3 70-3" />
          </svg>
        </span>
      </h1>
      <p class="hero-sub">แยก list ตามร้านหรือหมวด แล้วค่อยหยิบทีละอัน</p>
    </header>

    <form class="add-card" @submit.prevent="handleCreate()">
      <div class="add-row">
        <div class="add-input-wrap">
          <input
            ref="nameInput"
            v-model="newName"
            class="add-input"
            type="text"
            maxlength="40"
            placeholder="ตั้งชื่อ list ใหม่…"
            aria-label="ชื่อ list ใหม่"
            autocomplete="off"
          />
        </div>
        <button class="add-btn" type="submit" :disabled="!newName.trim()" aria-label="สร้าง list">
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

    <section v-if="templates.length" class="section" aria-labelledby="templates-heading">
      <div class="section-head">
        <h2 id="templates-heading">
          แม่แบบของฉัน
          <span class="count-badge">{{ templates.length }}</span>
        </h2>
        <span class="section-hint">บันทึกจากหน้า list แล้วกดใช้ซ้ำได้</span>
      </div>

      <TransitionGroup name="list" tag="ul" class="history-list">
        <li v-for="template in templates" :key="template.id" class="history-card">
          <span class="history-emoji" :class="`tone-${template.color}`" aria-hidden="true">
            {{ template.emoji }}
          </span>
          <div class="history-info">
            <span class="history-name">{{ template.name }}</span>
            <span class="history-meta">
              {{ template.items.length }} รายการ
              <template v-if="template.items.length">
                · {{ template.items.slice(0, 3).map((item) => item.name).join(', ') }}{{ template.items.length > 3 ? '…' : '' }}
              </template>
            </span>
          </div>
          <div class="history-actions">
            <button
              type="button"
              class="history-reopen"
              :aria-label="`ใช้แม่แบบ ${template.name}`"
              @click="handleUseTemplate(template)"
            >
              <AppIcon name="plus" :size="13" />
              ใช้
            </button>
            <button
              type="button"
              class="history-delete"
              :aria-label="`ลบแม่แบบ ${template.name}`"
              @click="handleRemoveTemplate(template)"
            >
              <AppIcon name="trash" :size="14" />
            </button>
          </div>
        </li>
      </TransitionGroup>
    </section>

    <section class="section" aria-labelledby="lists-heading">
      <div class="section-head">
        <h2 id="lists-heading">
          ลิสต์ของฉัน
          <span class="count-badge">{{ activeListsWithStats.length }}</span>
        </h2>
      </div>

      <TransitionGroup name="list" tag="ul" class="list-cards">
        <li v-for="{ list, stats } in activeListsWithStats" :key="list.id" class="list-card">
          <button
            type="button"
            class="list-card-link"
            :aria-label="
              stats.itemCount
                ? `เปิด list ${list.name} หยิบแล้ว ${stats.pickedCount} จาก ${stats.itemCount} อย่าง`
                : `เปิด list ${list.name}`
            "
            @click="$emit('open', list.id)"
          ></button>

          <div class="list-card-body">
            <div class="list-card-info">
              <div class="list-card-head">
                <span
                  class="list-card-emoji"
                  :class="`tone-${list.color}`"
                  aria-hidden="true"
                >{{ list.emoji }}</span>
                <span class="list-card-name">{{ list.name }}</span>
              </div>

              <span class="list-card-sub">
                <template v-if="!stats.itemCount">ยังไม่มีรายการ</template>
                <template v-else-if="!stats.pendingCount">หยิบครบทุกอย่างแล้ว</template>
                <template v-else>เหลือ {{ stats.pendingCount }} อย่าง</template>
              </span>

              <span v-if="stats.itemCount" class="list-card-foot">
                <span class="list-spent">฿{{ formatBaht(stats.totalSpent) }}</span>
                <span class="list-picked">หยิบแล้ว {{ stats.pickedCount }}/{{ stats.itemCount }}</span>
              </span>
              <span v-else class="list-card-hint">แตะเพื่อเริ่มจด</span>
            </div>

            <span class="list-card-side">
              <ProgressRing
                :value="stats.progress"
                :size="56"
                :stroke="5"
                :color="toneMeta(list.color).ring"
              />
            </span>
          </div>

          <button
            v-if="stats.itemCount && !stats.pendingCount"
            type="button"
            class="list-card-finish"
            @click="handleFinish(list)"
          >
            <AppIcon name="check" :size="15" />
            ทำรายการเสร็จสิ้น
          </button>

          <button
            type="button"
            class="list-card-edit"
            :aria-label="`ตั้งไอคอนและสีของ ${list.name}`"
            @click="openStyle(list)"
          >
            <AppIcon name="palette" :size="14" />
          </button>

          <button
            type="button"
            class="list-card-delete"
            :aria-label="`ลบ list ${list.name}`"
            @click="handleDelete(list)"
          >
            <AppIcon name="trash" :size="14" />
          </button>
        </li>
      </TransitionGroup>

      <Transition name="fade" mode="out-in">
        <div v-if="!activeListsWithStats.length" class="empty empty--slim">
          <span class="empty-icon empty-icon--butter"><AppIcon name="bag" :size="28" /></span>
          <p class="empty-title">ยังไม่มี list เลย</p>
          <p class="empty-text">ตั้งชื่อ list ด้านบน หรือเลือกจากปุ่มเริ่มจากก็ได้</p>
        </div>
      </Transition>
    </section>

    <section
      v-if="monthlySpending.length"
      class="section spend-section"
      aria-labelledby="spending-heading"
    >
      <div class="section-head">
        <h2 id="spending-heading">สรุปค่าใช้จ่ายรายเดือน</h2>
      </div>
      <div class="spend-card">
        <div v-for="month in monthlySpending" :key="month.key" class="spend-row">
          <span class="spend-month">{{ month.label }}</span>
          <span class="spend-meta">{{ month.listCount }} list · {{ month.itemCount }} อย่าง</span>
          <strong class="spend-total">฿{{ formatBaht(month.total) }}</strong>
        </div>
      </div>
    </section>

    <section
      v-if="completedListsWithStats.length"
      ref="historySection"
      class="section history-section"
      aria-labelledby="history-heading"
    >
      <div class="section-head">
        <h2 id="history-heading">
          ประวัติการทำรายการ
          <span class="count-badge count-badge--peach">{{ completedListsWithStats.length }}</span>
        </h2>
      </div>

      <div class="search-field">
        <AppIcon name="search" :size="15" />
        <input
          v-model="historyQuery"
          type="search"
          placeholder="ค้นหาชื่อ list หรือรายการในประวัติ…"
          aria-label="ค้นหาประวัติ list"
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
        <li v-for="{ list, stats } in filteredCompletedLists" :key="list.id" class="history-card">
          <span class="history-emoji" :class="`tone-${list.color}`" aria-hidden="true">
            {{ list.emoji }}
          </span>

          <div class="history-info">
            <span class="history-name">{{ list.name }}</span>
            <span class="history-meta">
              เสร็จ {{ relativeTime(list.completedAt) }} · {{ stats.pickedCount }} อย่าง ·
              ฿{{ formatBaht(stats.totalSpent) }}
            </span>
          </div>

          <div class="history-actions">
            <button
              type="button"
              class="history-reopen"
              :aria-label="`เปิดอีกครั้ง list ${list.name}`"
              @click="handleReopen(list)"
            >
              <AppIcon name="undo" :size="13" />
              เปิดอีกครั้ง
            </button>
            <button
              type="button"
              class="history-delete"
              :aria-label="`ลบ list ${list.name} ออกจากประวัติ`"
              @click="handleDelete(list)"
            >
              <AppIcon name="trash" :size="14" />
            </button>
          </div>
        </li>
      </TransitionGroup>

      <p v-if="!filteredCompletedLists.length" class="search-empty">ไม่พบประวัติที่ค้นหา</p>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>

    <ListStyleSheet
      :open="styleOpen"
      :list="editingList"
      @close="styleOpen = false"
      @save="handleSaveStyle"
    />

    <CongratsOverlay
      :open="congratsOpen"
      :name="completedSummary?.name || ''"
      :item-count="completedSummary?.itemCount || 0"
      :total="completedSummary?.total || 0"
      @close="handleCongratsClose"
    />
  </main>
</template>
