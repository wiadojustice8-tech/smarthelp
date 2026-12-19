/**
 * Working out when you're free.
 *
 * For any date we list the "busy" stretches (lectures, blocked times like lunch or church,
 * sessions already planned) and subtract them from your study window (from your earliest
 * study time to your latest, inside your wake/sleep times). What's left is cut into
 * session-sized slots with a break between them.
 *
 * All times are minutes after midnight, Ghana time.
 */
import type { Course, DayIndex, Lecture, SetupAnswers, StudySession } from '../data/types'
import { addDays, dayIndexOf } from '../lib/time'
import { fromHHMM, toHHMM } from '../parsing/timetable'
import { LECTURE_BUFFER_MIN, REST_DAY_SESSIONS, SNAP_MIN } from './rules'

export interface Interval {
  start: number
  end: number
  /** What's there, e.g. "EE 251 lecture" or "Lunch". */
  label: string
}

export interface SemesterRange {
  start: string
  end: string
  /** Last day lectures happen (the day before the first end-of-semester exam, if known). */
  teachingEnd: string
}

/** The semester's dates, with sensible fallbacks if some answers are missing. */
export function semesterRange(setup: SetupAnswers, courses: Course[], today: string): SemesterRange {
  const start = setup.semesterStart ?? today
  const examDates = courses.map((c) => c.examDate).filter((d): d is string => !!d && d >= start)
  const allDates = [...examDates, ...courses.map((c) => c.midsemDate).filter((d): d is string => !!d)]
  const lastDate = allDates.sort().at(-1)
  let end = setup.semesterEnd ?? lastDate ?? addDays(start, 16 * 7)
  if (lastDate && lastDate > end) end = lastDate // never stop planning before the last exam
  const firstExam = examDates.sort()[0]
  let teachingEnd = firstExam ? addDays(firstExam, -1) : end
  if (setup.semesterEnd && teachingEnd > setup.semesterEnd) teachingEnd = setup.semesterEnd
  return { start, end, teachingEnd }
}

/** The part of the day you're happy to study in. */
export function studyWindow(setup: SetupAnswers): { start: number; end: number } {
  const wake = fromHHMM(setup.wakeTime)
  let sleep = fromHHMM(setup.sleepTime)
  if (sleep <= wake) sleep = 24 * 60 // sleeping after midnight: study until midnight at most
  const start = Math.max(fromHHMM(setup.earliestStudy), wake)
  let end = fromHHMM(setup.latestStudy)
  if (end <= start) end = 24 * 60
  return { start, end: Math.min(end, sleep) }
}

export interface BusyContext {
  setup: SetupAnswers
  lectures: Lecture[]
  range: SemesterRange
  sessions: StudySession[]
}

/**
 * Everything that's already happening on a date.
 * @param lectureBuffer extra minutes kept free after each lecture (used when planning, not when you move things yourself)
 */
export function busyOn(date: string, ctx: BusyContext, lectureBuffer = LECTURE_BUFFER_MIN, excludeSessionId?: number): Interval[] {
  const day = dayIndexOf(date) as DayIndex
  const busy: Interval[] = []
  const teaching = date >= ctx.range.start && date <= ctx.range.teachingEnd
  if (teaching) {
    for (const l of ctx.lectures) {
      if (l.day !== day) continue
      busy.push({ start: fromHHMM(l.start), end: fromHHMM(l.end) + lectureBuffer, label: `${l.courseCode} lecture` })
    }
  }
  for (const b of ctx.setup.blocked) {
    if (b.days.includes(day)) busy.push({ start: fromHHMM(b.start), end: fromHHMM(b.end), label: b.label || 'Blocked time' })
  }
  for (const s of ctx.sessions) {
    if (s.date !== date || s.status === 'missed' || s.id === excludeSessionId) continue
    busy.push({ start: fromHHMM(s.start), end: fromHHMM(s.end), label: `${s.courseCode} session` })
  }
  return busy.sort((a, b) => a.start - b.start)
}

/** The study window minus the busy stretches. */
export function freeIntervals(window: { start: number; end: number }, busy: Interval[]): { start: number; end: number }[] {
  const free: { start: number; end: number }[] = []
  let cursor = window.start
  for (const b of [...busy].sort((x, y) => x.start - y.start)) {
    if (b.end <= cursor) continue
    if (b.start >= window.end) break
    if (b.start > cursor) free.push({ start: cursor, end: Math.min(b.start, window.end) })
    cursor = Math.max(cursor, b.end)
  }
  if (cursor < window.end) free.push({ start: cursor, end: window.end })
  return free
}

const snapUp = (m: number) => Math.ceil(m / SNAP_MIN) * SNAP_MIN

/**
 * Cuts free time into session slots. Inside one free stretch, slots are separated by your
 * break length; separate stretches already have something (a lecture, lunch…) between them.
 */
export function slotsIn(free: { start: number; end: number }[], sessionMin: number, breakMin: number, notBefore = 0): number[] {
  const starts: number[] = []
  for (const f of free) {
    let t = snapUp(Math.max(f.start, notBefore))
    while (t + sessionMin <= f.end) {
      starts.push(t)
      t = snapUp(t + sessionMin + breakMin)
    }
  }
  return starts
}

/** How many sessions a day can hold, from your study-hours answers. */
export function dailyBudget(setup: SetupAnswers, date: string): number {
  const day = dayIndexOf(date)
  const hours = day >= 5 ? setup.weekendHours : setup.weekdayHours
  const n = Math.round((hours * 60) / setup.sessionMinutes)
  return day === setup.restDay ? Math.min(n, REST_DAY_SESSIONS) : n
}

/**
 * Checks a time you picked for a session. Returns what it clashes with, or null if it's fine.
 * Used when you drag or move a session yourself.
 */
export function findClash(date: string, start: string, end: string, ctx: BusyContext, excludeSessionId?: number): string | null {
  const s = fromHHMM(start)
  const e = fromHHMM(end)
  const win = studyWindow(ctx.setup)
  if (s < win.start) return `It starts before your earliest study time (${toHHMM(win.start)}).`
  if (e > win.end) return `It ends after your latest study time (${toHHMM(win.end)}).`
  if (ctx.range.end && date > ctx.range.end) return 'That is after the end of your semester.'
  const hit = busyOn(date, ctx, 0, excludeSessionId).find((b) => s < b.end && e > b.start)
  return hit ? `It clashes with ${hit.label} (${toHHMM(hit.start)}–${toHHMM(hit.end)}).` : null
}
