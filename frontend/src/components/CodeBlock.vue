<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy } from 'lucide-vue-next'
import { highlightCode, normalizePrismLang } from '@/utils/prism'
import { useThemeStore } from '@/stores/theme'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { useI18n } from '@/composables/useI18n'

const props = withDefaults(
  defineProps<{
    code: string
    language?: string
    showCopy?: boolean
  }>(),
  {
    language: 'lua',
    showCopy: true
  }
)

const themeStore = useThemeStore()
const settingsStore = useSettingsStore()
const toast = useToastStore()
const { t } = useI18n()

const copied = ref(false)

const prismLang = computed(() => normalizePrismLang(props.language))
const highlightedHtml = computed(() => highlightCode(props.code || '', props.language))

const themeClass = computed(() => {
  if (settingsStore.highlight !== 'auto') return 'prism-external'
  return themeStore.isDark ? 'prism-dark' : 'prism-light'
})

async function copyCode() {
  try {
    await navigator.clipboard.writeText(props.code || '')
    copied.value = true
    toast.success(t('msg.copy_success'))
    window.setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    // ignore
  }
}
</script>

<template>
  <div
    class="relative group rounded-xl border border-(--mica-border) overflow-hidden"
    :class="themeClass"
    :style="settingsStore.highlight === 'auto' ? 'background-color: var(--mica-code-bg)' : 'background-color: #16181d'"
  >
    <button
      v-if="showCopy && code"
      type="button"
      class="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-(--mica-border) bg-(--mica-surface-elevated) text-(--mica-text-muted) hover:text-(--mica-text) opacity-0 group-hover:opacity-100 focus:opacity-100 transition cursor-pointer"
      @click="copyCode"
    >
      <Check v-if="copied" class="w-3.5 h-3.5 text-emerald-500" />
      <Copy v-else class="w-3.5 h-3.5" />
    </button>
    <div class="overflow-x-auto p-3.5">
      <pre class="whitespace-pre-wrap break-words"><code :class="`language-${prismLang}`" v-html="highlightedHtml" /></pre>
    </div>
  </div>
</template>

<style scoped>
/* Light theme (built-in) */
.prism-light {
  color: #1e293b;
}
.prism-light :deep(.token.comment),
.prism-light :deep(.token.prolog),
.prism-light :deep(.token.doctype),
.prism-light :deep(.token.cdata) {
  color: #64748b;
  font-style: italic;
}
.prism-light :deep(.token.punctuation) {
  color: #475569;
}
.prism-light :deep(.token.keyword),
.prism-light :deep(.token.atrule),
.prism-light :deep(.token.attr-value) {
  color: #0284c7;
  font-weight: 500;
}
.prism-light :deep(.token.operator) {
  color: #0369a1;
}
.prism-light :deep(.token.string),
.prism-light :deep(.token.char),
.prism-light :deep(.token.regex) {
  color: #059669;
}
.prism-light :deep(.token.number),
.prism-light :deep(.token.boolean),
.prism-light :deep(.token.constant) {
  color: #d97706;
}
.prism-light :deep(.token.function),
.prism-light :deep(.token.class-name),
.prism-light :deep(.token.builtin) {
  color: #7c3aed;
}
.prism-light :deep(.token.property),
.prism-light :deep(.token.variable),
.prism-light :deep(.token.parameter) {
  color: #0f172a;
}

/* Dark theme (built-in) */
.prism-dark {
  color: #e2e8f0;
}
.prism-dark :deep(.token.comment),
.prism-dark :deep(.token.prolog),
.prism-dark :deep(.token.doctype),
.prism-dark :deep(.token.cdata) {
  color: #6b7280;
  font-style: italic;
}
.prism-dark :deep(.token.punctuation) {
  color: #94a3b8;
}
.prism-dark :deep(.token.keyword),
.prism-dark :deep(.token.atrule),
.prism-dark :deep(.token.attr-value) {
  color: #38bdf8;
  font-weight: 500;
}
.prism-dark :deep(.token.operator) {
  color: #7dd3fc;
}
.prism-dark :deep(.token.string),
.prism-dark :deep(.token.char),
.prism-dark :deep(.token.regex) {
  color: #34d399;
}
.prism-dark :deep(.token.number),
.prism-dark :deep(.token.boolean),
.prism-dark :deep(.token.constant) {
  color: #fbbf24;
}
.prism-dark :deep(.token.function),
.prism-dark :deep(.token.class-name),
.prism-dark :deep(.token.builtin) {
  color: #c084fc;
}
.prism-dark :deep(.token.property),
.prism-dark :deep(.token.variable),
.prism-dark :deep(.token.parameter) {
  color: #e2e8f0;
}
</style>
