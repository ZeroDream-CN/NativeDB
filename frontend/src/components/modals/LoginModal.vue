<script setup lang="ts">
import { ref, watch } from 'vue'
import { LogIn, X } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const authStore = useAuthStore()
const toast = useToastStore()
const { t } = useI18n()

const username = ref('')
const password = ref('')
const submitting = ref(false)
const errorMsg = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      password.value = ''
      errorMsg.value = ''
    }
  }
)

async function handleSubmit() {
  if (!username.value.trim() || !password.value) {
    errorMsg.value = t('msg.fill_all')
    return
  }
  submitting.value = true
  errorMsg.value = ''
  try {
    const res = await authStore.login(username.value.trim(), password.value)
    if (res.ok) {
      toast.success(t('msg.welcome', { username: authStore.user?.username || username.value }))
      emit('close')
    } else {
      errorMsg.value = res.error || t('msg.user_pass_error')
    }
  } catch (e) {
    errorMsg.value = t('msg.network_error') + (e instanceof Error ? e.message : String(e))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px]"
      @click.self="emit('close')"
    >
      <form class="mica-drawer w-full max-w-sm rounded-2xl p-6 space-y-4" @submit.prevent="handleSubmit">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <LogIn class="w-4.5 h-4.5 text-(--color-accent)" />
            <h3 class="text-lg font-bold text-(--mica-text)">{{ t('login.title') }}</h3>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div v-if="errorMsg" class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {{ errorMsg }}
        </div>

        <div class="space-y-3">
          <div>
            <label class="block mb-1 text-xs font-semibold text-(--mica-text-muted)">{{ t('login.username') }}</label>
            <input v-model="username" type="text" class="zd-input" placeholder="Username" autocomplete="username" />
          </div>
          <div>
            <label class="block mb-1 text-xs font-semibold text-(--mica-text-muted)">{{ t('login.password') }}</label>
            <input
              v-model="password"
              type="password"
              class="zd-input"
              placeholder="Password"
              autocomplete="current-password"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="zd-btn-secondary" @click="emit('close')">
            {{ t('login.btn.cancel') }}
          </button>
          <button type="submit" class="zd-btn-primary" :disabled="submitting">
            {{ t('login.btn.submit') }}
          </button>
        </div>
      </form>
    </div>
  </Teleport>
</template>
