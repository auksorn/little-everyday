<script setup>
import { useToast } from '../composables/useToast'
import AppIcon from './AppIcon.vue'

defineProps({
  raised: { type: Boolean, default: false },
})

const { toast, dismissToast } = useToast()

function runAction() {
  if (!toast.value?.action) return
  toast.value.action.run()
  dismissToast()
}
</script>

<template>
  <Transition name="toast" mode="out-in">
    <div
      v-if="toast"
      :key="toast.id"
      class="toast"
      :class="{ 'toast--raised': raised }"
      role="status"
    >
      <span class="toast-icon" aria-hidden="true"><AppIcon name="check" :size="13" /></span>
      <span class="toast-text">{{ toast.message }}</span>
      <button v-if="toast.action" type="button" class="toast-action" @click="runAction">
        {{ toast.action.label }}
      </button>
      <button type="button" class="toast-close" aria-label="ปิดข้อความ" @click="dismissToast">
        <AppIcon name="x" :size="12" />
      </button>
    </div>
  </Transition>
</template>
