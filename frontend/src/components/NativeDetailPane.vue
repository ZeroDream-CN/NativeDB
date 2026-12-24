<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Code2, Copy, Pencil } from 'lucide-vue-next'
import CodeBlock from '@/components/CodeBlock.vue'
import { useNativesStore } from '@/stores/natives'
import { useSettingsStore } from '@/stores/settings'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { useI18n } from '@/composables/useI18n'
import { renderInlineMarkdown, renderMarkdown } from '@/utils/markdown'
import {
  buildNativeDefinition,
  formatNativeDisplayName,
  getApisetBadgeClass,
  getApisetLabel,
  getTypeColorClass,
  mapParamDisplayType
} from '@/utils/nativeFormat'

const emit = defineEmits<{
  (e: 'close-mobile'): void
  (e: 'edit-params'): void
  (e: 'edit-trans'): void
  (e: 'edit-code'): void
}>()

const nativesStore = useNativesStore()
const settingsStore = useSettingsStore()
const authStore = useAuthStore()
const toast = useToastStore()
const { t } = useI18n()

const activeTab = ref<'example' | 'source'>('example')
const defaultDocHtml = ref('')

const native = computed(() => nativesStore.selectedDetail)

onMounted(async () => {
  const defaultDocUrl = document.querySelector('meta[name="default-document"]')?.getAttribute('content')
  if (defaultDocUrl) {
    try {
      const res = await fetch(defaultDocUrl)
      if (res.ok) {
        defaultDocHtml.value = renderMarkdown(await res.text())
      }
    } catch {
      // ignore
    }
  }
})

const displayName = computed(() => {
  if (!native.value) return ''
  return formatNativeDisplayName(native.value, settingsStore.game, settingsStore.lang)
})

const definitionCode = computed(() => {
  if (!native.value) return ''
  return buildNativeDefinition(native.value, settingsStore.game, settingsStore.lang)
})

const descCnHtml = computed(() => {
  const text = native.value?.description_cn?.trim()
    ? native.value.description_cn
    : native.value?.description_original || native.value?.description || ''
  return text ? renderMarkdown(text) : ''
})

const descEnHtml = computed(() => {
  const en = native.value?.description_original || native.value?.description || ''
  return en ? renderMarkdown(en) : ''
})

const exampleKeys = computed(() => Object.keys(nativesStore.examples))

const activeExampleCode = computed(() => {
  if (nativesStore.loadingExamples) return t('msg.example_loading')
  if (exampleKeys.value.length === 0) return t('msg.example_none')
  return nativesStore.examples[nativesStore.activeExampleLang] || t('msg.no_code')
})

const activeSourceCode = computed(() => {
  if (!nativesStore.sourceAvailable) return t('msg.source_none')
  if (nativesStore.loadingSource) return t('msg.source_loading')
  if (nativesStore.sourceCode === '') return t('msg.source_none')
  if (nativesStore.sourceCode === null) return t('msg.source_click')
  return nativesStore.sourceCode
})

watch(
  () => nativesStore.selectedHash,
  (hash) => {
    activeTab.value = 'example'
    if (hash) {
      nativesStore.fetchExamples(hash, settingsStore.lang)
    }
  }
)

function switchTab(tab: 'example' | 'source') {
  activeTab.value = tab
  if (tab === 'source' && nativesStore.selectedHash && nativesStore.sourceCode === null) {
    nativesStore.fetchSource(nativesStore.selectedHash)
  }
}

async function copyText(val?: string) {
  if (!val) return
  try {
    await navigator.clipboard.writeText(val)
    toast.success(t('msg.copy_success'))
  } catch {
    // ignore
  }
}

function formatLangLabel(lang: string): string {
  const l = lang.toLowerCase()
  if (l === 'cs' || l === 'c#') return 'C#'
  if (l === 'lua') return 'Lua'
  if (l === 'javascript' || l === 'js') return 'JavaScript'
  return l.toUpperCase()
}
</script>

<template>
  <aside
    class="mica-canvas fixed inset-0 z-50 flex flex-col w-full md:static md:w-4/12 md:border-r md:border-(--mica-border) transition-transform duration-300 ease-in-out"
    :class="native ? 'translate-x-0' : 'translate-x-full md:translate-x-0'"
  >
    <!-- Mobile back bar -->
    <div class="flex h-12 shrink-0 items-center px-4 border-b border-(--mica-border) bg-(--mica-drawer-bg) md:hidden">
      <button
        type="button"
        class="inline-flex items-center gap-1 text-sm font-semibold text-(--color-accent) cursor-pointer"
        @click="emit('close-mobile')"
      >
        <ChevronLeft class="w-4 h-4" />
        <span>{{ t('detail.btn.back') }}</span>
      </button>
    </div>

    <!-- Detail content -->
    <div v-if="native" class="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
      <div>
        <div class="flex items-start justify-between gap-2">
          <h2
            class="font-mono text-xl sm:text-2xl font-bold break-all text-(--mica-text) hover:text-(--color-accent) transition-colors cursor-pointer select-all"
            @click="copyText(displayName)"
          >
            {{ displayName }}
          </h2>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) shrink-0 cursor-pointer"
            :title="displayName"
            @click="copyText(displayName)"
          >
            <Copy class="w-4 h-4" />
          </button>
        </div>

        <div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span class="px-2 py-0.5 rounded-md font-semibold border border-(--mica-border) bg-(--color-surface-2) text-(--mica-text)">
            {{ native.namespace }}
          </span>
          <span
            class="px-2 py-0.5 rounded-md font-semibold border"
            :class="getApisetBadgeClass(native.apiset)"
          >
            {{ getApisetLabel(native.apiset) }}
          </span>
          <button
            type="button"
            class="font-mono text-(--color-accent) hover:underline cursor-pointer"
            @click="copyText(native.hash)"
          >
            {{ native.hash }}
          </button>
          <button
            v-if="native.jhash"
            type="button"
            class="font-mono text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            @click="copyText(native.jhash)"
          >
            {{ native.jhash }}
          </button>
        </div>
      </div>

      <!-- Definition -->
      <div>
        <h3 class="mb-2 text-[11px] font-bold uppercase tracking-wider text-(--mica-text-muted)">
          {{ t('detail.structure') }}
        </h3>
        <CodeBlock :code="definitionCode" :language="settingsStore.lang" />
      </div>

      <!-- Parameters -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2">
            <h3 class="text-[11px] font-bold uppercase tracking-wider text-(--mica-text-muted)">
              {{ t('detail.params') }}
            </h3>
            <span
              v-if="native.params && native.params.length > 0"
              class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-(--color-surface-2) border border-(--mica-border) text-(--mica-text-muted)"
            >
              {{ native.params.length }}
            </span>
          </div>
          <button
            v-if="authStore.isLoggedIn"
            type="button"
            class="inline-flex items-center gap-1 text-xs font-medium text-(--color-accent) hover:underline cursor-pointer"
            @click="emit('edit-params')"
          >
            <Pencil class="w-3 h-3" />
            <span>{{ t('detail.btn.edit_params') }}</span>
          </button>
        </div>

        <p v-if="!native.params || native.params.length === 0" class="text-xs italic text-(--mica-text-muted)">
          {{ t('detail.params.none') }}
        </p>
        <div
          v-else
          class="rounded-xl border border-(--mica-border) bg-(--mica-surface-elevated) divide-y divide-(--mica-border) overflow-hidden"
        >
          <div
            v-for="p in native.params"
            :key="p.name"
            class="px-3.5 py-2.5 transition-colors hover:bg-(--color-surface-2)/50"
          >
            <div class="flex items-center flex-wrap gap-2">
              <span class="font-mono text-[13px] font-semibold text-(--mica-text)">{{ p.name }}</span>
              <span
                class="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-(--color-surface-2) border border-(--mica-border)"
                :class="getTypeColorClass(p.type)"
              >
                {{ mapParamDisplayType(p.type, settingsStore.lang, true) || p.type }}
              </span>
              <span
                v-if="p.type.includes('*') && p.type !== 'char*'"
                class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/20"
              >
                out
              </span>
            </div>
            <div
              v-if="p.description_cn || p.description"
              class="mt-1.5 text-xs text-(--mica-text-muted) leading-relaxed prose prose-sm dark:prose-invert max-w-none"
              v-html="renderInlineMarkdown(p.description_cn || p.description || '')"
            />
          </div>
        </div>
      </div>

      <!-- Description -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <h3 class="text-[11px] font-bold uppercase tracking-wider text-(--mica-text-muted)">
            {{ t('detail.intro') }}
          </h3>
          <button
            v-if="authStore.isLoggedIn"
            type="button"
            class="inline-flex items-center gap-1 text-xs font-medium text-(--color-accent) hover:underline cursor-pointer"
            @click="emit('edit-trans')"
          >
            <Pencil class="w-3 h-3" />
            <span>{{ t('detail.btn.edit_trans') }}</span>
          </button>
        </div>

        <div
          v-if="descCnHtml"
          class="prose prose-sm dark:prose-invert max-w-none text-(--mica-text) break-words mb-3"
          v-html="descCnHtml"
        />
        <p v-else class="text-xs italic text-(--mica-text-muted) mb-3">
          {{ t('detail.desc.none') }}
        </p>

        <details v-if="descEnHtml" class="group">
          <summary class="inline-flex items-center gap-1 text-xs text-(--mica-text-muted) hover:text-(--mica-text) cursor-pointer list-none select-none">
            <ChevronRight class="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
            <span>{{ t('detail.show_eng') }}</span>
          </summary>
          <div
            class="mt-2 pl-3 border-l-2 border-(--mica-border) prose prose-sm dark:prose-invert max-w-none text-(--mica-text-muted) break-words"
            v-html="descEnHtml"
          />
        </details>
      </div>

      <!-- Example / Source Tabs -->
      <div class="flex flex-col">
        <div class="flex items-center justify-between border-b border-(--mica-border) mb-3">
          <div class="flex gap-1">
            <button
              type="button"
              class="px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer"
              :class="
                activeTab === 'example'
                  ? 'border-(--color-accent) text-(--color-accent)'
                  : 'border-transparent text-(--mica-text-muted) hover:text-(--mica-text)'
              "
              @click="switchTab('example')"
            >
              {{ t('detail.tabs.example') }}
            </button>
            <button
              type="button"
              class="px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer"
              :class="
                activeTab === 'source'
                  ? 'border-(--color-accent) text-(--color-accent)'
                  : 'border-transparent text-(--mica-text-muted) hover:text-(--mica-text)'
              "
              @click="switchTab('source')"
            >
              {{ t('detail.tabs.source') }}
            </button>
          </div>

          <button
            v-if="authStore.isLoggedIn"
            type="button"
            class="inline-flex items-center gap-1 text-xs font-medium text-(--color-accent) hover:underline cursor-pointer"
            @click="emit('edit-code')"
          >
            <Pencil class="w-3 h-3" />
            <span>{{ t('detail.btn.edit_code') }}</span>
          </button>
        </div>

        <div v-if="activeTab === 'example'" class="space-y-2.5">
          <CodeBlock :code="activeExampleCode" :language="nativesStore.activeExampleLang || 'lua'" />
          <div v-if="exampleKeys.length > 0" class="flex flex-wrap justify-end gap-1.5">
            <button
              v-for="lang in exampleKeys"
              :key="lang"
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer"
              :class="
                nativesStore.activeExampleLang === lang
                  ? 'border-(--color-accent) bg-(--color-accent-soft) text-(--color-accent)'
                  : 'border-(--mica-border) bg-(--color-surface-2) text-(--mica-text-muted) hover:text-(--mica-text)'
              "
              @click="nativesStore.activeExampleLang = lang"
            >
              {{ formatLangLabel(lang) }}
            </button>
          </div>
        </div>

        <div v-else>
          <CodeBlock :code="activeSourceCode" :language="nativesStore.sourceLang" />
        </div>
      </div>
    </div>

    <!-- Empty state / Default document -->
    <div
      v-else-if="defaultDocHtml"
      class="hidden md:block flex-1 overflow-y-auto p-6 prose prose-sm dark:prose-invert max-w-none text-(--mica-text) break-words"
      v-html="defaultDocHtml"
    />
    <div v-else class="hidden md:flex flex-1 flex-col items-center justify-center gap-3 text-(--mica-text-muted) p-6">
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl border border-(--mica-border) bg-(--color-surface-2)">
        <Code2 class="w-7 h-7 opacity-70" />
      </div>
      <p class="text-sm">{{ t('detail.empty_state') }}</p>
    </div>
  </aside>
</template>
