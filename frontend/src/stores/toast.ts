import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  type: ToastType
  message: string
}

export const useToastStore = defineStore('toast', () => {
  const toasts = ref<ToastItem[]>([])
  let nextId = 1

  function show(message: string, type: ToastType = 'info', duration = 3000) {
    const id = nextId++
    toasts.value.push({ id, type, message })
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, duration)
  }

  const success = (msg: string, duration = 3000) => show(msg, 'success', duration)
  const error = (msg: string, duration = 4000) => show(msg, 'error', duration)
  const info = (msg: string, duration = 3000) => show(msg, 'info', duration)

  return { toasts, show, success, error, info }
})
