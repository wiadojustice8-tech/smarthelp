/** Editable list of lectures: course, day, start, end, venue. Works for drafts and saved data. */
import { Plus, Trash2 } from 'lucide-react'
import { DAY_NAMES, type DayIndex } from '../../data/types'
import { Input, Select } from '../ui/Field'
import { Button } from '../ui/Button'
import type { LectureDraft } from '../../parsing/timetable'
import { fromHHMM } from '../../parsing/timetable'

interface Props {
  rows: (LectureDraft & { key: string | number })[]
  courseCodes: string[]
  onUpdate: (key: string | number, patch: Partial<LectureDraft>) => void
  onDelete: (key: string | number) => void
  onAdd: () => void
  highlight?: string | number | null
}

export function LectureTable({ rows, courseCodes, onUpdate, onDelete, onAdd, highlight }: Props) {
  return (
    <div>
      <datalist id="course-codes">
        {courseCodes.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="hidden grid-cols-[1.2fr_1.2fr_0.9fr_0.9fr_1.2fr_2.75rem] gap-2 px-1 pb-2 text-xs text-slate-400 sm:grid">
        <span>Course</span><span>Day</span><span>Start</span><span>End</span><span>Venue</span><span />
      </div>
      <ul className="space-y-2">
        {rows.map((r) => {
          const bad = fromHHMM(r.end) <= fromHHMM(r.start)
          return (
            <li
              key={r.key}
              id={`lecture-${r.key}`}
              className={`grid grid-cols-2 gap-2 rounded-xl p-2 sm:grid-cols-[1.2fr_1.2fr_0.9fr_0.9fr_1.2fr_2.75rem] sm:p-1 ${
                highlight === r.key ? 'bg-gold/10 ring-1 ring-gold/40' : 'bg-white/[0.02] sm:bg-transparent'
              }`}
            >
              {/* Saved when you leave the box, so half-typed codes don't create courses */}
              <Input
                key={`${r.key}-${r.courseCode}`}
                aria-label="Course code"
                list="course-codes"
                defaultValue={r.courseCode}
                placeholder="EE 251"
                onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toUpperCase())}
                onBlur={(e) => e.target.value.trim() !== r.courseCode && onUpdate(r.key, { courseCode: e.target.value.trim() })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <Select aria-label="Day" value={r.day} onChange={(e) => onUpdate(r.key, { day: Number(e.target.value) as DayIndex })}>
                {DAY_NAMES.map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </Select>
              <Input aria-label="Start time" type="time" value={r.start} onChange={(e) => onUpdate(r.key, { start: e.target.value })} />
              <Input aria-label="End time" type="time" value={r.end} onChange={(e) => onUpdate(r.key, { end: e.target.value })} className={bad ? '!border-red-400/70' : ''} />
              <Input aria-label="Venue" value={r.venue} placeholder="Venue" onChange={(e) => onUpdate(r.key, { venue: e.target.value })} />
              <button type="button" aria-label="Delete class" onClick={() => onDelete(r.key)} className="grid min-h-11 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-300">
                <Trash2 size={17} />
              </button>
            </li>
          )
        })}
      </ul>
      <Button variant="secondary" className="mt-3" onClick={onAdd}>
        <Plus size={16} /> Add a class
      </Button>
    </div>
  )
}
