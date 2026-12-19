/**
 * The week view: lectures and study sessions side by side.
 * Grid view (drag to move) or list view (default on phones). Export to calendar, or print.
 */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, LayoutGrid, List, Printer } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { GlassCard } from '../components/ui/GlassCard'
import { Button } from '../components/ui/Button'
import { toast } from '../components/ui/toastStore'
import { WeekGrid, type GridBlock } from '../components/timetable/WeekGrid'
import { DayAgenda } from '../components/plan/DayAgenda'
import { SessionSheet } from '../components/plan/SessionSheet'
import { PlanBanner } from '../components/plan/PlanBanner'
import { usePlanData } from '../components/plan/usePlanData'
import { KIND_LABEL } from '../components/plan/sessionMeta'
import { useMediaQuery } from '../lib/media'
import { addDays, dayIndexOf, formatISO, mondayOf } from '../lib/time'
import { DAY_NAMES, type DayIndex, type StudySession } from '../data/types'
import { loadClashContext, moveSession } from '../data/store'
import { findClash } from '../planner/calendar'
import { buildIcs, downloadFile } from '../planner/ics'
import { fromHHMM, toHHMM } from '../parsing/timetable'

export default function WeekPage() {
  const data = usePlanData()
  const { courses, topics, sessions, today, now, lecturesOn, exams, range } = data
  const [params, setParams] = useSearchParams()
  const weekStart = mondayOf(params.get('w') ?? today)
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const phone = useMediaQuery('(max-width: 767px)')
  const [view, setView] = useState<'grid' | 'list' | null>(null)
  const shownView = view ?? (phone ? 'list' : 'grid')
  const [open, setOpen] = useState<StudySession | null>(null)

  const color = (code: string) => courses.find((c) => c.code === code)?.color ?? '#d4af37'
  const weekSessions = sessions.filter((s) => s.date >= dates[0] && s.date <= dates[6])
  const visibleSessions = weekSessions.filter((s) => s.status !== 'missed')
  const todayIndex = dates.indexOf(today)

  const blocks: GridBlock[] = [
    ...dates.flatMap((d, i) => lecturesOn(d).map((l) => ({ id: `l${l.id}-${d}`, day: i as DayIndex, start: l.start, end: l.end, title: l.courseCode, subtitle: l.venue || 'Lecture', color: color(l.courseCode), variant: 'lecture' as const }))),
    ...visibleSessions.map((s) => ({ id: s.id!, day: dayIndexOf(s.date) as DayIndex, start: s.start, end: s.end, title: s.title.replace(/^(Study|Revise|Review|Read ahead): /, ''), subtitle: s.courseCode, color: color(s.courseCode), variant: 'session' as const, status: s.status, draggable: s.status === 'planned' })),
  ]
  const allDay = exams.filter((e) => e.date >= dates[0] && e.date <= dates[6]).map((e) => ({ day: dayIndexOf(e.date), label: `${e.course.code} ${e.kind}`, color: e.course.color }))

  const onMove = async (b: GridBlock, day: number, startMin: number) => {
    const s = sessions.find((x) => x.id === b.id)
    if (!s) return
    const date = dates[day]
    const start = toHHMM(startMin)
    const end = toHHMM(startMin + fromHHMM(s.end) - fromHHMM(s.start))
    const clash = findClash(date, start, end, await loadClashContext(), s.id)
    if (clash) return toast(`Can't move it there. ${clash}`, undefined, 6000)
    await moveSession(s.id!, date, start, end)
    toast(`Moved to ${DAY_NAMES[day]} at ${start}.`, { label: 'Undo', run: () => void moveSession(s.id!, s.date, s.start, s.end) })
  }

  const exportIcs = () => {
    const upcoming = sessions.filter((s) => s.date >= today && s.status === 'planned')
    if (!upcoming.length) return toast('There are no upcoming sessions to export yet.')
    const ics = buildIcs({ sessions: upcoming, courses, lectures: data.lectures, teaching: { start: today > range.start ? today : range.start, end: range.teachingEnd } })
    downloadFile('smarthelp-study-plan.ics', ics)
    toast(`Exported ${upcoming.length} sessions, your lectures and exam dates. Open the file to add them to your calendar.`, undefined, 7000)
  }

  // In the list view, jump to today's card when the page opens.
  useEffect(() => {
    if (shownView !== 'list') return
    const t = setTimeout(() => document.getElementById('day-today')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150)
    return () => clearTimeout(t)
  }, [shownView, weekStart])

  const go = (days: number) => setParams({ w: addDays(weekStart, days) })
  const planned = visibleSessions.length
  const doneCount = weekSessions.filter((s) => s.status === 'done').length
  const minutes = visibleSessions.reduce((m, s) => m + fromHHMM(s.end) - fromHHMM(s.start), 0)

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={weekStart === mondayOf(today) ? 'This week' : `Week of ${formatISO(weekStart, false)}`}
          subtitle={`${planned} sessions · ${Math.round((minutes / 60) * 10) / 10} h of study · ${doneCount} done`}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={exportIcs} title="Download a calendar file for Google Calendar, Apple Calendar or Outlook">
                <CalendarPlus size={16} /> Add to calendar
              </Button>
              <Button variant="ghost" onClick={() => window.print()}>
                <Printer size={16} /> Print / PDF
              </Button>
            </div>
          }
        />
        <PlanBanner />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button variant="ghost" aria-label="Previous week" onClick={() => go(-7)} className="px-3">
              <ChevronLeft size={18} />
            </Button>
            <Button variant="ghost" onClick={() => setParams({})} disabled={weekStart === mondayOf(today)}>
              <CalendarDays size={16} /> Today
            </Button>
            <Button variant="ghost" aria-label="Next week" onClick={() => go(7)} className="px-3">
              <ChevronRight size={18} />
            </Button>
          </div>
          <span className="text-sm text-slate-400">
            {formatISO(dates[0], false)} – {formatISO(dates[6], false)}
          </span>
          <div className="ml-auto flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10" role="group" aria-label="View">
            {(['grid', 'list'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={shownView === v}
                onClick={() => setView(v)}
                className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm ${shownView === v ? 'bg-gold text-ink font-semibold' : 'text-slate-300 hover:text-white'}`}
              >
                {v === 'grid' ? <LayoutGrid size={15} /> : <List size={15} />} {v === 'grid' ? 'Grid' : 'List'}
              </button>
            ))}
          </div>
        </div>

        {shownView === 'grid' ? (
          <GlassCard className="p-2 sm:p-3">
            <WeekGrid
              blocks={blocks}
              dates={dates}
              todayIndex={todayIndex >= 0 ? todayIndex : undefined}
              nowMinutes={now}
              allDay={allDay}
              onMove={onMove}
              onBlockClick={(b) => {
                const s = sessions.find((x) => x.id === b.id)
                if (s) setOpen(s)
              }}
              emptyHint="Nothing planned this week."
            />
            <p className="mt-2 px-1 text-xs text-slate-500">
              Dashed boxes are lectures. Drag a study session to move it{phone ? ' (press and hold first)' : ''}, or tap it for details.
            </p>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {dates.map((d, i) => {
              const daySessions = weekSessions.filter((s) => s.date === d)
              const dayExams = exams.filter((e) => e.date === d)
              return (
                <GlassCard key={d} id={d === today ? 'day-today' : undefined} className={`scroll-mt-20 p-4 ${d === today ? 'ring-1 ring-gold/40' : ''}`}>
                  <h2 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span className={d === today ? 'text-gold-light' : 'text-slate-200'}>{DAY_NAMES[i]}</span>
                    <span className="font-normal text-slate-500">{formatISO(d, false)}</span>
                    {d === today && <span className="rounded-full bg-gold px-2 text-xs text-ink">Today</span>}
                    {dayExams.map((e) => (
                      <span key={e.kind + e.course.code} className="rounded-full px-2 text-xs font-semibold text-ink" style={{ background: e.course.color }}>
                        {e.course.code} {e.kind}
                      </span>
                    ))}
                  </h2>
                  <DayAgenda lectures={lecturesOn(d)} sessions={daySessions} courses={courses} onOpen={setOpen} nowMinutes={d === today ? now : undefined} compact />
                </GlassCard>
              )
            })}
          </div>
        )}
      </div>

      {/* Printed version: a clean black-on-white table of the week (put straight into <body>). */}
      {createPortal(<div className="print-only">
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>SmartHelp – study plan</h1>
        <p style={{ marginBottom: 12 }}>
          {formatISO(dates[0])} – {formatISO(dates[6])}
        </p>
        {dates.map((d, i) => {
          const rows = [
            ...lecturesOn(d).map((l) => ({ t: l.start, e: l.end, what: `${l.courseCode} lecture${l.venue ? ` (${l.venue})` : ''}`, kind: 'Lecture', done: '' })),
            ...weekSessions.filter((s) => s.date === d && s.status !== 'missed').map((s) => ({ t: s.start, e: s.end, what: `${s.courseCode} – ${s.title}`, kind: KIND_LABEL[s.kind], done: s.status === 'done' ? '✓' : '☐' })),
          ].sort((a, b) => a.t.localeCompare(b.t))
          return (
            <section key={d} className="print-day">
              <h2>
                {DAY_NAMES[i]} {formatISO(d, false)}
                {exams.filter((e) => e.date === d).map((e) => ` · ${e.course.code} ${e.kind.toUpperCase()}`)}
              </h2>
              {rows.length ? (
                <table>
                  <tbody>
                    {rows.map((r, k) => (
                      <tr key={k}>
                        <td style={{ width: 28 }}>{r.done}</td>
                        <td style={{ width: 110 }}>
                          {r.t}–{r.e}
                        </td>
                        <td>{r.what}</td>
                        <td style={{ width: 120 }}>{r.kind}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>Free day</p>
              )}
            </section>
          )
        })}
      </div>, document.body)}

      <SessionSheet session={open && (sessions.find((s) => s.id === open.id) ?? null)} courses={courses} topics={topics} onClose={() => setOpen(null)} />
    </>
  )
}
