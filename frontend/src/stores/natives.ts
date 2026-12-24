import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiFetch } from '@/api/client'
import { formatCppSource, type NativeItem, type NativeParam } from '@/utils/nativeFormat'

export const useNativesStore = defineStore('natives', () => {
  const allNatives = ref<NativeItem[]>([])
  const loadingList = ref(true)
  const loadError = ref<string | null>(null)

  const searchQuery = ref('')
  const filterApiset = ref('all')
  const filterNamespace = ref('all')

  const selectedHash = ref<string | null>(null)
  const selectedDetail = ref<NativeItem | null>(null)
  const loadingDetail = ref(false)
  const sourceAvailable = ref(false)

  const sourceCode = ref<string | null>(null)
  const sourceLang = ref<string>('cpp')
  const loadingSource = ref(false)

  const examples = ref<Record<string, string>>({})
  const loadingExamples = ref(false)
  const activeExampleLang = ref<string>('')

  const namespaces = computed(() => {
    const set = new Set<string>()
    for (const n of allNatives.value) {
      if (n.namespace) set.add(n.namespace)
    }
    return Array.from(set).sort()
  })

  const filteredNatives = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    const qFlat = q.replace(/_/g, '')
    const apiset = filterApiset.value
    const ns = filterNamespace.value

    return allNatives.value.filter((n) => {
      if (apiset !== 'all') {
        const na = (n.apiset || 'client').toLowerCase()
        if (na !== apiset) return false
      }
      if (ns !== 'all' && n.namespace !== ns) return false
      if (!q) return true

      return (
        (n.name && (n.name.toLowerCase().includes(q) || n.name.toLowerCase().replace(/_/g, '').includes(qFlat))) ||
        (n.name_sp &&
          (n.name_sp.toLowerCase().includes(q) || n.name_sp.toLowerCase().replace(/_/g, '').includes(qFlat))) ||
        n.hash.toLowerCase().includes(q) ||
        (n.jhash && n.jhash.toLowerCase().includes(q)) ||
        (n.description_cn && n.description_cn.toLowerCase().includes(q)) ||
        (n.description_original && n.description_original.toLowerCase().includes(q)) ||
        (n.description && n.description.toLowerCase().includes(q))
      )
    })
  })

  async function fetchNatives() {
    loadingList.value = true
    loadError.value = null
    try {
      const res = await apiFetch<{ data?: NativeItem[] } | NativeItem[]>('/api/natives')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const list = Array.isArray(res.data) ? res.data : res.data.data || []
      allNatives.value = list
    } catch (e) {
      loadError.value = e instanceof Error ? e.message : String(e)
    } finally {
      loadingList.value = false
    }
  }

  async function selectNative(hash: string) {
    selectedHash.value = hash
    const basic = allNatives.value.find((n) => n.hash === hash) || null
    selectedDetail.value = basic ? { ...basic } : null
    sourceCode.value = null
    sourceLang.value = 'cpp'
    examples.value = {}
    activeExampleLang.value = ''
    sourceAvailable.value = Boolean(basic?.source_available)

    loadingDetail.value = true
    try {
      const res = await apiFetch<{ data?: NativeItem; source_available?: boolean }>(`/api/native/${hash}`)
      if (res.ok && res.data.data) {
        selectedDetail.value = res.data.data
        sourceAvailable.value = Boolean(res.data.source_available ?? res.data.data.source_available)
        if (basic) {
          basic.description_cn = res.data.data.description_cn
          basic.params = res.data.data.params
          basic.name_sp = res.data.data.name_sp
        }
      }
    } finally {
      loadingDetail.value = false
    }
  }

  function clearSelection() {
    selectedHash.value = null
    selectedDetail.value = null
    sourceCode.value = null
    sourceLang.value = 'cpp'
    examples.value = {}
  }

  async function fetchSource(hash: string) {
    loadingSource.value = true
    try {
      const res = await apiFetch<{ content?: string; code?: string; source?: string; lang?: string }>(
        `/api/native/${hash}/source`
      )
      if (res.ok) {
        const lang = (res.data.lang || 'cpp').toLowerCase()
        sourceLang.value = lang
        const raw = res.data.content || res.data.code || res.data.source || ''
        sourceCode.value = lang === 'cpp' ? formatCppSource(raw) : raw
      } else {
        sourceCode.value = ''
      }
    } catch {
      sourceCode.value = null
    } finally {
      loadingSource.value = false
    }
  }

  async function fetchExamples(hash: string, preferredLang?: string) {
    loadingExamples.value = true
    try {
      type ExampleItem = { language: string; code: string }
      const res = await apiFetch<ExampleItem[] | { data?: ExampleItem[] | Record<string, string> }>(
        `/api/native/${hash}/example`
      )
      const map: Record<string, string> = {}
      if (res.ok && res.data) {
        const payload = Array.isArray(res.data) ? res.data : res.data.data
        if (Array.isArray(payload)) {
          for (const item of payload) {
            if (item.language) map[item.language.toLowerCase()] = item.code
          }
        } else if (payload && typeof payload === 'object') {
          for (const [k, v] of Object.entries(payload)) {
            map[k.toLowerCase()] = v
          }
        }
      }
      examples.value = map
      const keys = Object.keys(map)
      if (keys.length > 0) {
        const pref = preferredLang?.toLowerCase()
        activeExampleLang.value = pref && map[pref] ? pref : keys[0]
      } else {
        activeExampleLang.value = ''
      }
    } finally {
      loadingExamples.value = false
    }
  }

  async function saveTranslation(hash: string, descriptionCn: string, token: string) {
    const res = await apiFetch<{ error?: string }>(`/api/native/${hash}/translate`, {
      method: 'POST',
      token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description_cn: descriptionCn })
    })
    if (!res.ok) throw new Error(res.data.error || 'Unknown error')
    const item = allNatives.value.find((x) => x.hash === hash)
    if (item) item.description_cn = descriptionCn
    if (selectedDetail.value && selectedDetail.value.hash === hash) {
      selectedDetail.value.description_cn = descriptionCn
    }
  }

  async function saveParams(hash: string, params: Array<Pick<NativeParam, 'name' | 'description_cn'>>, token: string) {
    const res = await apiFetch<{ error?: string }>(`/api/native/${hash}/params`, {
      method: 'POST',
      token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params })
    })
    if (!res.ok) throw new Error(res.data.error || 'Unknown error')
    const updateList = (target?: NativeParam[]) => {
      if (!target) return
      for (const p of target) {
        const hit = params.find((np) => np.name === p.name)
        if (hit) p.description_cn = hit.description_cn
      }
    }
    updateList(allNatives.value.find((x) => x.hash === hash)?.params)
    if (selectedDetail.value?.hash === hash) {
      updateList(selectedDetail.value.params)
    }
  }

  async function saveExample(hash: string, language: string, code: string, token: string) {
    const res = await apiFetch<{ error?: string }>(`/api/native/${hash}/example`, {
      method: 'POST',
      token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, code })
    })
    if (!res.ok) throw new Error(res.data.error || 'Unknown error')
    await fetchExamples(hash, language)
    const item = allNatives.value.find((x) => x.hash === hash)
    if (item) item.example_available = Object.keys(examples.value).length > 0
  }

  return {
    allNatives,
    loadingList,
    loadError,
    searchQuery,
    filterApiset,
    filterNamespace,
    selectedHash,
    selectedDetail,
    loadingDetail,
    sourceAvailable,
    sourceCode,
    sourceLang,
    loadingSource,
    examples,
    loadingExamples,
    activeExampleLang,
    namespaces,
    filteredNatives,
    fetchNatives,
    selectNative,
    clearSelection,
    fetchSource,
    fetchExamples,
    saveTranslation,
    saveParams,
    saveExample
  }
})
