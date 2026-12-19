/** A countdown card for every midsem and exam, closest first. */
import { Link } from 'react-router-dom'
import { CalendarClock, Hourglass, Star, TrendingUp } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { GlassCard } from '../components/ui/GlassCard'
import { ProgressBar } from '../components/ui/ProgressBar'
import { PlanBanner } from '../components/plan/PlanBanner'
import { usePlanData } from '../components/plan/usePlanData'
import { addDays, daysBetween, formatISO } from '../lib/time'
import { EXAM_RAMP_DAYS, MIDSEM_RAMP_DAYS } from '../planner/rules'

export default function ExamsPage() {
  const { exams, courses, sessions, topics, today } = usePlanData()
  const upcoming = exams.filter((e) => e.date >= today)
  const past = exams.filter((e) => e.date < today)
  const missing = courses.filter((c) => !c.midsemDate || !c.examDate)

  if (!exams.length) {
    return (
      <>
        <PageHeader title="Exam countdown" subtitle="Midsems and end-of-semester exams, closest first." />
        <EmptyState
          icon={<Hourglass size={26} />}
          title="No exams yet"
          action={
            <Link to="/setup?step=3" className="rounded-xl bg-gradient-to-r from-gold to-gold-light px-4 py-2.5 text-sm font-semibold text-ink">
              Add exam dates
            </Link>
          }
        >
          Add each course's midsem and exam dates. A countdown card for each one will show here, and revision ramps up automatically as they get closer.
        </EmptyState>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Exam countdown" subtitle={`Revision ramps up ${MIDSEM_RAMP_DAYS} days before a midsem and ${EXAM_RAMP_DAYS} days before an exam.`} />
      <PlanBanner />
      {missing.length > 0 && (
        <p className="mb-4 text-sm text-slate-400">
          {missing.map((c) => c.code).join(', ')} {missing.length === 1 ? 'is' : 'are'} missing a date.{' '}
          <Link to="/setup?step=3" className="text-gold-light hover:underline">
            Add it
          </Link>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {upcoming.map((e, i) => {
          const left = daysBetween(today, e.date)
          const rampDays = e.kind === 'Midsem' ? MIDSEM_RAMP_DAYS : EXAM_RAMP_DAYS
          const rampStart = addDays(e.date, -rampDays)
          const inRamp = today >= rampStart
          const mine = sessions.filter((s) => s.courseCode === e.course.code && s.date < e.date && s.date >= rampStart && s.status !== 'missed' && s.kind !== 'review')
          const done = mine.filter((s) => s.status === 'done').length
          const courseTopics = topics.filter((t) => t.courseCode === e.course.code)
          const hard = courseTopics.filter((t) => t.hard).length
          return (
            <GlassCard key={e.kind + e.course.code} highlight={i === 0} className="relative overflow-hidden">
              <span className="absolute inset-y-0 left-0 w-1" style={{ background: e.course.color }} />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{e.kind}</p>
                  <h2 className="truncate text-lg font-semibold">{e.course.code}</h2>
                  <p className="truncate text-sm text-slate-400">{e.course.name || '\u00a0'}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-4xl leading-none font-bold text-gradient">{left === 0 ? 'Today' : left}</p>
                  {left > 0 && <p className="text-xs text-slate-400">day{left === 1 ? '' : 's'} left</p>}
                </div>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-300">
                <CalendarClock size={15} className="text-gold" /> {formatISO(e.date)}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                <TrendingUp size={15} className={inRamp ? 'text-gold' : 'text-slate-500'} />
                {inRamp ? 'Revision ramp-up is on' : `Ramp-up starts ${formatISO(rampStart)}`}
              </p>
              {courseTopics.length > 0 && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                  <Star size={15} className="text-gold" /> {courseTopics.length} topics, {hard} marked hard
                </p>
              )}
              {mine.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-slate-400">
                    <span>Revision sessions done</span>
                    <span>
                      {done} / {mine.length}
                    </span>
                  </div>
                  <ProgressBar value={done / mine.length} color={e.course.color} />
                </div>
              )}
            </GlassCard>
          )
        })}
      </div>

      {past.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-slate-400 hover:text-slate-200">Finished ({past.length})</summary>
          <ul className="mt-2 space-y-1 text-sm text-slate-400">
            {past.reverse().map((e) => (
              <li key={e.kind + e.course.code}>
                {e.course.code} {e.kind} · {formatISO(e.date)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
