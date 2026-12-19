import { describe, expect, it } from 'vitest'
import { DEFAULT_SETUP, type Course, type Lecture, type SetupAnswers, type StudySession, type Topic } from '../../data/types'
import { addDays, dayIndexOf, daysBetween } from '../../lib/time'
import { fromHHMM } from '../../parsing/timetable'
import { busyOn, dailyBudget, findClash, freeIntervals, semesterRange, slotsIn, studyWindow } from '../calendar'
import { generatePlan, rampFor, reviewKey, spread, type NewSession, type PlanInput } from '../generate'
import { findNewSlot } from '../reschedule'
import { buildIcs, escapeText, foldLine } from '../ics'
import { planFingerprint } from '../fingerprint'

/* A small made-up semester. 2027-01-11 is a Monday. */
const START = '2027-01-11'
const setup: SetupAnswers = { ...DEFAULT_SETUP, semesterStart: START, semesterEnd: addDays(START, 16 * 7 - 1) }

const courses: Course[] = [
  { code: 'EE 251', name: 'Circuits', color: '#fff', difficulty: 'hard', midsemDate: addDays(START, 7 * 7), examDate: addDays(START, 15 * 7) },
  { code: 'MATH 251', name: 'ODEs', color: '#fff', difficulty: 'normal', midsemDate: addDays(START, 7 * 7 + 2), examDate: addDays(START, 15 * 7 + 3) },
  { code: 'COE 251', name: 'Programming', color: '#fff', difficulty: 'easy', midsemDate: addDays(START, 7 * 7 + 4), examDate: addDays(START, 15 * 7 + 8) },
]
const lectures: Lecture[] = [
  { id: 1, courseCode: 'EE 251', day: 0, start: '08:00', end: '09:55', venue: 'PB 214' },
  { id: 2, courseCode: 'EE 251', day: 3, start: '10:30', end: '11:25', venue: 'PB 214' },
  { id: 3, courseCode: 'MATH 251', day: 0, start: '13:00', end: '14:55', venue: 'VSLA' },
  { id: 4, courseCode: 'MATH 251', day: 2, start: '08:00', end: '08:55', venue: 'VSLA' },
  { id: 5, courseCode: 'COE 251', day: 1, start: '13:00', end: '14:55', venue: 'Lab' },
]
let nextId = 1
const topic = (courseCode: string, title: string, hard = false): Topic => ({ id: nextId++, courseCode, title, hard, order: nextId })
const topics: Topic[] = [
  ...['Phasors', 'Impedance', 'Mesh analysis', 'Thevenin', 'AC power', 'Three-phase'].map((t, i) => topic('EE 251', t, i === 4 || i === 5)),
  ...['First order', 'Second order', 'Laplace', 'Systems'].map((t, i) => topic('MATH 251', t, i === 2)),
  ...['Variables', 'Loops', 'Functions'].map((t) => topic('COE 251', t)),
]

const input = (over: Partial<PlanInput> = {}): PlanInput => ({ setup, courses, lectures, topics, kept: [], today: START, nowMinutes: 0, ...over })
const plan = generatePlan(input())
const range = semesterRange(setup, courses, START)
const byDay = (list: NewSession[]) => {
  const m = new Map<string, NewSession[]>()
  for (const s of list) m.set(s.date, [...(m.get(s.date) ?? []), s])
  return m
}
const mins = (s: { start: string; end: string }) => [fromHHMM(s.start), fromHHMM(s.end)] as const

describe('free time', () => {
  it('works out the study window from wake/sleep and earliest/latest times', () => {
    expect(studyWindow(setup)).toEqual({ start: 6 * 60 + 30, end: 22 * 60 })
    expect(studyWindow({ ...setup, sleepTime: '21:00' }).end).toBe(21 * 60)
  })
  it('cuts free time into slots with breaks', () => {
    const free = freeIntervals({ start: 480, end: 720 }, [{ start: 540, end: 600, label: 'x' }])
    expect(free).toEqual([{ start: 480, end: 540 }, { start: 600, end: 720 }])
    expect(slotsIn(free, 50, 10)).toEqual([480, 600, 660])
  })
  it('gives the rest day at most one session', () => {
    expect(dailyBudget(setup, addDays(START, 6))).toBe(1) // Sunday
    expect(dailyBudget(setup, START)).toBe(Math.round((3 * 60) / 50))
  })
})

describe('generatePlan', () => {
  it('makes a plan for the whole semester', () => {
    expect(plan.length).toBeGreaterThan(200)
    expect(plan.every((s) => s.date >= START && s.date <= range.end)).toBe(true)
    expect(plan.every((s) => fromHHMM(s.end) - fromHHMM(s.start) === setup.sessionMinutes)).toBe(true)
  })

  it('never clashes with lectures, blocked times, sleep or other sessions, and leaves breaks', () => {
    const win = studyWindow(setup)
    const byDate = byDay(plan)
    for (const [date, list] of byDate) {
      const busy = busyOn(date, { setup, lectures, range, sessions: [] })
      for (const s of list) {
        const [a, b] = mins(s)
        expect(a).toBeGreaterThanOrEqual(win.start)
        expect(b).toBeLessThanOrEqual(win.end)
        for (const x of busy) expect(a < x.end && b > x.start, `${date} ${s.start} clashes with ${x.label}`).toBe(false)
      }
      const sorted = [...list].sort((x, y) => x.start.localeCompare(y.start))
      for (let i = 1; i < sorted.length; i++) expect(fromHHMM(sorted[i].start) - fromHHMM(sorted[i - 1].end)).toBeGreaterThanOrEqual(setup.breakMinutes)
    }
  })

  it('reviews a lecture the same day (after it ends) or next day, then ~3 days, then ~7 days later', () => {
    const lectureDate = addDays(START, 7) // Monday of week 2
    const find = (stage: number) => plan.find((s) => s.reviewKeys.includes(reviewKey('EE 251', lectureDate, '08:00', stage)))
    const [r0, r1, r2] = [find(0), find(1), find(2)]
    expect(r0 && r1 && r2).toBeTruthy()
    const d0 = daysBetween(lectureDate, r0!.date)
    expect(d0).toBeGreaterThanOrEqual(0)
    expect(d0).toBeLessThanOrEqual(1)
    if (d0 === 0) expect(fromHHMM(r0!.start)).toBeGreaterThanOrEqual(fromHHMM('09:55') + 10)
    expect(daysBetween(lectureDate, r1!.date)).toBeGreaterThanOrEqual(2)
    expect(daysBetween(lectureDate, r1!.date)).toBeLessThanOrEqual(4)
    expect(daysBetween(lectureDate, r2!.date)).toBeGreaterThanOrEqual(6)
    expect(daysBetween(lectureDate, r2!.date)).toBeLessThanOrEqual(9)
    expect([r0, r1, r2].every((r) => r!.kind === 'review' && r!.courseCode === 'EE 251')).toBe(true)
  })

  it('reviews almost every lecture in a normal week', () => {
    const week = (s: NewSession) => s.date >= addDays(START, 14) && s.date < addDays(START, 21)
    const keys = new Set(plan.filter(week).flatMap((s) => s.reviewKeys))
    const sameDay = [...keys].filter((k) => k.endsWith('|0')).length
    // Week 3 has 5 lecture days across the three courses.
    expect(sameDay).toBeGreaterThanOrEqual(4)
  })

  it('respects the daily budget, and the rest day only gets one light review', () => {
    for (const [date, list] of byDay(plan)) {
      expect(list.length).toBeLessThanOrEqual(dailyBudget(setup, date))
      if (dayIndexOf(date) === setup.restDay) {
        expect(list.length).toBeLessThanOrEqual(1)
        expect(list.every((s) => s.kind === 'review')).toBe(true)
      }
    }
  })

  it('gives a course more time in the run-up to its exam', () => {
    const share = (from: string, to: string, code: string) => {
      const list = plan.filter((s) => s.date >= from && s.date < to)
      return list.filter((s) => s.courseCode === code).length / list.length
    }
    const exam = courses[2].examDate! // COE 251, the easy course, has its exam last
    const normal = share(addDays(START, 21), addDays(START, 35), 'COE 251')
    const runUp = share(addDays(exam, -6), exam, 'COE 251')
    expect(runUp).toBeGreaterThan(normal * 1.5)
    expect(plan.some((s) => s.courseCode === 'COE 251' && s.kind === 'exam-prep')).toBe(true)
    expect(plan.some((s) => s.courseCode === 'COE 251' && s.kind === 'practice' && daysBetween(s.date, exam) <= 3)).toBe(true)
  })

  it('ramps up from 14 days before a midsem and 28 days before an exam', () => {
    const c = courses[0]
    expect(rampFor(c, addDays(c.midsemDate!, -15)).ramp).toBe(0)
    expect(rampFor(c, addDays(c.midsemDate!, -14)).target).toBe('Midsem')
    expect(rampFor(c, addDays(c.midsemDate!, -1)).ramp).toBe(1)
    expect(rampFor(c, addDays(c.examDate!, -28)).target).toBe('Exam')
    expect(rampFor(c, addDays(c.examDate!, -29)).ramp).toBe(0)
  })

  it('studies hard topics more often once everything has been taught', () => {
    const exam = courses[0].examDate!
    const counts = new Map<number, number>()
    for (const s of plan) if (s.date >= addDays(exam, -28)) for (const id of s.topicIds) counts.set(id, (counts.get(id) ?? 0) + 1)
    const ee = topics.filter((t) => t.courseCode === 'EE 251')
    const avg = (list: Topic[]) => list.reduce((n, t) => n + (counts.get(t.id!) ?? 0), 0) / list.length
    expect(avg(ee.filter((t) => t.hard))).toBeGreaterThan(avg(ee.filter((t) => !t.hard)) * 1.3)
  })

  it('does not repeat a topic on the same day', () => {
    for (const list of byDay(plan).values()) {
      const ids = list.filter((s) => s.kind !== 'review').flatMap((s) => s.topicIds)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('stops planning a course on its exam day', () => {
    for (const c of courses) expect(plan.some((s) => s.courseCode === c.code && s.date >= c.examDate!)).toBe(false)
    for (const c of courses) expect(plan.some((s) => s.courseCode === c.code && s.date === c.midsemDate)).toBe(false)
  })

  it('plans nothing earlier than now', () => {
    const today = addDays(START, 2)
    const p = generatePlan(input({ today, nowMinutes: 15 * 60 }))
    expect(p.every((s) => s.date > today || fromHHMM(s.start) >= 15 * 60 + 5)).toBe(true)
  })

  it('keeps done and moved sessions, and does not repeat reviews already done', () => {
    const key = reviewKey('EE 251', START, '08:00', 0)
    const kept: StudySession[] = [
      { id: 1, date: START, start: '16:00', end: '16:50', courseCode: 'EE 251', kind: 'review', title: 'x', reason: '', topicIds: [], reviewKeys: [key], status: 'done' },
      { id: 2, date: addDays(START, 1), start: '19:30', end: '20:20', courseCode: 'MATH 251', kind: 'study', title: 'moved', reason: '', topicIds: [], reviewKeys: [], status: 'planned', pinned: true },
    ]
    const p = generatePlan(input({ kept }))
    expect(p.some((s) => s.reviewKeys.includes(key))).toBe(false)
    for (const k of kept) {
      expect(p.some((s) => s.date === k.date && fromHHMM(s.start) < fromHHMM(k.end) && fromHHMM(s.end) > fromHHMM(k.start))).toBe(false)
    }
  })

  it('returns nothing without courses', () => {
    expect(generatePlan(input({ courses: [] }))).toEqual([])
  })
})

describe('spread', () => {
  it('picks slots spread through the day', () => {
    expect(spread([1, 2, 3, 4, 5, 6, 7, 8, 9], 3)).toEqual([2, 5, 8])
    expect(spread([1, 2], 5)).toEqual([1, 2])
  })
})

describe('missed sessions and moving', () => {
  const sessions = plan.map((s, i) => ({ ...s, id: i + 1 }))
  const today = addDays(START, 9)
  const missed = sessions.find((s) => s.date === today)!

  it('finds a new free slot after now and before the exam', () => {
    const slot = findNewSlot({ ...missed, status: 'missed' }, { setup, courses, lectures, sessions: sessions.map((s) => (s.id === missed.id ? { ...s, status: 'missed' as const } : s)), today, nowMinutes: 12 * 60 })
    expect(slot).not.toBeNull()
    expect(slot!.date >= today).toBe(true)
    if (slot!.date === today) expect(fromHHMM(slot!.start)).toBeGreaterThanOrEqual(12 * 60 + 5)
    const ctx = { setup, lectures, range, sessions }
    expect(findClash(slot!.date, slot!.start, slot!.end, ctx)).toBeNull()
  })

  it('when you say in advance you will miss a session, the new time is after the old one', () => {
    const later = sessions.find((s) => s.date === today && fromHHMM(s.start) > 15 * 60)!
    const all = sessions.map((s) => (s.id === later.id ? { ...s, status: 'missed' as const } : s))
    const slot = findNewSlot(later, { setup, courses, lectures, sessions: all, today, nowMinutes: 9 * 60 })!
    expect(slot.date > today || fromHHMM(slot.start) >= fromHHMM(later.end)).toBe(true)
  })

  it('returns null when the exam is too close', () => {
    const c = courses[0]
    const slot = findNewSlot({ ...missed, courseCode: c.code }, { setup, courses, lectures, sessions: [], today: c.examDate!, nowMinutes: 0 })
    expect(slot).toBeNull()
  })

  it('explains clashes when you move a session yourself', () => {
    const ctx = { setup, lectures, range, sessions: [] }
    expect(findClash(START, '08:30', '09:20', ctx)).toMatch(/EE 251 lecture/)
    expect(findClash(START, '12:15', '13:05', ctx)).toMatch(/Lunch/)
    expect(findClash(START, '05:00', '05:50', ctx)).toMatch(/earliest/)
    expect(findClash(START, '21:30', '22:20', ctx)).toMatch(/latest/)
    expect(findClash(START, '16:00', '16:50', ctx)).toBeNull()
  })
})

describe('calendar export', () => {
  it('escapes text and folds long lines', () => {
    expect(escapeText('a, b; c\nd')).toBe('a\\, b\\; c\\nd')
    const folded = foldLine('DESCRIPTION:' + 'x'.repeat(200))
    expect(folded.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
    expect(folded.split('\r\n').slice(1).every((l) => l.startsWith(' '))).toBe(true)
  })

  it('writes sessions, weekly lectures and exams', () => {
    const ics = buildIcs({ sessions: plan.slice(0, 5), courses, lectures, teaching: { start: range.start, end: range.teachingEnd }, now: new Date('2027-01-01T00:00:00Z') })
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(5 + lectures.length + courses.length * 2)
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO')
    expect(ics).toContain(`DTSTART;VALUE=DATE:${courses[0].examDate!.replace(/-/g, '')}`)
    expect(ics).toContain(`DTSTART:${plan[0].date.replace(/-/g, '')}T${plan[0].start.replace(':', '')}00Z`)
  })
})

describe('fingerprint', () => {
  it('changes when something the plan depends on changes', () => {
    const a = planFingerprint(setup, courses, lectures, topics)
    expect(planFingerprint(setup, courses, lectures, topics)).toBe(a)
    expect(planFingerprint(setup, [{ ...courses[0], examDate: '2027-05-01' }, ...courses.slice(1)], lectures, topics)).not.toBe(a)
    expect(planFingerprint({ ...setup, sleepTime: '23:00' }, courses, lectures, topics)).not.toBe(a)
  })
})
