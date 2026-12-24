<script setup lang="ts">
import { nextTick, ref, type Component } from 'vue'
import {
  Bold,
  Code2,
  Columns2,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Pencil,
  Quote
} from 'lucide-vue-next'
import { renderMarkdown } from '@/utils/markdown'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    minHeight?: string
  }>(),
  {
    placeholder: '支持 Markdown 语法…',
    minHeight: '300px'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: string): void
}>()

type EditorMode = 'write' | 'split' | 'preview'
type ToolbarKey = 'heading' | 'bold' | 'italic' | 'quote' | 'code' | 'link' | 'ul' | 'ol' | 'task'

const mode = ref<EditorMode>('split')
const textareaRef = ref<HTMLTextAreaElement | null>(null)

const toolbarGroups: Array<Array<{ key: ToolbarKey; tip: string; icon: Component }>> = [
  [
    { key: 'heading', tip: '标题', icon: Heading2 },
    { key: 'bold', tip: '粗体 (Ctrl+B)', icon: Bold },
    { key: 'italic', tip: '斜体 (Ctrl+I)', icon: Italic },
    { key: 'quote', tip: '引用', icon: Quote },
    { key: 'code', tip: '代码', icon: Code2 },
    { key: 'link', tip: '链接 (Ctrl+K)', icon: Link2 }
  ],
  [
    { key: 'ul', tip: '无序列表', icon: List },
    { key: 'ol', tip: '有序列表', icon: ListOrdered },
    { key: 'task', tip: '任务列表', icon: ListChecks }
  ]
]

function replaceRange(start: number, end: number, text: string, selStart: number, selEnd: number) {
  const el = textareaRef.value
  if (!el) return
  const next = el.value.slice(0, start) + text + el.value.slice(end)
  emit('update:modelValue', next)
  void nextTick(() => {
    const target = textareaRef.value
    if (!target) return
    target.focus()
    target.setSelectionRange(start + selStart, start + selEnd)
  })
}

function wrapSelection(prefix: string, suffix: string, fallback: string) {
  const el = textareaRef.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = el.value.slice(start, end)
  const content = selected || fallback
  replaceRange(start, end, `${prefix}${content}${suffix}`, prefix.length, prefix.length + content.length)
}

function prefixLine(prefix: string, fallback: string) {
  const el = textareaRef.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const lineStart = el.value.lastIndexOf('\n', start - 1) + 1
  const selected = el.value.slice(start, end) || fallback
  if (start === end) {
    replaceRange(lineStart, lineStart, prefix, prefix.length, prefix.length)
  } else {
    const lines = selected
      .split('\n')
      .map((l) => `${prefix}${l}`)
      .join('\n')
    replaceRange(start, end, lines, 0, lines.length)
  }
}

async function applyTool(key: ToolbarKey) {
  if (mode.value === 'preview') {
    mode.value = 'write'
    await nextTick()
  }
  switch (key) {
    case 'heading':
      prefixLine('## ', '标题')
      break
    case 'bold':
      wrapSelection('**', '**', '粗体文本')
      break
    case 'italic':
      wrapSelection('*', '*', '斜体文本')
      break
    case 'quote':
      prefixLine('> ', '引用内容')
      break
    case 'code': {
      const el = textareaRef.value
      const hasNewline = el && el.value.slice(el.selectionStart, el.selectionEnd).includes('\n')
      if (hasNewline) {
        wrapSelection('```\n', '\n```', 'code')
      } else {
        wrapSelection('`', '`', 'code')
      }
      break
    }
    case 'link':
      wrapSelection('[', '](https://)', '链接文字')
      break
    case 'ul':
      prefixLine('- ', '列表项')
      break
    case 'ol':
      prefixLine('1. ', '列表项')
      break
    case 'task':
      prefixLine('- [ ] ', '待办事项')
      break
  }
}

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
    const k = e.key.toLowerCase()
    if (k === 'b') {
      e.preventDefault()
      void applyTool('bold')
    } else if (k === 'i') {
      e.preventDefault()
      void applyTool('italic')
    } else if (k === 'k') {
      e.preventDefault()
      void applyTool('link')
    }
  }
}
</script>

<template>
  <div class="rounded-xl border border-(--mica-border) bg-(--color-surface-2)/60 overflow-hidden flex flex-col">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-(--mica-border) bg-(--mica-header-bg)">
      <div class="flex flex-wrap items-center gap-1">
        <template v-for="(group, gIdx) in toolbarGroups" :key="gIdx">
          <div v-if="gIdx > 0" class="w-px h-4 bg-(--mica-border) mx-1" />
          <button
            v-for="btn in group"
            :key="btn.key"
            type="button"
            class="p-1.5 rounded-lg text-(--mica-text-muted) hover:text-(--mica-text) hover:bg-(--color-surface-2) transition cursor-pointer"
            :title="btn.tip"
            @click="applyTool(btn.key)"
          >
            <component :is="btn.icon" class="w-4 h-4" />
          </button>
        </template>
      </div>

      <div class="inline-flex rounded-lg border border-(--mica-border) bg-(--color-surface-2) p-0.5 text-xs">
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer"
          :class="mode === 'write' ? 'bg-(--mica-accent) text-white shadow-xs' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
          @click="mode = 'write'"
        >
          <Pencil class="w-3 h-3" />
          <span>编辑</span>
        </button>
        <button
          type="button"
          class="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer"
          :class="mode === 'split' ? 'bg-(--mica-accent) text-white shadow-xs' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
          @click="mode = 'split'"
        >
          <Columns2 class="w-3 h-3" />
          <span>分栏</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer"
          :class="mode === 'preview' ? 'bg-(--mica-accent) text-white shadow-xs' : 'text-(--mica-text-muted) hover:text-(--mica-text)'"
          @click="mode = 'preview'"
        >
          <Eye class="w-3 h-3" />
          <span>预览</span>
        </button>
      </div>
    </div>

    <!-- Body -->
    <div
      class="grid flex-1 min-h-0"
      :class="mode === 'split' ? 'grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-(--mica-border)' : 'grid-cols-1'"
      :style="{ minHeight }"
    >
      <textarea
        v-if="mode !== 'preview'"
        ref="textareaRef"
        :value="modelValue"
        class="w-full h-full resize-none bg-transparent p-3.5 text-sm font-mono text-(--mica-text) placeholder:text-(--mica-text-muted)/60 focus:outline-none"
        :style="{ minHeight }"
        :placeholder="placeholder"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
        @keydown="handleKeydown"
      />

      <div
        v-if="mode !== 'write'"
        class="overflow-y-auto p-4 prose prose-sm dark:prose-invert max-w-none text-(--mica-text)"
        :style="{ minHeight }"
      >
        <div v-if="modelValue.trim()" v-html="renderMarkdown(modelValue)" />
        <p v-else class="text-xs italic text-(--mica-text-muted)">暂无内容可预览…</p>
      </div>
    </div>
  </div>
</template>
