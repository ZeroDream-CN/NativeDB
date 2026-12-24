import { ref } from 'vue'

export type LocaleCode = 'zh-CN' | 'zh-TW' | 'en-US'

const messages = ref<Record<string, string>>({})
const currentLocale = ref<LocaleCode>((localStorage.getItem('nativedb_locale') as LocaleCode) || 'zh-CN')
const loaded = ref(false)

export async function loadLocale(locale: LocaleCode): Promise<void> {
  currentLocale.value = locale
  localStorage.setItem('nativedb_locale', locale)
  try {
    const res = await fetch(`/locale/${locale}.json`)
    if (res.ok) {
      messages.value = await res.json()
      loaded.value = true
      return
    }
  } catch {
    // fallback below
  }
  if (locale !== 'zh-CN') {
    try {
      const res = await fetch('/locale/zh-CN.json')
      if (res.ok) {
        messages.value = await res.json()
      }
    } catch {
      // ignore
    }
  }
  loaded.value = true
}

export function useI18n() {
  function t(key: string, params: Record<string, string | number> = {}): string {
    let text = messages.value[key] || key
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(`{${k}}`, String(v))
    }
    return text
  }

  return {
    locale: currentLocale,
    loaded,
    t,
    loadLocale
  }
}
