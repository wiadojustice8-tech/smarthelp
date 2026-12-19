/** Progress: streak, hours this week, a weekly chart, per-course progress and exam countdowns. */
import { Link } from 'react-router-dom'
import { BarChart3, CalendarCheck, Clock, Flame, Hourglass, Trophy } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { ProgressBar } from '../components/ui/ProgressBar'
import { PlanBanner } from '../components/plan/PlanBanner'
import { usePlanData } from '../components/plan/usePlanData'
import { addDays, daysBetween, formatISO, mondayOf } from '../lib/time'
import { bestStreak, courseProgress, sessionMinutes, studyStreak, weeklyTotals, type WeekTotal } from '../planner/stats'

const hours = (mins: number) => `${Math.round((mins / 60) * 10) / 10} h`

export default function ProgressPage() {
  const { courses, topics, sessions, today, now, exams, loading } = usePlanData()
  if (loading) return null
  if (!sessions.length) {
    return (
      <>
        <PageHeader title="Progress" subtitle="Your streak, hours studied and progress in each course." />
        <EmptyState
          icon={<BarChart3 size={26} />}
          title="Nothing to track yet"
          action={
            <Link to="/setup?step=6" className="rounded-xl bg-gradient-to-r from-gold to-gold-light px-4 py-2.5 text-sm font-semibold text-ink">
              Build my study plan
            </Link>
          }
        >
          Once you have a study plan and start ticking off sessions, you'll see your streak, hours and a progress bar for every course here.
        </EmptyState>
      </>
    )
  }

  const monday = mondayOf(today)
  const week = sessions.filter((s) => s.date >= monday && s.date <= addDays(monday, 6))
  const weekPlanned = week.filter((s) => s.status !== 'missed')
  const weekDone = week.filter((s) => s.status === 'done')
  const doneMins = weekDone.reduce((m, s) => m + sessionMinutes(s), 0)
  const plannedMins = weekPlanned.reduce((m, s) => m + sessionMinutes(s), 0)
  const streak = studyStreak(sessions, today)
  const best = bestStreak(sessions)
  const progress = courseProgress(courses, topics, sessions, today, now)
  const upcoming = exams.filter((e) => e.date >= today).slice(0, 4)

  return (
    <>
      <PageHeader title="Progress" subtitle="Your streak, hours studied and progress in each course." />
      <PlanBanner />

      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={<Flame size={18} />} label="Study streak" value={`${streak} day${streak === 1 ? '' : 's'}`} note={`Best: ${best} day${best === 1 ? '' : 's'}`} />
        <Tile icon={<Clock size={18} />} label="Studied this week" value={hours(doneMins)} note={`of ${hours(plannedMins)} planned`}>
          <ProgressBar value={plannedMins ? doneMins / plannedMins : 0} label="Hours studied this week" />
        </Tile>
        <Tile icon={<CalendarCheck size={18} />} label="Sessions this week" value={`${weekDone.length} / ${weekPlanned.length}`} note={`${week.filter((s) => s.status === 'missed').length} missed (moved)`} />
        <Tile icon={<Trophy size={18} />} label="Total studied" value={hours(sessions.filter((s) => s.status === 'done').reduce((m, s) => m + sessionMinutes(s), 0))} note={`${sessions.filter((s) => s.status === 'done').length} sessions this semester`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <GlassCard className="min-w-0 lg:col-span-3">
          <CardTitle icon={<BarChart3 size={18} />}>Hours studied per week</CardTitle>
          <WeeklyChart weeks={trimLeadingEmpty(weeklyTotals(sessions, today, 8))} />
        </GlassCard>

        <GlassCard className="min-w-0 lg:col-span-2">
          <CardTitle icon={<Hourglass size={18} />} right={<Link to="/exams" className="text-xs text-gold-light hover:underline">All exams</Link>}>
            Coming up
          </CardTitle>
          {upcoming.length ? (
            <ul className="grid grid-cols-2 gap-2">
              {upcoming.map((e) => {
                const left = daysBetween(today, e.date)
                return (
                  <li key={e.kind + e.course.code} className="relative overflow-hidden rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/5">
                    <span className="absolute inset-y-0 left-0 w-1" style={{ background: e.course.color }} />
                    <p className="text-xs text-slate-400">
                      {e.course.code} {e.kind.toLowerCase()}
                    </p>
                    <p className="font-display text-2xl font-bold text-gradient">{left === 0 ? 'Today' : `${left} d`}</p>
                    <p className="text-xs text-slate-500">{formatISO(e.date)}</p>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">No upcoming exams.</p>
          )}
        </GlassCard>
      </div>

      <GlassCard className="mt-5">
        <CardTitle icon={<BarChart3 size={18} />}>Courses</CardTitle>
        <ul className="divide-y divide-white/5">
          {progress.map((p) => {
            const next = exams.find((e) => e.course.code === p.course.code && e.date >= today)
            return (
              <li key={p.course.code} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,14rem)_1fr_1fr] sm:items-center sm:gap-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.course.color }} />
                    {p.course.code}
                  </p>
                  <p className="truncate text-sm text-slate-400">{p.course.name || '\u00a0'}</p>
                  <p className="text-xs text-slate-500">
                    {hours(p.minutesDone)} studied{next ? ` · ${next.kind.toLowerCase()} in ${daysBetween(today, next.date)} d` : ''}
                  </p>
                </div>
                <Meter label="Topics studied" done={p.topicsCovered} total={p.topicsTotal} color={p.course.color} empty="No topics yet" />
                <Meter label="Sessions done (so far)" done={p.sessionsDone} total={Math.max(p.sessionsDue, p.sessionsDone)} color={p.course.color} empty="None due yet" />
              </li>
            )
          })}
        </ul>
      </GlassCard>
    </>
  )
}

function Tile({ icon, label, value, note, children }: { icon: React.ReactNode; label: string; value: string; note: string; children?: React.ReactNode }) {
  return (
    <GlassCard className="p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
        <span className="text-gold">{icon}</span> {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold text-gradient sm:text-3xl">{value}</p>
      <p className="mb-2 text-xs text-slate-500">{note}</p>
      {children}
    </GlassCard>
  )
}

function Meter({ label, done, total, color, empty }: { label: string; done: number; total: number; color: string; empty: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className="tabular-nums text-slate-300">{total ? `${done} / ${total}` : empty}</span>
      </div>
      <ProgressBar value={total ? done / total : 0} color={color} label={`${label}: ${done} of ${total}`} />
    </div>
  )
}

/**
 * A simple column chart: one column per week. The gold column is hours studied; the faint
 * column behind it is hours planned. Hover or focus a week for the exact numbers.
 */
function WeeklyChart({ weeks }: { weeks: WeekTotal[] }) {
  const max = Math.max(60, ...weeks.map((w) => Math.max(w.doneMinutes, w.plannedMinutes)))
  const top = Math.ceil(max / 60 / 5) * 5 * 60 || 300 // round the scale up to 5 h steps
  const H = 160
  const ticks = [0, top / 2, top]
  const label = (w: WeekTotal) => formatISO(w.weekStart, false).replace(/ \d{4}$/, '')
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-slate-400" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> Studied
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-white/15" /> Planned
        </span>
      </div>
      <div className="relative flex" aria-hidden>
        {/* Axis labels and faint grid lines */}
        <div className="relative w-9 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-500 tabular-nums" style={{ top: H - (t / top) * H }}>
              {t / 60}h
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height: H }}>
          {ticks.map((t) => (
            <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? 'border-white/20' : 'border-white/5'}`} style={{ top: H - (t / top) * H }} />
          ))}
          <div className="absolute inset-0 flex">
            {weeks.map((w, i) => {
              const last = i === weeks.length - 1
              return (
                <div key={w.weekStart} tabIndex={0} className="group relative flex flex-1 items-end justify-center outline-none">
                  <div className="relative w-full max-w-6" style={{ height: '100%' }}>
                    <div className="absolute inset-x-0 bottom-0 rounded-t bg-white/10" style={{ height: (w.plannedMinutes / top) * H }} />
                    <div className="absolute inset-x-[3px] bottom-0 rounded-t bg-gold transition group-hover:brightness-110" style={{ height: (w.doneMinutes / top) * H }} />
                    {last && w.doneMinutes > 0 && (
                      <span className="absolute inset-x-[-1rem] text-center text-[11px] font-semibold text-slate-100" style={{ bottom: (Math.max(w.doneMinutes, w.plannedMinutes) / top) * H + 4 }}>
                        {hours(w.doneMinutes)}
                      </span>
                    )}
                  </div>
                  {/* Tooltip */}
                  <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max rounded-lg bg-[#1b1940] px-2.5 py-1.5 text-xs text-slate-200 shadow-xl ring-1 ring-white/10 group-hover:block group-focus:block">
                    <b>Week of {label(w)}</b>
                    <br />
                    {hours(w.doneMinutes)} studied · {hours(w.plannedMinutes)} planned
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="ml-9 flex" aria-hidden>
        {weeks.map((w, i) => (
          <span key={w.weekStart} className={`flex-1 pt-1.5 text-center text-[10px] sm:text-[11px] ${i === weeks.length - 1 ? 'font-semibold text-gold-light' : 'text-slate-500'}`}>
            {i === weeks.length - 1 ? 'This wk' : label(w)}
          </span>
        ))}
      </div>
      {/* The same numbers as a table, for screen readers */}
      <table className="sr-only">
        <caption>Hours studied per week</caption>
        <thead>
          <tr>
            <th>Week of</th>
            <th>Studied</th>
            <th>Planned</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.weekStart}>
              <td>{formatISO(w.weekStart)}</td>
              <td>{hours(w.doneMinutes)}</td>
              <td>{hours(w.plannedMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Drop the empty weeks before the semester's first session (keeps the current week). */
function trimLeadingEmpty(weeks: WeekTotal[]): WeekTotal[] {
  const first = weeks.findIndex((w) => w.doneMinutes > 0 || w.plannedMinutes > 0)
  return first < 0 ? weeks.slice(-1) : weeks.slice(Math.min(first, weeks.length - 1))
}
