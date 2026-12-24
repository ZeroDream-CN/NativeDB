<script setup lang="ts">
import { ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import MarkdownEditor from '@/components/MarkdownEditor.vue'
import { useNativesStore } from '@/stores/natives'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { showAlert } from '@/composables/useConfirm'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const nativesStore = useNativesStore()
const authStore = useAuthStore()
const toast = useToastStore()
const { t } = useI18n()

const content = ref('')
const saving = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      content.value = nativesStore.selectedDetail?.description_cn || ''
    }
  }
)

async function handleSave() {
  const hash = nativesStore.selectedHash
  const token = authStore.token
  if (!hash || !token) return
  saving.value = true
  try {
    await nativesStore.saveTranslation(hash, content.value, token)
    toast.success(t('msg.trans_saved'))
    emit('close')
  } catch (e) {
    await showAlert(t('msg.error'), t('msg.save_fail') + (e instanceof Error ? e.message : String(e)), true)
  } finally {
    saving.value = false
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
      <div class="mica-drawer w-full max-w-4xl rounded-2xl p-6 flex flex-col max-h-[90vh] space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-lg font-bold text-(--mica-text)">{{ t('edit.trans.title') }}</h3>
            <p class="text-xs text-(--mica-text-muted)">{{ t('edit.trans.desc') }}</p>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <MarkdownEditor v-model="content" min-height="360px" class="flex-1 min-h-0" />

        <div class="flex justify-end gap-2 pt-1">
          <button type="button" class="zd-btn-secondary" @click="emit('close')">
            {{ t('edit.trans.cancel') }}
          </button>
          <button type="button" class="zd-btn-primary" :disabled="saving" @click="handleSave">
            {{ t('edit.trans.save') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
