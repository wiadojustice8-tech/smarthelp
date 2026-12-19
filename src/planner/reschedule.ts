/**
 * Moving a missed session to a new time.
 *
 * We look for the first free slot from now on (and after the missed session's own time, if it
 * was today), over the next 7 days, before that course's exam. First try: days that still have room in your daily study hours, skipping the rest day.
 * If nothing fits, second try: allow one extra session on a day (rest day included).
 */
import type { Course, Lecture, SetupAnswers, StudySession } from '../data/types'
import { addDays, dayIndexOf } from '../lib/time'
import { fromHHMM, toHHMM } from '../parsing/timetable'
import { busyOn, dailyBudget, freeIntervals, semesterRange, slotsIn, studyWindow } from './calendar'

export const RESCHEDULE_DAYS = 7

export interface RescheduleInput {
  setup: SetupAnswers
  courses: Course[]
  lectures: Lecture[]
  sessions: StudySession[]
  today: string
  nowMinutes: number
}

export function findNewSlot(missed: StudySession, input: RescheduleInput): { date: string; start: string; end: string } | null {
  const { setup, courses, lectures, sessions, today, nowMinutes } = input
  const range = semesterRange(setup, courses, today)
  const window = studyWindow(setup)
  const exam = courses.find((c) => c.code === missed.courseCode)?.examDate
  const ctx = { setup, lectures, range, sessions }

  for (const relaxed of [false, true]) {
    for (let i = 0; i <= RESCHEDULE_DAYS; i++) {
      const date = addDays(today, i)
      if (date > range.end || (exam && date >= exam)) break
      if (!relaxed && dayIndexOf(date) === setup.restDay) continue
      const onDay = sessions.filter((s) => s.date === date && s.status !== 'missed').length
      if (onDay >= dailyBudget(setup, date) + (relaxed ? 1 : 0)) continue
      const notBefore = i === 0 ? Math.max(nowMinutes + 5, missed.date === today ? fromHHMM(missed.end) : 0) : 0
      const slots = slotsIn(freeIntervals(window, busyOn(date, ctx)), setup.sessionMinutes, setup.breakMinutes, notBefore)
      if (slots.length) return { date, start: toHHMM(slots[0]), end: toHHMM(slots[0] + setup.sessionMinutes) }
    }
  }
  return null
}
