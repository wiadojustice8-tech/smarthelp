/** Small numbers worked out from your sessions (streak, hours…). */
import type { StudySession } from '../data/types'
import { addDays } from '../lib/time'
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
