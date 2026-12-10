<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { toneFor } from '../lib/emoji'

const props = defineProps({
  item: { type: Object, required: true },
})

defineEmits(['pick', 'remove'])

const tone = computed(() => toneFor(props.item.name))
</script>

<template>
  <li class="item">
    <button type="button" class="item-main" @click="$emit('pick', item)">
      <span class="emoji-tile" :class="`tone-${tone}`" aria-hidden="true">{{ item.emoji }}</span>
      <span class="item-name">{{ item.name }}</span>
      <span class="pick-pill">
        หยิบ
        <AppIcon name="bagPlus" :size="14" />
      </span>
    </button>
    <button
      type="button"
      class="item-remove"
      :aria-label="`ลบ ${item.name} ออกจาก list`"
      @click="$emit('remove', item)"
    >
      <AppIcon name="trash" :size="15" />
    </button>
  </li>
</template>
