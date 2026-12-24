<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Code2, FileText, Loader2, Search, X } from 'lucide-vue-next'
import { useNativesStore } from '@/stores/natives'
import { useSettingsStore } from '@/stores/settings'
import { useI18n } from '@/composables/useI18n'
import {
  formatNativeDisplayName,
  getTypeColorClass,
  mapParamDisplayType,
  type NativeItem,
  type NativeLang
} from '@/utils/nativeFormat'

const emit = defineEmits<{
  (e: 'select', hash: string): void
}>()

const nativesStore = useNativesStore()
const settingsStore = useSettingsStore()
const { t } = useI18n()

const HEADER_HEIGHT = 30
const ROW_HEIGHT = 38
const OVERSCAN = 10

const scrollContainer = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const viewportHeight = ref(600)
let rafId: number | null = null
let resizeObserver: ResizeObserver | null = null

type VirtualRow =
  | { type: 'header'; key: string; text: string; top: number; height: number }
  | { type: 'native'; key: string; data: NativeItem; top: number; height: number }

const grouped = computed(() => {
  const rows: VirtualRow[] = []
  let lastNs = ''
  let offset = 0
  for (const n of nativesStore.filteredNatives) {
    if (n.namespace !== lastNs) {
      rows.push({
        type: 'header',
        key: `h-${n.namespace}`,
        text: n.namespace,
        top: offset,
        height: HEADER_HEIGHT
      })
      offset += HEADER_HEIGHT
      lastNs = n.namespace
    }
    rows.push({
      type: 'native',
      key: n.hash,
      data: n,
      top: offset,
      height: ROW_HEIGHT
    })
    offset += ROW_HEIGHT
  }
  return { rows, totalHeight: offset }
})

function findStartIndex(rows: VirtualRow[], targetTop: number): number {
  let lo = 0
  let hi = rows.length - 1
  let ans = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid].top + rows[mid].height > targetTop) {
      ans = mid
      hi = mid - 1
    } else {
      lo = mid + 1
    }
  }
  return ans
}

const visibleRows = computed(() => {
  const { rows } = grouped.value
  if (rows.length === 0) return []
  const top = scrollTop.value
  const bottom = top + viewportHeight.value
  const rawStart = findStartIndex(rows, top)
  const start = Math.max(0, rawStart - OVERSCAN)
  let end = rawStart
  while (end < rows.length && rows[end].top < bottom) {
    end++
  }
  end = Math.min(rows.length, end + OVERSCAN)

  return rows.slice(start, end).map((row) => {
    if (row.type === 'header') return row
    const params = (row.data.params || [])
      .map((p) => {
        const displayType = mapParamDisplayType(p.type, settingsStore.lang)
        if (displayType === false) return null
        return { name: p.name, type: displayType }
      })
      .filter((x): x is { name: string; type: string } => x !== null)
    return {
      ...row,
      displayName: formatNativeDisplayName(row.data, settingsStore.game, settingsStore.lang),
      visibleParams: params
    }
  })
})

const pinnedNamespace = computed(() => {
  const { rows } = grouped.value
  if (rows.length === 0 || scrollTop.value <= 0) return ''
  const idx = findStartIndex(rows, scrollTop.value)
  const row = rows[idx]
  if (!row) return ''
  return row.type === 'header' ? row.text : row.data.namespace
})

watch(
  () => [
    nativesStore.searchQuery,
    nativesStore.filterApiset,
    nativesStore.filterNamespace,
    nativesStore.allNatives.length
  ],
  () => {
    scrollTop.value = 0
    if (scrollContainer.value) {
      scrollContainer.value.scrollTop = 0
    }
  }
)

function handleScroll() {
  if (rafId !== null) return
  rafId = requestAnimationFrame(() => {
    rafId = null
    if (scrollContainer.value) {
      scrollTop.value = scrollContainer.value.scrollTop
    }
  })
}

onMounted(() => {
  if (scrollContainer.value) {
    viewportHeight.value = scrollContainer.value.clientHeight || 600
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        viewportHeight.value = entry.contentRect.height || 600
      }
    })
    resizeObserver.observe(scrollContainer.value)
  }
})

onBeforeUnmount(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
})
</script>

<template>
  <main class="flex flex-1 flex-col overflow-hidden bg-(--mica-drawer-bg) md:w-8/12">
    <div class="sticky top-0 z-10 p-3 border-b border-(--mica-border) bg-(--mica-drawer-bg)">
      <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div class="relative w-full sm:w-auto sm:flex-1">
          <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-(--mica-text-muted)" />
          <input
            v-model="nativesStore.searchQuery"
            type="search"
            class="zd-input !pl-9 !pr-8"
            :placeholder="t('search.placeholder')"
            autocomplete="off"
          />
          <button
            v-if="nativesStore.searchQuery"
            type="button"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--mica-text-muted) hover:text-(--mica-text) cursor-pointer"
            @click="nativesStore.searchQuery = ''"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <select v-model="nativesStore.filterApiset" class="zd-select flex-1 sm:flex-none">
          <option value="all">{{ t('filter.apiset.all') }}</option>
          <option value="client">{{ t('filter.apiset.client') }}</option>
          <option value="server">{{ t('filter.apiset.server') }}</option>
          <option value="shared">{{ t('filter.apiset.shared') }}</option>
        </select>

        <select
          v-model="nativesStore.filterNamespace"
          class="zd-select flex-1 sm:flex-none sm:w-auto max-w-[160px]"
        >
          <option value="all">{{ t('filter.namespace.all') }}</option>
          <option v-for="ns in nativesStore.namespaces" :key="ns" :value="ns">{{ ns }}</option>
        </select>

        <select
          :value="settingsStore.lang"
          class="zd-select w-20 sm:w-24"
          @change="settingsStore.setLangQuick(($event.target as HTMLSelectElement).value as NativeLang)"
        >
          <option value="raw">C++</option>
          <option value="lua">Lua</option>
          <option value="c#">C#</option>
          <option value="javascript">JS</option>
        </select>
      </div>
    </div>

    <div
      ref="scrollContainer"
      class="flex-1 overflow-y-auto overscroll-contain relative"
      @scroll.passive="handleScroll"
    >
      <div
        v-if="nativesStore.loadingList"
        class="flex flex-col items-center justify-center gap-2 py-16 text-sm text-(--mica-text-muted)"
      >
        <Loader2 class="w-7 h-7 animate-spin text-(--color-accent)" />
        <span>{{ t('list.loading') }}</span>
      </div>

      <div
        v-else-if="nativesStore.loadError"
        class="flex flex-col items-center justify-center gap-2 py-16 text-sm text-rose-500"
      >
        <span>{{ t('list.load_failed') }}: {{ nativesStore.loadError }}</span>
      </div>

      <div
        v-else-if="grouped.rows.length === 0"
        class="flex flex-col items-center justify-center py-16 text-sm text-(--mica-text-muted)"
      >
        <span>{{ t('list.no_results') }}</span>
      </div>

      <template v-else>
        <div
          v-if="pinnedNamespace"
          class="sticky top-0 z-[6] h-[30px] flex items-center px-4 text-[11px] font-bold uppercase tracking-wider border-b border-(--mica-border) bg-(--color-surface-2) text-(--color-accent) pointer-events-none"
        >
          {{ pinnedNamespace }}
        </div>

        <div
          class="relative w-full"
          :style="{
            height: `${grouped.totalHeight}px`,
            marginTop: pinnedNamespace ? '-30px' : '0px',
            contain: 'layout style'
          }"
        >
          <template v-for="row in visibleRows" :key="row.key">
            <div
              v-if="row.type === 'header'"
              class="absolute inset-x-0 top-0 flex items-center px-4 text-[11px] font-bold uppercase tracking-wider border-y border-(--mica-border) bg-(--color-surface-2) text-(--color-accent)"
              :style="{ height: `${row.height}px`, transform: `translate3d(0, ${row.top}px, 0)` }"
            >
              {{ row.text }}
            </div>

            <button
              v-else
              type="button"
              class="absolute inset-x-0 top-0 w-full text-left px-4 border-b border-(--mica-border) flex items-center gap-3 cursor-pointer group hover:bg-(--color-accent-soft)"
              :class="nativesStore.selectedHash === row.data.hash ? 'bg-(--color-accent-soft)' : ''"
              :style="{ height: `${row.height}px`, transform: `translate3d(0, ${row.top}px, 0)` }"
              @click="emit('select', row.data.hash)"
            >
              <span
                class="text-xs font-mono font-bold shrink-0 w-18 text-right truncate"
                :class="getTypeColorClass(row.data.return_type)"
              >
                {{ row.data.return_type }}
              </span>

              <div class="flex-1 min-w-0 truncate font-mono text-sm">
                <span
                  class="font-medium"
                  :class="
                    nativesStore.selectedHash === row.data.hash
                      ? 'text-(--color-accent) font-semibold'
                      : 'text-(--mica-text) group-hover:text-(--color-accent)'
                  "
                >
                  {{ row.displayName }}
                </span>
                <Code2
                  v-if="row.data.source_available"
                  class="inline-block w-3.5 h-3.5 ml-1.5 text-amber-500 align-text-bottom"
                  :title="t('detail.tabs.source')"
                />
                <FileText
                  v-if="row.data.example_available"
                  class="inline-block w-3.5 h-3.5 ml-1 text-emerald-500 align-text-bottom"
                  :title="t('detail.tabs.example')"
                />
                <span class="text-xs text-(--mica-text-muted) ml-1.5">
                  (
                  <template v-for="(p, idx) in row.visibleParams" :key="p.name + idx">
                    <span class="opacity-75">{{ p.type }}</span>
                    <span class="text-(--mica-text) ml-1">{{ p.name }}</span>
                    <span v-if="idx < row.visibleParams.length - 1">, </span>
                  </template>
                  )
                </span>
              </div>
            </button>
          </template>
        </div>
      </template>
    </div>
  </main>
</template>
