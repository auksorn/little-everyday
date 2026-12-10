<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 18 },
})

const icons = {
  bag: [
    'M5.5 8.5h13l1.3 10.2a2 2 0 0 1-2 2.3H6.2a2 2 0 0 1-2-2.3L5.5 8.5Z',
    'M9 8.5V6a3 3 0 0 1 6 0v2.5',
  ],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  undo: ['M9.5 14.5 5 10l4.5-4.5', 'M5 10h8.5a5.5 5.5 0 1 1 0 11H9'],
  trash: [
    'M4.5 7h15',
    'M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2',
    'M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12',
    'M10 11v6M14 11v6',
  ],
  x: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'],
  lock: [
    'M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5Z',
    'M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7',
  ],
  sparkles: [
    'M12 3.5l1.7 5.1 5.1 1.7-5.1 1.7L12 17.1l-1.7-5.1L5.2 10.3l5.1-1.7L12 3.5Z',
    'M18.8 16.2l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z',
  ],
  bagPlus: [
    'M5.5 8.5h13l1.3 10.2a2 2 0 0 1-2 2.3H6.2a2 2 0 0 1-2-2.3L5.5 8.5Z',
    'M9 8.5V6a3 3 0 0 1 6 0v2.5',
    'M12 13v5M9.5 15.5h5',
  ],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  checklist: [
    'M4 6.5l1.5 1.5L8 5.5',
    'M11 7h9',
    'M4 12.5l1.5 1.5L8 11.5',
    'M11 13h9',
    'M4 18.5l1.5 1.5L8 17.5',
    'M11 19h9',
  ],
  note: [
    'M7 3.5h7.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z',
    'M14 3.5V8h4.5',
    'M9 12h6M9 15.5h4',
  ],
  pencil: [
    'M4.5 19.5l3.9-.8L19 8.1a2.1 2.1 0 0 0-3-3L5.3 15.6l-.8 3.9Z',
    'M14.5 6.5l3 3',
  ],
  palette: [
    'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2.3-.9 2.3-2 0-.6-.3-1.1-.3-1.7 0-1 .8-1.8 1.8-1.8h1.5c1.7 0 3.2-1.4 3.2-3.2C21 7.1 17 3.5 12 3.5Z',
    'M7.5 9.8h.01M10.2 7.1h.01M14.3 7.2h.01M17 9.9h.01',
  ],
  chart: [
    'M4.5 19.5h15',
    'M7.5 19.5v-5.5',
    'M12 19.5V9',
    'M16.5 19.5v-8',
  ],
  settings: [
    'M4 7h4.6',
    'M12.4 7H20',
    'M4 12h8.6',
    'M16.4 12H20',
    'M4 17h2.6',
    'M10.4 17H20',
    'M10.6 5.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6',
    'M14.6 10.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6',
    'M8.6 15.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6',
  ],
}

const paths = computed(() => icons[props.name] || icons.sparkles)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, index) in paths" :key="index" :d="d" />
  </svg>
</template>
