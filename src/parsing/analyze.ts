/**
 * Guessing the course and topics from extracted text.
 * These are best guesses – the app ALWAYS shows them to you for editing before saving.
 */

/** Course codes like "EE 251", "COE252", "MATH-251", "ENGL 263". */
const COURSE_CODE_RE = /\b([A-Z]{2,4})\s?[-–]?\s?(\d{3})\b/g

/** Words that look like codes but aren't courses. */
const NOT_COURSE_PREFIXES = new Set(['PAGE', 'ROOM', 'TEL', 'NO', 'FIG', 'EQ', 'ISBN', 'PB', 'SF', 'LT', 'VSLA', 'CCB', 'ECB', 'NEB', 'KSB'])

export function normalizeCode(letters: string, digits: string) {
  return `${letters.toUpperCase()} ${digits}`
}

/** Counts every course-code-looking string in the text. */
export function findCourseCodes(text: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const m of text.matchAll(COURSE_CODE_RE)) {
    if (NOT_COURSE_PREFIXES.has(m[1])) continue
    const code = normalizeCode(m[1], m[2])
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return counts
}

/** Picks the most likely course code for a file. Known courses and the file name count extra. */
export function guessCourseCode(text: string, fileName: string, knownCodes: string[] = []): string | undefined {
  const counts = findCourseCodes(text)
  const fromName = findCourseCodes(fileName.replace(/[_]/g, ' ').toUpperCase())
  for (const [code, n] of fromName) counts.set(code, (counts.get(code) ?? 0) + n * 5)
  for (const code of knownCodes) if (counts.has(code)) counts.set(code, counts.get(code)! + 3)
  let best: string | undefined
  let bestN = 0
  for (const [code, n] of counts) if (n > bestN) [best, bestN] = [code, n]
  return best
}

/** Converts "ELECTRIC CIRCUITS II" → "Electric Circuits II". Leaves Roman numerals and short acronyms. */
export function tidyCase(s: string): string {
  if (s !== s.toUpperCase()) return s
  return s
    .toLowerCase()
    .replace(/\b([a-z])([a-z]*)/g, (w, a: string, b: string) => {
      if (/^(i|ii|iii|iv|v|vi)$/.test(w)) return w.toUpperCase()
      if (/^(and|of|the|in|for|to|with|on)$/.test(w)) return w
      return a.toUpperCase() + b
    })
    .replace(/^([a-z])/, (c) => c.toUpperCase())
}

/** Finds a course name written next to its code, e.g. "EE 251: Electric Circuits II". */
export function guessCourseName(text: string, code: string | undefined): string {
  if (!code) return ''
  const [letters, digits] = code.split(' ')
  const re = new RegExp(`\\b${letters}\\s?[-–]?\\s?${digits}\\b\\s*[:\\-–—|.]?\\s*([A-Za-z][A-Za-z&,'()\\s/-]{3,70})`)
  for (const line of text.split('\n')) {
    const m = line.match(re)
    if (!m) continue
    let name = m[1].replace(/\s+/g, ' ').trim()
    name = name.replace(/\b(lecture|lec|week|chapter|slide|topic)\b.*$/i, '').trim()
    // Stop at another course code or a long run of non-name text
    name = name.split(/\s{2,}|\b[A-Z]{2,4}\s?\d{3}\b/)[0].trim()
    if (/[a-z]{3,}/i.test(name) && name.length >= 4) return tidyCase(name).slice(0, 60)
  }
  return ''
}

/** Slide titles that are not real topics. */
const GENERIC_TITLES = [
  /^(course )?outline$/,
  /^(lecture )?overview$/,
  /^agenda$/,
  /^contents?$/,
  /^table of contents$/,
  /^(learning )?objectives?$/,
  /^(learning )?outcomes?$/,
  /^thank(s| you)\b/,
  /^questions?\??$/,
  /^any questions\??$/,
  /^q ?& ?a$/,
  /^references?$/,
  /^bibliography$/,
  /^reading( list)?$/,
  /^examples?( \d+)?$/,
  /^solutions?$/,
  /^exercises?( \d+)?$/,
  /^(class )?(exercise|activity|assignment|homework|quiz)s?( \d+)?$/,
  /^(worked )?examples?$/,
  /^recap$/,
  /^review$/,
  /^summary$/,
  /^conclusions?$/,
  /^end$/,
  /^the end$/,
  /^introduction$/, // too vague on its own – keeps the list focused
  /^untitled/,
  /^slide \d+$/,
  /^page \d+$/,
]

/** Cleans a raw slide/heading title, or returns '' if it isn't a useful topic. */
export function cleanTitle(raw: string, courseCode?: string, courseName?: string): string {
  let t = raw.replace(/\s+/g, ' ').trim()
  // Remove leading numbering such as "1.", "2.3", "Lecture 4:", "Chapter 2 -", "Week 3 –", "Topic 5:"
  t = t.replace(/^((lecture|lec|chapter|chap|week|topic|unit|module|section|part)\s*\d+[a-z]?\s*[:.\-–—]?\s*)/i, '')
  t = t.replace(/^(\d+(\.\d+)*[.)]?\s+)/, '')
  // Remove "(cont'd)", "contd.", "continued", "- 2", "(2)" at the end
  t = t.replace(/\s*[-–(]*\s*(cont(inue)?['’]?d?\.?|continued)\s*\)?\s*$/i, '')
  t = t.replace(/\s*[-–]\s*\d+\s*$/, '').replace(/\s*\(\d+\)\s*$/, '')
  t = t.replace(/[:\-–—.,;]+$/, '').trim()
  if (courseCode) t = t.replace(new RegExp(`^${courseCode.replace(' ', '\\s?')}\\s*[:\\-–]?\\s*`, 'i'), '').trim()
  const lower = t.toLowerCase()
  if (t.length < 3 || t.length > 80) return ''
  if (!/[a-z]{3,}/i.test(t)) return '' // mostly numbers or symbols
  if ((t.match(/[a-z]/gi)?.length ?? 0) < t.length * 0.5) return '' // equations / garbage
  if (GENERIC_TITLES.some((re) => re.test(lower))) return ''
  if (courseName && lower === courseName.toLowerCase()) return ''
  if (/^(dr|prof|mr|mrs|ms|eng|ing)\.?\s/i.test(t)) return '' // lecturer name
  if (/kwame nkrumah|university|department of|faculty of|college of/i.test(t)) return ''
  return tidyCase(t)
}

/** Turns a list of slide/page titles into a clean, de-duplicated topic list (in teaching order). */
export function extractTopics(titles: string[], courseCode?: string, courseName?: string, max = 20): string[] {
  const seen = new Set<string>()
  const topics: string[] = []
  for (const raw of titles) {
    const t = cleanTitle(raw, courseCode, courseName)
    if (!t) continue
    const key = t.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (seen.has(key)) continue
    seen.add(key)
    topics.push(t)
    if (topics.length >= max) break
  }
  return topics
}
