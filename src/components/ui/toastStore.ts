/** The list of pop-up messages. Call `toast("…")` from anywhere. */
export interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

let toasts: Toast[] = []
export const getToasts = () => toasts
let nextId = 1
const listeners = new Set<() => void>()
export function subscribeToasts(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const emit = () => listeners.forEach((l) => l())

export function toast(text: string, action?: Toast['action'], ms = 4500) {
  const id = nextId++
  toasts = [...toasts.slice(-2), { id, text, action }]
  emit()
  setTimeout(() => dismiss(id), ms)
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

