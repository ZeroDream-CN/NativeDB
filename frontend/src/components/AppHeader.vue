<script setup lang="ts">
import { computed } from 'vue'
import { Database, LogIn, Monitor, Moon, Settings, Sun } from 'lucide-vue-next'
import { useThemeStore } from '@/stores/theme'
import { useAuthStore } from '@/stores/auth'
import { useNativesStore } from '@/stores/natives'
import { useI18n } from '@/composables/useI18n'

const emit = defineEmits<{
  (e: 'open-settings'): void
  (e: 'open-login'): void
  (e: 'open-user'): void
  (e: 'reset-home'): void
}>()

const themeStore = useThemeStore()
const authStore = useAuthStore()
const nativesStore = useNativesStore()
const { t } = useI18n()

const statusText = computed(() => {
  if (nativesStore.loadError) return t('list.load_failed')
  if (nativesStore.loadingList) return t('header.status.connecting')
  return t('msg.loaded_count', { count: nativesStore.allNatives.length })
})

const avatarUrl = computed(() => {
  if (authStore.user?.avatar) return authStore.user.avatar
  const name = encodeURIComponent(authStore.user?.username || 'U')
  return `https://ui-avatars.com/api/?name=${name}&background=0284c7&color=fff&size=64`
})

function cycleTheme() {
  const order = ['system', 'light', 'dark'] as const
  const idx = order.indexOf(themeStore.mode)
  themeStore.setMode(order[(idx + 1) % order.length])
}
</script>

<template>
  <header class="mica-header relative z-40 flex h-13 shrink-0 items-center justify-between px-4">
    <button
      type="button"
      class="flex items-center gap-2.5 text-left group cursor-pointer"
      @click="emit('reset-home')"
    >
      <div
        class="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm transition-transform group-hover:scale-105"
        style="background-color: var(--mica-accent)"
      >
        <Database class="w-4 h-4" />
      </div>
      <span class="text-base font-bold tracking-tight text-(--mica-text) group-hover:text-(--color-accent) transition-colors">
        {{ t('header.title') }}
      </span>
    </button>

    <div class="flex items-center gap-2 sm:gap-3">
      <div
        class="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-(--mica-border) bg-(--color-surface-2) px-2.5 py-1 text-xs text-(--mica-text-muted)"
      >
        <span
          class="h-1.5 w-1.5 rounded-full"
          :class="
            nativesStore.loadError
              ? 'bg-rose-500'
              : nativesStore.loadingList
                ? 'bg-amber-500 animate-pulse'
                : 'bg-emerald-500'
          "
        />
        <span>{{ statusText }}</span>
      </div>

      <button
        type="button"
        class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-(--mica-border) bg-(--color-surface-2) text-(--mica-text-muted) hover:text-(--mica-text) transition cursor-pointer"
        :title="themeStore.mode === 'system' ? 'System' : themeStore.mode === 'dark' ? 'Dark' : 'Light'"
        @click="cycleTheme"
      >
        <Monitor v-if="themeStore.mode === 'system'" class="w-4 h-4" />
        <Moon v-else-if="themeStore.isDark" class="w-4 h-4" />
        <Sun v-else class="w-4 h-4" />
      </button>

      <button
        type="button"
        class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-(--mica-border) bg-(--color-surface-2) text-(--mica-text-muted) hover:text-(--mica-text) transition cursor-pointer"
        :title="t('header.btn.settings')"
        @click="emit('open-settings')"
      >
        <Settings class="w-4 h-4" />
      </button>

      <button
        v-if="!authStore.isLoggedIn"
        type="button"
        class="zd-btn-secondary !h-8 !px-3"
        @click="emit('open-login')"
      >
        <LogIn class="w-3.5 h-3.5" />
        <span>{{ t('header.btn.login') }}</span>
      </button>

      <button
        v-else
        type="button"
        class="inline-flex h-8 items-center gap-2 rounded-xl border border-(--mica-border) bg-(--color-surface-2) px-2 pr-2.5 text-xs font-semibold text-(--mica-text) hover:border-(--color-line-strong) transition cursor-pointer"
        @click="emit('open-user')"
      >
        <img :src="avatarUrl" alt="Avatar" class="w-5 h-5 rounded-full object-cover" />
        <span class="max-w-[100px] truncate">{{ authStore.user?.username || t('header.user.unknown') }}</span>
      </button>
    </div>
  </header>
</template>
