/**
 * THE STUDY TIMETABLE GENERATOR
 * ==============================
 *
 * Input: your setup answers, courses (with midsem/exam dates), weekly lectures, topics,
 * and the sessions to keep (ones you've done, missed or moved yourself).
 * Output: study sessions from today until your last exam.
 *
 * How it works, day by day:
 *
 *  1. FREE TIME – remove lectures (+10 min to get away), blocked times (lunch, church…)
 *     and kept sessions from your study window, then cut the rest into session slots
 *     with breaks between them (see calendar.ts).
 *
 *  2. HOW MUCH – the day gets the number of sessions that fits your study hours
 *     (weekday or weekend). The rest day gets at most one light session; exam days get half.
 *
 *  3. LECTURE REVIEWS FIRST – every lecture creates three reviews: the same day (or next),
 *     about 3 days later and about 7 days later. Reviews for the same course that land on
 *     the same day are merged into one session.
 *
 *  4. THEN STUDY / EXAM PREP – remaining sessions are shared between courses by weight:
 *       weight = difficulty × (1 + half the share of hard topics) × exam ramp-up
 *     The ramp-up grows from 1× to 5× over the 14 days before a midsem and the 28 days before
 *     an exam, so those courses get more and more of your time. Near exams, lecture reviews
 *     give up some of their slots to revision. Within a course, the topic you haven't studied
 *     for longest is picked next, and hard topics count double.
 *
 *  5. SPREAD OUT – the day's sessions are spread across the free slots (not all crammed
 *     together), and a same-day review always comes after the lecture it reviews.
 *
 * Nothing here touches the database – it's a pure function, so it's easy to test.
 */
import type { Course, Lecture, SessionKind, SetupAnswers, StudySession, Topic } from '../data/types'
import { DAY_SHORT } from '../data/types'
import { addDays, dayIndexOf, daysBetween, formatISO } from '../lib/time'
import { fromHHMM, toHHMM } from '../parsing/timetable'
import { busyOn, dailyBudget, freeIntervals, semesterRange, slotsIn, studyWindow, type SemesterRange } from './calendar'
import {
  DIFFICULTY_WEIGHT,
  EXAM_RAMP_DAYS,
  HARD_TOPIC_WEIGHT,
  LECTURE_BUFFER_MIN,
  MAX_PER_COURSE_PER_DAY,
  MIDSEM_RAMP_DAYS,
  PRACTICE_DAYS,
  READ_AHEAD_WEIGHT,
  RAMP_BOOST,
  RAMP_REVIEW_SQUEEZE,
  REVIEW_STAGES,
} from './rules'

export interface PlanInput {
  setup: SetupAnswers
  courses: Course[]
  lectures: Lecture[]
  topics: Topic[]
  /** Sessions that stay as they are: done, missed, moved by you, or already in the past. */
  kept: StudySession[]
  /** Today's date in Ghana ("YYYY-MM-DD"). */
  today: string
  /** Minutes after midnight right now – nothing is planned before this today. */
  nowMinutes: number
}

export type NewSession = Omit<StudySession, 'id'>

/* ───────── Lectures → which topic each one probably taught ───────── */

interface Occurrence {
  courseCode: string
  date: string
  start: string // first lecture start that day (used in the review key)
  endMin: number // last lecture end that day
  topicId?: number
}

/**
 * Lists every lecture day for every course this semester and guesses which topic was taught.
 * If a topic has a "taught on" date we use it; otherwise topics are spread evenly over the
 * course's lectures, in the order they appear in your slides.
 */
export function lectureOccurrences(lectures: Lecture[], topics: Topic[], range: SemesterRange): Occurrence[] {
  const byCourse = new Map<string, Occurrence[]>()
  for (let d = range.start; d <= range.teachingEnd; d = addDays(d, 1)) {
    const day = dayIndexOf(d)
    const todays = new Map<string, Lecture[]>()
    for (const l of lectures) if (l.day === day && l.courseCode) todays.set(l.courseCode, [...(todays.get(l.courseCode) ?? []), l])
    for (const [code, ls] of todays) {
      const starts = ls.map((l) => l.start).sort()
      const occ = { courseCode: code, date: d, start: starts[0], endMin: Math.max(...ls.map((l) => fromHHMM(l.end))) }
      byCourse.set(code, [...(byCourse.get(code) ?? []), occ])
    }
  }
  for (const [code, occs] of byCourse) {
    const list = topics.filter((t) => t.courseCode === code).sort((a, b) => a.order - b.order)
    if (!list.length) continue
    const explicit = new Map(list.filter((t) => t.taughtOn).map((t) => [t.taughtOn!, t.id]))
    occs.forEach((o, k) => {
      o.topicId = explicit.size ? explicit.get(o.date) : list[Math.floor((k * list.length) / occs.length)].id
    })
  }
  return [...byCourse.values()].flat()
}

/** When each topic was (or will be) taught – topics without lectures count as available from the start. */
function topicTaughtDates(occs: Occurrence[], topics: Topic[], range: SemesterRange): Map<number, string> {
  const out = new Map<number, string>()
  for (const t of topics) if (t.id != null && t.taughtOn) out.set(t.id, t.taughtOn)
  for (const o of occs) if (o.topicId != null && !out.has(o.topicId)) out.set(o.topicId, o.date)
  for (const t of topics) if (t.id != null && !out.has(t.id)) out.set(t.id, range.start)
  return out
}

/* ───────── Spaced reviews ───────── */

interface ReviewItem {
  key: string
  courseCode: string
  stage: number
  lectureDate: string
  from: string
  due: string
  to: string
  /** For a same-day review on the lecture day: don't start before the lecture is over. */
  notBefore?: number
  topicId?: number
}

export const reviewKey = (code: string, date: string, start: string, stage: number) => `${code}|${date}|${start}|${stage}`

function reviewItems(occs: Occurrence[], courses: Map<string, Course>, today: string, done: Set<string>): ReviewItem[] {
  const items: ReviewItem[] = []
  for (const o of occs) {
    const exam = courses.get(o.courseCode)?.examDate
    for (const s of REVIEW_STAGES) {
      const key = reviewKey(o.courseCode, o.date, o.start, s.stage)
      const to = addDays(o.date, s.to)
      const from = addDays(o.date, s.from)
      if (done.has(key) || to < today) continue
      if (exam && from >= exam) continue // no point reviewing after the exam
      items.push({
        key,
        courseCode: o.courseCode,
        stage: s.stage,
        lectureDate: o.date,
        from,
        due: addDays(o.date, s.due),
        to,
        notBefore: s.stage === 0 ? o.endMin + LECTURE_BUFFER_MIN : undefined,
        topicId: o.topicId,
      })
    }
  }
  return items
}

/* ───────── Exam ramp-up ───────── */

/** 0 = no ramp-up yet, 1 = the day before the midsem/exam. */
export function rampFor(course: Course, date: string): { ramp: number; target?: 'Midsem' | 'Exam'; daysLeft?: number } {
  let best: { ramp: number; target?: 'Midsem' | 'Exam'; daysLeft?: number } = { ramp: 0 }
  const check = (when: string | undefined, window: number, target: 'Midsem' | 'Exam') => {
    if (!when) return
    const left = daysBetween(date, when)
    if (left <= 0 || left > window) return
    const ramp = 1 - (left - 1) / window
    if (ramp > best.ramp) best = { ramp, target, daysLeft: left }
  }
  check(course.midsemDate, MIDSEM_RAMP_DAYS, 'Midsem')
  check(course.examDate, EXAM_RAMP_DAYS, 'Exam')
  return best
}

/** The next midsem or exam for a course after a date. */
function nextAssessment(course: Course, date: string): { kind: 'Midsem' | 'Exam'; date: string } | undefined {
  if (course.midsemDate && course.midsemDate > date) return { kind: 'Midsem', date: course.midsemDate }
  if (course.examDate && course.examDate > date) return { kind: 'Exam', date: course.examDate }
  return undefined
}

/** A course's normal share of study time, before any ramp-up. */
export function baseWeight(course: Course, topics: Topic[]): number {
  const mine = topics.filter((t) => t.courseCode === course.code)
  const hardShare = mine.length ? mine.filter((t) => t.hard).length / mine.length : 0
  return DIFFICULTY_WEIGHT[course.difficulty] * (1 + 0.5 * hardShare)
}

/* ───────── Picking slots ───────── */

/** Picks `k` slots spread evenly through the day, e.g. 3 of 9 → the 2nd, 5th and 8th. */
export function spread<T>(slots: T[], k: number): T[] {
  if (k >= slots.length) return [...slots]
  return Array.from({ length: k }, (_, i) => slots[Math.round(((i + 0.5) * slots.length) / k - 0.5)])
}

/* ───────── The generator ───────── */

interface Task {
  courseCode: string
  kind: SessionKind
  title: string
  reason: string
  topicIds: number[]
  reviewKeys: string[]
  notBefore?: number
}

export function generatePlan(input: PlanInput): NewSession[] {
  const { setup, courses, lectures, topics, kept, today, nowMinutes } = input
  if (!courses.length) return []

  const range = semesterRange(setup, courses, today)
  const window = studyWindow(setup)
  const courseMap = new Map(courses.map((c) => [c.code, c]))
  const topicMap = new Map(topics.filter((t) => t.id != null).map((t) => [t.id!, t]))
  const occs = lectureOccurrences(lectures, topics, range)
  const taughtOn = topicTaughtDates(occs, topics, range)
  const weights = new Map(courses.map((c) => [c.code, baseWeight(c, topics)]))
  const examDays = new Set(courses.flatMap((c) => [c.midsemDate, c.examDate]).filter(Boolean) as string[])

  // History from sessions you've already done (so re-planning carries on where you are).
  const doneKeys = new Set(kept.filter((s) => s.status !== 'missed').flatMap((s) => s.reviewKeys))
  const lastStudied = new Map<number, string>()
  for (const s of kept) if (s.status === 'done') for (const id of s.topicIds) if ((lastStudied.get(id) ?? '') < s.date) lastStudied.set(id, s.date)

  let pending = reviewItems(occs, courseMap, today, doneKeys)
  const out: NewSession[] = []
  const wrr = new Map<string, number>() // "smooth weighted round-robin" credit per course
  const practiceFlip = new Map<string, boolean>()

  const first = range.start > today ? range.start : today
  for (let date = first; date <= range.end; date = addDays(date, 1)) {
    pending = pending.filter((r) => r.to >= date) // reviews whose window has passed are dropped
    const active = courses.filter((c) => !(c.examDate && date >= c.examDate) && !(c.midsemDate === date))
    if (!active.length) continue

    // 1. Free time
    const keptToday = kept.filter((s) => s.date === date && s.status !== 'missed')
    const busy = busyOn(date, { setup, lectures, range, sessions: kept })
    const notBefore = date === today ? nowMinutes + 5 : 0
    const slots = slotsIn(freeIntervals(window, busy), setup.sessionMinutes, setup.breakMinutes, notBefore)

    // 2. How many sessions today
    let budget = dailyBudget(setup, date)
    if (examDays.has(date)) budget = Math.ceil(budget / 2)
    budget = Math.min(budget - keptToday.length, slots.length)
    if (budget <= 0) continue
    const restDay = dayIndexOf(date) === setup.restDay

    const perCourse = new Map<string, number>()
    for (const s of keptToday) perCourse.set(s.courseCode, (perCourse.get(s.courseCode) ?? 0) + 1)
    const ramps = new Map(active.map((c) => [c.code, rampFor(c, date)]))
    const dayRamp = Math.max(0, ...[...ramps.values()].map((r) => r.ramp))
    const maxFor = (code: string) => MAX_PER_COURSE_PER_DAY + ((ramps.get(code)?.daysLeft ?? 99) <= PRACTICE_DAYS ? 1 : 0)
    const tasks: Task[] = []

    // 3. Lecture reviews: anything due today (or overdue), plus same-course items we can pull forward.
    const reviewCap = restDay ? budget : Math.max(1, budget - Math.floor(budget * RAMP_REVIEW_SQUEEZE * dayRamp))
    const isActive = (code: string) => active.some((c) => c.code === code)
    const dueCourses = [...new Set(pending.filter((r) => r.due <= date && r.from <= date && isActive(r.courseCode)).map((r) => r.courseCode))]
    const groups = dueCourses
      .map((code) => pending.filter((r) => r.courseCode === code && r.from <= date))
      .sort((a, b) => minTo(a).localeCompare(minTo(b)) || b.length - a.length)
    for (const g of groups.slice(0, reviewCap)) {
      const task = reviewTask(g, date, courseMap, topicMap)
      for (const id of task.topicIds) lastStudied.set(id, date)
      tasks.push(task)
      perCourse.set(g[0].courseCode, (perCourse.get(g[0].courseCode) ?? 0) + 1)
    }

    // 4. Study / exam prep with the remaining sessions (none on the rest day).
    const poolCount = restDay ? 0 : budget - tasks.length
    for (let i = 0; i < poolCount; i++) {
      const eligible = active.filter((c) => (perCourse.get(c.code) ?? 0) < maxFor(c.code))
      if (!eligible.length) break
      let total = 0
      let pick = eligible[0]
      let bestCredit = -Infinity
      for (const c of eligible) {
        const w = weights.get(c.code)! * (1 + RAMP_BOOST * (ramps.get(c.code)?.ramp ?? 0))
        total += w
        const credit = (wrr.get(c.code) ?? 0) + w
        wrr.set(c.code, credit)
        if (credit > bestCredit) {
          bestCredit = credit
          pick = c
        }
      }
      wrr.set(pick.code, bestCredit - total)
      perCourse.set(pick.code, (perCourse.get(pick.code) ?? 0) + 1)
      tasks.push(studyTask(pick, date, ramps.get(pick.code)!, topics, taughtOn, lastStudied, practiceFlip))
    }
    if (!tasks.length) continue

    // 5. Place the tasks in the day's slots.
    const placed = placeTasks(tasks, slots, date)
    for (const { task, start } of placed) {
      out.push({
        date,
        start: toHHMM(start),
        end: toHHMM(start + setup.sessionMinutes),
        courseCode: task.courseCode,
        kind: task.kind,
        title: task.title,
        reason: task.reason,
        topicIds: task.topicIds,
        reviewKeys: task.reviewKeys,
        status: 'planned',
      })
      const used = new Set(task.reviewKeys)
      pending = pending.filter((r) => !used.has(r.key))
    }
  }
  return out
}

const minTo = (items: ReviewItem[]) => items.reduce((m, r) => (r.to < m ? r.to : m), '9999')

/**
 * Puts tasks into slots. Same-day reviews go in the latest slot after their lecture;
 * everything else fills the remaining chosen slots in time order.
 * A same-day review that can't fit after its lecture is left for tomorrow.
 */
function placeTasks(tasks: Task[], slots: number[], date: string): { task: Task; start: number }[] {
  const chosen = spread(slots, tasks.length)
  const used = new Set<number>()
  const result: { task: Task; start: number }[] = []
  const constrained = tasks.filter((t) => t.notBefore != null).sort((a, b) => b.notBefore! - a.notBefore!)
  const others = tasks.filter((t) => t.notBefore == null)

  for (const t of constrained) {
    let slot = [...chosen].reverse().find((s) => !used.has(s) && s >= t.notBefore!)
    if (slot == null) {
      // Swap in a slot that isn't chosen yet, giving up the earliest unused chosen one.
      slot = slots.find((s) => !used.has(s) && !chosen.includes(s) && s >= t.notBefore!)
      if (slot != null) {
        const drop = chosen.find((s) => !used.has(s))
        if (drop != null) chosen.splice(chosen.indexOf(drop), 1)
        chosen.push(slot)
      }
    }
    if (slot == null) {
      // Can't review after the lecture today: drop today's same-day item; keep the rest of the group.
      const rest = { ...t, notBefore: undefined, reviewKeys: t.reviewKeys.filter((k) => !k.includes(`|${date}|`) || !k.endsWith('|0')) }
      if (rest.reviewKeys.length) others.push(rest)
      continue
    }
    used.add(slot)
    result.push({ task: t, start: slot })
  }
  const free = chosen.filter((s) => !used.has(s)).sort((a, b) => a - b)
  others.forEach((t, i) => {
    if (free[i] != null) result.push({ task: t, start: free[i] })
  })
  return result.sort((a, b) => a.start - b.start)
}

function reviewTask(items: ReviewItem[], date: string, courses: Map<string, Course>, topicMap: Map<number, Topic>): Task {
  const code = items[0].courseCode
  const topicIds = [...new Set(items.map((r) => r.topicId).filter((x): x is number => x != null))]
  const titles = topicIds.map((id) => topicMap.get(id)?.title).filter(Boolean) as string[]
  const lectureLabel = (d: string) => `${DAY_SHORT[dayIndexOf(d)]} ${formatISO(d, false).replace(/ \d{4}$/, '')}`
  const parts = [...items]
    .sort((a, b) => b.lectureDate.localeCompare(a.lectureDate))
    .map((r) => `${lectureLabel(r.lectureDate)} lecture (${REVIEW_STAGES[r.stage].label})`)
  const sameDay = items.find((r) => r.stage === 0 && r.lectureDate === date)
  const name = courses.get(code)?.name
  return {
    courseCode: code,
    kind: 'review',
    title: titles.length ? `Review: ${titles.join(' · ')}` : `Review ${name || code} lectures`,
    reason:
      `Spaced review of your ${parts.join(', ')}. Going over a lecture the same day, then after about 3 and 7 days, makes it stick.` +
      (titles.length ? ' Topics are estimated from the order of your slides.' : ''),
    topicIds,
    reviewKeys: items.map((r) => r.key),
    notBefore: sameDay?.notBefore,
  }
}

function studyTask(
  course: Course,
  date: string,
  ramp: ReturnType<typeof rampFor>,
  topics: Topic[],
  taughtOn: Map<number, string>,
  lastStudied: Map<number, string>,
  practiceFlip: Map<string, boolean>,
): Task {
  const code = course.code
  const label = course.name ? `${code} ${course.name}` : code
  const next = nextAssessment(course, date)
  const kind: SessionKind = ramp.ramp > 0 ? 'exam-prep' : 'study'
  const rampLine =
    ramp.target && ramp.daysLeft != null
      ? `${code} ${ramp.target.toLowerCase()} is in ${ramp.daysLeft} day${ramp.daysLeft === 1 ? '' : 's'}, so it gets extra revision time (ramp-up starts ${ramp.target === 'Midsem' ? MIDSEM_RAMP_DAYS : EXAM_RAMP_DAYS} days before).`
      : ''

  // Past questions every second session in the last few days.
  if (ramp.daysLeft != null && ramp.daysLeft <= PRACTICE_DAYS) {
    const flip = !practiceFlip.get(code)
    practiceFlip.set(code, flip)
    if (flip)
      return { courseCode: code, kind: 'practice', title: `Past questions: ${label}`, reason: `${rampLine} Work through past questions under timed conditions, then check weak spots.`, topicIds: [], reviewKeys: [] }
  }

  const mine = topics.filter((t) => t.courseCode === code && t.id != null).sort((a, b) => a.order - b.order)
  // Which topics count: for a midsem ramp-up, what's taught before the midsem; for the exam, everything;
  // otherwise, what you've been taught so far.
  const cutoff = kind === 'exam-prep' && next ? next.date : addDays(date, 1)
  const taught = mine.filter((t) => (taughtOn.get(t.id!) ?? '') < cutoff)
  // Outside exam prep, the next topic not yet taught is also an option ("read ahead"), at low priority.
  const upcoming = kind === 'study' ? mine.find((t) => (taughtOn.get(t.id!) ?? '') >= cutoff) : undefined
  const pool = upcoming ? [...taught, upcoming] : taught
  if (!pool.length) {
    return {
      courseCode: code,
      kind,
      title: `${kind === 'exam-prep' ? 'Revise' : 'Study'} ${label}`,
      reason: rampLine || 'Go over your notes and try some questions. Add topics to this course for more specific sessions.',
      topicIds: [],
      reviewKeys: [],
    }
  }

  // The topic you haven't touched for longest wins (counting up to 30 days); hard topics count double,
  // reading ahead counts a quarter. Something studied today scores 0, so it isn't repeated the same day.
  const score = (t: Topic) => {
    const last = lastStudied.get(t.id!)
    const gap = last ? Math.min(30, daysBetween(last, date)) : 30
    return gap * (t.hard ? HARD_TOPIC_WEIGHT : 1) * (t === upcoming ? READ_AHEAD_WEIGHT : 1) - t.order * 0.001
  }
  const topic = pool.reduce((best, t) => (score(t) > score(best) ? t : best), pool[0])
  const preview = topic === upcoming
  lastStudied.set(topic.id!, date)
  const hardLine = topic.hard ? ` “${topic.title}” is marked hard, so it comes up more often.` : ''
  return {
    courseCode: code,
    kind,
    title: `${preview ? 'Read ahead' : kind === 'exam-prep' ? 'Revise' : 'Study'}: ${topic.title}`,
    reason: (rampLine || (preview ? 'Get a head start on the next topic before it is taught in class.' : 'Steady study of a topic you have been taught.')) + hardLine,
    topicIds: [topic.id!],
    reviewKeys: [],
  }
}
