/**
 * The backup file format – pure functions only (no database), so they are easy to test.
 *
 * A backup is one JSON file:
 *   { app: 'smarthelp', version: 1, exportedAt: '…', data: { courses, topics, lectures, files, setup, sessions } }
 * Every row keeps its id, so links between rows (topic → file, session → topics) survive a restore.
 */
import type { Course, Lecture, SetupAnswers, StoredFile, StudySession, Topic } from './types'

export const BACKUP_VERSION = 1

export interface BackupData {
  courses: Course[]
  topics: Topic[]
  lectures: Lecture[]
  files: StoredFile[]
  setup: SetupAnswers | null
  sessions: StudySession[]
}

export interface Backup {
  app: 'smarthelp'
  version: number
  exportedAt: string
  data: BackupData
}

export function makeBackup(data: BackupData, now = new Date()): Backup {
  return { app: 'smarthelp', version: BACKUP_VERSION, exportedAt: now.toISOString(), data }
}

/** File name like "smarthelp-backup-2026-12-19.json" (date in Ghana time). */
export function backupFileName(todayISO: string) {
  return `smarthelp-backup-${todayISO}.json`
}

export type ParseResult = { ok: true; backup: Backup; summary: string } | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isDate = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v: unknown) => isStr(v) && /^\d{2}:\d{2}$/.test(v)

/** Checks each row of a list; returns the index of the first bad row, or -1. */
function firstBad(list: unknown[], check: (r: Record<string, unknown>) => boolean) {
  return list.findIndex((r) => !isObj(r) || !check(r))
}

/**
 * Reads the text of a backup file and checks it carefully before anything is replaced.
 * Returns a friendly error message if the file isn't a SmartHelp backup or is damaged.
 */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: "This file isn't valid JSON – pick a file that SmartHelp downloaded." }
  }
  if (!isObj(raw) || raw.app !== 'smarthelp') return { ok: false, error: "This isn't a SmartHelp backup file." }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION)
    return { ok: false, error: 'This backup was made by a newer SmartHelp. Refresh the page to update, then try again.' }
  const d = raw.data
  if (!isObj(d)) return { ok: false, error: 'The backup has no data in it.' }

  const lists = ['courses', 'topics', 'lectures', 'files', 'sessions'] as const
  for (const k of lists) if (!Array.isArray(d[k])) return { ok: false, error: `The backup is damaged (missing ${k}).` }
  const courses = d.courses as unknown[]
  const topics = d.topics as unknown[]
  const lectures = d.lectures as unknown[]
  const files = d.files as unknown[]
  const sessions = d.sessions as unknown[]

  const checks: [string, unknown[], (r: Record<string, unknown>) => boolean][] = [
    ['course', courses, (r) => isStr(r.code) && r.code.length > 0],
    ['topic', topics, (r) => typeof r.id === 'number' && isStr(r.courseCode) && isStr(r.title)],
    ['lecture', lectures, (r) => typeof r.id === 'number' && isStr(r.courseCode) && typeof r.day === 'number' && r.day >= 0 && r.day <= 6 && isTime(r.start) && isTime(r.end)],
    ['file', files, (r) => typeof r.id === 'number' && isStr(r.name) && Array.isArray(r.pages)],
    ['session', sessions, (r) => typeof r.id === 'number' && isDate(r.date) && isTime(r.start) && isTime(r.end) && isStr(r.courseCode) && ['planned', 'done', 'missed'].includes(r.status as string)],
  ]
  for (const [name, list, check] of checks) {
    const bad = firstBad(list, check)
    if (bad >= 0) return { ok: false, error: `The backup is damaged (${name} #${bad + 1} looks wrong).` }
  }
  const setup = d.setup ?? null
  if (setup !== null && (!isObj(setup) || setup.key !== 'main' || !isObj(setup.done)))
    return { ok: false, error: 'The backup is damaged (setup answers look wrong).' }

  const backup: Backup = {
    app: 'smarthelp',
    version: raw.version,
    exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
    data: { courses, topics, lectures, files, sessions, setup } as BackupData,
  }
  const done = backup.data.sessions.filter((s) => s.status === 'done').length
  const summary = `${courses.length} courses, ${lectures.length} lectures, ${files.length} files, ${topics.length} topics, ${sessions.length} study sessions (${done} done)`
  return { ok: true, backup, summary }
}

/** Setup answers after "Reset semester": routine & preferences kept, semester-specific things cleared. */
export function resetSetup(old: SetupAnswers): SetupAnswers {
  const s: SetupAnswers = { ...old, done: { timetable: false, notes: false, questions: false, generated: false } }
  delete s.semesterStart
  delete s.semesterEnd
  delete s.isSample
  delete s.planHash
  delete s.generatedAt
  return s
}
