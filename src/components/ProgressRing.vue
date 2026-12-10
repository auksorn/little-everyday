<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: Number, default: 0 },
  size: { type: Number, default: 56 },
  stroke: { type: Number, default: 5 },
  label: { type: String, default: '' },
  color: { type: String, default: '' },
})

const safeValue = computed(() => Math.min(100, Math.max(0, Math.round(Number(props.value) || 0))))
const radius = computed(() => (props.size - props.stroke) / 2)
const center = computed(() => props.size / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)
const offset = computed(() => circumference.value * (1 - safeValue.value / 100))
</script>

<template>
  <span
    class="progress-ring"
    :class="{ 'progress-ring--complete': safeValue >= 100 }"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" aria-hidden="true">
      <circle
        class="ring-track"
        :cx="center"
        :cy="center"
        :r="radius"
        :stroke-width="stroke"
        fill="none"
      />
      <circle
        class="ring-fill"
        :cx="center"
        :cy="center"
        :r="radius"
        :stroke-width="stroke"
        fill="none"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="offset"
        :transform="`rotate(-90 ${center} ${center})`"
        :style="color ? { stroke: color } : undefined"
      />
    </svg>
    <span class="ring-label" aria-hidden="true">{{ safeValue }}<small>%</small></span>
  </span>
</template>
