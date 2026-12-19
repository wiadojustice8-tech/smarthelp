/**
 * The chat window: full screen on phones, a floating panel on bigger screens.
 * It builds a snapshot of your data for the chat engine each time you send a message.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, RotateCcw, SendHorizontal, Sparkles, X } from 'lucide-react'
import type { ChatContext, ReplyButton } from '../../chat/types'
import { markSessionDone, markSessionMissed, markSessionPlanned, useFiles } from '../../data/store'
import { usePlanData } from '../plan/usePlanData'
import { clearChat, greetIfEmpty, runAction, sendMessage, useChat, type ChatMessage } from './chatStore'
import { useMediaQuery } from '../../lib/media'

const actions: ChatContext['actions'] = {
  markDone: markSessionDone,
  markPlanned: markSessionPlanned,
  markMissed: markSessionMissed,
}

export default function ChatPanel({ onClose }: { onClose: () => void }) {
  const { setup, courses, lectures, topics, sessions, today, now, loading } = usePlanData()
  const files = useFiles()
  const { messages, typing } = useChat()
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const phone = useMediaQuery('(max-width: 767px)')
  const ctx = (): ChatContext => ({ setup, courses, lectures, topics, files, sessions, today, now, actions })

  // Say hello once the data has loaded.
  useEffect(() => {
    if (!loading) greetIfEmpty(ctx())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading])

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, typing])

  // Esc closes; focus the box on laptops (on phones that would pop the keyboard up straight away).
  useEffect(() => {
    if (!phone) inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, phone])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim() || typing) return
    void sendMessage(text, ctx())
    setText('')
  }

  const press = (b: ReplyButton, m: ChatMessage) => {
    if (b.kind === 'send') void sendMessage(b.text, ctx())
    else if (b.kind === 'link') {
      navigate(b.to)
      if (phone) onClose()
    } else void runAction(b, m.id)
  }

  return (
    <div
      role="dialog"
      aria-label="SmartHelp assistant"
      className="no-print fixed inset-0 z-[65] flex flex-col bg-[#0b0a20]/97 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:inset-auto md:right-6 md:bottom-6 md:h-[min(640px,calc(100dvh-3rem))] md:w-[400px] md:rounded-3xl md:border md:border-white/10 md:bg-[#0f0e28]/95 md:shadow-[0_24px_80px_-12px_rgba(0,0,0,0.8),0_0_40px_-12px_var(--color-royal)]"
    >
      <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-gold to-royal text-ink">
          <Sparkles size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-100">SmartHelp assistant</p>
          <p className="text-xs text-slate-400">Works offline · uses only your data on this device</p>
        </div>
        <button type="button" onClick={clearChat} title="Start a new chat" aria-label="Start a new chat" className="grid h-10 w-10 place-items-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white">
          <RotateCcw size={18} />
        </button>
        <button type="button" onClick={onClose} title="Close" aria-label="Close the assistant" className="grid h-10 w-10 place-items-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white">
          <X size={20} />
        </button>
      </header>

      <div ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.map((m) => (
          <Message key={m.id} m={m} onButton={(b) => press(b, m)} />
        ))}
        {typing && (
          <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-white/[0.06] px-4 py-3" aria-label="Typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-gold-light motion-reduce:animate-none" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/10 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask about your plan, exams or notes…"
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          className="min-h-11 flex-1 rounded-full border border-white/10 bg-white/[0.05] px-4 text-base text-slate-100 placeholder:text-slate-500 outline-none focus:border-gold/60 focus:ring-2 focus:ring-gold/20 md:text-sm"
        />
        <button type="submit" disabled={!text.trim() || typing} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold to-gold-light text-ink transition disabled:opacity-40">
          <SendHorizontal size={18} />
        </button>
      </form>
    </div>
  )
}

function Message({ m, onButton }: { m: ChatMessage; onButton: (b: ReplyButton) => void }) {
  if (m.role === 'user') {
    return <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-gold to-gold-light px-4 py-2.5 text-sm font-medium text-ink">{m.text}</p>
  }
  return (
    <div className="max-w-[92%] space-y-2">
      <div className="rounded-2xl rounded-bl-md bg-white/[0.06] px-4 py-2.5 text-sm text-slate-100 ring-1 ring-white/5">
        <p>{m.text}</p>
        {m.items && m.items.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {m.items.map((it, i) => (
              <li key={i} className={`flex gap-2 rounded-lg px-2 py-1.5 ${it.highlight ? 'bg-gold/10 ring-1 ring-gold/40' : 'bg-white/[0.03]'}`}>
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: it.color ?? 'var(--color-gold)' }} />
                <span className="min-w-0">
                  <span className="block font-medium whitespace-pre-wrap text-slate-100">{it.title}</span>
                  {it.subtitle && <span className="block text-xs text-slate-400">{it.subtitle}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {m.snippets && m.snippets.length > 0 && (
          <ul className="mt-2 space-y-2">
            {m.snippets.map((s, i) => (
              <li key={i} className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                <p className="mb-1 flex items-center gap-1.5 text-xs text-gold-light">
                  <FileText size={13} /> <span className="truncate">{s.file}</span> <span className="shrink-0 text-slate-400">· {s.where}{s.course ? ` · ${s.course}` : ''}</span>
                </p>
                <p className="text-xs leading-relaxed text-slate-300">
                  {s.before}
                  <mark className="rounded bg-gold/30 px-0.5 text-white">{s.match}</mark>
                  {s.after}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      {m.buttons && m.buttons.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {m.buttons.map((b, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onButton(b)}
              className={`min-h-9 rounded-full px-3 text-xs font-medium ring-1 transition ${b.kind === 'action' ? 'bg-royal/40 text-white ring-royal-light/50 hover:bg-royal/60' : b.kind === 'link' ? 'text-gold-light ring-gold/40 hover:bg-gold/10' : 'bg-white/[0.04] text-slate-200 ring-white/15 hover:bg-white/10'}`}
            >
              {b.label}
              {b.kind === 'link' && ' →'}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
