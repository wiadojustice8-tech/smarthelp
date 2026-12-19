/**
 * A short fingerprint of everything the plan depends on. When it changes (you edited a
 * lecture, an exam date, your sleep time…), SmartHelp offers to update the plan.
 */
import type { Course, Lecture, SetupAnswers, Topic } from '../data/types'

export function planFingerprint(setup: SetupAnswers, courses: Course[], lectures: Lecture[], topics: Topic[]): string {
  const relevant = {
    s: [setup.semesterStart, setup.semesterEnd, setup.wakeTime, setup.sleepTime, setup.earliestStudy, setup.latestStudy, setup.weekdayHours, setup.weekendHours, setup.sessionMinutes, setup.breakMinutes, setup.restDay, setup.blocked],
    c: [...courses].sort((a, b) => a.code.localeCompare(b.code)).map((c) => [c.code, c.midsemDate, c.examDate, c.difficulty]),
    l: lectures.map((l) => [l.courseCode, l.day, l.start, l.end]).sort((a, b) => String(a).localeCompare(String(b))),
    t: [...topics].sort((a, b) => (a.id ?? 0) - (b.id ?? 0)).map((t) => [t.id, t.courseCode, t.hard, t.order, t.taughtOn]),
  }
  // djb2 string hash – plenty for spotting changes.
  const text = JSON.stringify(relevant)
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
