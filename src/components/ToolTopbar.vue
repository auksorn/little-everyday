<script setup>
import AppIcon from './AppIcon.vue'
import { thaiDate } from '../lib/date'

defineProps({
  title: { type: String, default: '' },
  backLabel: { type: String, default: 'กลับหน้าหลัก' },
})

defineEmits(['back'])

const dateLabel = thaiDate()
</script>

<template>
  <header class="tool-topbar">
    <button
      type="button"
      class="back-btn"
      :aria-label="backLabel"
      @click="$emit('back')"
    >
      <AppIcon name="arrowLeft" :size="17" />
    </button>

    <span class="tool-brand">
      <span class="tool-brand-mark" aria-hidden="true"><AppIcon name="bag" :size="12" /></span>
      ของจด
    </span>

    <span class="date">{{ dateLabel }}</span>
  </header>
</template>
