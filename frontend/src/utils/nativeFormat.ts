export type NativeLang = 'raw' | 'lua' | 'c#' | 'javascript'
export type GameNaming = 'fivem' | 'gta5'

export interface NativeParam {
  name: string
  type: string
  description?: string
  description_cn?: string
}

export interface NativeItem {
  hash: string
  jhash?: string
  name?: string
  name_sp?: string
  namespace: string
  apiset?: string
  return_type: string
  params?: NativeParam[]
  description?: string
  description_original?: string
  description_cn?: string
  source_available?: boolean
  example_available?: boolean
}

export function toPascalCase(str: string): string {
  if (!str) return ''
  if (/^0x[0-9a-f]+$/i.test(str)) return str
  return str
    .toLowerCase()
    .split('_')
    .map((word) => {
      if (!word) return ''
      if (/^\d/.test(word)) return '_' + word
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join('')
}

export function formatNativeDisplayName(native: Pick<NativeItem, 'name' | 'name_sp' | 'hash'>, game: GameNaming, lang: NativeLang): string {
  let name = native.name || native.hash
  if (game === 'gta5' && native.name_sp) {
    name = native.name_sp
  }
  if (lang !== 'raw') {
    name = toPascalCase(name)
    if (name.startsWith('0x')) {
      name = 'N_0x' + name.substring(2).toUpperCase()
    }
  } else if (name.startsWith('0x')) {
    name = '0x' + name.substring(2).toUpperCase()
  }
  return name
}

export function mapCSharpType(type: string, ignoreRef = false): string {
  if (!type) return 'object'
  const clean = type.trim().replace(/^const\s+/i, '')
  const t = clean.toLowerCase().replace(/\*/g, '')
  let m = clean.replace(/\*/g, '')
  if (t === 'void') m = 'void'
  else if (t === 'bool' || t === 'boolean') m = 'bool'
  else if (
    t === 'int' ||
    t === 'scrhandle' ||
    t === 'blip' ||
    t === 'cam' ||
    t === 'fireid' ||
    t === 'pickup' ||
    t === 'interior' ||
    t === 'itemset' ||
    t === 'decisionmaker' ||
    t === 'group' ||
    t === 'rope' ||
    t === 'tasksequence' ||
    t === 'texture' ||
    t === 'texturedict'
  ) {
    m = 'int'
  } else if (t === 'hash') m = 'uint'
  else if (t === 'float') m = 'float'
  else if (t === 'char') m = 'string'
  else if (t === 'vector3') m = 'Vector3'
  else if (t === 'entity') m = 'int /* Entity */'
  else if (t === 'ped') m = 'int /* Ped */'
  else if (t === 'vehicle') m = 'int /* Vehicle */'
  else if (t === 'player') m = 'int /* Player */'
  else if (t === 'object') m = 'int /* Object */'
  else if (t === 'any') m = 'Any'

  if (clean.includes('*') && t !== 'char' && !ignoreRef) {
    m = `ref ${m}`
  }
  return m
}

export function mapLuaType(type: string, ignoreRef = false): string | false {
  if (!type) return 'object'
  const clean = type.trim().replace(/^const\s+/i, '')
  if (clean.includes('*') && clean !== 'char*' && !ignoreRef) return false
  const t = clean.toLowerCase().replace(/\*/g, '')
  if (t === 'void') return 'void'
  if (t === 'bool' || t === 'boolean') return 'boolean'
  if (t === 'int' || t === 'float' || t === 'hash') return 'number'
  if (t === 'char') return 'string'
  if (t === 'vector3') return 'Vector3'
  if (t === 'entity') return 'Entity'
  if (t === 'ped') return 'Ped'
  if (t === 'vehicle') return 'Vehicle'
  if (t === 'player') return 'Player'
  if (t === 'object') return 'Object'
  if (t === 'any') return 'Any'
  return clean.replace(/\*/g, '')
}

export function mapJavascriptType(type: string, ignoreRef = false): string | false {
  if (!type) return 'object'
  const clean = type.trim().replace(/^const\s+/i, '')
  if (clean.includes('*') && clean !== 'char*' && !ignoreRef) return false
  const t = clean.toLowerCase().replace(/\*/g, '')
  if (t === 'void') return 'void'
  if (t === 'bool' || t === 'boolean') return 'boolean'
  if (t === 'int') return 'int'
  if (t === 'float') return 'float'
  if (t === 'char') return 'string'
  if (t === 'vector3') return '[float, float, float]'
  if (t === 'entity') return 'Entity'
  if (t === 'ped') return 'Ped'
  if (t === 'vehicle') return 'Vehicle'
  if (t === 'player') return 'Player'
  if (t === 'object') return 'Object'
  if (t === 'any') return 'Any'
  return clean.replace(/\*/g, '')
}

export function mapParamDisplayType(type: string, lang: NativeLang, ignoreRef = false): string | false {
  if (lang === 'javascript') return mapJavascriptType(type, ignoreRef)
  if (lang === 'c#') return mapCSharpType(type, ignoreRef)
  if (lang === 'lua') return mapLuaType(type, ignoreRef)
  return type
}

export function buildNativeDefinition(native: NativeItem, game: GameNaming, lang: NativeLang): string {
  const displayName = formatNativeDisplayName(native, game, lang)
  const params = native.params || []

  if (lang === 'raw') {
    const paramsStr = params.map((p) => `${p.type} ${p.name}`).join(', ')
    const pascal = displayName.startsWith('N_') ? native.hash : toPascalCase(displayName)
    return `// ${pascal}\n${native.return_type} ${native.name || native.hash} (${paramsStr})`
  }

  if (lang === 'lua') {
    const inputParams: string[] = []
    const outParams: NativeParam[] = []
    for (const p of params) {
      if (p.type === 'char*' || !p.type.includes('*')) {
        const mapped = mapLuaType(p.type, true)
        inputParams.push(`${p.name} --[[ ${String(mapped).replace('*', '')} ]]`)
      } else {
        outParams.push(p)
      }
    }

    const retType = mapLuaType(native.return_type, true)
    if (retType === 'void' && outParams.length === 0) {
      const body = inputParams.length > 0 ? `\n\t\t${inputParams.join(', \n\t\t')}\n` : ''
      return `-- ${native.name || native.hash}\n${displayName}(${body})`
    }

    const returnParts: string[] = []
    if (retType !== 'void') {
      returnParts.push(`retval --[[ ${retType} ]]`)
    }
    for (const p of outParams) {
      const mapped = mapLuaType(p.type, true)
      returnParts.push(`${p.name} --[[ ${String(mapped).replace('*', '')} ]]`)
    }
    const body = inputParams.length > 0 ? `\n\t\t${inputParams.join(', \n\t\t')}\n\t` : ''
    return `-- ${native.name || native.hash}\nlocal ${returnParts.join(', \n\t')} =\n\t${displayName}(${body})`
  }

  if (lang === 'javascript') {
    const retType = mapJavascriptType(native.return_type, true)
    const inputParams: string[] = []
    const outParams: NativeParam[] = []
    for (const p of params) {
      if (p.type === 'char*' || !p.type.includes('*')) {
        const mapped = mapJavascriptType(p.type, true)
        inputParams.push(`${p.name}: ${String(mapped).replace('*', '')}`)
      } else {
        outParams.push(p)
      }
    }

    if (retType === 'void' && outParams.length === 0) {
      const body = inputParams.length > 0 ? `\n\t\t${inputParams.join(', \n\t\t')}\n` : ''
      return `// ${native.name || native.hash}\n${displayName}(${body})`
    }

    const returnNames: string[] = []
    const returnTypes: string[] = []
    if (retType !== 'void') {
      returnNames.push('retval')
      returnTypes.push(String(retType))
    }
    for (const p of outParams) {
      returnNames.push(p.name)
      returnTypes.push(String(mapJavascriptType(p.type, true)).replace('*', ''))
    }
    const isTuple = outParams.length > 0
    const namesExpr = isTuple ? `[${returnNames.join(', ')}]` : returnNames[0]
    const typesExpr = isTuple ? `[${returnTypes.join(', ')}]` : returnTypes[0]
    const body = inputParams.length > 0 ? `\n\t\t${inputParams.join(', \n\t\t')}\n\t` : ''
    return `// ${native.name || native.hash}\nconst ${namesExpr}: ${typesExpr} = \n\t${displayName}(${body});`
  }

  // c#
  const retType = mapCSharpType(native.return_type, true)
  const paramsStr = params.map((p) => `\t${mapCSharpType(p.type)} ${p.name}`).join(', \n')
  const body = params.length > 0 ? `\n${paramsStr}\n` : ''
  return `// ${native.name || native.hash}\n${retType} ${displayName}(${body})`
}

export function getApisetLabel(apiset?: string): string {
  const s = (apiset || 'client').toLowerCase()
  if (s === 'server') return 'Server'
  if (s === 'shared') return 'Shared'
  return 'Client'
}

export function getApisetBadgeClass(apiset?: string): string {
  const s = (apiset || 'client').toLowerCase()
  if (s === 'server') return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
  if (s === 'shared') return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
  return 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25'
}

export function formatCppSource(sourceCode: string): string {
  if (!sourceCode) return ''
  const lines = sourceCode.split('\n').map((line) => line.trim())
  const out: string[] = []
  let indent = 0
  for (const line of lines) {
    if (!line) {
      out.push('')
      continue
    }
    const startsWithClose = line.startsWith('}')
    if (startsWithClose && indent > 0) indent--
    out.push('    '.repeat(indent) + line.replaceAll(' - > ', '->'))
    const opens = (line.match(/\{/g) || []).length
    const closes = (line.match(/\}/g) || []).length
    indent = Math.max(0, indent + opens - closes + (startsWithClose ? 1 : 0))
  }
  return out.join('\n')
}

export function getTypeColorClass(type: string): string {
  if (!type) return 'text-slate-400'
  const t = type.replace('*', '').toLowerCase()
  if (t === 'void') return 'text-slate-400 dark:text-slate-500'
  if (t === 'bool' || t === 'boolean') return 'text-purple-600 dark:text-purple-400'
  if (t === 'int' || t === 'float' || t === 'number' || t === 'hash') return 'text-sky-600 dark:text-sky-400'
  if (t === 'char' || t === 'string') return 'text-emerald-600 dark:text-emerald-400'
  if (t === 'vector3') return 'text-amber-600 dark:text-amber-400'
  return 'text-teal-600 dark:text-teal-400'
}
