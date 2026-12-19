/** Small pop-up messages at the bottom of the screen ("Marked as done", "Moved to Tue 09:30"…). */
import { useSyncExternalStore } from 'react'
import { dismiss, getToasts, subscribeToasts } from './toastStore'
import { X } from 'lucide-react'

export function Toaster() {
  const list = useSyncExternalStore(subscribeToasts, getToasts)
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6">
      {list.map((t) => (
        <div key={t.id} className="glass pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-100 shadow-2xl ring-1 ring-gold/30">
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="rounded-lg px-2 py-1 font-semibold text-gold-light hover:bg-white/10"
              onClick={() => {
                t.action!.run()
                dismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="Close" className="text-slate-400 hover:text-white" onClick={() => dismiss(t.id)}>
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
