<script setup lang="ts">
import { ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { useNativesStore } from '@/stores/natives'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { showAlert } from '@/composables/useConfirm'
import { useI18n } from '@/composables/useI18n'
import { getTypeColorClass } from '@/utils/nativeFormat'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const nativesStore = useNativesStore()
const authStore = useAuthStore()
const toast = useToastStore()
const { t } = useI18n()

interface EditableParam {
  name: string
  type: string
  description: string
  description_cn: string
}

const formParams = ref<EditableParam[]>([])
const saving = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      formParams.value = (nativesStore.selectedDetail?.params || []).map((p) => ({
        name: p.name,
        type: p.type,
        description: p.description || '',
        description_cn: p.description_cn || ''
      }))
    }
  }
)

async function handleSave() {
  const hash = nativesStore.selectedHash
  const token = authStore.token
  if (!hash || !token) return
  saving.value = true
  try {
    await nativesStore.saveParams(
      hash,
      formParams.value.map((p) => ({ name: p.name, description_cn: p.description_cn.trim() })),
      token
    )
    toast.success(t('msg.params_saved'))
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
      <div class="mica-drawer w-full max-w-3xl rounded-2xl p-6 flex flex-col max-h-[90vh] space-y-4">
        <div class="flex items-center justify-between shrink-0">
          <div>
            <h3 class="text-lg font-bold text-(--mica-text)">{{ t('edit.params.title') }}</h3>
            <p class="text-xs text-(--mica-text-muted)">{{ t('edit.params.desc') }}</p>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="flex-1 overflow-y-auto pr-1 space-y-3">
          <div v-if="formParams.length === 0" class="py-8 text-center text-sm text-(--mica-text-muted)">
            {{ t('edit.params.no_params') }}
          </div>
          <div
            v-for="p in formParams"
            :key="p.name"
            class="rounded-xl border border-(--mica-border) bg-(--color-surface-2)/60 p-3.5 space-y-2"
          >
            <div class="flex items-center gap-2 font-mono text-xs">
              <span class="font-bold" :class="getTypeColorClass(p.type)">{{ p.type }}</span>
              <span class="font-bold text-(--mica-text) text-sm">{{ p.name }}</span>
            </div>
            <div class="rounded-lg border border-(--mica-border) bg-(--mica-code-bg) px-3 py-2 text-xs text-(--mica-text-muted)">
              <span class="font-semibold select-none">{{ t('edit.params.original') }}</span>
              {{ p.description || t('edit.params.no_desc') }}
            </div>
            <input
              v-model="p.description_cn"
              type="text"
              class="zd-input"
              :placeholder="t('edit.params.placeholder')"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-(--mica-border) shrink-0">
          <button type="button" class="zd-btn-secondary" @click="emit('close')">
            {{ t('edit.params.cancel') }}
          </button>
          <button type="button" class="zd-btn-primary" :disabled="saving" @click="handleSave">
            {{ t('edit.params.save') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
