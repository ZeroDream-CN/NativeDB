<script setup lang="ts">
import { CheckCircle2, AlertCircle, Info } from 'lucide-vue-next'
import { useToastStore } from '@/stores/toast'

const toastStore = useToastStore()
</script>

<template>
  <div class="fixed inset-x-0 bottom-6 z-[200] flex flex-col items-center gap-2 px-4 pointer-events-none">
    <TransitionGroup name="toast">
      <div
        v-for="item in toastStore.toasts"
        :key="item.id"
        class="mica-card pointer-events-auto flex max-w-[min(92vw,28rem)] items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium shadow-lg"
        :class="{
          'border-emerald-500/30 text-emerald-700 dark:text-emerald-300': item.type === 'success',
          'border-rose-500/30 text-rose-700 dark:text-rose-300': item.type === 'error',
          'border-sky-500/30 text-sky-700 dark:text-sky-300': item.type === 'info'
        }"
      >
        <CheckCircle2 v-if="item.type === 'success'" class="w-4 h-4 shrink-0 text-emerald-500" />
        <AlertCircle v-else-if="item.type === 'error'" class="w-4 h-4 shrink-0 text-rose-500" />
        <Info v-else class="w-4 h-4 shrink-0 text-sky-500" />
        <span>{{ item.message }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.2s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.96);
}
</style>
