/** Everything the plan pages need, kept up to date automatically. */
import { useEffect, useMemo, useState } from 'react'
import { useCourses, useLectures, useSessions, useSetup, useTopics } from '../../data/store'
import { semesterRange } from '../../planner/calendar'
import { dayIndexOf, nowMinutes, todayISO } from '../../lib/time'
import type { Lecture } from '../../data/types'

/** Re-renders every minute so "now" stays correct. */
export function useClock() {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])
  return { today: todayISO(), now: nowMinutes() }
}

export function usePlanData() {
  const { setup, loading } = useSetup()
  const courses = useCourses()
  const lectures = useLectures()
  const topics = useTopics()
  const sessionsOrUndefined = useSessions()
  const { today, now } = useClock()
  const sessions = useMemo(() => sessionsOrUndefined ?? [], [sessionsOrUndefined])
  const range = useMemo(() => semesterRange(setup, courses, today), [setup, courses, today])
  /** Lectures that happen on a date (none outside the teaching weeks). */
  const lecturesOn = (date: string): Lecture[] =>
    date < range.start || date > range.teachingEnd ? [] : lectures.filter((l) => l.day === dayIndexOf(date)).sort((a, b) => a.start.localeCompare(b.start))
  const exams = courses
    .flatMap((c) => [
      c.midsemDate ? { course: c, kind: 'Midsem' as const, date: c.midsemDate } : null,
      c.examDate ? { course: c, kind: 'Exam' as const, date: c.examDate } : null,
    ])
    .filter((x) => !!x)
    .sort((a, b) => a.date.localeCompare(b.date))
  return { setup, loading: loading || sessionsOrUndefined === undefined, courses, lectures, topics, sessions, range, today, now, lecturesOn, exams }
}
