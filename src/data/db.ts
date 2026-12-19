/**
 * The on-device database (IndexedDB, via the Dexie library).
 * Nothing here is ever sent to a server.
 */
import Dexie, { type EntityTable } from 'dexie'
import type { Course, Lecture, SetupAnswers, StoredFile, Topic } from './types'

export const db = new Dexie('smarthelp') as Dexie & {
  courses: EntityTable<Course, 'code'>
  topics: EntityTable<Topic, 'id'>
  lectures: EntityTable<Lecture, 'id'>
  files: EntityTable<StoredFile, 'id'>
  setup: EntityTable<SetupAnswers, 'key'>
}

// Only indexed fields are listed here; other fields are stored too.
db.version(1).stores({
  courses: 'code',
  topics: '++id, courseCode, fileId',
  lectures: '++id, courseCode, day',
  files: '++id, kind, courseCode, addedAt',
  setup: 'key',
})

/**
 * Ask the browser to keep our data even when the device is low on space.
 * (Helps on iPhone, where Safari can otherwise clear website data.)
 */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* not supported – fine */
  }
}
