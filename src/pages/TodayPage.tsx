import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, Check, Clock, Flame, Hourglass, Sparkles, Wand2 } from 'lucide-react'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { Badge } from '../components/ui/Badge'
import { formatLongDate, greeting } from '../lib/time'

/** The four setup steps. Steps get ticked off in Phase 2–3 once data exists. */
const SETUP_STEPS = [
  { title: 'Upload your lecture timetable', hint: 'PDF, photo or screenshot', icon: CalendarDays, to: '/uploads' },
  { title: 'Upload your lecture notes', hint: 'PDF slides or PowerPoint', icon: BookOpen, to: '/uploads' },
  { title: 'Answer a few questions', hint: 'Semester dates, exams, sleep & study hours', icon: Clock, to: '/uploads' },
  { title: 'Generate your study timetable', hint: 'Spaced reviews + exam prep', icon: Wand2, to: '/uploads' },
]

export default function TodayPage() {
  const done = 0 // becomes real in Phase 2

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="pt-2">
        <p className="text-sm text-slate-400">{formatLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
          {greeting()}, <span className="text-gradient">scholar</span>
        </h1>
        <p className="mt-2 max-w-xl text-slate-400">
          SmartHelp turns your lecture timetable and notes into a study plan that reviews each lecture
          while it's fresh and ramps up before midsems and exams.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Setup checklist */}
        <GlassCard highlight className="lg:col-span-2">
          <CardTitle icon={<Sparkles size={18} />} right={<Badge>{done}/4 done</Badge>}>
            Let's set up your semester
          </CardTitle>
          <ol className="space-y-2">
            {SETUP_STEPS.map((s, i) => (
              <li key={s.title}>
                <Link
                  to={s.to}
                  className="group flex items-center gap-4 rounded-xl p-3 transition hover:bg-white/5"
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${
                      i < done ? 'bg-gold text-ink ring-gold' : 'bg-white/5 text-gold-light ring-white/10'
                    }`}
                  >
                    {i < done ? <Check size={18} /> : <s.icon size={18} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-100">
                      {i + 1}. {s.title}
                    </span>
                    <span className="block text-xs text-slate-400">{s.hint}</span>
                  </span>
                  <ArrowRight size={16} className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-gold" />
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-slate-500">
            Want to look around first? Sample data arrives with Phase 2 – one tap to load a demo semester.
          </p>
        </GlassCard>

        {/* Side stats */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <GlassCard>
            <CardTitle icon={<Flame size={18} />}>Study streak</CardTitle>
            <p className="font-display text-4xl font-bold text-gradient">0 days</p>
            <p className="mt-1 text-xs text-slate-400">Finish a session to start your streak.</p>
          </GlassCard>
          <GlassCard>
            <CardTitle icon={<Hourglass size={18} />}>Next exam</CardTitle>
            <p className="text-sm text-slate-400">No exams added yet.</p>
            <Link to="/exams" className="mt-3 inline-flex items-center gap-1 text-sm text-gold-light hover:underline">
              Exam countdown <ArrowRight size={14} />
            </Link>
          </GlassCard>
        </div>
      </div>

      {/* Today's sessions */}
      <GlassCard>
        <CardTitle icon={<Clock size={18} />}>Today's sessions</CardTitle>
        <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
          Your sessions for today will appear here once your study timetable is generated.
        </div>
      </GlassCard>
    </div>
  )
}
