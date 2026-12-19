/** Per-course answers: name, midsem & exam dates, difficulty – plus its topics (mark hard ones). */
import { useState } from 'react'
import { ChevronDown, Plus, Star, Trash2 } from 'lucide-react'
import { addTopic, deleteCourse, deleteTopic, ensureCourse, renameCourseCode, updateCourse, updateTopic, useCourses, useTopics } from '../../data/store'
import type { Course, Difficulty, Topic } from '../../data/types'
import { Field, Input, Select } from '../ui/Field'
import { Button } from '../ui/Button'

export function CourseEditor() {
  const courses = useCourses()
  const topics = useTopics()
  const [newCode, setNewCode] = useState('')

  return (
    <div className="space-y-3">
      {!courses.length && <p className="text-sm text-slate-400">No courses yet – they're added automatically from your timetable and notes, or add one below.</p>}
      {courses.map((c) => (
        <CourseRow key={c.code} course={c} topics={topics.filter((t) => t.courseCode === c.code).sort((a, b) => a.order - b.order)} />
      ))}
      <div className="flex gap-2 pt-1">
        <Input value={newCode} placeholder="Add a course code, e.g. EE 251" onChange={(e) => setNewCode(e.target.value.toUpperCase())} />
        <Button
          variant="secondary"
          disabled={!newCode.trim()}
          onClick={() => {
            void ensureCourse(newCode.trim())
            setNewCode('')
          }}
        >
          <Plus size={16} /> Add
        </Button>
      </div>
    </div>
  )
}

function CourseRow({ course, topics }: { course: Course; topics: Topic[] }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState(course.code)
  const [topicText, setTopicText] = useState('')
  const hard = topics.filter((t) => t.hard).length

  return (
    <div className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[8rem_1fr_9.5rem_9.5rem_8rem]">
        <Field label="Code" className="order-1 sm:order-none">
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onBlur={() => code !== course.code && renameCourseCode(course.code, code)} style={{ borderLeft: `4px solid ${course.color}` }} />
        </Field>
        <Field label="Course name" className="order-3 col-span-2 sm:order-none sm:col-span-1">
          <Input defaultValue={course.name} placeholder="e.g. Electric Circuits II" onBlur={(e) => updateCourse(course.code, { name: e.target.value.trim() })} />
        </Field>
        <Field label="Midsem date" className="order-4 sm:order-none">
          <Input type="date" value={course.midsemDate ?? ''} onChange={(e) => updateCourse(course.code, { midsemDate: e.target.value || undefined })} />
        </Field>
        <Field label="Exam date" className="order-5 sm:order-none">
          <Input type="date" value={course.examDate ?? ''} onChange={(e) => updateCourse(course.code, { examDate: e.target.value || undefined })} />
        </Field>
        <Field label="How hard?" className="order-2 sm:order-none">
          <Select value={course.difficulty} onChange={(e) => updateCourse(course.code, { difficulty: e.target.value as Difficulty })}>
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
          </Select>
        </Field>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-10 items-center gap-1 text-sm text-gold-light">
          <ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
          {topics.length} topics{hard ? ` · ${hard} hard` : ''}
        </button>
        <button
          type="button"
          onClick={() => confirm(`Delete ${course.code}, its topics and its classes?`) && deleteCourse(course.code)}
          className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs text-slate-400 hover:text-red-300"
        >
          <Trash2 size={14} /> Delete course
        </button>
      </div>

      {open && (
        <div className="mt-2 space-y-1.5">
          {topics.map((t) => (
            <div key={t.id} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t.hard ? 'Marked hard' : 'Mark as hard'}
                aria-pressed={t.hard}
                onClick={() => updateTopic(t.id!, { hard: !t.hard })}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${t.hard ? 'bg-gold/20 text-gold' : 'text-slate-500 hover:text-gold'}`}
              >
                <Star size={17} fill={t.hard ? 'currentColor' : 'none'} />
              </button>
              <Input defaultValue={t.title} onBlur={(e) => e.target.value.trim() && updateTopic(t.id!, { title: e.target.value.trim() })} />
              <button type="button" aria-label="Delete topic" onClick={() => deleteTopic(t.id!)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-300">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              value={topicText}
              placeholder="Add a topic"
              onChange={(e) => setTopicText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && topicText.trim()) {
                  void addTopic(course.code, topicText.trim())
                  setTopicText('')
                }
              }}
            />
            <Button
              variant="secondary"
              aria-label="Add topic"
              onClick={() => {
                if (topicText.trim()) void addTopic(course.code, topicText.trim())
                setTopicText('')
              }}
            >
              <Plus size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
