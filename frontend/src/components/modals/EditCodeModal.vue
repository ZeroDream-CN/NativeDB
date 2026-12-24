<script setup lang="ts">
import { ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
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

const lang = ref<'lua' | 'c#' | 'javascript'>('lua')
const code = ref('')
const saving = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      const active = nativesStore.activeExampleLang
      if (active === 'c#' || active === 'javascript' || active === 'lua') {
        lang.value = active
      } else {
        lang.value = 'lua'
      }
      code.value = nativesStore.examples[lang.value] || ''
    }
  }
)

watch(lang, (nextLang) => {
  if (props.open) {
    code.value = nativesStore.examples[nextLang] || ''
  }
})

function handleTab(e: KeyboardEvent) {
  if (e.key !== 'Tab') return
  e.preventDefault()
  const el = e.target as HTMLTextAreaElement
  const start = el.selectionStart
  const end = el.selectionEnd
  code.value = code.value.slice(0, start) + '    ' + code.value.slice(end)
  requestAnimationFrame(() => {
    el.selectionStart = el.selectionEnd = start + 4
  })
}

async function handleSave() {
  const hash = nativesStore.selectedHash
  const token = authStore.token
  if (!hash || !token) return
  saving.value = true
  try {
    await nativesStore.saveExample(hash, lang.value, code.value, token)
    toast.success(t('msg.code_saved'))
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
          <h3 class="text-lg font-bold text-(--mica-text)">{{ t('edit.code.title') }}</h3>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div>
          <label class="block mb-1.5 text-xs font-semibold text-(--mica-text-muted)">{{ t('edit.code.lang') }}</label>
          <select v-model="lang" class="zd-select">
            <option value="lua">Lua</option>
            <option value="c#">C#</option>
            <option value="javascript">JavaScript</option>
          </select>
        </div>

        <textarea
          v-model="code"
          class="w-full h-[46vh] resize-none rounded-xl border border-(--mica-border) bg-(--mica-code-bg) p-4 font-mono text-sm text-(--mica-text) focus:outline-none focus:border-(--color-accent)"
          spellcheck="false"
          @keydown="handleTab"
        />

        <div class="flex justify-end gap-2">
          <button type="button" class="zd-btn-secondary" @click="emit('close')">
            {{ t('edit.code.cancel') }}
          </button>
          <button type="button" class="zd-btn-primary" :disabled="saving" @click="handleSave">
            {{ t('edit.code.save') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
