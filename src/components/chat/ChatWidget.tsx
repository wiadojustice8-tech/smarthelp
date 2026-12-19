/** The floating chat bubble. The chat panel itself is loaded the first time you open it. */
import { lazy, Suspense, useState } from 'react'
import { MessageCircle } from 'lucide-react'

const ChatPanel = lazy(() => import('./ChatPanel'))

export function ChatWidget() {
  const [open, setOpen] = useState(false)
  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the SmartHelp assistant"
          title="Ask SmartHelp"
          className="no-print fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[55] grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-gold to-royal text-ink shadow-[0_8px_32px_-6px_var(--color-royal)] ring-1 ring-white/20 transition hover:scale-105 active:scale-95 md:right-6 md:bottom-6"
        >
          <MessageCircle size={26} strokeWidth={2.2} />
          <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-ink bg-gold-light" />
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <ChatPanel onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
