<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { loadValue, saveValue } from '../lib/storage'

const STORAGE_KEY = 'khong-jod.shopping.compare.v1'
const ROW_LIMIT = 8

const MODES = {
  weight: {
    label: 'น้ำหนัก',
    baseLabel: '100 กรัม',
    caption: 'เทียบราคาต่อ 100 กรัม',
    baseSize: 100,
    units: [
      { value: 'g', label: 'กรัม' },
      { value: 'kg', label: 'กก.' },
    ],
    toBase: (amount, unit) => (unit === 'kg' ? amount * 1000 : amount),
  },
  volume: {
    label: 'ปริมาตร',
    baseLabel: '100 มล.',
    caption: 'เทียบราคาต่อ 100 มิลลิลิตร',
    baseSize: 100,
    units: [
      { value: 'ml', label: 'มล.' },
      { value: 'l', label: 'ลิตร' },
    ],
    toBase: (amount, unit) => (unit === 'l' ? amount * 1000 : amount),
  },
  piece: {
    label: 'จำนวนชิ้น',
    baseLabel: 'ชิ้น',
    caption: 'เทียบราคาต่อชิ้น',
    baseSize: 1,
    units: [{ value: 'piece', label: 'ชิ้น' }],
    toBase: (amount) => amount,
  },
}

const MODE_IDS = Object.keys(MODES)

const props = defineProps({
  open: { type: Boolean, default: false },
  listName: { type: String, default: '' },
})

const emit = defineEmits(['close'])

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function blankRow(modeId) {
  return {
    id: uid(),
    name: '',
    amount: '',
    price: '',
    unit: MODES[modeId].units[0].value,
  }
}

function cleanNumber(value) {
  const text = String(value ?? '').replace(',', '.').trim()
  if (!text) return ''
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? text : ''
}

function sanitizeSaved(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const modeId = MODE_IDS.includes(source.mode) ? source.mode : 'weight'
  const modes = MODES[modeId]

  const rows = Array.isArray(source.rows)
    ? source.rows.slice(0, ROW_LIMIT).map((row) => {
        const unit = modes.units.some((entry) => entry.value === row?.unit)
          ? row.unit
          : modes.units[0].value
        return {
          id: uid(),
          name: String(row?.name ?? '').slice(0, 40),
          amount: cleanNumber(row?.amount),
          price: cleanNumber(row?.price),
          unit,
        }
      })
    : []

  while (rows.length < 2) rows.push(blankRow(modeId))
  return { mode: modeId, rows }
}

const saved = sanitizeSaved(loadValue(STORAGE_KEY, null))
const mode = ref(saved.mode)
const rows = ref(saved.rows)

const sheetEl = ref(null)

const currentMode = computed(() => MODES[mode.value])

function amountOf(row) {
  const number = Number(String(row.amount).replace(',', '.'))
  return Number.isFinite(number) ? number : 0
}

function priceOf(row) {
  const number = Number(String(row.price).replace(',', '.'))
  return Number.isFinite(number) ? number : 0
}

const results = computed(() => {
  const config = currentMode.value
  const source = rows.value
    .map((row, index) => {
      const amount = amountOf(row)
      const price = priceOf(row)
      if (amount <= 0 || price <= 0) return null

      const base = config.toBase(amount, row.unit)
      if (base <= 0) return null

      const unit = config.units.find((entry) => entry.value === row.unit)
      return {
        id: row.id,
        name: row.name.trim() || `สินค้า ${index + 1}`,
        amountText: `${formatNumber(amount)} ${unit?.label || ''}`.trim(),
        price,
        unitPrice: (price / base) * config.baseSize,
      }
    })
    .filter(Boolean)

  return source.sort((a, b) => a.unitPrice - b.unitPrice)
})

const summaryText = computed(() => {
  if (!results.value.length) return ''
  const best = results.value[0]
  if (results.value.length === 1) {
    return `${best.name} ราคา ${formatUnitPrice(best.unitPrice)} ต่อ ${currentMode.value.baseLabel}`
  }
  return `${best.name} คุ้มที่สุดที่ ${formatUnitPrice(best.unitPrice)} ต่อ ${currentMode.value.baseLabel}`
})

watch(
  () => props.open,
  async (open) => {
    document.body.classList.toggle('no-scroll', open)
    if (!open) return
    await nextTick()
    sheetEl.value?.focus({ preventScroll: true })
  },
)

watch(
  [mode, rows],
  () => {
    saveValue(STORAGE_KEY, {
      mode: mode.value,
      rows: rows.value.map(({ name, amount, price, unit }) => ({ name, amount, price, unit })),
    })
  },
  { deep: true },
)

function setMode(next) {
  if (!MODE_IDS.includes(next) || next === mode.value) return

  mode.value = next
  for (const row of rows.value) {
    row.unit = MODES[next].units[0].value
    row.amount = ''
  }
}

function addRow() {
  if (rows.value.length >= ROW_LIMIT) return
  rows.value.push(blankRow(mode.value))

  nextTick(() => {
    const inputs = sheetEl.value?.querySelectorAll('.compare-name')
    inputs?.[inputs.length - 1]?.focus({ preventScroll: true })
  })
}

function removeRow(id) {
  if (rows.value.length <= 2) return
  rows.value = rows.value.filter((row) => row.id !== id)
}

function formatNumber(value) {
  return new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(value)
}

function formatUnitPrice(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'

  const digits = number >= 10 ? 2 : number >= 1 ? 2 : number >= 0.1 ? 3 : 4
  const formatted = new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(number)
  return `฿${formatted}`
}

function diffText(result, index) {
  if (index === 0) return 'ถูกที่สุด'
  const best = results.value[0]?.unitPrice
  if (!best) return ''

  const percent = Math.round(((result.unitPrice - best) / best) * 100)
  if (percent <= 0) return 'ใกล้เคียงกัน'
  return `แพงกว่า ${percent}%`
}

function close() {
  emit('close')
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
    'button:not(:disabled), input:not(:disabled), select:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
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
        class="sheet comparison-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-title"
        tabindex="-1"
      >
        <div class="sheet-grab" aria-hidden="true" />

        <button type="button" class="sheet-close" aria-label="ปิดหน้าต่าง" @click="close">
          <AppIcon name="x" :size="16" />
        </button>

        <header class="sheet-head">
          <span class="sheet-icon sheet-icon--butter" aria-hidden="true">
            <AppIcon name="chart" :size="21" />
          </span>
          <div class="sheet-heading">
            <h2 id="compare-title" class="sheet-title">เทียบราคาต่อปริมาณ</h2>
            <p class="sheet-sub">
              {{ listName ? `เทียบของใน list “${listName}” ได้เลย` : 'ใส่ราคาและปริมาณ แล้วดูว่าอันไหนคุ้มกว่า' }}
            </p>
          </div>
        </header>

        <div class="sheet-body">
          <div class="compare-modes" role="group" aria-label="เลือกประเภทของปริมาณ">
            <button
              v-for="id in MODE_IDS"
              :key="id"
              type="button"
              class="compare-mode"
              :class="{ 'compare-mode--active': mode === id }"
              :aria-pressed="mode === id"
              @click="setMode(id)"
            >
              {{ MODES[id].label }}
            </button>
          </div>

          <ul class="compare-rows">
            <li v-for="(row, index) in rows" :key="row.id" class="compare-row">
              <div class="compare-row-head">
                <span class="compare-row-index" aria-hidden="true">{{ index + 1 }}</span>
                <input
                  v-model="row.name"
                  class="compare-name"
                  type="text"
                  maxlength="40"
                  :placeholder="`ชื่อสินค้าที่ ${index + 1} (ไม่บังคับ)`"
                  :aria-label="`ชื่อสินค้าที่ ${index + 1}`"
                  autocomplete="off"
                />
                <button
                  v-if="rows.length > 2"
                  type="button"
                  class="compare-remove"
                  :aria-label="`ลบสินค้าที่ ${index + 1}`"
                  @click="removeRow(row.id)"
                >
                  <AppIcon name="x" :size="13" />
                </button>
              </div>

              <div class="compare-inputs">
                <label class="compare-field">
                  <span>ปริมาณ</span>
                  <span class="compare-control">
                    <input
                      v-model="row.amount"
                      type="number"
                      inputmode="decimal"
                      min="0"
                      step="any"
                      placeholder="0"
                      :aria-label="`ปริมาณของสินค้าที่ ${index + 1}`"
                    />
                    <select v-model="row.unit" :aria-label="`หน่วยของสินค้าที่ ${index + 1}`">
                      <option v-for="unit in currentMode.units" :key="unit.value" :value="unit.value">
                        {{ unit.label }}
                      </option>
                    </select>
                  </span>
                </label>

                <label class="compare-field">
                  <span>ราคา (บาท)</span>
                  <input
                    v-model="row.price"
                    type="number"
                    inputmode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    :aria-label="`ราคาของสินค้าที่ ${index + 1}`"
                  />
                </label>
              </div>
            </li>
          </ul>

          <button
            type="button"
            class="compare-add"
            :disabled="rows.length >= ROW_LIMIT"
            @click="addRow"
          >
            <AppIcon name="plus" :size="15" />
            เพิ่มสินค้า
            <span class="compare-add-count">{{ rows.length }}/{{ ROW_LIMIT }}</span>
          </button>

          <section class="compare-results" aria-labelledby="compare-results-title">
            <div class="compare-results-head">
              <h3 id="compare-results-title">ผลเปรียบเทียบ</h3>
              <span class="compare-caption">{{ currentMode.caption }}</span>
            </div>

            <ul v-if="results.length" class="compare-result-list">
              <li
                v-for="(result, index) in results"
                :key="result.id"
                class="compare-result"
                :class="{
                  'compare-result--best': index === 0 && results.length > 1,
                }"
              >
                <span class="compare-medal" aria-hidden="true">{{ index + 1 }}</span>

                <span class="compare-result-main">
                  <span class="compare-result-top">
                    <span class="compare-result-name">{{ result.name }}</span>
                    <span v-if="index === 0 && results.length > 1" class="compare-best-badge">
                      คุ้มที่สุด
                    </span>
                  </span>
                  <span class="compare-result-meta">
                    ฿{{ formatNumber(result.price) }} · {{ result.amountText }}
                  </span>
                </span>

                <span class="compare-result-value">
                  <strong>{{ formatUnitPrice(result.unitPrice) }}</strong>
                  <em v-if="results.length > 1">{{ diffText(result, index) }}</em>
                  <em v-else>ต่อ {{ currentMode.baseLabel }}</em>
                </span>
              </li>
            </ul>

            <p v-else class="compare-empty">
              กรอกปริมาณและราคาให้ครบอย่างน้อย 1 อย่าง แล้วผลจะขึ้นที่นี่
            </p>

            <p class="sr-only" aria-live="polite">{{ summaryText }}</p>
          </section>
        </div>

        <button type="button" class="confirm-btn" @click="close">เสร็จแล้ว</button>

        <p class="hint">ราคาต่อหน่วยคำนวณจากราคาที่กรอก ÷ ปริมาณ แล้วเทียบกันให้อัตโนมัติ</p>
      </section>
    </Transition>
  </Teleport>
</template>
