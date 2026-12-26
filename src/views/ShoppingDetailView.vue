<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ShoppingItem from '../components/ShoppingItem.vue'
import BoughtItem from '../components/BoughtItem.vue'
import PickSheet from '../components/PickSheet.vue'
import ListStyleSheet from '../components/ListStyleSheet.vue'
import CongratsOverlay from '../components/CongratsOverlay.vue'
import ItemHistorySheet from '../components/ItemHistorySheet.vue'
import PriceCompareSheet from '../components/PriceCompareSheet.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useShoppingList } from '../composables/useShoppingList'
import { useSettings } from '../composables/useSettings'
import { useToast } from '../composables/useToast'
import { relativeTime } from '../lib/date'
import { formatBaht } from '../lib/format'
import { toneMeta } from '../lib/listStyle'
import { formatShoppingListText, shareText } from '../lib/share'

const props = defineProps({
  listId: { type: String, required: true },
})

const emit = defineEmits(['back'])

const {
  getList,
  getStats,
  addItem,
  updateItemName,
  removeItem,
  pickItem,
  updatePickedItem,
  undoPick,
  clearBought,
  clearList,
  restoreItems,
  updateListStyle,
  completeList,
  reopenList,
  frequentItems,
  saveListAsTemplate,
  recurringDaysFor,
  setRecurring,
} = useShoppingList()

const { showToast, dismissToast } = useToast()
const { settings } = useSettings()

const list = computed(() => getList(props.listId))
const stats = computed(() => getStats(props.listId))

const pendingItems = computed(() =>
  list.value ? list.value.items.filter((item) => !item.picked) : [],
)
const pickedItems = computed(() =>
  list.value
    ? [...list.value.items]
        .filter((item) => item.picked)
        .sort((a, b) => (b.pickedAt || 0) - (a.pickedAt || 0))
    : [],
)

const pendingKeys = computed(() =>
  pendingItems.value.map((item) => item.name.trim().toLowerCase()),
)

const quickSuggestions = computed(() =>
  frequentItems.value
    .filter((entry) => !pendingKeys.value.includes(entry.name.trim().toLowerCase()))
    .slice(0, settings.value.quickCount),
)

const allDone = computed(() => Boolean(list.value?.items.length) && !pendingItems.value.length)
const hasPicked = computed(() => pickedItems.value.length > 0)
const tone = computed(() => list.value?.color || 'sage')
const ringColor = computed(() => toneMeta(tone.value).ring)
const isCompleted = computed(() => Boolean(list.value?.completedAt))
const canComplete = computed(
  () => Boolean(list.value) && !isCompleted.value && stats.value.itemCount > 0 && !stats.value.pendingCount,
)

const newName = ref('')
const addInput = ref(null)
const sheetOpen = ref(false)
const sheetMode = ref('pick')
const activeItem = ref(null)
const styleOpen = ref(false)
const historyOpen = ref(false)
const compareOpen = ref(false)
const congratsOpen = ref(false)
const completedSummary = ref(null)

const activeRepeatDays = computed(() => {
  if (!activeItem.value) return 0
  return recurringDaysFor(props.listId, activeItem.value.name)
})

function handleComplete() {
  const result = completeList(props.listId)
  if (!result) return

  if (!settings.value.celebrate) {
    showToast(`เก็บ list “${result.list.name}” เข้าประวัติแล้ว`)
    return
  }

  completedSummary.value = {
    name: result.list.name,
    itemCount: result.stats.itemCount,
    total: result.stats.totalSpent,
  }
  congratsOpen.value = true
}

function handleCongratsClose() {
  congratsOpen.value = false
  emit('back')
}

function handleReopen() {
  const reopened = reopenList(props.listId)
  if (!reopened) return
  showToast(`เปิด list “${reopened.name}” อีกครั้ง`)
}

function handleSaveStyle(payload) {
  updateListStyle(props.listId, payload)
  styleOpen.value = false
  showToast('เปลี่ยนไอคอนและสีแล้ว')
}

function handleAdd(name = newName.value, emoji = '', focusInput = true) {
  const result = addItem(props.listId, name, emoji)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มีรายการนี้อยู่ใน list แล้ว')
    return false
  }

  newName.value = ''
  if (focusInput) addInput.value?.focus()
  showToast(`เพิ่ม “${result.item.name}” แล้ว`)
  return true
}

function applyQuickAdd(entry) {
  return handleAdd(entry.name, entry.emoji, false)
}

async function quickAdd(entry, index = 0) {
  if (!applyQuickAdd(entry)) return

  await nextTick()
  const chips = [...document.querySelectorAll('.quick-row .chip')]
  if (chips.length) {
    chips[Math.min(index, chips.length - 1)].focus({ preventScroll: true })
    return
  }
  document.querySelector('.quick-all')?.focus({ preventScroll: true })
}

function openPick(item) {
  dismissToast()
  activeItem.value = item
  sheetMode.value = 'pick'
  sheetOpen.value = true
}

function openEdit(item) {
  dismissToast()
  activeItem.value = item
  sheetMode.value = 'edit'
  sheetOpen.value = true
}

function closeSheet() {
  sheetOpen.value = false
}

function handleConfirm({ name, qty, unitPrice, repeatDays }) {
  if (!activeItem.value) return
  const target = activeItem.value

  if (sheetMode.value === 'edit') {
    const result = updatePickedItem(props.listId, target.id, { name, qty, unitPrice })
    if (!result.ok) {
      if (result.reason === 'duplicate') showToast('มีรายการชื่อนี้อยู่ในรายการที่หยิบแล้ว')
      return
    }
    setRecurring(props.listId, target.id, repeatDays)
    sheetOpen.value = false
    showToast(
      repeatDays
        ? `บันทึกการแก้ไข “${result.item.name}” · ซื้อซ้ำทุก ${repeatDays} วัน`
        : `บันทึกการแก้ไข “${result.item.name}” แล้ว`,
    )
    return
  }

  pickItem(props.listId, target.id, qty, unitPrice)
  setRecurring(props.listId, target.id, repeatDays)
  sheetOpen.value = false

  const total = Math.round(qty * unitPrice * 100) / 100
  showToast(
    `หยิบ “${target.name}” แล้ว · ฿${formatBaht(total)}${repeatDays ? ` · ซื้อซ้ำทุก ${repeatDays} วัน` : ''}`,
    {
      label: 'เลิกทำ',
      run: () => undoPick(props.listId, target.id),
    },
  )
}

function handleRemoveFromSheet() {
  if (!activeItem.value) return
  const item = activeItem.value
  const removed = removeItem(props.listId, item.id)
  sheetOpen.value = false
  if (!removed) return

  showToast(`ลบ “${removed.name}” ออกแล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreItems(props.listId, [removed]),
  })
}

function handleRemove(item) {
  const removed = removeItem(props.listId, item.id)
  if (!removed) return

  showToast(`ลบ “${removed.name}” ออกแล้ว`, {
    label: 'เลิกทำ',
    run: () => restoreItems(props.listId, [removed]),
  })
}

function handleRename(item, name) {
  const result = updateItemName(props.listId, item.id, name)
  if (!result.ok) {
    if (result.reason === 'duplicate') showToast('มีรายการชื่อนี้อยู่ใน list แล้ว')
    return
  }
  showToast(`เปลี่ยนชื่อเป็น “${result.item.name}” แล้ว`)
}

function handleSaveTemplate() {
  const result = saveListAsTemplate(props.listId)
  if (!result) {
    showToast('ยังไม่มีรายการให้บันทึกเป็นแม่แบบ')
    return
  }
  showToast(
    result.updated
      ? `อัปเดตแม่แบบ “${result.template.name}” แล้ว`
      : `บันทึก “${result.template.name}” เป็นแม่แบบแล้ว`,
  )
}

async function handleShare() {
  if (!list.value) return
  const result = await shareText(formatShoppingListText(list.value), list.value.name)
  if (result === 'copied') showToast('คัดลอก list ลงคลิปบอร์ดแล้ว')
  else if (result === 'failed') showToast('คัดลอกไม่สำเร็จ ลองใหม่อีกครั้ง')
}

function handleUndo(item) {
  undoPick(props.listId, item.id)
  showToast(`ย้าย “${item.name}” กลับไปที่ต้องซื้อ`)
}

function handleClearBought() {
  const removed = clearBought(props.listId)
  if (!removed.length) return

  showToast(`ล้างรายการที่หยิบแล้ว ${removed.length} อย่าง`, {
    label: 'เลิกทำ',
    run: () => restoreItems(props.listId, removed),
  })
}

function handleClearList() {
  const removed = clearList(props.listId)
  if (!removed.length) return

  showToast(`ล้างทั้ง list แล้ว ${removed.length} อย่าง`, {
    label: 'เลิกทำ',
    run: () => restoreItems(props.listId, removed),
  })
}
</script>

<template>
  <main
    v-if="list"
    class="app"
    :class="{ 'app--shopping': stats.itemCount, 'app--shopping-complete': canComplete }"
  >
    <ToolTopbar back-label="กลับไปหน้ารวม list" @back="$emit('back')" />

    <header class="list-hero">
      <span class="list-hero-emoji" :class="`tone-${tone}`" aria-hidden="true">
        {{ list.emoji }}
      </span>
      <div class="list-hero-text">
        <p class="list-hero-eyebrow">{{ isCompleted ? 'ประวัติการทำรายการ' : 'ลิสต์ซื้อของ' }}</p>
        <h1>{{ list.name }}</h1>
        <p class="list-hero-sub">
          {{ stats.itemCount }} รายการ
          <template v-if="stats.pickedCount"> · หยิบแล้ว {{ stats.pickedCount }}/{{ stats.itemCount }}</template>
        </p>
      </div>
      <button
        type="button"
        class="list-hero-edit"
        aria-label="ตั้งไอคอนและสีของ list"
        @click="styleOpen = true"
      >
        <AppIcon name="palette" :size="17" />
      </button>
    </header>

    <div v-if="isCompleted" class="history-banner">
      <span class="history-banner-icon" aria-hidden="true">
        <AppIcon name="check" :size="16" />
      </span>
      <div class="history-banner-text">
        <strong>รายการนี้เสร็จแล้ว</strong>
        <span>เก็บไว้ในประวัติ {{ relativeTime(list.completedAt) }}</span>
      </div>
      <button type="button" class="history-banner-btn" @click="handleReopen">
        เปิดอีกครั้ง
      </button>
    </div>

    <div v-if="!isCompleted" class="list-toolbar">
      <span class="list-toolbar-count">
        <template v-if="stats.pendingCount">เหลือ {{ stats.pendingCount }} อย่าง</template>
        <template v-else-if="stats.itemCount">หยิบครบแล้ว</template>
        <template v-else>ยังไม่มีรายการ</template>
      </span>

      <div class="list-toolbar-actions">
        <button type="button" class="compare-list-btn" @click="handleShare">
          <AppIcon name="share" :size="13" />
          แชร์
        </button>
        <button
          v-if="stats.itemCount"
          type="button"
          class="clear-list-btn"
          @click="handleSaveTemplate"
        >
          <AppIcon name="bookmark" :size="13" />
          บันทึกแม่แบบ
        </button>
        <button type="button" class="compare-list-btn" @click="compareOpen = true">
          <AppIcon name="chart" :size="13" />
          เทียบราคา
        </button>
        <button v-if="stats.itemCount" type="button" class="clear-list-btn" @click="handleClearList">
          <AppIcon name="trash" :size="13" />
          ล้างรายการ
        </button>
      </div>
    </div>

    <form v-if="!isCompleted" class="add-card" @submit.prevent="handleAdd()">
      <div class="add-row">
        <div class="add-input-wrap">
          <input
            ref="addInput"
            v-model="newName"
            class="add-input"
            type="text"
            maxlength="80"
            placeholder="พิมพ์ของที่ต้องซื้อ…"
            aria-label="เพิ่มของที่ต้องซื้อ"
            autocomplete="off"
          />
        </div>
        <button class="add-btn" type="submit" :disabled="!newName.trim()" aria-label="เพิ่มรายการ">
          <AppIcon name="plus" :size="21" />
        </button>
      </div>

      <div v-if="frequentItems.length" class="quick-block">
        <div class="quick-head">
          <span class="quick-label">เพิ่มเร็ว</span>
          <button type="button" class="quick-all" @click="historyOpen = true">
            ดูทั้งหมด
            <AppIcon name="arrowRight" :size="13" />
          </button>
        </div>

        <div v-if="quickSuggestions.length" class="quick-row">
          <button
            v-for="(entry, index) in quickSuggestions"
            :key="entry.name"
            type="button"
            class="chip"
            @click="quickAdd(entry, index)"
          >
            <span aria-hidden="true">{{ entry.emoji }}</span>
            {{ entry.name }}
          </button>
        </div>
        <p v-else class="quick-empty">ของที่เคยเพิ่มอยู่ใน list นี้แล้ว</p>
      </div>
    </form>

    <section v-if="!isCompleted" class="section" aria-labelledby="todo-heading">
      <div class="section-head">
        <h2 id="todo-heading">
          ต้องซื้อ
          <span class="count-badge">{{ pendingItems.length }}</span>
        </h2>
        <button
          v-if="hasPicked"
          type="button"
          class="text-btn"
          @click="handleClearBought"
        >
          ล้างที่หยิบแล้ว
        </button>
      </div>

      <TransitionGroup name="list" tag="ul" class="list">
        <ShoppingItem
          v-for="item in pendingItems"
          :key="item.id"
          :item="item"
          :repeat-days="recurringDaysFor(list.id, item.name)"
          @pick="openPick"
          @rename="handleRename"
          @remove="handleRemove"
        />
      </TransitionGroup>

      <Transition name="fade" mode="out-in">
        <div
          v-if="!pendingItems.length"
          :key="allDone ? 'done' : 'empty'"
          class="empty"
          :class="{ 'empty--done': allDone }"
        >
          <svg class="empty-art" viewBox="0 0 140 120" fill="none" aria-hidden="true">
            <ellipse cx="70" cy="106" rx="35" ry="5.5" fill="#e9e2d4" />
            <path
              d="M42 44h56l7 50.5c.4 3-2 5.5-5 5.5H40c-3 0-5.4-2.5-5-5.5L42 44Z"
              fill="#f8e5d5"
              stroke="#4f5b50"
              stroke-width="2.2"
              stroke-linejoin="round"
            />
            <path
              d="M55 44v-7a15 15 0 0 1 30 0v7"
              stroke="#4f5b50"
              stroke-width="2.2"
              stroke-linecap="round"
            />
            <circle cx="59" cy="67" r="2.5" fill="#4f5b50" />
            <circle cx="81" cy="67" r="2.5" fill="#4f5b50" />
            <path
              d="M62 77c5 5 11 5 16 0"
              stroke="#4f5b50"
              stroke-width="2.2"
              stroke-linecap="round"
            />
            <path
              d="M27 31l2.2-5.6L35 23l-5.8-2.4L27 15l-2.2 5.6L19 23l5.8 2.4L27 31Z"
              fill="#e8b287"
            />
            <circle cx="109" cy="37" r="3.5" fill="#a9c2ad" />
            <path d="M103 16v8M99 20h8" stroke="#a9c2ad" stroke-width="2" stroke-linecap="round" />
            <circle cx="106" cy="83" r="2.5" fill="#e8b287" />
            <g v-if="allDone" transform="translate(92 14)">
              <circle cx="15" cy="15" r="15" fill="#6d8b74" />
              <path
                d="M8 15.5l4.4 4.4L22 10.5"
                stroke="#fffdf6"
                stroke-width="2.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </g>
          </svg>

          <p class="empty-title">{{ allDone ? 'หยิบครบทุกอย่างแล้ว!' : 'ลิสต์ยังว่างอยู่' }}</p>
          <p class="empty-text">
            {{
              allDone
                ? 'เก่งมาก วันนี้ไม่ลืมอะไรแน่นอน'
                : frequentItems.length
                  ? 'พิมพ์ของที่ต้องซื้อด้านบน หรือกดเพิ่มเร็วก็ได้เลย'
                  : 'พิมพ์ของที่ต้องซื้อด้านบนได้เลย'
            }}
          </p>
        </div>
      </Transition>
    </section>

    <section v-if="hasPicked" class="section" aria-labelledby="picked-heading">
      <div class="section-head">
        <h2 id="picked-heading">
          หยิบแล้ว
          <span class="count-badge count-badge--peach">{{ pickedItems.length }}</span>
        </h2>
        <span class="spent-pill">รวม ฿{{ formatBaht(stats.totalSpent) }}</span>
      </div>

      <TransitionGroup name="list" tag="ul" class="list list--bought">
        <BoughtItem
          v-for="item in pickedItems"
          :key="item.id"
          :item="item"
          :allow-undo="!isCompleted"
          :repeat-days="recurringDaysFor(list.id, item.name)"
          @undo="handleUndo"
          @edit="openEdit"
        />
      </TransitionGroup>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>
  </main>

  <main v-else class="app app--shopping">
    <ToolTopbar back-label="กลับไปหน้ารวม list" @back="$emit('back')" />

    <div class="empty empty--slim">
      <span class="empty-icon empty-icon--butter"><AppIcon name="bag" :size="28" /></span>
      <p class="empty-title">ไม่พบ list นี้</p>
      <p class="empty-text">อาจถูกลบไปแล้ว กลับไปเลือก list อื่นได้เลย</p>
    </div>
  </main>

  <Transition name="dock">
    <div v-if="list && stats.itemCount && !isCompleted && !congratsOpen" class="dock-wrap">
      <div class="dock" aria-label="สรุปยอดซื้อของใน list นี้">
        <div class="dock-main">
          <div class="dock-total">
            <span class="dock-label">รวม list นี้</span>
            <strong :key="stats.totalSpent" class="dock-amount">฿{{ formatBaht(stats.totalSpent) }}</strong>
          </div>

          <div class="dock-progress">
            <span class="dock-count">
              {{ allDone ? 'ครบแล้ว!' : 'หยิบแล้ว' }}
              <strong>{{ stats.pickedCount }}/{{ stats.itemCount }}</strong>
            </span>
            <div class="dock-bar">
              <i
                :style="{ width: `${stats.progress}%`, background: ringColor }"
              />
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

  <PickSheet
    :open="sheetOpen"
    :item="activeItem"
    :mode="sheetMode"
    :initial-repeat-days="activeRepeatDays"
    @close="closeSheet"
    @confirm="handleConfirm"
    @remove="handleRemoveFromSheet"
  />

  <ListStyleSheet
    :open="styleOpen"
    :list="list"
    @close="styleOpen = false"
    @save="handleSaveStyle"
  />

  <ItemHistorySheet
    :open="historyOpen"
    :items="frequentItems"
    :pending-keys="pendingKeys"
    :list-name="list?.name || ''"
    @close="historyOpen = false"
    @add="applyQuickAdd"
  />

  <PriceCompareSheet
    :open="compareOpen"
    :list-name="list?.name || ''"
    @close="compareOpen = false"
  />

  <CongratsOverlay
    :open="congratsOpen"
    :name="completedSummary?.name || ''"
    :item-count="completedSummary?.itemCount || 0"
    :total="completedSummary?.total || 0"
    @close="handleCongratsClose"
  />
</template>
