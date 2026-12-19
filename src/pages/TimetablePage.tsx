import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { GlassCard } from '../components/ui/GlassCard'
import { WeekGrid } from '../components/timetable/WeekGrid'
import { LectureTable } from '../components/timetable/LectureTable'
import { addLecture, deleteLecture, markDone, updateLecture, useCourses, useLectures } from '../data/store'
import { fromHHMM } from '../parsing/timetable'

export default function TimetablePage() {
  const lectures = useLectures()
  const courses = useCourses()
  const [highlight, setHighlight] = useState<number | null>(null)
  const colorOf = (code: string) => courses.find((c) => c.code === code)?.color ?? '#d4af37'
  const sorted = useMemo(() => [...lectures].sort((a, b) => a.day - b.day || fromHHMM(a.start) - fromHHMM(b.start)), [lectures])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lecture timetable"
        subtitle="Your weekly classes. Changes save automatically."
        actions={
          <Link to="/setup?step=0" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-royal-light/40 bg-royal/25 px-4 text-sm hover:bg-royal/40">
            <Upload size={16} /> Upload timetable
          </Link>
        }
      />
      <GlassCard className="p-2 sm:p-3">
        <WeekGrid
          blocks={lectures.filter((l) => l.courseCode).map((l) => ({ id: l.id!, day: l.day, start: l.start, end: l.end, title: l.courseCode, subtitle: l.venue, color: colorOf(l.courseCode) }))}
          onBlockClick={(b) => {
            setHighlight(Number(b.id))
            document.getElementById(`lecture-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }}
          emptyHint="No classes yet – upload a timetable or add classes below"
        />
      </GlassCard>
      <GlassCard>
        <LectureTable
          rows={sorted.map((l) => ({ ...l, key: l.id! }))}
          courseCodes={courses.map((c) => c.code)}
          highlight={highlight}
          onUpdate={(k, p) => updateLecture(Number(k), p)}
          onDelete={(k) => deleteLecture(Number(k))}
          onAdd={async () => {
            await addLecture({ courseCode: '', day: 0, start: '08:00', end: '09:55', venue: '' })
            await markDone('timetable')
          }}
        />
      </GlassCard>
    </div>
  )
}
