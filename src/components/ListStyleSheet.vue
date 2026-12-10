<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { listEmojis, listTones } from '../lib/listStyle'

const props = defineProps({
  open: { type: Boolean, default: false },
  list: { type: Object, default: null },
})

const emit = defineEmits(['close', 'save'])

const emoji = ref(listEmojis[0].char)
const color = ref(listTones[0].key)
const sheetEl = ref(null)

const previewName = computed(() => props.list?.name || 'ลิสต์ของฉัน')

watch(
  () => props.open,
  async (open) => {
    document.body.classList.toggle('no-scroll', open)
    if (!open) return

    emoji.value = props.list?.emoji || listEmojis[0].char
    color.value = props.list?.color || listTones[0].key
    await nextTick()
    sheetEl.value?.focus({ preventScroll: true })
  },
)

function close() {
  emit('close')
}

function save() {
  emit('save', { emoji: emoji.value, color: color.value })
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
        aria-labelledby="list-style-title"
        tabindex="-1"
      >
        <div class="sheet-grab" aria-hidden="true" />

        <button type="button" class="sheet-close" aria-label="ปิดหน้าต่าง" @click="close">
          <AppIcon name="x" :size="16" />
        </button>

        <header class="sheet-head">
          <span
            class="emoji-tile emoji-tile--lg style-preview"
            :class="`tone-${color}`"
            aria-hidden="true"
          >{{ emoji }}</span>
          <div class="sheet-heading">
            <h2 id="list-style-title" class="sheet-title">ไอคอนและสี</h2>
            <p class="sheet-sub">ปรับให้ list “{{ previewName }}” ดูเป็นของตัวเอง</p>
          </div>
        </header>

        <div class="sheet-body">
          <div>
            <span class="field-label">ไอคอน</span>
            <div class="emoji-grid" role="group" aria-label="ไอคอนของ list">
              <button
                v-for="option in listEmojis"
                :key="option.char"
                type="button"
                class="emoji-choice"
                :class="{ 'emoji-choice--active': emoji === option.char }"
                :aria-label="`ใช้ไอคอน${option.label}`"
                :aria-pressed="emoji === option.char"
                @click="emoji = option.char"
              >
                <span aria-hidden="true">{{ option.char }}</span>
              </button>
            </div>
          </div>

          <div>
            <span class="field-label">สี</span>
            <div class="color-grid" role="group" aria-label="สีของ list">
              <button
                v-for="tone in listTones"
                :key="tone.key"
                type="button"
                class="color-choice"
                :class="`color-choice--${tone.key}`"
                :aria-label="`สี${tone.label}`"
                :aria-pressed="color === tone.key"
                @click="color = tone.key"
              >
                <span class="color-dot" aria-hidden="true">
                  <AppIcon v-if="color === tone.key" name="check" :size="16" />
                </span>
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="confirm-btn" @click="save">
          <AppIcon name="check" :size="18" />
          บันทึกไอคอนและสี
        </button>

        <p class="hint">สีนี้จะใช้กับวงความคืบหน้าและการ์ดของ list ด้วย</p>
      </section>
    </Transition>
  </Teleport>
</template>
