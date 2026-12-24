import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export type ThemeMode = 'light' | 'dark' | 'system'

export interface AccentPreset {
  key: string
  name: string
  hex: string
}

export const DEFAULT_ACCENT = '#0284c7'

export const ACCENT_PRESETS: AccentPreset[] = [
  { key: 'blue', name: '天空蓝', hex: '#0284c7' },
  { key: 'indigo', name: '深海蓝', hex: '#2563eb' },
  { key: 'teal', name: '极光青', hex: '#0d9488' },
  { key: 'green', name: '翡翠绿', hex: '#059669' },
  { key: 'purple', name: '梦幻紫', hex: '#9333ea' },
  { key: 'red', name: '赤焰红', hex: '#dc2626' },
  { key: 'orange', name: '琥珀橙', hex: '#d97706' },
  { key: 'zinc', name: '石墨灰', hex: '#475569' }
]

const LEGACY_ACCENT_MAP: Record<string, string> = {
  red: '#dc2626',
  orange: '#d97706',
  yellow: '#ca8a04',
  green: '#059669',
  blue: '#0284c7',
  purple: '#9333ea',
  zinc: '#475569'
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/

function parseHex(hex: string): [number, number, number] {
  const clean = HEX_RE.test(hex) ? hex : DEFAULT_ACCENT
  const n = parseInt(clean.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')
}

function mixChannels(
  base: [number, number, number],
  target: [number, number, number],
  ratio: number
): [number, number, number] {
  return [
    Math.round(base[0] + (target[0] - base[0]) * ratio),
    Math.round(base[1] + (target[1] - base[1]) * ratio),
    Math.round(base[2] + (target[2] - base[2]) * ratio)
  ]
}

function mixRgb(base: [number, number, number], target: [number, number, number], ratio: number): string {
  const [r, g, b] = mixChannels(base, target, ratio)
  return toHex(r, g, b)
}

function mixRgba(
  base: [number, number, number],
  target: [number, number, number],
  ratio: number,
  alpha: number
): string {
  const [r, g, b] = mixChannels(base, target, ratio)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const useThemeStore = defineStore('theme', () => {
  const savedMode = localStorage.getItem('nativedb_theme_mode') as ThemeMode | null
  const mode = ref<ThemeMode>(savedMode === 'light' || savedMode === 'dark' || savedMode === 'system' ? savedMode : 'system')

  const savedAccent = localStorage.getItem('nativedb_accent') || ''
  const initialAccent = HEX_RE.test(savedAccent)
    ? savedAccent.toLowerCase()
    : LEGACY_ACCENT_MAP[savedAccent] || DEFAULT_ACCENT
  const accent = ref<string>(initialAccent)
  const isDark = ref(false)

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  function applyAccent(hex: string, dark: boolean) {
    const normalized = HEX_RE.test(hex) ? hex.toLowerCase() : DEFAULT_ACCENT
    const rgb = parseHex(normalized)
    const white: [number, number, number] = [255, 255, 255]
    const black: [number, number, number] = [9, 13, 22]

    const s400 = mixRgb(rgb, white, 0.30)
    const s500 = mixRgb(rgb, white, 0.12)
    const s600 = normalized
    const s700 = mixRgb(rgb, black, 0.18)

    const root = document.documentElement.style
    root.setProperty('--color-accent', dark ? s400 : s600)
    root.setProperty('--color-accent-hover', dark ? s500 : s700)
    root.setProperty('--color-accent-soft', `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${dark ? 0.18 : 0.09})`)
    root.setProperty('--mica-accent', dark ? s500 : s600)
    root.setProperty('--mica-accent-rgb', `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`)

    if (dark) {
      const bgHex = mixRgb([18, 20, 26], rgb, 0.045)
      const drawerHex = mixRgb([27, 30, 38], rgb, 0.055)
      const surface2Hex = mixRgb([37, 41, 52], rgb, 0.065)
      root.setProperty('--mica-bg', bgHex)
      root.setProperty('--mica-surface', mixRgba([28, 31, 38], rgb, 0.055, 0.86))
      root.setProperty('--mica-surface-elevated', mixRgba([34, 38, 46], rgb, 0.065, 0.94))
      root.setProperty('--mica-header-bg', mixRgba([38, 42, 51], rgb, 0.075, 0.9))
      root.setProperty('--mica-drawer-bg', drawerHex)
      root.setProperty('--mica-modal-bg', drawerHex)
      root.setProperty('--mica-modal-card-bg', mixRgb([34, 38, 46], rgb, 0.06))
      root.setProperty('--mica-code-bg', mixRgb([15, 17, 23], rgb, 0.04))
      root.setProperty('--color-paper', bgHex)
      root.setProperty('--color-surface', drawerHex)
      root.setProperty('--color-surface-2', surface2Hex)
    } else {
      const bgHex = mixRgb([246, 248, 251], rgb, 0.015)
      const drawerHex = '#ffffff'
      const surface2Hex = mixRgb([241, 245, 249], rgb, 0.015)
      root.setProperty('--mica-bg', bgHex)
      root.setProperty('--mica-surface', 'rgba(255, 255, 255, 0.92)')
      root.setProperty('--mica-surface-elevated', '#ffffff')
      root.setProperty('--mica-header-bg', 'rgba(255, 255, 255, 0.88)')
      root.setProperty('--mica-drawer-bg', drawerHex)
      root.setProperty('--mica-modal-bg', drawerHex)
      root.setProperty('--mica-modal-card-bg', '#f8fafc')
      root.setProperty('--mica-code-bg', '#f8fafc')
      root.setProperty('--color-paper', bgHex)
      root.setProperty('--color-surface', drawerHex)
      root.setProperty('--color-surface-2', surface2Hex)
    }
  }

  function applyTheme() {
    const dark = mode.value === 'dark' || (mode.value === 'system' && mediaQuery.matches)
    isDark.value = dark
    document.documentElement.classList.toggle('dark', dark)
    applyAccent(accent.value, dark)
  }

  function setMode(next: ThemeMode) {
    mode.value = next
    localStorage.setItem('nativedb_theme_mode', next)
  }

  function toggleLightDark() {
    setMode(isDark.value ? 'light' : 'dark')
  }

  function setAccent(hexOrKey: string) {
    const resolved = HEX_RE.test(hexOrKey) ? hexOrKey.toLowerCase() : LEGACY_ACCENT_MAP[hexOrKey] || DEFAULT_ACCENT
    accent.value = resolved
    localStorage.setItem('nativedb_accent', resolved)
  }

  mediaQuery.addEventListener('change', () => {
    if (mode.value === 'system') applyTheme()
  })

  watch([mode, accent], () => applyTheme(), { immediate: true })

  return {
    mode,
    accent,
    isDark,
    setMode,
    toggleLightDark,
    setAccent
  }
})
