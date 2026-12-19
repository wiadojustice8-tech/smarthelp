/**
 * Reading and saving data. Components use the `use…` hooks (they update automatically
 * when the database changes) and call the functions below to save.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { db, requestPersistentStorage } from './db'
import { nextCourseColor } from './colors'
import { DEFAULT_SETUP, type Course, type Lecture, type SetupAnswers, type StoredFile, type Topic } from './types'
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
  await db.transaction('rw', [db.courses, db.topics, db.lectures, db.files, db.setup], async () => {
    await Promise.all([db.courses.clear(), db.topics.clear(), db.lectures.clear(), db.files.clear(), db.setup.clear()])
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
