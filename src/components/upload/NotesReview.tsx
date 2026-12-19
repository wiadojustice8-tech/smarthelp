/** Editable preview of a lecture-notes file: confirm the course and topics before saving. */
import { useState } from 'react'
import { Plus, Star, Trash2 } from 'lucide-react'
import type { Draft } from './uploadQueue'
import { removeDraft } from './uploadQueue'
import { saveNotes, useCourses } from '../../data/store'
import { Field, Input } from '../ui/Field'
import { Button } from '../ui/Button'

export function NotesReview({ draft, onSaved }: { draft: Draft; onSaved?: () => void }) {
  const courses = useCourses()
  const guess = draft.notes!
  const [code, setCode] = useState(guess.courseCode)
  const known = courses.find((c) => c.code === code.trim().toUpperCase())
  const [name, setName] = useState(guess.courseName)
  const [topics, setTopics] = useState(guess.topics.map((t) => ({ title: t, hard: false })))
  const [newTopic, setNewTopic] = useState('')
  const [saving, setSaving] = useState(false)
  const fullText = draft.extract!.pages.map((p) => p.text).join('\n\n')

  const add = () => {
    if (!newTopic.trim()) return
    setTopics([...topics, { title: newTopic.trim(), hard: false }])
    setNewTopic('')
  }

  const save = async () => {
    setSaving(true)
    await saveNotes({
      courseCode: code,
      courseName: name || known?.name || '',
      topics,
      file: { name: draft.file.name, format: draft.extract!.format, size: draft.file.size, addedAt: Date.now(), pages: draft.extract!.pages.map((p) => p.text) },
    })
    removeDraft(draft.id)
    onSaved?.()
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <Field label="Course code" hint={known ? `Matches your course “${known.name || known.code}”` : code ? 'New course' : 'Not found – please type it'}>
          <Input list="course-codes-notes" value={code} placeholder="e.g. EE 251" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <datalist id="course-codes-notes">
            {courses.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </datalist>
        </Field>
        <Field label="Course name">
          <Input value={name} placeholder={known?.name || 'e.g. Electric Circuits II'} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-300">
          Topics found ({topics.length}) – tap <Star size={12} className="inline text-gold" /> for topics you find hard
        </p>
        {!topics.length && <p className="rounded-xl bg-white/[0.03] p-3 text-sm text-slate-400">No topics found. Add them below.</p>}
        <ul className="space-y-1.5">
          {topics.map((t, i) => (
            <li key={i} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t.hard ? 'Marked hard' : 'Mark as hard'}
                aria-pressed={t.hard}
                onClick={() => setTopics(topics.map((x, j) => (j === i ? { ...x, hard: !x.hard } : x)))}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${t.hard ? 'bg-gold/20 text-gold' : 'text-slate-500 hover:text-gold'}`}
              >
                <Star size={18} fill={t.hard ? 'currentColor' : 'none'} />
              </button>
              <Input aria-label={`Topic ${i + 1}`} value={t.title} onChange={(e) => setTopics(topics.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <button type="button" aria-label="Remove topic" onClick={() => setTopics(topics.filter((_, j) => j !== i))} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-300">
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <Input value={newTopic} placeholder="Add a topic" onChange={(e) => setNewTopic(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <Button variant="secondary" onClick={add} aria-label="Add topic"><Plus size={16} /></Button>
        </div>
      </div>

      <details className="rounded-xl bg-white/[0.03] p-3 text-sm">
        <summary className="cursor-pointer text-slate-300">Show the text SmartHelp read ({draft.extract!.pages.length} pages{draft.extract!.usedOcr ? ', read from images' : ''})</summary>
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap font-sans text-xs text-slate-400">{fullText.slice(0, 4000) || '(no text found)'}{fullText.length > 4000 ? '\n…' : ''}</pre>
      </details>

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={!code.trim() || saving}>Save notes</Button>
        <Button variant="ghost" onClick={() => removeDraft(draft.id)}>Discard</Button>
      </div>
    </div>
  )
}
