import Prism from './prismInit'
import 'prismjs/components/prism-clike'
import 'prismjs/components/prism-c'
import 'prismjs/components/prism-cpp'
import 'prismjs/components/prism-lua'
import 'prismjs/components/prism-csharp'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-typescript'

export function normalizePrismLang(language?: string): string {
  const l = (language || 'clike').toLowerCase()
  if (l === 'c#' || l === 'cs' || l === 'csharp') return 'csharp'
  if (l === 'raw' || l === 'c++' || l === 'cpp') return 'cpp'
  if (l === 'js' || l === 'javascript' || l === 'ts' || l === 'typescript') return 'typescript'
  if (l === 'lua') return 'lua'
  if (l === 'c') return 'c'
  return 'clike'
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function highlightCode(code: string, language?: string): string {
  const lang = normalizePrismLang(language)
  const grammar = Prism.languages[lang] || Prism.languages.clike
  if (!grammar) return escapeHtml(code)
  return Prism.highlight(code, grammar, lang)
}

export default Prism
