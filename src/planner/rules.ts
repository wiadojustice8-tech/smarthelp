/**
 * The study rules, in one place. Change a number here and the whole plan follows.
 */

/**
 * Spaced repetition after each lecture.
 * `due` is the ideal day (days after the lecture); `from`–`to` is how far it may slide
 * if that day is full. Reviews of the same course that fall on the same day are merged
 * into one session.
 */
export const REVIEW_STAGES = [
  { stage: 0, due: 0, from: 0, to: 1, label: 'same/next-day review' }, // the same evening, or the next day
  { stage: 1, due: 3, from: 2, to: 4, label: '3-day review' },
  { stage: 2, due: 7, from: 6, to: 9, label: '1-week review' },
] as const

/** Revision for a course starts ramping up this many days before its midsem… */
export const MIDSEM_RAMP_DAYS = 14
/** …and this many days before its end-of-semester exam. */
export const EXAM_RAMP_DAYS = 28

/** At the peak of a ramp-up a course gets up to (1 + RAMP_BOOST)× its normal share of study time. */
export const RAMP_BOOST = 4

/** In the busiest exam days, up to this share of the day's sessions go to exam revision instead of lecture reviews. */
export const RAMP_REVIEW_SQUEEZE = 0.5

/** How much more study time a course gets by difficulty. */
export const DIFFICULTY_WEIGHT = { easy: 0.7, normal: 1, hard: 1.4 } as const

/** Hard topics are picked about this many times as often as normal topics. */
export const HARD_TOPIC_WEIGHT = 2

/** Reading ahead (a topic not taught yet) is picked at this fraction of a normal topic's priority. */
export const READ_AHEAD_WEIGHT = 0.25

/** Minutes kept free after a lecture (walking back, a quick snack). */
export const LECTURE_BUFFER_MIN = 10

/** A course gets at most this many sessions a day (3 when its exam is very close). */
export const MAX_PER_COURSE_PER_DAY = 2

/** In the last few days before an exam, every second revision session becomes past questions. */
export const PRACTICE_DAYS = 3

/** The rest day gets at most this many (light) sessions – only reviews that can't wait. */
export const REST_DAY_SESSIONS = 1

/** Sessions start on a 5-minute mark. */
export const SNAP_MIN = 5
