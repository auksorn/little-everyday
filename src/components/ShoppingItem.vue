<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { toneFor } from '../lib/emoji'

const props = defineProps({
  item: { type: Object, required: true },
  repeatDays: { type: Number, default: 0 },
})

const emit = defineEmits(['pick', 'rename', 'remove'])

const tone = computed(() => toneFor(props.item.name))
const editing = ref(false)
const draft = ref('')
const inputEl = ref(null)

function startEdit() {
  draft.value = props.item.name
  editing.value = true
  nextTick(() => inputEl.value?.focus({ preventScroll: true }))
}

function cancel() {
  editing.value = false
  draft.value = ''
}

function save() {
  const name = draft.value.trim()
  if (!name) {
    cancel()
    return
  }
  emit('rename', props.item, name)
  editing.value = false
}
</script>

<template>
  <li class="item" :class="{ 'item--editing': editing }">
    <form v-if="editing" class="item-edit-form" @submit.prevent="save">
      <input
        ref="inputEl"
        v-model="draft"
        class="item-edit-input"
        type="text"
        maxlength="80"
        aria-label="แก้ไขชื่อรายการ"
        autocomplete="off"
        @keydown.esc.prevent="cancel"
      />
      <button type="submit" class="item-remove item-remove--save" aria-label="บันทึกชื่อ">
        <AppIcon name="check" :size="15" />
      </button>
      <button type="button" class="item-remove" aria-label="ยกเลิกการแก้ไข" @click="cancel">
        <AppIcon name="x" :size="15" />
      </button>
    </form>

    <template v-else>
      <button type="button" class="item-main" @click="$emit('pick', item)">
        <span class="emoji-tile" :class="`tone-${tone}`" aria-hidden="true">
          {{ item.emoji }}
          <span v-if="repeatDays" class="repeat-dot" title="ซื้อซ้ำอัตโนมัติ">
            <AppIcon name="repeat" :size="9" />
          </span>
        </span>
        <span class="item-name">{{ item.name }}</span>
        <span v-if="repeatDays" class="sr-only">ซื้อซ้ำทุก {{ repeatDays }} วัน</span>
        <span class="pick-pill">
          หยิบ
          <AppIcon name="bagPlus" :size="14" />
        </span>
      </button>
      <button
        type="button"
        class="item-remove"
        :aria-label="`แก้ไขชื่อ ${item.name}`"
        @click="startEdit"
      >
        <AppIcon name="pencil" :size="14" />
      </button>
      <button
        type="button"
        class="item-remove"
        :aria-label="`ลบ ${item.name} ออกจาก list`"
        @click="$emit('remove', item)"
      >
        <AppIcon name="trash" :size="15" />
      </button>
    </template>
  </li>
</template>
