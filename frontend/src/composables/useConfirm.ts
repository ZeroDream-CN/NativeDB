import { reactive } from 'vue'

export interface ConfirmOptions {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  showCancel?: boolean
}

export const confirmState = reactive({
  open: false,
  title: '确认',
  message: '',
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
  showCancel: true
})

let resolver: ((ok: boolean) => void) | null = null

export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  confirmState.title = options.title || '提示'
  confirmState.message = options.message
  confirmState.confirmText = options.confirmText || '确定'
  confirmState.cancelText = options.cancelText || '取消'
  confirmState.danger = Boolean(options.danger)
  confirmState.showCancel = options.showCancel !== false
  confirmState.open = true

  return new Promise<boolean>((resolve) => {
    resolver = resolve
  })
}

export function showAlert(title: string, message: string, danger = false): Promise<boolean> {
  return askConfirm({
    title,
    message,
    confirmText: '确定',
    showCancel: false,
    danger
  })
}

export function resolveConfirm(ok: boolean) {
  confirmState.open = false
  if (resolver) {
    const fn = resolver
    resolver = null
    fn(ok)
  }
}
