<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { toneFor } from '../lib/emoji'
import { formatBaht } from '../lib/format'

const props = defineProps({
  item: { type: Object, required: true },
  allowUndo: { type: Boolean, default: true },
})

defineEmits(['undo'])

const tone = computed(() => toneFor(props.item.name))
</script>

<template>
  <li class="bought-item">
    <span class="emoji-tile emoji-tile--sm" :class="`tone-${tone}`" aria-hidden="true">
      {{ item.emoji }}
      <span class="check-dot"><AppIcon name="check" :size="9" /></span>
    </span>
    <span class="bought-info">
      <span class="bought-name">{{ item.name }}</span>
      <span class="bought-meta">{{ item.qty }} × ฿{{ formatBaht(item.unitPrice) }}</span>
    </span>
    <span class="line-total">฿{{ formatBaht(item.total) }}</span>
    <button
      v-if="allowUndo"
      type="button"
      class="undo-btn"
      title="ย้ายกลับไปที่ต้องซื้อ"
      aria-label="ย้ายกลับไปที่ต้องซื้อ"
      @click="$emit('undo', item)"
    >
      <AppIcon name="undo" :size="15" />
    </button>
  </li>
</template>
