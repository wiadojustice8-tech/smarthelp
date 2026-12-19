/**
 * The setup wizard:
 *   1. Timetable  2. Notes  3. Questions (semester, courses & exams, routine, study style)  4. Generate
 * Every answer is saved as you go, so you can leave and come back.
 */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Wand2 } from 'lucide-react'
import { GlassCard } from '../components/ui/GlassCard'
import { Button } from '../components/ui/Button'
import { Dropzone } from '../components/upload/Dropzone'
import { DraftList } from '../components/upload/DraftList'
import { SavedFiles } from '../components/upload/SavedFiles'
import { addFiles } from '../components/upload/uploadQueue'
import { WeekGrid } from '../components/timetable/WeekGrid'
import { CourseEditor } from '../components/setup/CourseEditor'
import { RoutineForm, SemesterForm, StudyForm } from '../components/setup/QuestionForms'
import { markDone, useCourses, useFiles, useLectures, useSetup, useTopics } from '../data/store'
import { buildPlanWithToast } from '../components/plan/sessionMeta'

const STEPS = [
  { stage: 0, title: 'Upload your lecture timetable', sub: 'A PDF, photo or screenshot of your weekly timetable.' },
  { stage: 1, title: 'Upload your lecture notes', sub: 'PDF slides or PowerPoint. Add as many as you like – you can add more later.' },
  { stage: 2, title: 'When is your semester?', sub: 'Question 1 of 4' },
  { stage: 2, title: 'Your courses, midsems and exams', sub: 'Question 2 of 4 – add dates for each course, and mark hard courses and topics.' },
  { stage: 2, title: 'Your daily routine', sub: 'Question 3 of 4' },
  { stage: 2, title: 'How you like to study', sub: 'Question 4 of 4' },
  { stage: 3, title: 'Ready to build your study timetable', sub: 'Check the summary below.' },
]
const STAGES = ['Timetable', 'Notes', 'Questions', 'Generate']

export default function SetupPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const step = Math.min(STEPS.length - 1, Math.max(0, Number(params.get('step') ?? 0)))
  const go = (s: number) => {
    setParams({ step: String(s) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const { stage, title, sub } = STEPS[step]

  useEffect(() => {
    if (step === STEPS.length - 1) void markDone('questions')
  }, [step])

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Stage indicator */}
      <ol className="flex items-center gap-2">
        {STAGES.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${i < stage ? 'bg-gold text-ink' : i === stage ? 'bg-gradient-to-br from-gold to-royal-light text-ink ring-glow' : 'bg-white/10 text-slate-400'}`}>
              {i < stage ? <Check size={15} /> : i + 1}
            </span>
            <span className={`hidden text-sm sm:block ${i === stage ? 'text-white' : 'text-slate-400'}`}>{s}</span>
            {i < STAGES.length - 1 && <span className={`h-px flex-1 ${i < stage ? 'bg-gold/60' : 'bg-white/10'}`} />}
          </li>
        ))}
      </ol>

      <header>
        <h1 className="text-2xl font-bold sm:text-3xl"><span className="text-gradient">{title}</span></h1>
        <p className="mt-1 text-sm text-slate-400">{sub}</p>
      </header>

      {step === 0 && <TimetableStep />}
      {step === 1 && <NotesStep />}
      {step === 2 && <GlassCard><SemesterForm /></GlassCard>}
      {step === 3 && <GlassCard><CourseEditor /></GlassCard>}
      {step === 4 && <GlassCard><RoutineForm /></GlassCard>}
      {step === 5 && <GlassCard><StudyForm /></GlassCard>}
      {step === 6 && <Summary go={go} />}

      <nav className="flex items-center justify-between gap-3 pt-2">
        <Button variant="ghost" onClick={() => (step === 0 ? navigate('/') : go(step - 1))}>
          <ArrowLeft size={16} /> {step === 0 ? 'Home' : 'Back'}
        </Button>
        {step < STEPS.length - 1 && (
          <Button onClick={() => go(step + 1)}>
            {step <= 1 ? 'Next' : 'Continue'} <ArrowRight size={16} />
          </Button>
        )}
      </nav>
    </div>
  )
}

function TimetableStep() {
  const lectures = useLectures()
  const courses = useCourses()
  return (
    <div className="space-y-4">
      <GlassCard className="p-2">
        <Dropzone formats="timetable" title="Drop your timetable here" onFiles={(f) => addFiles(f, 'timetable')} />
      </GlassCard>
      <DraftList allowKindSwitch={false} />
      {lectures.length > 0 && (
        <GlassCard>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <Check size={16} className="mr-1 inline text-gold" /> Your timetable has <b>{lectures.length} classes</b>.
            </p>
            <Link to="/timetable" className="text-sm text-gold-light hover:underline">Edit on the Lectures page →</Link>
          </div>
          <WeekGrid blocks={lectures.map((l) => ({ id: l.id!, day: l.day, start: l.start, end: l.end, title: l.courseCode, subtitle: l.venue, color: courses.find((c) => c.code === l.courseCode)?.color ?? '#d4af37' }))} />
        </GlassCard>
      )}
      <p className="text-center text-xs text-slate-500">
        No file? <Link to="/timetable" className="text-gold-light hover:underline">Type your classes in by hand</Link>.
      </p>
    </div>
  )
}

function NotesStep() {
  return (
    <div className="space-y-4">
      <GlassCard className="p-2">
        <Dropzone formats="notes" title="Drop your lecture slides here" hint="You can select several files at once" onFiles={(f) => addFiles(f, 'notes')} />
      </GlassCard>
      <DraftList allowKindSwitch={false} />
      <SavedNotes />
    </div>
  )
}

function SavedNotes() {
  const count = useFiles().filter((f) => f.kind === 'notes').length
  return (
    <GlassCard>
      <p className="mb-1 text-sm font-semibold">Saved notes ({count})</p>
      <SavedFiles kind="notes" />
      {!count && <p className="mt-2 text-xs text-slate-500">Nothing here yet? That's OK – you can still type topics in the next steps.</p>}
    </GlassCard>
  )
}

function Summary({ go }: { go: (s: number) => void }) {
  const { setup } = useSetup()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const generate = async () => {
    setBusy(true)
    try {
      await buildPlanWithToast()
      navigate('/week')
    } finally {
      setBusy(false)
    }
  }
  const courses = useCourses()
  const lectures = useLectures()
  const topics = useTopics()
  const missingDates = courses.filter((c) => !c.midsemDate || !c.examDate)
  const rows: [string, string, number, boolean][] = [
    ['Classes in your timetable', `${lectures.length}`, 0, lectures.length > 0],
    ['Courses', `${courses.length}`, 3, courses.length > 0],
    ['Topics', `${topics.length} (${topics.filter((t) => t.hard).length} marked hard)`, 3, topics.length > 0],
    ['Semester dates', setup.semesterStart && setup.semesterEnd ? `${setup.semesterStart} → ${setup.semesterEnd}` : 'Not set', 2, !!(setup.semesterStart && setup.semesterEnd)],
    ['Exam dates', missingDates.length ? `${missingDates.length} course(s) missing a date` : 'All set', 3, !missingDates.length && courses.length > 0],
    ['Sleep', `${setup.sleepTime} → ${setup.wakeTime}`, 4, true],
    ['Study', `${setup.weekdayHours} h weekdays, ${setup.weekendHours} h weekends, ${setup.sessionMinutes}-min sessions`, 5, true],
  ]
  return (
    <GlassCard highlight>
      <ul className="divide-y divide-white/5">
        {rows.map(([label, value, step, ok]) => (
          <li key={label} className="flex items-center gap-3 py-2.5 text-sm">
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${ok ? 'bg-gold/20 text-gold' : 'bg-red-500/20 text-red-300'}`}>{ok ? <Check size={14} /> : '!'}</span>
            <span className="flex-1 text-slate-300">{label}</span>
            <span className="text-right text-slate-100">{value}</span>
            <button type="button" onClick={() => go(step)} className="min-h-9 rounded-lg px-2 text-xs text-gold-light hover:bg-white/5">Edit</button>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-col items-start gap-2">
        <Button disabled={busy || !courses.length} onClick={generate}>
          <Wand2 size={16} className={busy ? 'animate-pulse' : ''} /> {busy ? 'Building your plan…' : setup.done.generated ? 'Re-build my study timetable' : 'Generate my study timetable'}
        </Button>
        <p className="text-xs text-slate-500">
          {!courses.length
            ? 'Add at least one course first.'
            : setup.done.generated
              ? "Re-building keeps sessions you've done, missed or moved yourself."
              : 'You can change any answer later and update the plan.'}
          {!setup.semesterEnd && courses.length > 0 && ' No semester end date yet – the plan runs until your last exam.'}
        </p>
      </div>
    </GlassCard>
  )
}
