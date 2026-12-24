import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { highlightCode, normalizePrismLang } from './prism'

const renderer = new marked.Renderer()

renderer.link = function ({ href, title, tokens }) {
  const text = this.parser.parseInline(tokens)
  const safeHref = href || ''
  const isExternal = safeHref && !safeHref.startsWith('#') && !safeHref.startsWith('/')
  const titleAttr = title ? ` title="${title.replace(/"/g, '&quot;')}"` : ''
  const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''
  return `<a href="${safeHref.replace(/"/g, '&quot;')}"${titleAttr}${targetAttr}>${text}</a>`
}

renderer.code = function ({ text, lang }) {
  const prismLang = normalizePrismLang(lang)
  const highlighted = highlightCode(text, prismLang)
  return `<pre class="language-${prismLang}"><code class="language-${prismLang}">${highlighted}</code></pre>`
}

marked.setOptions({
  breaks: true,
  gfm: true,
  renderer
})

export function renderMarkdown(source: string): string {
  if (!source) return ''
  const raw = marked.parse(source) as string
  return DOMPurify.sanitize(raw, { ADD_ATTR: ['target', 'rel'] })
}

export function renderInlineMarkdown(source: string): string {
  if (!source) return ''
  const raw = (marked.parse(source) as string).replace(/^<p>|<\/p>\s*$/g, '')
  return DOMPurify.sanitize(raw, { ADD_ATTR: ['target', 'rel'] })
}
