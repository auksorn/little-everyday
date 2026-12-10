<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { formatBaht } from '../lib/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  name: { type: String, default: '' },
  itemCount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  kind: { type: String, default: 'shopping' },
})

const isTasks = computed(() => props.kind === 'tasks')

const emit = defineEmits(['close'])

const actionBtn = ref(null)

watch(
  () => props.open,
  async (open) => {
    document.body.classList.toggle('no-scroll', open)
    if (!open) return
    await nextTick()
    actionBtn.value?.focus({ preventScroll: true })
  },
)

function close() {
  emit('close')
}

function onKeydown(event) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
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
      <div v-if="open" class="celebrate-backdrop" />
    </Transition>

    <Transition name="celebrate">
      <div
        v-if="open"
        class="celebrate-wrap"
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebrate-title"
      >
        <div class="celebrate-card">
          <div class="confetti" aria-hidden="true">
            <i v-for="n in 14" :key="n" :class="`confetti-${n}`" />
          </div>

          <span class="celebrate-emoji" aria-hidden="true">🎉</span>
          <p class="celebrate-eyebrow">{{ isTasks ? 'ทำครบทุกข้อแล้ว' : 'ซื้อของครบแล้ว' }}</p>
          <h2 id="celebrate-title">เยี่ยมมาก!</h2>
          <p v-if="isTasks" class="celebrate-text">
            เป้าหมาย “{{ name }}” ทำครบ {{ itemCount }} ข้อ
          </p>
          <p v-else class="celebrate-text">
            list “{{ name }}” ครบ {{ itemCount }} อย่าง<br />
            รวมทั้งหมด ฿{{ formatBaht(total) }}
          </p>

          <button ref="actionBtn" type="button" class="confirm-btn" @click="close">
            <AppIcon name="check" :size="18" />
            ดูประวัติการทำรายการ
          </button>

          <p class="celebrate-hint">
            {{ isTasks ? 'เป้าหมายนี้ถูกเก็บเข้าประวัติแล้ว' : 'รายการนี้ถูกเก็บเข้าประวัติแล้ว' }}
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
