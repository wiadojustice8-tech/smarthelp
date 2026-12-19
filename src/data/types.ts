/**
 * The shapes of everything SmartHelp stores. All of it lives in IndexedDB on your device.
 */

/** 0 = Monday … 6 = Sunday */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** "HH:MM" in 24-hour Ghana time, e.g. "08:00", "14:30" */
export type HHMM = string

/** "YYYY-MM-DD" */
export type ISODate = string

export type Difficulty = 'easy' | 'normal' | 'hard'

export interface Course {
  code: string // primary key, e.g. "EE 251"
  name: string
  color: string // used in grids
  midsemDate?: ISODate
  examDate?: ISODate
  difficulty: Difficulty
}

export interface Topic {
  id?: number
  courseCode: string
  title: string
  hard: boolean
  order: number // position within the course (order taught)
  fileId?: number // which uploaded file it came from
  taughtOn?: ISODate // optional – if blank, the planner estimates it from the lecture timetable
}

export interface Lecture {
  id?: number
  courseCode: string
  day: DayIndex
  start: HHMM
  end: HHMM
  venue: string
}

export type FileKind = 'notes' | 'timetable'

export interface StoredFile {
  id?: number
  name: string
  kind: FileKind
  format: string // pdf, pptx, docx, xlsx, csv, image…
  size: number
  addedAt: number // Date.now()
  courseCode?: string
  /** Extracted text, page by page (or slide by slide). Used for searching your notes. */
  pages: string[]
}

export interface BlockedTime {
  id: string
  label: string
  days: DayIndex[]
  start: HHMM
  end: HHMM
}

/** Answers from the setup questions. Stored as a single row with key "main". */
export interface SetupAnswers {
  key: 'main'
  semesterStart?: ISODate
  semesterEnd?: ISODate
  wakeTime: HHMM
  sleepTime: HHMM
  earliestStudy: HHMM
  latestStudy: HHMM
  weekdayHours: number
  weekendHours: number
  sessionMinutes: number
  breakMinutes: number
  restDay: DayIndex
  blocked: BlockedTime[]
  /** Which setup steps are finished. */
  done: { timetable: boolean; notes: boolean; questions: boolean; generated: boolean }
  /** True when the current data is the demo semester. */
  isSample?: boolean
  /** A fingerprint of everything the plan was built from – used to spot changes that need a re-plan. */
  planHash?: string
  generatedAt?: number
}

export const DEFAULT_SETUP: SetupAnswers = {
  key: 'main',
  wakeTime: '06:00',
  sleepTime: '22:30',
  earliestStudy: '06:30',
  latestStudy: '22:00',
  weekdayHours: 3,
  weekendHours: 5,
  sessionMinutes: 50,
  breakMinutes: 10,
  restDay: 6,
  blocked: [
    { id: 'lunch', label: 'Lunch', days: [0, 1, 2, 3, 4, 5, 6], start: '12:00', end: '13:00' },
    { id: 'supper', label: 'Supper', days: [0, 1, 2, 3, 4, 5, 6], start: '18:30', end: '19:30' },
  ],
  done: { timetable: false, notes: false, questions: false, generated: false },
}

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

/* ───────── Study plan ───────── */

/**
 * - review:   a spaced review of a lecture (same/next day, ~3 days, ~7 days later)
 * - study:    normal study of a topic you've been taught
 * - exam-prep: revision during the run-up to a midsem or exam
 * - practice: past questions / mixed revision in the last few days before an exam
 */
export type SessionKind = 'review' | 'study' | 'exam-prep' | 'practice'
export type SessionStatus = 'planned' | 'done' | 'missed'

export interface StudySession {
  id?: number
  date: ISODate
  start: HHMM
  end: HHMM
  courseCode: string
  kind: SessionKind
  title: string
  /** Plain-English reason, shown when you tap the session. */
  reason: string
  topicIds: number[]
  /** Which lecture reviews this session covers, e.g. "EE 251|2026-12-14|08:00|1". Stops repeats when re-planning. */
  reviewKeys: string[]
  status: SessionStatus
  /** You moved it yourself – re-planning leaves it where you put it. */
  pinned?: boolean
  /** If this replaces a missed session, the id of that session. */
  rescheduledFrom?: number
  completedAt?: number
}
