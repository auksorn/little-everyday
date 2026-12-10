<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  pendingKeys: { type: Array, default: () => [] },
  listName: { type: String, default: '' },
})

const emit = defineEmits(['close', 'add'])

const sheetEl = ref(null)
const addedCount = ref(0)

const pendingSet = computed(() => new Set(props.pendingKeys))
const addedLabel = computed(() =>
  addedCount.value ? `เพิ่มแล้ว ${addedCount.value} อย่าง` : '',
)

watch(
  () => props.open,
  async (open) => {
    document.body.classList.toggle('no-scroll', open)
    if (!open) return

    addedCount.value = 0
    await nextTick()
    sheetEl.value?.focus({ preventScroll: true })
  },
)

function close() {
  emit('close')
}

function isPending(entry) {
  return pendingSet.value.has(entry.name.trim().toLowerCase())
}

async function add(entry, index = 0) {
  if (isPending(entry)) return

  emit('add', entry)
  addedCount.value += 1

  await nextTick()
  const buttons = [...(sheetEl.value?.querySelectorAll('.freq-item:not(:disabled)') || [])]
  if (buttons.length) {
    buttons[Math.min(index, buttons.length - 1)].focus({ preventScroll: true })
    return
  }
  sheetEl.value?.querySelector('.sheet-close')?.focus({ preventScroll: true })
}

function onKeydown(event) {
  if (!props.open) return

  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }

  if (event.key !== 'Tab') return

  const root = sheetEl.value
  if (!root) return

  const focusable = [...root.querySelectorAll(
    'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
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
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="sheet-backdrop" @click="close" />
    </Transition>

    <Transition name="sheet">
      <section
        v-if="open"
        ref="sheetEl"
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-history-title"
        tabindex="-1"
      >
        <div class="sheet-grab" aria-hidden="true" />

        <button type="button" class="sheet-close" aria-label="ปิดหน้าต่าง" @click="close">
          <AppIcon name="x" :size="16" />
        </button>

        <header class="sheet-head">
          <span class="sheet-icon" aria-hidden="true">
            <AppIcon name="bagPlus" :size="21" />
          </span>
          <div class="sheet-heading">
            <h2 id="item-history-title" class="sheet-title">รายการที่เคยเพิ่ม</h2>
            <p class="sheet-sub">
              แตะเพื่อเพิ่มลง list “{{ listName }}” · เรียงจากที่เพิ่มบ่อยที่สุด
            </p>
          </div>
        </header>

        <div class="sheet-body">
          <ul v-if="items.length" class="freq-list">
            <li v-for="(entry, index) in items" :key="entry.name.toLowerCase()">
              <button
                type="button"
                class="freq-item"
                :class="{ 'freq-item--pending': isPending(entry) }"
                :disabled="isPending(entry)"
                @click="add(entry, index)"
              >
                <span class="freq-emoji" aria-hidden="true">{{ entry.emoji }}</span>
                <span class="freq-main">
                  <span class="freq-name">{{ entry.name }}</span>
                  <span class="freq-meta">เคยเพิ่ม {{ entry.count }} ครั้ง</span>
                </span>
                <span class="freq-action" aria-hidden="true">
                  <AppIcon :name="isPending(entry) ? 'check' : 'plus'" :size="16" />
                </span>
                <span v-if="isPending(entry)" class="sr-only">อยู่ใน list นี้แล้ว</span>
              </button>
            </li>
          </ul>

          <div v-else class="empty empty--slim freq-empty">
            <span class="empty-icon empty-icon--butter"><AppIcon name="bag" :size="28" /></span>
            <p class="empty-title">ยังไม่มีประวัติ</p>
            <p class="empty-text">เพิ่มของใน list แล้วรายการที่เพิ่มจะมาอยู่ที่นี่</p>
          </div>

          <p class="sheet-note" aria-live="polite">{{ addedLabel }}</p>
        </div>

        <button type="button" class="confirm-btn" @click="close">เสร็จแล้ว</button>

        <p class="hint">รายการที่เพิ่มบ่อยจะขึ้นเป็นปุ่มลัดในหน้า list</p>
      </section>
    </Transition>
  </Teleport>
</template>
