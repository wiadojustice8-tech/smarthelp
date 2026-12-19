/** Small numbers worked out from your sessions (streak, hours…). */
import type { Course, StudySession, Topic } from '../data/types'
import { addDays, mondayOf } from '../lib/time'
import { fromHHMM } from '../parsing/timetable'

/**
 * Days in a row with at least one finished session. Today counts if you've done one;
 * if you haven't yet, the streak from yesterday still stands (you have until midnight).
 */
export function studyStreak(sessions: StudySession[], today: string): number {
  const days = new Set(sessions.filter((s) => s.status === 'done').map((s) => s.date))
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export const sessionMinutes = (s: StudySession) => fromHHMM(s.end) - fromHHMM(s.start)

/** The longest run of days in a row with at least one finished session. */
export function bestStreak(sessions: StudySession[]): number {
  const days = [...new Set(sessions.filter((s) => s.status === 'done').map((s) => s.date))].sort()
  let best = 0
  let run = 0
  days.forEach((d, i) => {
    run = i > 0 && addDays(days[i - 1], 1) === d ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

export interface WeekTotal {
  /** Monday of the week. */
  weekStart: string
  doneMinutes: number
  plannedMinutes: number
}

/** Minutes studied (done) and planned for each of the last `weeks` weeks, oldest first. */
export function weeklyTotals(sessions: StudySession[], today: string, weeks = 8): WeekTotal[] {
  const monday = mondayOf(today)
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(monday, (i - weeks + 1) * 7)
    const end = addDays(weekStart, 6)
    const inWeek = sessions.filter((s) => s.date >= weekStart && s.date <= end && s.status !== 'missed')
    return {
      weekStart,
      doneMinutes: inWeek.filter((s) => s.status === 'done').reduce((m, s) => m + sessionMinutes(s), 0),
      plannedMinutes: inWeek.reduce((m, s) => m + sessionMinutes(s), 0),
    }
  })
}

export interface CourseProgress {
  course: Course
  topicsTotal: number
  /** Topics that were part of at least one finished session. */
  topicsCovered: number
  /** Sessions due so far (before now) and how many of those you did. */
  sessionsDue: number
  sessionsDone: number
  minutesDone: number
}

/**
 * Per-course progress. "Due so far" counts sessions that have already ended (done, missed,
 * or never ticked). A missed session that was moved counts once – the new copy replaces it.
 */
export function courseProgress(courses: Course[], topics: Topic[], sessions: StudySession[], today: string, now: number): CourseProgress[] {
  const ended = (s: StudySession) => s.date < today || (s.date === today && fromHHMM(s.end) <= now)
  return courses.map((course) => {
    const mine = sessions.filter((s) => s.courseCode === course.code)
    const done = mine.filter((s) => s.status === 'done')
    const covered = new Set(done.flatMap((s) => s.topicIds))
    const courseTopics = topics.filter((t) => t.courseCode === course.code)
    const movedAway = new Set(mine.map((s) => s.rescheduledFrom).filter((x): x is number => x != null))
    const due = mine.filter((s) => ended(s) && !(s.status === 'missed' && movedAway.has(s.id!)))
    return {
      course,
      topicsTotal: courseTopics.length,
      topicsCovered: courseTopics.filter((t) => covered.has(t.id!)).length,
      sessionsDue: due.length,
      sessionsDone: done.length,
      minutesDone: done.reduce((m, s) => m + sessionMinutes(s), 0),
    }
  })
}
