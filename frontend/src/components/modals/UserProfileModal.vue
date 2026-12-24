<script setup lang="ts">
import { computed } from 'vue'
import { KeyRound, LogOut, X } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useI18n } from '@/composables/useI18n'

defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'change-password'): void
}>()

const authStore = useAuthStore()
const { t } = useI18n()

const avatarUrl = computed(() => {
  if (authStore.user?.avatar) return authStore.user.avatar
  const name = encodeURIComponent(authStore.user?.username || 'U')
  return `https://ui-avatars.com/api/?name=${name}&background=0284c7&color=fff&size=128`
})

function handleLogout() {
  authStore.logout()
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px]"
      @click.self="emit('close')"
    >
      <div class="mica-drawer w-full max-w-sm rounded-2xl p-6 text-center space-y-5 relative">
        <button
          type="button"
          class="absolute top-4 right-4 p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
          @click="emit('close')"
        >
          <X class="w-4 h-4" />
        </button>

        <h3 class="text-lg font-bold text-(--mica-text)">{{ t('user.title') }}</h3>

        <div class="flex flex-col items-center">
          <img
            :src="avatarUrl"
            alt="Avatar"
            class="w-20 h-20 rounded-full border-2 border-(--mica-border) shadow-md object-cover mb-3"
          />
          <div class="text-base font-bold text-(--mica-text)">
            {{ authStore.user?.username || t('header.user.unknown') }}
          </div>
          <div v-if="authStore.user?.email" class="text-xs text-(--mica-text-muted) mt-0.5">
            {{ authStore.user.email }}
          </div>
        </div>

        <div class="flex flex-col gap-2 pt-1">
          <button
            type="button"
            class="zd-btn-secondary w-full !h-9"
            @click="emit('change-password')"
          >
            <KeyRound class="w-4 h-4" />
            <span>{{ t('user.btn.change_pass') }}</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 w-full h-9 rounded-[0.625rem] text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 hover:bg-rose-500/15 transition cursor-pointer"
            @click="handleLogout"
          >
            <LogOut class="w-4 h-4" />
            <span>{{ t('user.btn.logout') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
