/** Details of one study session, with Done / Missed / Move / Delete. */
import { useState } from 'react'
import { Check, CalendarClock, RotateCcw, Star, Trash2, X } from 'lucide-react'
import { Sheet } from '../ui/Sheet'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { Field, Input } from '../ui/Field'
import { toast } from '../ui/toastStore'
import type { Course, StudySession, Topic } from '../../data/types'
import { loadClashContext, markSessionPlanned, moveSession } from '../../data/store'
import { findClash } from '../../planner/calendar'
import { fromHHMM, toHHMM } from '../../parsing/timetable'
import { formatISO } from '../../lib/time'
import { KIND_LABEL, KIND_TONE, deleteWithToast, doneWithToast, missedWithToast } from './sessionMeta'

interface Props {
  session: StudySession | null
  courses: Course[]
  topics: Topic[]
  onClose: () => void
}

export function SessionSheet({ session, courses, topics, onClose }: Props) {
  const [moving, setMoving] = useState(false)
  const close = () => {
    setMoving(false)
    onClose()
  }
  if (!session) return null
  const course = courses.find((c) => c.code === session.courseCode)
  const list = session.topicIds.map((id) => topics.find((t) => t.id === id)).filter((t): t is Topic => !!t)
  const act = (fn: () => Promise<unknown>) => async () => {
    await fn()
    close()
  }

  return (
    <Sheet
      open
      onClose={close}
      title={
        <>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: course?.color ?? '#d4af37' }} />
            <span className="text-sm font-semibold text-slate-200">{session.courseCode}</span>
            <Badge tone={KIND_TONE[session.kind]}>{KIND_LABEL[session.kind]}</Badge>
            {session.status === 'done' && <Badge>Done ✓</Badge>}
            {session.status === 'missed' && <Badge tone="slate">Missed</Badge>}
            {session.pinned && <Badge tone="slate">Moved by you</Badge>}
          </div>
          <h2 className="text-lg font-semibold leading-snug">{session.title}</h2>
          <p className="text-sm text-slate-400">
            {formatISO(session.date)} · {session.start}–{session.end}
            {course?.name ? ` · ${course.name}` : ''}
          </p>
        </>
      }
    >
      {list.length > 0 && (
        <ul className="mb-3 space-y-1">
          {list.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm text-slate-200">
              {t.hard ? <Star size={14} className="fill-gold text-gold" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />}
              {t.title}
              {t.hard && <span className="text-xs text-gold-light">hard</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="rounded-xl bg-white/[0.04] p-3 text-sm text-slate-300">
        <span className="font-medium text-slate-100">Why this session? </span>
        {session.reason}
      </p>

      {moving ? (
        <MoveForm session={session} onDone={close} onCancel={() => setMoving(false)} />
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {session.status === 'planned' ? (
            <>
              <Button onClick={act(() => doneWithToast(session))}>
                <Check size={16} /> Done
              </Button>
              <Button variant="secondary" onClick={act(() => missedWithToast(session))}>
                <X size={16} /> I missed it
              </Button>
              <Button variant="ghost" onClick={() => setMoving(true)}>
                <CalendarClock size={16} /> Move
              </Button>
              <Button variant="ghost" onClick={act(() => deleteWithToast(session))}>
                <Trash2 size={16} /> Delete
              </Button>
            </>
          ) : (
            <Button variant="secondary" className="col-span-2" onClick={act(() => markSessionPlanned(session.id!))}>
              <RotateCcw size={16} /> Undo – mark as not done yet
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}

function MoveForm({ session, onDone, onCancel }: { session: StudySession; onDone: () => void; onCancel: () => void }) {
  const [date, setDate] = useState(session.date)
  const [start, setStart] = useState(session.start)
  const [error, setError] = useState('')
  const length = fromHHMM(session.end) - fromHHMM(session.start)

  const save = async () => {
    if (!date || !start) return
    const end = toHHMM(fromHHMM(start) + length)
    const clash = findClash(date, start, end, await loadClashContext(), session.id)
    if (clash) return setError(clash)
    await moveSession(session.id!, date, start, end)
    toast(`Moved to ${formatISO(date)} at ${start}.`)
    onDone()
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => (setDate(e.target.value), setError(''))} />
        </Field>
        <Field label="Start time" hint={`${length} minutes long`}>
          <Input type="time" step={300} value={start} onChange={(e) => (setStart(e.target.value), setError(''))} />
        </Field>
      </div>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={save}>Save new time</Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
