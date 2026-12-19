/** The setup questions: semester dates, daily routine (sleep & blocked times) and study style. */
import { Plus, Trash2 } from 'lucide-react'
import { updateSetup, useSetup } from '../../data/store'
import { DAY_NAMES, DAY_SHORT, type BlockedTime, type DayIndex } from '../../data/types'
import { Field, Input, Select } from '../ui/Field'
import { Button } from '../ui/Button'
import { daysBetween, formatISO } from '../../lib/time'

export function SemesterForm() {
  const { setup } = useSetup()
  const weeks = setup.semesterStart && setup.semesterEnd ? Math.round(daysBetween(setup.semesterStart, setup.semesterEnd) / 7) : null
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Semester start (first day of lectures)">
          <Input type="date" value={setup.semesterStart ?? ''} onChange={(e) => updateSetup({ semesterStart: e.target.value || undefined })} />
        </Field>
        <Field label="Semester end (last day of exams)">
          <Input type="date" value={setup.semesterEnd ?? ''} min={setup.semesterStart} onChange={(e) => updateSetup({ semesterEnd: e.target.value || undefined })} />
        </Field>
      </div>
      {weeks !== null && (
        <p className="text-sm text-slate-400">
          {weeks > 0 ? (
            <>That's about <b className="text-gold-light">{weeks} weeks</b>: {formatISO(setup.semesterStart!)} → {formatISO(setup.semesterEnd!)}.</>
          ) : (
            <span className="text-red-300">The end date should be after the start date.</span>
          )}
        </p>
      )}
    </div>
  )
}

const PRESETS: Omit<BlockedTime, 'id'>[] = [
  { label: 'Lunch', days: [0, 1, 2, 3, 4, 5, 6], start: '12:00', end: '13:00' },
  { label: 'Supper', days: [0, 1, 2, 3, 4, 5, 6], start: '18:30', end: '19:30' },
  { label: 'Church', days: [6], start: '08:00', end: '11:30' },
  { label: 'Fellowship', days: [2], start: '18:30', end: '20:00' },
  { label: 'Gym / sports', days: [1, 3], start: '17:00', end: '18:00' },
  { label: 'Work', days: [5], start: '09:00', end: '13:00' },
]

export function RoutineForm() {
  const { setup } = useSetup()
  const blocked = setup.blocked
  const setBlocked = (b: BlockedTime[]) => updateSetup({ blocked: b })
  const change = (id: string, p: Partial<BlockedTime>) => setBlocked(blocked.map((b) => (b.id === id ? { ...b, ...p } : b)))
  const add = (p: Omit<BlockedTime, 'id'>) => setBlocked([...blocked, { ...p, id: `${Date.now()}` }])

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="I usually wake up at">
          <Input type="time" value={setup.wakeTime} onChange={(e) => updateSetup({ wakeTime: e.target.value })} />
        </Field>
        <Field label="I usually go to sleep at">
          <Input type="time" value={setup.sleepTime} onChange={(e) => updateSetup({ sleepTime: e.target.value })} />
        </Field>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">Times that are always blocked</p>
        <p className="mb-3 text-xs text-slate-400">Meals, church, fellowship, gym, work, travel… SmartHelp will never schedule study here.</p>
        <ul className="space-y-2">
          {blocked.map((b) => (
            <li key={b.id} className="space-y-2 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/5">
              <div className="grid grid-cols-[1fr_1fr_2.75rem] sm:grid-cols-[1fr_8.5rem_8.5rem_2.75rem] gap-2">
                <Input aria-label="Label" value={b.label} onChange={(e) => change(b.id, { label: e.target.value })} className="col-span-2 sm:col-span-1" />
                <Input aria-label="From" type="time" value={b.start} onChange={(e) => change(b.id, { start: e.target.value })} className="order-3 sm:order-none" />
                <Input aria-label="To" type="time" value={b.end} onChange={(e) => change(b.id, { end: e.target.value })} className="order-4 sm:order-none" />
                <button type="button" aria-label="Remove" onClick={() => setBlocked(blocked.filter((x) => x.id !== b.id))} className="order-2 grid min-h-11 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-300 sm:order-none">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Days">
                {DAY_SHORT.map((d, i) => {
                  const on = b.days.includes(i as DayIndex)
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() => change(b.id, { days: on ? b.days.filter((x) => x !== i) : ([...b.days, i].sort() as DayIndex[]) })}
                      className={`min-h-9 min-w-11 rounded-lg px-2 text-xs ${on ? 'bg-royal/50 text-white ring-1 ring-royal-light/60' : 'bg-white/5 text-slate-400'}`}
                    >
                      {d}
                    </button>
                  )
                })}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRESETS.filter((p) => !blocked.some((b) => b.label === p.label)).map((p) => (
            <button key={p.label} type="button" onClick={() => add(p)} className="min-h-9 rounded-full bg-white/5 px-3 text-xs text-slate-300 ring-1 ring-white/10 hover:bg-white/10">
              + {p.label}
            </button>
          ))}
          <Button variant="secondary" onClick={() => add({ label: 'Blocked', days: [0, 1, 2, 3, 4], start: '16:00', end: '17:00' })}>
            <Plus size={16} /> Custom
          </Button>
        </div>
      </div>
    </div>
  )
}

export function StudyForm() {
  const { setup } = useSetup()
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={`Study hours on a weekday: ${setup.weekdayHours} h`} hint="Not counting lectures">
        <input type="range" min={1} max={8} step={0.5} value={setup.weekdayHours} onChange={(e) => updateSetup({ weekdayHours: Number(e.target.value) })} className="h-11 w-full accent-[#d4af37]" />
      </Field>
      <Field label={`Study hours on a weekend day: ${setup.weekendHours} h`}>
        <input type="range" min={0} max={10} step={0.5} value={setup.weekendHours} onChange={(e) => updateSetup({ weekendHours: Number(e.target.value) })} className="h-11 w-full accent-[#d4af37]" />
      </Field>
      <Field label="Earliest I'm happy to study">
        <Input type="time" value={setup.earliestStudy} onChange={(e) => updateSetup({ earliestStudy: e.target.value })} />
      </Field>
      <Field label="Latest I'm happy to study until">
        <Input type="time" value={setup.latestStudy} onChange={(e) => updateSetup({ latestStudy: e.target.value })} />
      </Field>
      <Field label="Session length" hint="Focused study, then a break">
        <Select value={setup.sessionMinutes} onChange={(e) => updateSetup({ sessionMinutes: Number(e.target.value) })}>
          {[25, 30, 45, 50, 60, 90].map((m) => (
            <option key={m} value={m}>{m} minutes</option>
          ))}
        </Select>
      </Field>
      <Field label="Break between sessions">
        <Select value={setup.breakMinutes} onChange={(e) => updateSetup({ breakMinutes: Number(e.target.value) })}>
          {[5, 10, 15, 20].map((m) => (
            <option key={m} value={m}>{m} minutes</option>
          ))}
        </Select>
      </Field>
      <Field label="Lighter / rest day" hint="Only short reviews on this day">
        <Select value={setup.restDay} onChange={(e) => updateSetup({ restDay: Number(e.target.value) as DayIndex })}>
          {DAY_NAMES.map((d, i) => (
            <option key={d} value={i}>{d}</option>
          ))}
        </Select>
      </Field>
    </div>
  )
}
