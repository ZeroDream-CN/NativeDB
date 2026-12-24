<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { AlertTriangle, X } from 'lucide-vue-next'
import { confirmState, resolveConfirm } from '@/composables/useConfirm'

function onKeyDown(e: KeyboardEvent) {
  if (!confirmState.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    resolveConfirm(false)
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="confirmState.open"
      class="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px]"
      @click.self="resolveConfirm(false)"
    >
      <div class="mica-drawer w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div
              class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              :class="confirmState.danger ? 'bg-rose-500/15 text-rose-500' : 'bg-sky-500/15 text-sky-500'"
            >
              <AlertTriangle class="w-4.5 h-4.5" />
            </div>
            <h3 class="text-sm font-bold">{{ confirmState.title }}</h3>
          </div>
          <button
            type="button"
            class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
            @click="resolveConfirm(false)"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
          {{ confirmState.message }}
        </p>

        <div class="flex justify-end gap-2 pt-1">
          <button
            v-if="confirmState.showCancel"
            type="button"
            class="zd-btn-secondary"
            @click="resolveConfirm(false)"
          >
            {{ confirmState.cancelText }}
          </button>
          <button
            type="button"
            class="px-4 h-[34px] rounded-[0.625rem] text-xs font-semibold text-white transition cursor-pointer"
            :class="confirmState.danger ? 'bg-rose-600 hover:bg-rose-500' : 'bg-sky-600 hover:bg-sky-500'"
            @click="resolveConfirm(true)"
          >
            {{ confirmState.confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
