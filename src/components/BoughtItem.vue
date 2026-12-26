<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { toneFor } from '../lib/emoji'
import { formatBaht } from '../lib/format'

const props = defineProps({
  item: { type: Object, required: true },
  allowUndo: { type: Boolean, default: true },
  repeatDays: { type: Number, default: 0 },
})

defineEmits(['undo', 'edit'])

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
      <span class="bought-meta">
        {{ item.qty }} × ฿{{ formatBaht(item.unitPrice) }}
        <span v-if="repeatDays" class="repeat-meta">
          · <AppIcon name="repeat" :size="10" /> ทุก {{ repeatDays }} วัน
        </span>
      </span>
    </span>
    <span class="line-total">฿{{ formatBaht(item.total) }}</span>
    <button
      v-if="allowUndo"
      type="button"
      class="undo-btn"
      title="แก้ไขรายการ"
      aria-label="แก้ไขรายการ"
      @click="$emit('edit', item)"
    >
      <AppIcon name="pencil" :size="14" />
    </button>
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
