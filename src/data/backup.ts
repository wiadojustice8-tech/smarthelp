/**
 * Backup, restore and "Reset semester" – the parts that touch the database.
 * The file format itself lives in backupFormat.ts.
 */
import { db } from './db'
import { backupFileName, makeBackup, resetSetup, type Backup } from './backupFormat'
import { downloadFile } from '../planner/ics'
import { todayISO } from '../lib/time'
import { clearChat } from '../components/chat/chatStore'

const LAST_BACKUP_KEY = 'smarthelp.lastBackup'
const ALL = () => [db.courses, db.topics, db.lectures, db.files, db.setup, db.sessions]

/** When the last backup was downloaded (ms), or null. */
export function lastBackupAt(): number | null {
  const v = Number(localStorage.getItem(LAST_BACKUP_KEY))
  return v > 0 ? v : null
}

/** Collects everything and downloads it as one JSON file. Returns the file name. */
export async function downloadBackup(): Promise<string> {
  const [courses, topics, lectures, files, setup, sessions] = await Promise.all([
    db.courses.toArray(), db.topics.toArray(), db.lectures.toArray(), db.files.toArray(), db.setup.get('main'), db.sessions.toArray(),
  ])
  const backup = makeBackup({ courses, topics, lectures, files, setup: setup ?? null, sessions })
  const name = backupFileName(todayISO())
  downloadFile(name, JSON.stringify(backup), 'application/json')
  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()))
  return name
}

/** Replaces everything on this device with the backup (all or nothing). */
export async function restoreBackup(b: Backup) {
  const d = b.data
  await db.transaction('rw', ALL(), async () => {
    await Promise.all(ALL().map((t) => t.clear()))
    await db.courses.bulkPut(d.courses)
    await db.topics.bulkPut(d.topics)
    await db.lectures.bulkPut(d.lectures)
    await db.files.bulkPut(d.files)
    await db.sessions.bulkPut(d.sessions)
    if (d.setup) await db.setup.put(d.setup)
  })
  clearChat()
}

/**
 * Starts a fresh semester: removes courses, timetable, notes, files and the study plan.
 * With keepRoutine, your sleep times, study hours, blocked times and rest day stay.
 */
export async function resetSemester(keepRoutine: boolean) {
  await db.transaction('rw', ALL(), async () => {
    const old = await db.setup.get('main')
    await Promise.all(ALL().map((t) => t.clear()))
    if (keepRoutine && old) await db.setup.put(resetSetup(old))
  })
  clearChat()
}
