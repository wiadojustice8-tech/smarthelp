import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, Check, Clock, Flame, FlaskConical, Hourglass, Sparkles, Wand2, X } from 'lucide-react'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { formatLongDate, greeting, todayISO, daysBetween, formatISO } from '../lib/time'
import { clearAllData, loadSampleSemester, useCourses, useLectures, useSetup, useTopics } from '../data/store'

export default function TodayPage() {
  const { setup, loading } = useSetup()
  const courses = useCourses()
  const lectures = useLectures()
  const topics = useTopics()
  const [busy, setBusy] = useState(false)

  const steps = [
    { title: 'Upload your lecture timetable', hint: lectures.length ? `${lectures.length} classes saved` : 'PDF, photo or screenshot', icon: CalendarDays, step: 0, done: setup.done.timetable && lectures.length > 0 },
    { title: 'Upload your lecture notes', hint: topics.length ? `${topics.length} topics across ${courses.length} courses` : 'PDF slides or PowerPoint', icon: BookOpen, step: 1, done: setup.done.notes },
    { title: 'Answer a few questions', hint: 'Semester dates, exams, sleep & study hours', icon: Clock, step: 2, done: setup.done.questions },
    { title: 'Generate your study timetable', hint: 'Spaced reviews + exam prep (Phase 3)', icon: Wand2, step: 6, done: setup.done.generated },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const nextExam = courses
    .flatMap((c) => [c.midsemDate && { code: c.code, kind: 'Midsem', date: c.midsemDate }, c.examDate && { code: c.code, kind: 'Exam', date: c.examDate }])
    .filter((x): x is { code: string; kind: string; date: string } => !!x && x.date >= todayISO())
    .sort((a, b) => a.date.localeCompare(b.date))[0]

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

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
        <p className="mt-2 max-w-xl text-slate-400">
          SmartHelp turns your lecture timetable and notes into a study plan that reviews each lecture while it's fresh and ramps up before midsems and exams.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <GlassCard highlight className="lg:col-span-2">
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

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <GlassCard>
            <CardTitle icon={<Flame size={18} />}>Study streak</CardTitle>
            <p className="font-display text-4xl font-bold text-gradient">0 days</p>
            <p className="mt-1 text-xs text-slate-400">Finish a session to start your streak.</p>
          </GlassCard>
          <GlassCard>
            <CardTitle icon={<Hourglass size={18} />}>Next exam</CardTitle>
            {nextExam ? (
              <>
                <p className="font-display text-3xl font-bold text-gradient">{daysBetween(todayISO(), nextExam.date)} days</p>
                <p className="mt-1 text-sm text-slate-300">{nextExam.code} {nextExam.kind} · {formatISO(nextExam.date)}</p>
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

      <GlassCard>
        <CardTitle icon={<Clock size={18} />}>Today's sessions</CardTitle>
        <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
          Your sessions for today will appear here once your study timetable is generated (Phase 3).
        </div>
      </GlassCard>
    </div>
  )
}
