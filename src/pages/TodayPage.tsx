import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, Check, Clock, Coffee, Flame, FlaskConical, History, Hourglass, Settings2, Sparkles, Wand2, X } from 'lucide-react'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { DayAgenda } from '../components/plan/DayAgenda'
import { SessionSheet } from '../components/plan/SessionSheet'
import { PlanBanner } from '../components/plan/PlanBanner'
import { BackupReminder } from '../components/settings/BackupReminder'
import { usePlanData } from '../components/plan/usePlanData'
import { formatLongDate, greeting, daysBetween, formatISO, addDays } from '../lib/time'
import { clearAllData, loadSampleSemester } from '../data/store'
import { studyStreak } from '../planner/stats'
import type { StudySession } from '../data/types'

export default function TodayPage() {
  const { setup, loading, courses, lectures, topics, sessions, today, now, lecturesOn, exams } = usePlanData()
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<StudySession | null>(null)

  const steps = [
    { title: 'Upload your lecture timetable', hint: lectures.length ? `${lectures.length} classes saved` : 'PDF, photo or screenshot', icon: CalendarDays, step: 0, done: setup.done.timetable && lectures.length > 0 },
    { title: 'Upload your lecture notes', hint: topics.length ? `${topics.length} topics across ${courses.length} courses` : 'PDF slides or PowerPoint', icon: BookOpen, step: 1, done: setup.done.notes },
    { title: 'Answer a few questions', hint: 'Semester dates, exams, sleep & study hours', icon: Clock, step: 2, done: setup.done.questions },
    { title: 'Generate your study timetable', hint: 'Spaced reviews + exam prep', icon: Wand2, step: 6, done: setup.done.generated },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const generated = setup.done.generated
  const nextExam = exams.find((e) => e.date >= today)
  const todays = sessions.filter((s) => s.date === today)
  const todaysDone = todays.filter((s) => s.status === 'done').length
  const earlier = sessions.filter((s) => s.status === 'planned' && s.date < today && s.date >= addDays(today, -7))
  const upcoming = sessions.find((s) => s.date > today && s.status === 'planned')
  const streak = studyStreak(sessions, today)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  const checklist = (
    <GlassCard highlight={!generated} className={`min-w-0 ${generated ? '' : 'lg:col-span-2'}`}>
      <CardTitle icon={<Sparkles size={18} />} right={<Badge>{doneCount}/4 done</Badge>}>
        {doneCount === 0 ? "Let's set up your semester" : 'Your semester setup'}
      </CardTitle>
      <ol className="space-y-1">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link to={`/setup?step=${s.step}`} className="group flex items-center gap-4 rounded-xl p-3 transition hover:bg-white/5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${s.done ? 'bg-gold text-ink ring-gold' : 'bg-white/5 text-gold-light ring-white/10'}`}>
                {s.done ? <Check size={18} /> : <s.icon size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-100">{i + 1}. {s.title}</span>
                <span className="block text-xs text-slate-400">{s.hint}</span>
              </span>
              <ArrowRight size={16} className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-gold" />
            </Link>
          </li>
        ))}
      </ol>
      {!loading && !setup.isSample && doneCount === 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-white/[0.03] p-3">
          <p className="flex-1 text-sm text-slate-400">Want to look around first?</p>
          <Button variant="secondary" disabled={busy} onClick={() => run(loadSampleSemester)}>
            <FlaskConical size={16} /> Load sample semester
          </Button>
        </div>
      )}
    </GlassCard>
  )

  return (
    <div className="space-y-6">
      {setup.isSample && (
        <div className="glass flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-royal-light/40">
          <FlaskConical size={18} className="text-royal-light" />
          <span className="flex-1">You're exploring the <b>sample semester</b> (made-up courses). Clear it when you're ready to add your own.</span>
          <Button variant="ghost" disabled={busy} onClick={() => confirm('Remove the sample semester?') && run(clearAllData)}>
            <X size={16} /> Clear sample
          </Button>
        </div>
      )}

      <section className="pt-2">
        <p className="text-sm text-slate-400">{formatLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
          {greeting()}, <span className="text-gradient">scholar</span>
        </h1>
        {!generated && (
          <p className="mt-2 max-w-xl text-slate-400">
            SmartHelp turns your lecture timetable and notes into a study plan that reviews each lecture while it's fresh and ramps up before midsems and exams.
          </p>
        )}
      </section>

      <PlanBanner showSetupHint={false} />
      <BackupReminder show={generated && !setup.isSample} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {generated ? (
          <GlassCard highlight className="min-w-0 lg:col-span-2">
            <CardTitle icon={<Clock size={18} />} right={todays.length > 0 && <Badge>{todaysDone}/{todays.filter((s) => s.status !== 'missed').length} done</Badge>}>
              Today's plan
            </CardTitle>
            {todays.length || lecturesOn(today).length ? (
              <DayAgenda lectures={lecturesOn(today)} sessions={todays} courses={courses} onOpen={setOpen} nowMinutes={now} />
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-4 text-sm text-slate-300">
                <Coffee size={20} className="text-gold" />
                <span>Nothing planned today – enjoy the rest.{upcoming && ` Next: ${upcoming.courseCode} on ${formatISO(upcoming.date)} at ${upcoming.start}.`}</span>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link to="/week" className="inline-flex items-center gap-1 text-gold-light hover:underline">
                See the whole week <ArrowRight size={14} />
              </Link>
              <Link to="/setup?step=6" className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200">
                <Settings2 size={14} /> Setup
              </Link>
            </div>
          </GlassCard>
        ) : (
          checklist
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <GlassCard>
            <CardTitle icon={<Flame size={18} />}>Study streak</CardTitle>
            <p className="font-display text-4xl font-bold text-gradient">
              {streak} day{streak === 1 ? '' : 's'}
            </p>
            <p className="mt-1 text-xs text-slate-400">{streak ? (todaysDone ? 'You studied today – keep it going!' : 'Finish a session today to keep it going.') : 'Finish a session to start your streak.'}</p>
          </GlassCard>
          <GlassCard>
            <CardTitle icon={<Hourglass size={18} />}>Next exam</CardTitle>
            {nextExam ? (
              <>
                <p className="font-display text-3xl font-bold text-gradient">
                  {daysBetween(today, nextExam.date) === 0 ? 'Today' : `${daysBetween(today, nextExam.date)} days`}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {nextExam.course.code} {nextExam.kind} · {formatISO(nextExam.date)}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-400">No exam dates added yet.</p>
            )}
            <Link to="/exams" className="mt-3 inline-flex items-center gap-1 text-sm text-gold-light hover:underline">
              Exam countdown <ArrowRight size={14} />
            </Link>
          </GlassCard>
        </div>
      </div>

      {earlier.length > 0 && (
        <GlassCard>
          <CardTitle icon={<History size={18} />}>Earlier this week – did you do these?</CardTitle>
          <p className="mb-3 text-xs text-slate-400">Tap ✓ if you did it, or ✕ if you missed it – missed sessions are moved to your next free slot.</p>
          <div className="space-y-4">
            {[...new Set(earlier.map((s) => s.date))].map((d) => (
              <div key={d}>
                <p className="mb-1.5 text-xs font-semibold text-slate-400">{formatISO(d)}</p>
                <DayAgenda lectures={[]} sessions={earlier.filter((s) => s.date === d)} courses={courses} onOpen={setOpen} nowMinutes={24 * 60} />
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {generated && doneCount < 4 && checklist}

      <SessionSheet session={open && (sessions.find((s) => s.id === open.id) ?? null)} courses={courses} topics={topics} onClose={() => setOpen(null)} />
    </div>
  )
}
