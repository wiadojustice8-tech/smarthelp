/**
 * Turning a timetable (PDF, photo, spreadsheet) into a list of weekly lectures.
 *
 * Three strategies, tried in order:
 *  1. LIST   – a spreadsheet/CSV with columns like Course | Day | Start | End | Venue.
 *  2. GRID   – the usual timetable layout: days down the side, times across the top
 *              (or the other way round). We use the POSITION of each piece of text to
 *              work out which day-row and time-column it sits in.
 *  3. LINES  – text lines such as "Monday 8:00-9:55 EE 251 PB 214".
 *
 * Parsing is never perfect, so results always go to an editable grid for checking.
 */
import { findCourseCodes } from './analyze'
import { mergeIntoPhrases } from './text'
import type { TextItem } from './types'
import type { DayIndex } from '../data/types'

export interface LectureDraft {
  courseCode: string
  day: DayIndex
  start: string // HH:MM
  end: string
  venue: string
}

export interface TimetableParseResult {
  lectures: LectureDraft[]
  /** Course names found in a legend, e.g. "EE 251 – Electric Circuits II". */
  names: Record<string, string>
  method: 'list' | 'grid' | 'lines' | 'none'
}

/* ───────────── Days ───────────── */

const DAY_PATTERNS: [RegExp, DayIndex][] = [
  [/^mon(day)?\.?$/i, 0],
  [/^tue(s|sday)?\.?$/i, 1],
  [/^wed(nesday)?\.?$/i, 2],
  [/^thu(r|rs|rsday)?\.?$/i, 3],
  [/^fri(day)?\.?$/i, 4],
  [/^sat(urday)?\.?$/i, 5],
  [/^sun(day)?\.?$/i, 6],
]

/** "Monday" / "MON" / "Tue." → day index, if the WHOLE text is a day name. */
export function parseDay(text: string): DayIndex | null {
  const t = text.trim().replace(/[^a-z.]/gi, '')
  for (const [re, d] of DAY_PATTERNS) if (re.test(t)) return d
  return null
}

/** Finds a day name anywhere inside a longer line. */
export function findDayInLine(line: string): DayIndex | null {
  for (const word of line.split(/[\s,;|]+/)) {
    const d = parseDay(word)
    if (d !== null && word.length >= 3) return d
  }
  return null
}

/* ───────────── Times ───────────── */

/** Minutes since midnight → "HH:MM". */
export function toHHMM(mins: number): string {
  const h = Math.floor(mins / 60) % 24
  const m = Math.round(mins % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function fromHHMM(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + (m || 0)
}

const TIME_RE = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i

/**
 * "8:00" → 480, "2pm" → 840, "1:30" → 810 (lectures are never at 1:30am, so small hours are afternoon).
 * `requireMinutes`: when true, a bare number like "8" is not accepted (avoids matching random numbers).
 */
export function parseTime(text: string, requireMinutes = false): number | null {
  const m = text.trim().match(new RegExp(`^${TIME_RE.source}$`, 'i'))
  if (!m) return null
  let h = Number(m[1])
  const min = m[2] ? Number(m[2]) : 0
  const ampm = m[3]?.toLowerCase().replace(/\./g, '')
  if (!m[2] && !ampm && requireMinutes) return null
  if (h > 23 || min > 59) return null
  if (ampm === 'pm' && h < 12) h += 12
  if (ampm === 'am' && h === 12) h = 0
  if (!ampm && h >= 1 && h <= 6) h += 12 // "1:00" on a timetable means 1 pm
  return h * 60 + min
}

const RANGE_RE = new RegExp(`(${TIME_RE.source})\\s*(?:-|–|—|to)\\s*(${TIME_RE.source})`, 'i')

/** "8:00 - 9:55", "8am–10am", "2-4pm" → {start, end} in minutes. */
export function parseTimeRange(text: string, allowBare = false): { start: number; end: number } | null {
  const m = text.match(RANGE_RE)
  if (!m) return null
  const left = m[1]
  const right = m[5]
  const rightAmPm = right.match(/(am|pm|a\.m\.|p\.m\.)/i)?.[0] ?? ''
  const leftHasAmPm = /(am|pm)/i.test(left.replace(/\./g, ''))
  const hasColon = /[:.]\d{2}/.test(left) || /[:.]\d{2}/.test(right)
  if (!hasColon && !rightAmPm && !leftHasAmPm && !allowBare) return null
  let start = parseTime(leftHasAmPm ? left : left + (rightAmPm && !leftHasAmPm ? rightAmPm : ''))
  const end = parseTime(right)
  if (start === null || end === null) return null
  // "11-1pm": start without am/pm became 23:00 → fix
  if (start >= end && start - 12 * 60 < end && start - 12 * 60 >= 0) start -= 12 * 60
  if (end <= start) return null
  if (end - start > 6 * 60) return null
  return { start, end }
}

/** True if this text is just a time or a time range (used to find the header row). */
function asTimeHeader(text: string): { start: number; end: number | null } | null {
  const t = text.trim()
  if (t.length > 24) return null
  const r = parseTimeRange(t, true)
  if (r && t.replace(RANGE_RE, '').trim().length <= 2) return r
  const single = parseTime(t, true)
  if (single !== null) return { start: single, end: null }
  return null
}

/* ───────────── Course codes in cells ───────────── */

const CODE_IN_TEXT = /\b([A-Z]{2,4})\s?[-–]?\s?(\d{3})\b/g

/** Splits a cell's text into course codes and the rest (treated as the venue). */
function splitCell(text: string, knownCodes: string[]): { codes: string[]; rest: string } {
  const codes: string[] = []
  let rest = text
  const found = [...text.matchAll(CODE_IN_TEXT)].map((m) => ({ raw: m[0], code: `${m[1]} ${m[2]}` }))
  // Prefer codes we already know about; otherwise, the first code in the cell is the course.
  const known = found.filter((f) => knownCodes.includes(f.code))
  const chosen = known.length ? known : found.filter((f) => findCourseCodes(f.code).size).slice(0, 1)
  for (const f of chosen) {
    codes.push(f.code)
    rest = rest.replace(f.raw, ' ')
  }
  rest = rest.replace(/[()[\]{}|/\\,;]+/g, ' ').replace(/\s+/g, ' ').trim()
  // Drop leftovers that are clearly not venues
  rest = rest.replace(/\b(lecture|lect|lab|practical|tutorial|group|grp)\b\.?/gi, '').replace(/\s+/g, ' ').trim()
  return { codes, rest }
}

/* ───────────── Strategy 1: LIST (spreadsheet rows) ───────────── */

export function parseTimetableRows(rows: string[][], knownCodes: string[] = []): TimetableParseResult | null {
  const headerIdx = rows.findIndex((r) => r.some((c) => /^day$/i.test(c.trim())) && r.some((c) => /(start|time|from)/i.test(c)))
  if (headerIdx === -1) return null
  const header = rows[headerIdx].map((c) => c.trim().toLowerCase())
  const col = (re: RegExp) => header.findIndex((h) => re.test(h))
  const cCourse = col(/(course|code|subject|module)/)
  const cDay = col(/^day$/)
  const cStart = col(/(start|from|^time$)/)
  const cEnd = col(/(end|to|finish|until)/)
  const cVenue = col(/(venue|room|location|place|hall)/)
  const lectures: LectureDraft[] = []
  for (const r of rows.slice(headerIdx + 1)) {
    const day = parseDay(r[cDay] ?? '')
    if (day === null) continue
    const courseText = (r[cCourse] ?? '').toUpperCase()
    const code = splitCell(courseText, knownCodes).codes[0] ?? courseText.trim()
    if (!code) continue
    let start = parseTime(r[cStart] ?? '')
    let end = cEnd >= 0 ? parseTime(r[cEnd] ?? '') : null
    const range = parseTimeRange(r[cStart] ?? '', true)
    if (range) [start, end] = [range.start, range.end]
    if (start === null) continue
    if (end === null || end <= start) end = start + 60
    lectures.push({ courseCode: code, day, start: toHHMM(start), end: toHHMM(end), venue: cVenue >= 0 ? (r[cVenue] ?? '').trim() : '' })
  }
  return lectures.length ? { lectures: mergeAdjacent(lectures), names: {}, method: 'list' } : null
}

/** Spreadsheet rows → positioned items, so a grid-shaped sheet can use the GRID strategy. */
export function rowsToItems(rows: string[][], merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = []): TextItem[] {
  const items: TextItem[] = []
  const CW = 100
  const RH = 30
  rows.forEach((row, r) =>
    row.forEach((cell, c) => {
      const text = String(cell ?? '').replace(/\s+/g, ' ').trim()
      if (!text) return
      const merge = merges.find((m) => m.s.r === r && m.s.c === c)
      const cols = merge ? merge.e.c - merge.s.c + 1 : 1
      const rws = merge ? merge.e.r - merge.s.r + 1 : 1
      // A cell's text is placed in the middle of its (merged) area, like on paper.
      items.push({ text, x: c * CW + 5, y: r * RH + ((rws - 1) * RH) / 2 + 5, w: cols * CW - 10, h: 20 })
    }),
  )
  return items
}

/* ───────────── Strategy 2: GRID (positioned text) ───────────── */

interface Column {
  center: number
  left: number
  right: number
  start: number
  end: number
}

function clusterBy<T>(values: T[], key: (v: T) => number, tolerance: number): T[][] {
  const sorted = [...values].sort((a, b) => key(a) - key(b))
  const groups: T[][] = []
  for (const v of sorted) {
    const g = groups[groups.length - 1]
    if (g && Math.abs(key(g[g.length - 1]) - key(v)) <= tolerance) g.push(v)
    else groups.push([v])
  }
  return groups
}

/** Swap x↔y so "times down the side" timetables can reuse the same code. */
const transpose = (it: TextItem): TextItem => ({ text: it.text, x: it.y, y: it.x, w: it.h, h: it.w })

export function parseTimetableGrid(rawItems: TextItem[], knownCodes: string[] = [], mergeWords = true): TimetableParseResult | null {
  // Spreadsheet cells are already whole phrases; PDF/photo text comes word by word.
  const items = mergeWords ? mergeIntoPhrases(rawItems) : rawItems
  return gridAcross(items, knownCodes) ?? gridAcross(items.map(transpose), knownCodes)
}

/** Times across the top, days down the left. */
function gridAcross(items: TextItem[], knownCodes: string[]): TimetableParseResult | null {
  const avgH = items.reduce((s, i) => s + i.h, 0) / Math.max(items.length, 1)

  // 1. Find the header row: the row with the most time labels.
  const timeItems = items.map((it) => ({ it, t: asTimeHeader(it.text) })).filter((x) => x.t) as { it: TextItem; t: { start: number; end: number | null } }[]
  const rows = clusterBy(timeItems, (x) => x.it.y + x.it.h / 2, avgH * 0.8)
  const header = rows.sort((a, b) => b.length - a.length)[0]
  if (!header || header.length < 3) return null

  // 2. Build time columns from the header.
  const heads = [...header].sort((a, b) => a.it.x - b.it.x)
  const centers = heads.map((h) => h.it.x + h.it.w / 2)
  const spacing = (centers[centers.length - 1] - centers[0]) / Math.max(centers.length - 1, 1)
  const columns: Column[] = heads.map((h, i) => {
    const center = centers[i]
    const nextStart = i < heads.length - 1 ? heads[i + 1].t.start : null
    const end = h.t.end ?? (nextStart && nextStart > h.t.start ? nextStart : h.t.start + 60)
    return {
      center,
      left: i > 0 ? (centers[i - 1] + center) / 2 : center - spacing / 2,
      right: i < heads.length - 1 ? (center + centers[i + 1]) / 2 : center + spacing / 2,
      start: h.t.start,
      end,
    }
  })
  const headerBottom = Math.max(...header.map((h) => h.it.y + h.it.h))

  // 3. Day labels give the row bands.
  const dayItems = items
    .filter((it) => it.y + it.h / 2 > headerBottom - avgH * 0.2 && it.x + it.w / 2 < columns[0].left + avgH * 2)
    .map((it) => ({ it, d: parseDay(it.text) }))
    .filter((x) => x.d !== null) as { it: TextItem; d: DayIndex }[]
  if (dayItems.length < 1) return null
  dayItems.sort((a, b) => a.it.y - b.it.y)
  const dayCenters = dayItems.map((d) => d.it.y + d.it.h / 2)
  // Typical row height – used to stop the LAST row from swallowing text printed under the table (e.g. a course list).
  const rowGap = dayCenters.length > 1 ? (dayCenters[dayCenters.length - 1] - dayCenters[0]) / (dayCenters.length - 1) : avgH * 6
  const bands = dayItems.map((di, i) => {
    const cy = dayCenters[i]
    const prev = i > 0 ? dayCenters[i - 1] : null
    const next = i < dayItems.length - 1 ? dayCenters[i + 1] : null
    return { day: di.d, top: prev !== null ? (prev + cy) / 2 : headerBottom, bottom: next !== null ? (cy + next) / 2 : cy + rowGap * 0.6 }
  })
  // Rows usually start at the day label's top; shift bands so the label sits near the band's top.
  // (Many timetables put the day name in the vertical middle of a tall row – midpoints handle that.)

  // 4. Place every cell that contains a course code.
  const used = new Set<TextItem>([...header.map((h) => h.it), ...dayItems.map((d) => d.it)])
  const lectures: LectureDraft[] = []
  const contentItems = items.filter((it) => !used.has(it) && it.y > headerBottom - avgH * 0.2)
  for (const it of contentItems) {
    const { codes, rest } = splitCell(it.text, knownCodes)
    if (!codes.length) continue
    const cy = it.y + it.h / 2
    const band = bands.find((b) => cy >= b.top && cy < b.bottom)
    if (!band) continue
    const cols = columnsFor(it, columns)
    if (!cols.length) continue
    // Venue: same-cell text just below/above the code (not another course).
    const venueParts = rest ? [rest] : []
    for (const other of contentItems) {
      if (other === it) continue
      const ocx = other.x + other.w / 2
      const ocy = other.y + other.h / 2
      if (ocx < cols[0].left || ocx > cols[cols.length - 1].right) continue
      if (Math.abs(ocy - cy) > avgH * 2.6 || ocy < band.top || ocy >= band.bottom) continue
      const split = splitCell(other.text, knownCodes)
      if (split.codes.length) continue
      if (parseDay(other.text) !== null || asTimeHeader(other.text)) continue
      if (/^(dr|prof|mr|mrs|ms)\b/i.test(other.text)) continue // lecturer names
      venueParts.push(other.text)
    }
    for (const code of codes) {
      lectures.push({
        courseCode: code,
        day: band.day,
        start: toHHMM(cols[0].start),
        end: toHHMM(cols[cols.length - 1].end),
        venue: [...new Set(venueParts)].join(' ').slice(0, 40),
      })
    }
  }
  if (!lectures.length) return null
  return { lectures: mergeAdjacent(dedupe(lectures)), names: findLegendNames(items.map((i) => i.text)), method: 'grid' }
}

/** Which time column(s) a cell covers. A cell centred on a column border spans both columns. */
function columnsFor(it: TextItem, columns: Column[]): Column[] {
  const cx = it.x + it.w / 2
  // Columns whose centres fall inside the text's width (wide merged cells)
  const inside = columns.filter((c) => c.center >= it.x - 2 && c.center <= it.x + it.w + 2)
  if (inside.length > 1) return inside
  const idx = columns.findIndex((c) => cx >= c.left && cx < c.right)
  if (idx === -1) return []
  const c = columns[idx]
  const width = c.right - c.left
  if (cx - c.left < width * 0.18 && idx > 0) return [columns[idx - 1], c]
  if (c.right - cx < width * 0.18 && idx < columns.length - 1) return [c, columns[idx + 1]]
  return [c]
}

/* ───────────── Strategy 3: LINES ───────────── */

export function parseTimetableLines(text: string, knownCodes: string[] = []): TimetableParseResult | null {
  const lectures: LectureDraft[] = []
  let currentDay: DayIndex | null = null
  for (const line of text.split('\n')) {
    const day = findDayInLine(line)
    if (day !== null) currentDay = day
    if (currentDay === null) continue
    const range = parseTimeRange(line)
    if (!range) continue
    const withoutTime = line.replace(RANGE_RE, ' ')
    const { codes, rest } = splitCell(withoutTime.toUpperCase(), knownCodes)
    const venue = rest
      .split(' ')
      .filter((w) => parseDay(w) === null)
      .join(' ')
      .trim()
    for (const code of codes) lectures.push({ courseCode: code, day: currentDay, start: toHHMM(range.start), end: toHHMM(range.end), venue: venue.slice(0, 40) })
  }
  return lectures.length ? { lectures: mergeAdjacent(dedupe(lectures)), names: findLegendNames(text.split('\n')), method: 'lines' } : null
}

/* ───────────── Shared ───────────── */

/** Legend lines like "EE 251  Electric Circuits II" → names. */
export function findLegendNames(lines: string[]): Record<string, string> {
  const names: Record<string, string> = {}
  for (const line of lines) {
    const m = line.match(/\b([A-Z]{2,4})\s?[-–]?\s?(\d{3})\b\s*[:\-–—]?\s*([A-Za-z][A-Za-z&,'()\s/-]{5,60})$/)
    if (!m) continue
    const name = m[3].trim()
    if (/\d/.test(name) || parseDay(name) !== null) continue
    if (name.split(' ').length < 2 && name.length < 8) continue
    names[`${m[1]} ${m[2]}`] = name
  }
  return names
}

function dedupe(list: LectureDraft[]): LectureDraft[] {
  const seen = new Set<string>()
  return list.filter((l) => {
    const k = `${l.courseCode}|${l.day}|${l.start}|${l.end}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Joins back-to-back slots of the same course on the same day (8:00–8:55 + 9:00–9:55 → 8:00–9:55). */
export function mergeAdjacent(list: LectureDraft[]): LectureDraft[] {
  const sorted = [...list].sort((a, b) => a.day - b.day || a.courseCode.localeCompare(b.courseCode) || fromHHMM(a.start) - fromHHMM(b.start))
  const out: LectureDraft[] = []
  for (const l of sorted) {
    const prev = out[out.length - 1]
    if (prev && prev.day === l.day && prev.courseCode === l.courseCode && fromHHMM(l.start) - fromHHMM(prev.end) <= 10 && fromHHMM(l.start) >= fromHHMM(prev.start)) {
      prev.end = fromHHMM(l.end) > fromHHMM(prev.end) ? l.end : prev.end
      if (!prev.venue && l.venue) prev.venue = l.venue
    } else out.push({ ...l })
  }
  return out.sort((a, b) => a.day - b.day || fromHHMM(a.start) - fromHHMM(b.start))
}

/** Tries every strategy and returns the one that found the most lectures. */
export function parseTimetable(input: { items?: TextItem[][]; text?: string; rows?: string[][]; merges?: Parameters<typeof rowsToItems>[1] }, knownCodes: string[] = []): TimetableParseResult {
  const results: TimetableParseResult[] = []
  if (input.rows) {
    const list = parseTimetableRows(input.rows, knownCodes)
    if (list) return list
    const grid = parseTimetableGrid(rowsToItems(input.rows, input.merges), knownCodes, false)
    if (grid) results.push(grid)
  }
  for (const pageItems of input.items ?? []) {
    const grid = parseTimetableGrid(pageItems, knownCodes)
    if (grid) results.push(grid)
  }
  // Combine pages: several pages may each hold part of the week.
  const gridAll: TimetableParseResult | null = results.length
    ? { lectures: mergeAdjacent(dedupe(results.flatMap((r) => r.lectures))), names: Object.assign({}, ...results.map((r) => r.names)), method: 'grid' }
    : null
  const lines = input.text ? parseTimetableLines(input.text, knownCodes) : null
  const best = [gridAll, lines].filter(Boolean).sort((a, b) => b!.lectures.length - a!.lectures.length)[0]
  const result = best ?? { lectures: [], names: {}, method: 'none' as const }
  // Course names are often printed in a list under the table – look through every text line.
  const textNames = input.text ? findLegendNames(input.text.split('\n')) : {}
  const rowNames = input.rows ? findLegendNames(input.rows.map((r) => r.filter(Boolean).join(' '))) : {}
  return { ...result, names: { ...textNames, ...rowNames, ...result.names } }
}
