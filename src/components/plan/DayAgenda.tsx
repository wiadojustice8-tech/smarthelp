/** One day as a list: lectures and study sessions in time order, with quick Done / Missed buttons. */
import { Check, GraduationCap, MapPin, X } from 'lucide-react'
import type { Course, Lecture, StudySession } from '../../data/types'
import { Badge } from '../ui/Badge'
import { KIND_LABEL, KIND_TONE, doneWithToast, missedWithToast } from './sessionMeta'

type Item = { type: 'lecture'; l: Lecture } | { type: 'session'; s: StudySession }

interface Props {
  lectures: Lecture[]
  sessions: StudySession[]
  courses: Course[]
  onOpen: (s: StudySession) => void
  /** Minutes after midnight, if this day is today – highlights "now / up next". */
  nowMinutes?: number
  compact?: boolean
}

export function DayAgenda({ lectures, sessions, courses, onOpen, nowMinutes, compact }: Props) {
  const color = (code: string) => courses.find((c) => c.code === code)?.color ?? '#d4af37'
  const items: Item[] = [...lectures.map((l) => ({ type: 'lecture' as const, l })), ...sessions.map((s) => ({ type: 'session' as const, s }))].sort((a, b) =>
    (a.type === 'lecture' ? a.l.start : a.s.start).localeCompare(b.type === 'lecture' ? b.l.start : b.s.start),
  )
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const nextId = nowMinutes != null ? sessions.find((s) => s.status === 'planned' && toMin(s.end) > nowMinutes)?.id : undefined

  if (!items.length) return <p className="py-2 text-sm text-slate-500">Nothing planned.</p>
  return (
    <ul className="space-y-2">
      {items.map((it) =>
        it.type === 'lecture' ? (
          <li key={`l${it.l.id}`} className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 px-3 py-2 text-sm text-slate-400">
            <span className="w-[5.75rem] shrink-0 tabular-nums sm:w-24">{it.l.start}–{it.l.end}</span>
            <GraduationCap size={16} className="shrink-0" style={{ color: color(it.l.courseCode) }} />
            <span className="min-w-0 flex-1">
              <span className="text-slate-300">{it.l.courseCode}</span> lecture
              {it.l.venue && (
                <span className="ml-2 inline-flex items-center gap-0.5 whitespace-nowrap text-xs text-slate-500">
                  <MapPin size={12} /> {it.l.venue}
                </span>
              )}
            </span>
          </li>
        ) : (
          <SessionItem key={`s${it.s.id}`} s={it.s} color={color(it.s.courseCode)} onOpen={onOpen} highlight={it.s.id === nextId} past={nowMinutes != null && toMin(it.s.end) <= nowMinutes} compact={compact} />
        ),
      )}
    </ul>
  )
}

function SessionItem({ s, color, onOpen, highlight, past, compact }: { s: StudySession; color: string; onOpen: (s: StudySession) => void; highlight: boolean; past: boolean; compact?: boolean }) {
  return (
    <li
      className={`flex items-center gap-2 rounded-xl border-l-[3px] bg-white/[0.04] py-1.5 pr-1.5 pl-3 transition ${highlight ? 'ring-1 ring-gold/60 shadow-[0_0_24px_-8px_var(--color-gold)]' : ''} ${s.status === 'missed' ? 'opacity-50' : ''}`}
      style={{ borderColor: color }}
    >
      <button type="button" onClick={() => onOpen(s)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
        <span className="w-[5.75rem] shrink-0 text-sm tabular-nums text-slate-300 sm:w-24">{s.start}–{s.end}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-medium ${s.status === 'done' ? 'text-slate-400 line-through decoration-gold/70' : s.status === 'missed' ? 'text-slate-400 line-through' : 'text-slate-100'}`}>{s.title}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            {s.courseCode}
            {!compact && <Badge tone={KIND_TONE[s.kind]}>{KIND_LABEL[s.kind]}</Badge>}
            {highlight && <span className="font-semibold text-gold-light">{past ? '' : 'Up next'}</span>}
            {s.status === 'missed' && <span>missed – rescheduled</span>}
          </span>
        </span>
      </button>
      {s.status === 'planned' ? (
        <>
          <button type="button" aria-label={`Mark ${s.title} as done`} title="Done" onClick={() => doneWithToast(s)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-300 ring-1 ring-white/10 hover:bg-gold hover:text-ink">
            <Check size={18} />
          </button>
          {past && (
            <button type="button" aria-label={`I missed ${s.title}`} title="I missed it" onClick={() => missedWithToast(s)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-400 ring-1 ring-white/10 hover:bg-white/10">
              <X size={18} />
            </button>
          )}
        </>
      ) : s.status === 'done' ? (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold/20 text-gold" title="Done">
          <Check size={18} />
        </span>
      ) : null}
    </li>
  )
}
