import { ref } from 'vue'

const toast = ref(null)
let timer = null

export function useToast() {
  function dismissToast() {
    clearTimeout(timer)
    toast.value = null
  }

  function showToast(message, action = null) {
    clearTimeout(timer)
    toast.value = { id: Date.now(), message, action }
    timer = setTimeout(() => {
      toast.value = null
    }, action ? 5000 : 3000)
  }

  return { toast, showToast, dismissToast }
}
