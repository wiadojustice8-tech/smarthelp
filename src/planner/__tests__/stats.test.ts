import { describe, expect, it } from 'vitest'
import type { Course, StudySession, Topic } from '../../data/types'
import { bestStreak, courseProgress, studyStreak, weeklyTotals } from '../stats'

const s = (id: number, date: string, status: StudySession['status'], courseCode = 'EE 251', topicIds: number[] = [], extra: Partial<StudySession> = {}): StudySession => ({
  id, date, start: '16:00', end: '16:50', courseCode, kind: 'study', title: '', reason: '', topicIds, reviewKeys: [], status, ...extra,
})

describe('progress numbers', () => {
  const sessions = [
    s(1, '2027-01-04', 'done'), s(2, '2027-01-05', 'done'), s(3, '2027-01-06', 'done'),
    s(4, '2027-01-08', 'done'), s(5, '2027-01-09', 'done'),
    s(6, '2027-01-11', 'missed'), s(7, '2027-01-12', 'planned', 'EE 251', [], { rescheduledFrom: 6 }),
    s(8, '2027-01-13', 'planned'),
  ]
  it('counts the current and best streak', () => {
    expect(studyStreak(sessions, '2027-01-10')).toBe(2) // 8th and 9th; today (10th) not done yet
    expect(studyStreak(sessions, '2027-01-11')).toBe(0)
    expect(bestStreak(sessions)).toBe(3)
    expect(bestStreak([])).toBe(0)
  })
  it('adds up minutes per week, oldest first', () => {
    const w = weeklyTotals(sessions, '2027-01-13', 3)
    expect(w.map((x) => x.weekStart)).toEqual(['2026-12-28', '2027-01-04', '2027-01-11'])
    expect(w[1]).toMatchObject({ doneMinutes: 250, plannedMinutes: 250 })
    expect(w[2]).toMatchObject({ doneMinutes: 0, plannedMinutes: 100 }) // the missed one isn't counted
  })
  it('tracks topics covered and sessions done per course', () => {
    const courses: Course[] = [{ code: 'EE 251', name: '', color: '#fff', difficulty: 'normal' }]
    const topics: Topic[] = [1, 2, 3, 4].map((id) => ({ id, courseCode: 'EE 251', title: `T${id}`, hard: false, order: id }))
    const withTopics = [s(1, '2027-01-04', 'done', 'EE 251', [1, 2]), s(2, '2027-01-05', 'done', 'EE 251', [2]), s(3, '2027-01-06', 'missed'), s(4, '2027-01-07', 'planned', 'EE 251', [], { rescheduledFrom: 3 }), s(5, '2027-01-20', 'planned')]
    const [p] = courseProgress(courses, topics, withTopics, '2027-01-10', 12 * 60)
    expect(p).toMatchObject({ topicsTotal: 4, topicsCovered: 2, sessionsDone: 2, sessionsDue: 3, minutesDone: 100 })
  })
})
