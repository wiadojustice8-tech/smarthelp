/** Editable preview of a parsed timetable: fix anything the reader got wrong, then save. */
import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Draft } from './uploadQueue'
import { removeDraft } from './uploadQueue'
import { saveLectures, useCourses, useLectures } from '../../data/store'
import { LectureTable } from '../timetable/LectureTable'
import { WeekGrid } from '../timetable/WeekGrid'
import { Button } from '../ui/Button'
import { COURSE_COLORS } from '../../data/colors'
import type { LectureDraft } from '../../parsing/timetable'

let keySeq = 0

export function TimetableReview({ draft, onSaved }: { draft: Draft; onSaved?: () => void }) {
  const courses = useCourses()
  const existing = useLectures()
  const parsed = draft.timetable!
  const [rows, setRows] = useState(() => parsed.lectures.map((l) => ({ ...l, key: ++keySeq })))
  const [highlight, setHighlight] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const codes = useMemo(() => [...new Set([...courses.map((c) => c.code), ...rows.map((r) => r.courseCode)])].filter(Boolean), [courses, rows])
  const colorOf = (code: string) => courses.find((c) => c.code === code)?.color ?? COURSE_COLORS[codes.indexOf(code) % COURSE_COLORS.length]

  const save = async (mode: 'replace' | 'add') => {
    setSaving(true)
    const clean: LectureDraft[] = rows.filter((r) => r.courseCode.trim()).map(({ key: _key, ...l }) => l)
    await saveLectures(clean, parsed.names, mode, {
      name: draft.file.name,
      format: draft.extract!.format,
      size: draft.file.size,
      addedAt: Date.now(),
      pages: draft.extract!.pages.map((p) => p.text),
    })
    removeDraft(draft.id)
    onSaved?.()
  }

  return (
    <div className="space-y-4">
      {parsed.lectures.length ? (
        <p className="text-sm text-slate-300">
          Found <b className="text-gold-light">{parsed.lectures.length} classes</b>
          {draft.extract!.usedOcr && ' (read from an image – check carefully)'}. Tap a class on the grid to jump to it, then fix anything that's wrong.
        </p>
      ) : (
        <p className="flex gap-2 rounded-xl bg-gold/10 p-3 text-sm text-gold-light">
          <AlertTriangle size={18} className="shrink-0" />
          SmartHelp couldn't find the classes automatically in this file. You can add them by hand below – the text it read is shown underneath to help.
        </p>
      )}

      <div className="rounded-xl bg-ink/40 p-2 ring-1 ring-white/5">
        <WeekGrid
          blocks={rows.filter((r) => r.courseCode).map((r) => ({ id: r.key, day: r.day, start: r.start, end: r.end, title: r.courseCode, subtitle: r.venue, color: colorOf(r.courseCode) }))}
          onBlockClick={(b) => {
            setHighlight(Number(b.id))
            document.getElementById(`lecture-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }}
          emptyHint="No classes yet"
        />
      </div>

      <LectureTable
        rows={rows}
        courseCodes={codes}
        highlight={highlight}
        onUpdate={(k, p) => setRows(rows.map((r) => (r.key === k ? { ...r, ...p } : r)))}
        onDelete={(k) => setRows(rows.filter((r) => r.key !== k))}
        onAdd={() => setRows([...rows, { key: ++keySeq, courseCode: '', day: 0, start: '08:00', end: '09:55', venue: '' }])}
      />

      <details className="rounded-xl bg-white/[0.03] p-3 text-sm">
        <summary className="cursor-pointer text-slate-300">Show the text SmartHelp read</summary>
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap font-sans text-xs text-slate-400">
          {draft.extract!.pages.map((p) => p.text).join('\n\n').slice(0, 5000) || '(no text found)'}
        </pre>
      </details>

      <div className="flex flex-wrap gap-2">
        {existing.length ? (
          <>
            <Button onClick={() => save('replace')} disabled={saving || !rows.length}>Replace my timetable</Button>
            <Button variant="secondary" onClick={() => save('add')} disabled={saving || !rows.length}>Add to my timetable</Button>
          </>
        ) : (
          <Button onClick={() => save('replace')} disabled={saving || !rows.length}>Save timetable</Button>
        )}
        <Button variant="ghost" onClick={() => removeDraft(draft.id)}>Discard</Button>
      </div>
    </div>
  )
}
