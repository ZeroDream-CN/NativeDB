import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { GameNaming, NativeLang } from '@/utils/nativeFormat'
import { loadLocale, type LocaleCode } from '@/composables/useI18n'

export type HighlightTheme =
  | 'auto'
  | 'tomorrow'
  | 'okaidia'
  | 'pojoaque'
  | 'atom-dark'
  | 'vsc-dark-plus'
  | 'darcula'
  | 'dracula'
  | 'a11y-dark'
  | 'coldark-dark'
  | 'gruvbox-dark'

export const HIGHLIGHT_THEMES: Array<{ value: HighlightTheme; label: string }> = [
  { value: 'auto', label: '跟随主题 (Auto)' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'okaidia', label: 'Okaidia' },
  { value: 'pojoaque', label: 'Pojoaque' },
  { value: 'atom-dark', label: 'Atom Dark' },
  { value: 'vsc-dark-plus', label: 'VS Code Dark+' },
  { value: 'darcula', label: 'Darcula' },
  { value: 'dracula', label: 'Dracula' },
  { value: 'a11y-dark', label: 'a11y Dark' },
  { value: 'coldark-dark', label: 'Coldark Dark' },
  { value: 'gruvbox-dark', label: 'Gruvbox Dark' }
]

export function applyHighlightStylesheet(highlight: HighlightTheme) {
  const link = document.getElementById('highlight-theme') as HTMLLinkElement | null
  document.documentElement.dataset.highlight = highlight === 'auto' ? 'auto' : 'external'
  if (!link) return
  if (highlight === 'auto') {
    link.removeAttribute('href')
    return
  }
  if (highlight === 'tomorrow' || highlight === 'okaidia') {
    link.href = `https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-${highlight}.min.css`
  } else {
    link.href = `https://cdnjs.cloudflare.com/ajax/libs/prism-themes/1.9.0/prism-${highlight}.min.css`
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const game = ref<GameNaming>((localStorage.getItem('nativedb_game') as GameNaming) || 'fivem')
  const lang = ref<NativeLang>((localStorage.getItem('nativedb_lang') as NativeLang) || 'lua')
  const highlight = ref<HighlightTheme>((localStorage.getItem('nativedb_highlight') as HighlightTheme) || 'auto')
  const locale = ref<LocaleCode>((localStorage.getItem('nativedb_locale') as LocaleCode) || 'zh-CN')

  watch(highlight, (val) => applyHighlightStylesheet(val), { immediate: true })

  function setLangQuick(next: NativeLang) {
    lang.value = next
    localStorage.setItem('nativedb_lang', next)
  }

  async function saveSettings(next: {
    game: GameNaming
    lang: NativeLang
    highlight: HighlightTheme
    locale: LocaleCode
  }) {
    game.value = next.game
    lang.value = next.lang
    highlight.value = next.highlight
    localStorage.setItem('nativedb_game', next.game)
    localStorage.setItem('nativedb_lang', next.lang)
    localStorage.setItem('nativedb_highlight', next.highlight)
    if (next.locale !== locale.value) {
      locale.value = next.locale
      await loadLocale(next.locale)
    }
  }

  return {
    game,
    lang,
    highlight,
    locale,
    setLangQuick,
    saveSettings
  }
})
