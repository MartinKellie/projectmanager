export interface ConfirmDialogOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  hideCancel?: boolean
}

interface PendingConfirmDialog {
  options: ConfirmDialogOptions
  resolve: (value: boolean) => void
}

type Listener = (pending: PendingConfirmDialog | null) => void

const queue: PendingConfirmDialog[] = []
const listeners = new Set<Listener>()
let current: PendingConfirmDialog | null = null

function emit() {
  for (const listener of listeners) listener(current)
}

function showNext() {
  if (current) return
  current = queue.shift() || null
  emit()
}

export function openConfirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    queue.push({ options, resolve })
    showNext()
  })
}

export function openAlertDialog(input: {
  title?: string
  message: string
  confirmLabel?: string
}): Promise<boolean> {
  return openConfirmDialog({
    title: input.title || 'Notice',
    message: input.message,
    confirmLabel: input.confirmLabel || 'OK',
    hideCancel: true,
  })
}

export function respondToConfirmDialog(accepted: boolean) {
  if (!current) return
  current.resolve(accepted)
  current = null
  emit()
  showNext()
}

export function subscribeConfirmDialog(listener: Listener): () => void {
  listeners.add(listener)
  listener(current)
  return () => {
    listeners.delete(listener)
  }
}
