/**
 * Simple language helpers for the chatbot: no AI, just careful text matching.
 */
import type { Course } from '../data/types'
import { addDays, dayIndexOf } from '../lib/time'

/** Lower case, straight quotes, no accents or punctuation, single spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** How many single-letter edits turn `a` into `b` (for forgiving small typos). */
export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

/** True if any of the words/phrases appears in the text (whole words). */
export function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => new RegExp(`(^|\\s)${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`).test(text))
}

// Words in course names that say nothing about which course it is.
const NAME_STOPWORDS = new Set(['introduction', 'intro', 'engineering', 'principles', 'fundamentals', 'basic', 'applied', 'general', 'and', 'the', 'of', 'for', 'to', 'in', 'ii', 'iii', 'iv', 'i', 'with', 'theory', 'analysis', 'systems', 'system'])

/**
 * Finds which course(s) a message talks about.
 * Matches the code ("EE 251", "ee251", "EE-251"), the name ("circuits", "thermodynamics"),
 * short forms ("thermo", "maths"), and small typos ("thermodynamcs").
 * Returns the best matches – one if it's clear, several if it's ambiguous ("EE" alone).
 */
export function findCourses(text: string, courses: Course[]): Course[] {
  const t = normalize(text)
  const joined = t.replace(/([a-z])[\s-]+(\d)/g, '$1$2') // "ee 251" / "ee-251" → "ee251"
  const words = t.split(' ')
  const scored = courses.map((c) => {
    const code = c.code.toLowerCase().replace(/[\s-]/g, '')
    let score = 0
    if (new RegExp(`\\b${code}\\b`).test(joined)) score += 100
    // Just the number ("251") or just the letters ("math", "maths") count a little.
    const [, letters = '', digits = ''] = /^([a-z]+)(\d+)/.exec(code) ?? []
    if (digits && words.includes(digits)) score += 20
    if (letters && (words.includes(letters) || words.includes(`${letters}s`))) score += 8
    // Name words
    const nameWords = normalize(c.name).split(' ').filter((w) => w.length >= 4 && !NAME_STOPWORDS.has(w))
    for (const nw of nameWords) {
      for (const w of words) {
        if (w.length < 4) continue
        if (w === nw || (w.length >= 5 && nw.startsWith(w)) || (nw.length >= 6 && w.length >= 6 && editDistance(w, nw) <= 1)) {
          score += 30
          break
        }
      }
    }
    return { c, score }
  })
  const best = Math.max(0, ...scored.map((s) => s.score))
  if (best < 8) return []
  return scored.filter((s) => s.score === best).map((s) => s.c)
}

const DAY_WORDS: [string[], number][] = [
  [['monday', 'mon'], 0],
  [['tuesday', 'tue', 'tues'], 1],
  [['wednesday', 'wed'], 2],
  [['thursday', 'thu', 'thur', 'thurs'], 3],
  [['friday', 'fri'], 4],
  [['saturday', 'sat'], 5],
  [['sunday', 'sun'], 6],
]

/** "today", "tomorrow", "yesterday" or a weekday name → a date. Undefined if none is mentioned. */
export function findDate(text: string, today: string): { date: string; label: string } | undefined {
  const t = normalize(text)
  if (hasAny(t, ['tomorrow', 'tmrw', 'tmr', 'tomoro'])) return { date: addDays(today, 1), label: 'tomorrow' }
  if (hasAny(t, ['yesterday'])) return { date: addDays(today, -1), label: 'yesterday' }
  if (hasAny(t, ['today', 'tonight', 'now', 'this morning', 'this afternoon', 'this evening'])) return { date: today, label: 'today' }
  for (const [names, day] of DAY_WORDS) {
    if (hasAny(t, names)) {
      const diff = (day - dayIndexOf(today) + 7) % 7
      const date = addDays(today, hasAny(t, ['last']) ? diff - 7 : diff)
      return { date, label: diff === 0 ? 'today' : names[0][0].toUpperCase() + names[0].slice(1) }
    }
  }
  return undefined
}

/**
 * Pulls the thing to search for out of a message:
 * "find Thevenin in my notes" → "thevenin", "where is gauss's law?" → "gauss's law".
 */
export function extractSearchTerm(text: string): string {
  let t = normalize(text)
  t = t.replace(/^(please |pls |can you |could you |hey |hi )+/, '')
  t = t.replace(/\b(in|from|inside|within|through) (my |the |all my )?(lecture )?(notes|slides|files|pdfs?|documents|uploads)\b/g, ' ')
  t = t.replace(
    /^(search (my )?(notes |slides |files )?(for )?|find (me )?|look (up|for) |lookup |where (is|are|does|do|can i find) |where'?s |locate |show me |notes (on|about|for) |anything (on|about) |what do (my )?(notes|slides) say about )/,
    '',
  )
  t = t.replace(/\b(the word|the topic|the term|mentioned|explained|discussed|covered)\b/g, ' ')
  t = t.replace(/^(about|on|for) /, '')
  return t.replace(/["']+$/g, '').replace(/^["']+/g, '').replace(/\s+/g, ' ').trim()
}
