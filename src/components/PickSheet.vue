<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { toneFor } from '../lib/emoji'
import { formatBaht } from '../lib/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  item: { type: Object, default: null },
  mode: { type: String, default: 'pick' },
  initialRepeatDays: { type: Number, default: 0 },
})

const emit = defineEmits(['close', 'confirm', 'remove'])

const repeatOptions = [
  { value: 0, label: 'ไม่ซ้ำ' },
  { value: 7, label: 'ทุก 7 วัน' },
  { value: 14, label: 'ทุก 14 วัน' },
  { value: 30, label: 'ทุก 30 วัน' },
]

const qty = ref(1)
const price = ref('')
const name = ref('')
const repeatDays = ref(0)
const sheetEl = ref(null)

const tone = computed(() => toneFor(props.item?.name || ''))
const isEdit = computed(() => props.mode === 'edit')

const priceNumber = computed(() => {
  if (!price.value || price.value === '.') return null
  const value = Number(price.value)
  return Number.isFinite(value) ? value : null
})

const isValid = computed(
  () =>
    priceNumber.value !== null &&
    priceNumber.value >= 0 &&
    (!isEdit.value || name.value.trim().length > 0),
)

const total = computed(() => {
  const value = qty.value * (priceNumber.value || 0)
  return Math.round(value * 100) / 100
})

function reset() {
  if (isEdit.value && props.item) {
    qty.value = props.item.qty || 1
    price.value = props.item.unitPrice ? String(props.item.unitPrice) : ''
    name.value = props.item.name || ''
  } else {
    qty.value = 1
    price.value = ''
    name.value = props.item?.name || ''
  }
  repeatDays.value = props.initialRepeatDays || 0
}

watch(
  () => props.open,
  async (open) => {
    document.body.classList.toggle('no-scroll', open)
    if (open) {
      reset()
      await nextTick()
      sheetEl.value?.focus({ preventScroll: true })
    }
  },
)

watch(
  () => props.initialRepeatDays,
  (value) => {
    if (props.open) repeatDays.value = Number(value) || 0
  },
)

function close() {
  emit('close')
}

function increment() {
  qty.value = Math.min(999, qty.value + 1)
}

function decrement() {
  qty.value = Math.max(1, qty.value - 1)
}

function onPriceInput(event) {
  let value = String(event.target.value).replace(/,/g, '').replace(/[^\d.]/g, '')
  const dotIndex = value.indexOf('.')
  if (dotIndex !== -1) {
    value = `${value.slice(0, dotIndex + 1)}${value.slice(dotIndex + 1).replace(/\./g, '').slice(0, 2)}`
  }
  value = value.replace(/^0+(?=\d)/, '').slice(0, 9)
  price.value = value
  event.target.value = value
}

function submit() {
  if (!isValid.value || !props.item) return
  emit('confirm', {
    name: name.value.trim(),
    qty: qty.value,
    unitPrice: priceNumber.value,
    repeatDays: repeatDays.value,
  })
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
        aria-labelledby="pick-sheet-title"
        tabindex="-1"
      >
        <div class="sheet-grab" aria-hidden="true" />

        <button type="button" class="sheet-close" aria-label="ปิดหน้าต่าง" @click="close">
          <AppIcon name="x" :size="16" />
        </button>

        <template v-if="item">
          <header class="sheet-head">
            <span class="emoji-tile emoji-tile--lg" :class="`tone-${tone}`" aria-hidden="true">
              {{ item.emoji }}
            </span>
            <div class="sheet-heading">
              <h2 id="pick-sheet-title" class="sheet-title">{{ isEdit ? 'แก้ไขรายการ' : item.name }}</h2>
              <p class="sheet-sub">
                {{ isEdit ? 'แก้ชื่อ จำนวน ราคา และการซื้อซ้ำ' : 'กรอกจำนวนและราคาที่หยิบ' }}
              </p>
            </div>
          </header>

          <div class="sheet-body">
            <div v-if="isEdit">
              <label class="field-label" for="pick-name">ชื่อรายการ</label>
              <div class="price-field text-field">
                <input
                  id="pick-name"
                  v-model="name"
                  class="price-input text-input"
                  type="text"
                  maxlength="80"
                  autocomplete="off"
                  enterkeyhint="done"
                  placeholder="ชื่อรายการ"
                  @keydown.enter.prevent="submit"
                />
              </div>
            </div>

            <div>
              <span class="field-label">จำนวน</span>
              <div class="stepper">
                <button
                  type="button"
                  class="step-btn"
                  aria-label="ลดจำนวน"
                  :disabled="qty <= 1"
                  @click="decrement"
                >
                  <AppIcon name="minus" :size="17" />
                </button>
                <span class="qty-display" aria-live="polite">{{ qty }} <small>ชิ้น</small></span>
                <button
                  type="button"
                  class="step-btn"
                  aria-label="เพิ่มจำนวน"
                  :disabled="qty >= 999"
                  @click="increment"
                >
                  <AppIcon name="plus" :size="17" />
                </button>
              </div>
            </div>

            <div>
              <label class="field-label" for="pick-price">ราคาต่อชิ้น</label>
              <div class="price-field">
                <span class="price-prefix" aria-hidden="true">฿</span>
                <input
                  id="pick-price"
                  class="price-input"
                  :value="price"
                  inputmode="decimal"
                  autocomplete="off"
                  enterkeyhint="done"
                  placeholder="0"
                  @input="onPriceInput"
                  @keydown.enter.prevent="submit"
                />
              </div>
            </div>

            <div>
              <span class="field-label">ซื้อซ้ำอัตโนมัติ</span>
              <div class="setting-choice" role="group" aria-label="ตั้งเวลาซื้อซ้ำ">
                <button
                  v-for="option in repeatOptions"
                  :key="option.value"
                  type="button"
                  class="choice-btn"
                  :class="{ 'choice-btn--active': repeatDays === option.value }"
                  :aria-pressed="repeatDays === option.value"
                  @click="repeatDays = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>
          </div>

          <div class="sheet-total">
            <span>รวมราคา</span>
            <strong :key="total" class="sheet-total-amount">฿{{ formatBaht(total) }}</strong>
          </div>

          <button type="button" class="confirm-btn" :disabled="!isValid" @click="submit">
            <AppIcon name="check" :size="18" />
            {{ isEdit ? 'บันทึกการแก้ไข' : 'ยืนยันการหยิบ' }}
          </button>

          <p class="hint">
            {{
              !isValid
                ? isEdit && !name.trim()
                  ? 'กรอกชื่อรายการก่อนบันทึก'
                  : 'กรอกราคาต่อชิ้นเพื่อคำนวณยอดรวม'
                : `${qty} ชิ้น × ฿${formatBaht(priceNumber)}${
                    repeatDays ? ` · ซื้อซ้ำทุก ${repeatDays} วัน` : ''
                  }`
            }}
          </p>

          <button type="button" class="sheet-delete" @click="$emit('remove')">
            <AppIcon name="trash" :size="14" />
            ลบรายการนี้ออกจากลิสต์
          </button>
        </template>
      </section>
    </Transition>
  </Teleport>
</template>
