<script setup lang="ts">
import { ref, watch } from 'vue'
import { Monitor, Moon, Sun, X } from 'lucide-vue-next'
import { ACCENT_PRESETS, useThemeStore, type ThemeMode } from '@/stores/theme'
import { HIGHLIGHT_THEMES, useSettingsStore, type HighlightTheme } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { useI18n, type LocaleCode } from '@/composables/useI18n'
import type { GameNaming, NativeLang } from '@/utils/nativeFormat'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const themeStore = useThemeStore()
const settingsStore = useSettingsStore()
const toast = useToastStore()
const { t } = useI18n()

const formGame = ref<GameNaming>('fivem')
const formLang = ref<NativeLang>('lua')
const formHighlight = ref<HighlightTheme>('auto')
const formLocale = ref<LocaleCode>('zh-CN')
const formThemeMode = ref<ThemeMode>('system')
const formAccent = ref<string>(themeStore.accent)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      formGame.value = settingsStore.game
      formLang.value = settingsStore.lang
      formHighlight.value = settingsStore.highlight
      formLocale.value = settingsStore.locale
      formThemeMode.value = themeStore.mode
      formAccent.value = themeStore.accent
    }
  }
)

async function handleSave() {
  themeStore.setMode(formThemeMode.value)
  themeStore.setAccent(formAccent.value)
  await settingsStore.saveSettings({
    game: formGame.value,
    lang: formLang.value,
    highlight: formHighlight.value,
    locale: formLocale.value
  })
  toast.success(t('msg.setting_saved'))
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
      <div class="mica-drawer w-full max-w-2xl rounded-2xl p-6 max-h-[92vh] overflow-y-auto space-y-5">
        <div class="flex items-center justify-between border-b border-(--mica-border) pb-3">
          <h3 class="text-lg font-bold text-(--mica-text)">{{ t('settings.title') }}</h3>
          <button
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <!-- Left column -->
          <div class="space-y-4">
            <div>
              <label class="block mb-2 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                {{ t('settings.naming_style') }}
              </label>
              <div class="space-y-2">
                <label
                  class="flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer"
                  :class="
                    formGame === 'fivem'
                      ? 'border-(--color-accent) bg-(--color-accent-soft)'
                      : 'border-(--mica-border) bg-(--color-surface-2)/60 hover:border-(--color-line-strong)'
                  "
                >
                  <input v-model="formGame" type="radio" value="fivem" class="mt-0.5 accent-(--mica-accent)" />
                  <div>
                    <div class="text-sm font-bold text-(--mica-text)">FiveM</div>
                    <div class="text-xs text-(--mica-text-muted)">{{ t('settings.naming.fivem') }}</div>
                  </div>
                </label>

                <label
                  class="flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer"
                  :class="
                    formGame === 'gta5'
                      ? 'border-(--color-accent) bg-(--color-accent-soft)'
                      : 'border-(--mica-border) bg-(--color-surface-2)/60 hover:border-(--color-line-strong)'
                  "
                >
                  <input v-model="formGame" type="radio" value="gta5" class="mt-0.5 accent-(--mica-accent)" />
                  <div>
                    <div class="text-sm font-bold text-(--mica-text)">GTA5</div>
                    <div class="text-xs text-(--mica-text-muted)">{{ t('settings.naming.gta5') }}</div>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label class="block mb-1.5 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                {{ t('settings.lang_pref') }}
              </label>
              <select v-model="formLang" class="zd-select w-full">
                <option value="raw">Native C++</option>
                <option value="lua">Lua</option>
                <option value="c#">C# (FiveM)</option>
                <option value="javascript">JavaScript / TypeScript</option>
              </select>
            </div>
          </div>

          <!-- Right column -->
          <div class="space-y-4">
            <div>
              <label class="block mb-2 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                外观模式
              </label>
              <div class="grid grid-cols-3 gap-1.5 rounded-xl border border-(--mica-border) bg-(--color-surface-2) p-1">
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                  :class="formThemeMode === 'system' ? 'bg-(--mica-accent) text-white' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
                  @click="formThemeMode = 'system'"
                >
                  <Monitor class="w-3.5 h-3.5" />
                  <span>跟随系统</span>
                </button>
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                  :class="formThemeMode === 'light' ? 'bg-(--mica-accent) text-white' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
                  @click="formThemeMode = 'light'"
                >
                  <Sun class="w-3.5 h-3.5" />
                  <span>日间</span>
                </button>
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                  :class="formThemeMode === 'dark' ? 'bg-(--mica-accent) text-white' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
                  @click="formThemeMode = 'dark'"
                >
                  <Moon class="w-3.5 h-3.5" />
                  <span>夜间</span>
                </button>
              </div>
            </div>

            <div>
              <label class="block mb-2 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                {{ t('settings.theme') }}
              </label>
              <div class="flex flex-wrap items-center gap-2">
                <button
                  v-for="preset in ACCENT_PRESETS"
                  :key="preset.key"
                  type="button"
                  class="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer"
                  :style="{ backgroundColor: preset.hex }"
                  :class="formAccent === preset.hex ? 'border-(--mica-text) scale-110' : 'border-transparent'"
                  :title="preset.name"
                  @click="formAccent = preset.hex"
                />
              </div>
            </div>

            <div>
              <label class="block mb-1.5 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                {{ t('settings.highlight') }}
              </label>
              <select v-model="formHighlight" class="zd-select w-full">
                <option v-for="item in HIGHLIGHT_THEMES" :key="item.value" :value="item.value">
                  {{ item.label }}
                </option>
              </select>
            </div>

            <div>
              <label class="block mb-1.5 text-xs font-bold uppercase tracking-wider text-(--mica-text-muted)">
                {{ t('settings.locale') }}
              </label>
              <select v-model="formLocale" class="zd-select w-full">
                <option value="zh-CN">简体中文</option>
                <option value="zh-TW">繁體中文</option>
                <option value="en-US">English</option>
              </select>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2 border-t border-(--mica-border)">
          <button type="button" class="zd-btn-secondary" @click="emit('close')">
            {{ t('settings.btn.close') }}
          </button>
          <button type="button" class="zd-btn-primary" @click="handleSave">
            {{ t('settings.btn.save') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
