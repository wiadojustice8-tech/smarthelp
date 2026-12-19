/**
 * Reading and saving data. Components use the `use…` hooks (they update automatically
 * when the database changes) and call the functions below to save.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { db, requestPersistentStorage } from './db'
import { nextCourseColor } from './colors'
import { DEFAULT_SETUP, type Course, type Lecture, type SetupAnswers, type StoredFile, type StudySession, type Topic } from './types'
import { nowMinutes, todayISO } from '../lib/time'
import { semesterRange } from '../planner/calendar'
import type { LectureDraft } from '../parsing/timetable'

/* ───────── Hooks ───────── */

export function useSetup(): { setup: SetupAnswers; loading: boolean } {
  const row = useLiveQuery(() => db.setup.get('main').then((r) => r ?? null), [])
  return { setup: row ? { ...DEFAULT_SETUP, ...row, done: { ...DEFAULT_SETUP.done, ...row.done } } : DEFAULT_SETUP, loading: row === undefined }
}

export const useCourses = () => useLiveQuery(() => db.courses.toArray(), []) ?? []
export const useLectures = () => useLiveQuery(() => db.lectures.toArray(), []) ?? []
export const useTopics = () => useLiveQuery(() => db.topics.orderBy('id').toArray(), []) ?? []
export const useFiles = () => useLiveQuery(() => db.files.orderBy('addedAt').reverse().toArray(), []) ?? []
export const useSessions = () => useLiveQuery(() => db.sessions.orderBy('date').toArray(), [])

/* ───────── Setup answers ───────── */

export async function updateSetup(patch: Partial<SetupAnswers>) {
  const current = (await db.setup.get('main')) ?? DEFAULT_SETUP
  await db.setup.put({ ...current, ...patch, key: 'main' })
}

export async function markDone(step: keyof SetupAnswers['done'], value = true) {
  const current = (await db.setup.get('main')) ?? DEFAULT_SETUP
  await db.setup.put({ ...current, done: { ...current.done, [step]: value } })
}

/* ───────── Courses ───────── */

/** Creates the course if it's new; fills in a missing name if it exists. */
export async function ensureCourse(code: string, name = '') {
  const existing = await db.courses.get(code)
  if (existing) {
    if (!existing.name && name) await db.courses.update(code, { name })
    return
  }
  const used = (await db.courses.toArray()).map((c) => c.color)
  await db.courses.put({ code, name, color: nextCourseColor(used), difficulty: 'normal' })
}

export const updateCourse = (code: string, patch: Partial<Course>) => db.courses.update(code, patch)

/** Renames a course code everywhere (topics, lectures, files). */
export async function renameCourseCode(oldCode: string, newCode: string) {
  newCode = newCode.trim().toUpperCase()
  if (!newCode || newCode === oldCode) return
  await db.transaction('rw', [db.courses, db.topics, db.lectures, db.files], async () => {
    const c = await db.courses.get(oldCode)
    if (!c) return
    await db.courses.delete(oldCode)
    if (!(await db.courses.get(newCode))) await db.courses.put({ ...c, code: newCode })
    await db.topics.where('courseCode').equals(oldCode).modify({ courseCode: newCode })
    await db.lectures.where('courseCode').equals(oldCode).modify({ courseCode: newCode })
    await db.files.where('courseCode').equals(oldCode).modify({ courseCode: newCode })
  })
}

export async function deleteCourse(code: string) {
  await db.transaction('rw', [db.courses, db.topics, db.lectures], async () => {
    await db.courses.delete(code)
    await db.topics.where('courseCode').equals(code).delete()
    await db.lectures.where('courseCode').equals(code).delete()
  })
}

/* ───────── Notes ───────── */

export interface NotesToSave {
  file: Omit<StoredFile, 'id' | 'courseCode' | 'kind'>
  courseCode: string
  courseName: string
  topics: { title: string; hard: boolean }[]
}

export async function saveNotes(n: NotesToSave) {
  const code = n.courseCode.trim().toUpperCase()
  await db.transaction('rw', [db.files, db.courses, db.topics, db.setup], async () => {
    await ensureCourse(code, n.courseName.trim())
    const fileId = await db.files.add({ ...n.file, kind: 'notes', courseCode: code })
    const existing = await db.topics.where('courseCode').equals(code).toArray()
    const known = new Set(existing.map((t) => t.title.toLowerCase()))
    let order = existing.reduce((m, t) => Math.max(m, t.order), -1) + 1
    for (const t of n.topics) {
      if (!t.title.trim() || known.has(t.title.trim().toLowerCase())) continue
      await db.topics.add({ courseCode: code, title: t.title.trim(), hard: t.hard, order: order++, fileId })
    }
    await markDone('notes')
  })
  void requestPersistentStorage()
}

export const updateTopic = (id: number, patch: Partial<Topic>) => db.topics.update(id, patch)
export const deleteTopic = (id: number) => db.topics.delete(id)
export async function addTopic(courseCode: string, title: string) {
  const existing = await db.topics.where('courseCode').equals(courseCode).toArray()
  await db.topics.add({ courseCode, title, hard: false, order: existing.reduce((m, t) => Math.max(m, t.order), -1) + 1 })
}

export async function deleteFile(id: number, alsoTopics: boolean) {
  await db.transaction('rw', [db.files, db.topics], async () => {
    await db.files.delete(id)
    if (alsoTopics) await db.topics.where('fileId').equals(id).delete()
  })
}

/* ───────── Lectures ───────── */

export async function saveLectures(drafts: LectureDraft[], names: Record<string, string>, mode: 'replace' | 'add', file?: Omit<StoredFile, 'id' | 'kind'>) {
  await db.transaction('rw', [db.lectures, db.courses, db.files, db.setup], async () => {
    if (mode === 'replace') await db.lectures.clear()
    for (const d of drafts) {
      const code = d.courseCode.trim().toUpperCase()
      if (!code) continue
      await ensureCourse(code, names[code] ?? '')
      await db.lectures.add({ ...d, courseCode: code, venue: d.venue.trim() })
    }
    if (file) await db.files.add({ ...file, kind: 'timetable' })
    await markDone('timetable')
  })
  void requestPersistentStorage()
}

export async function addLecture(l: Omit<Lecture, 'id'>) {
  if (l.courseCode.trim()) await ensureCourse(l.courseCode.trim())
  return db.lectures.add(l)
}
export async function updateLecture(id: number, patch: Partial<Lecture>) {
  if (patch.courseCode?.trim()) await ensureCourse(patch.courseCode.trim())
  return db.lectures.update(id, patch)
}
export const deleteLecture = (id: number) => db.lectures.delete(id)

/* ───────── Whole database ───────── */

export async function clearAllData() {
  await db.transaction('rw', [db.courses, db.topics, db.lectures, db.files, db.setup, db.sessions], async () => {
    await Promise.all([db.courses.clear(), db.topics.clear(), db.lectures.clear(), db.files.clear(), db.setup.clear(), db.sessions.clear()])
  })
}

export async function loadSampleSemester() {
  const { buildSample } = await import('./sample')
  const s = buildSample()
  await clearAllData()
  await db.transaction('rw', [db.courses, db.topics, db.lectures, db.files, db.setup], async () => {
    await db.courses.bulkPut(s.courses)
    await db.lectures.bulkAdd(s.lectures)
    for (const f of s.files) {
      const fileId = await db.files.add(f.file)
      await db.topics.bulkAdd(f.topics.map((t) => ({ ...t, fileId })))
    }
    await db.setup.put(s.setup)
  })
}

/* ───────── Study plan ───────── */

async function loadAll() {
  const [row, courses, lectures, topics, sessions] = await Promise.all([db.setup.get('main'), db.courses.toArray(), db.lectures.toArray(), db.topics.toArray(), db.sessions.toArray()])
  const setup = row ? { ...DEFAULT_SETUP, ...row, done: { ...DEFAULT_SETUP.done, ...row.done } } : DEFAULT_SETUP
  return { setup, courses, lectures, topics, sessions }
}

/**
 * Builds (or re-builds) the study plan from today on.
 * Keeps sessions you've done or missed, sessions in the past, and sessions you moved yourself.
 * Returns how many sessions were planned.
 */
export async function generateAndSavePlan(): Promise<{ count: number; until?: string }> {
  const { generatePlan } = await import('../planner/generate')
  const { planFingerprint } = await import('../planner/fingerprint')
  const { setup, courses, lectures, topics, sessions } = await loadAll()
  const today = todayISO()
  const now = nowMinutes()
  const isPast = (s: StudySession) => s.date < today || (s.date === today && s.start <= toClock(now))
  const kept = sessions.filter((s) => s.status !== 'planned' || s.pinned || isPast(s))
  const fresh = generatePlan({ setup, courses, lectures, topics, kept, today, nowMinutes: now })
  await db.transaction('rw', [db.sessions, db.setup], async () => {
    await db.sessions.bulkDelete(sessions.filter((s) => !kept.includes(s)).map((s) => s.id!))
    await db.sessions.bulkAdd(fresh)
    await db.setup.put({ ...setup, done: { ...setup.done, generated: true }, planHash: planFingerprint(setup, courses, lectures, topics), generatedAt: Date.now() })
  })
  return { count: fresh.length, until: fresh.at(-1)?.date }
}

const toClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** True when lectures, topics, dates or answers changed since the plan was made. */
export function usePlanOutdated(): boolean {
  return (
    useLiveQuery(async () => {
      const { setup, courses, lectures, topics } = await loadAll()
      if (!setup.done.generated || !setup.planHash) return false
      const { planFingerprint } = await import('../planner/fingerprint')
      return planFingerprint(setup, courses, lectures, topics) !== setup.planHash
    }, []) ?? false
  )
}

export async function markSessionDone(id: number) {
  await db.sessions.update(id, { status: 'done', completedAt: Date.now() })
}

export async function markSessionPlanned(id: number) {
  await db.sessions.update(id, { status: 'planned', completedAt: undefined })
}

/**
 * Marks a session as missed and books a replacement in the next free slot.
 * Returns the new date/time, or null if nothing was free in the next week.
 */
export async function markSessionMissed(id: number): Promise<{ date: string; start: string } | null> {
  const { findNewSlot } = await import('../planner/reschedule')
  const { setup, courses, lectures, sessions } = await loadAll()
  const missed = sessions.find((s) => s.id === id)
  if (!missed) return null
  const after = sessions.map((s) => (s.id === id ? { ...s, status: 'missed' as const } : s))
  const slot = findNewSlot(missed, { setup, courses, lectures, sessions: after, today: todayISO(), nowMinutes: nowMinutes() })
  await db.transaction('rw', db.sessions, async () => {
    await db.sessions.update(id, { status: 'missed' })
    if (slot) {
      const { id: _old, ...rest } = missed
      void _old
      await db.sessions.add({ ...rest, ...slot, status: 'planned', pinned: false, rescheduledFrom: id, completedAt: undefined, reason: `Moved here because you missed it on ${missed.date} at ${missed.start}. ${missed.reason}` })
    }
  })
  return slot
}

/** Moves a session to a new date/time you picked. It stays there if the plan is re-built. */
export async function moveSession(id: number, date: string, start: string, end: string) {
  await db.sessions.update(id, { date, start, end, pinned: true })
}

export const deleteSession = (id: number) => db.sessions.delete(id)

/** The things the "does this time clash?" check needs. */
export async function loadClashContext() {
  const { setup, courses, lectures, sessions } = await loadAll()
  return { setup, lectures, sessions, range: semesterRange(setup, courses, todayISO()) }
}
