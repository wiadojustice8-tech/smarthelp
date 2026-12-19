/**
 * Calendar export (.ics). Works with Google Calendar, Apple Calendar on iPhone and Outlook.
 * Ghana time is the same as UTC all year, so times are written in UTC ("Z").
 */
import type { Course, Lecture, StudySession } from '../data/types'
import { addDays, dayIndexOf } from '../lib/time'

const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** Escapes text the way the calendar format wants (commas, semicolons, new lines). */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Long lines must be split at 75 bytes, with the next line starting with a space. */
export function foldLine(line: string): string {
  const bytes = new TextEncoder()
  if (bytes.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  for (const ch of line) {
    const limit = parts.length ? 74 : 75 // continuation lines start with a space
    if (bytes.encode(current + ch).length > limit) {
      parts.push(current)
      current = ch
    } else current += ch
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const stamp = (date: string, hhmm: string) => `${date.replace(/-/g, '')}T${hhmm.replace(':', '')}00Z`

export interface IcsOptions {
  sessions: StudySession[]
  courses: Course[]
  lectures?: Lecture[]
  /** For weekly lectures: first and last teaching day. */
  teaching?: { start: string; end: string }
  /** Used for the "created" time – pass a fixed value in tests. */
  now?: Date
}

export function buildIcs({ sessions, courses, lectures = [], teaching, now = new Date() }: IcsOptions): string {
  const dtstamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const name = (code: string) => courses.find((c) => c.code === code)?.name
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SmartHelp//Study Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:SmartHelp study plan', 'X-WR-TIMEZONE:Africa/Accra']

  for (const s of sessions) {
    if (s.status === 'missed') continue
    lines.push(
      'BEGIN:VEVENT',
      `UID:smarthelp-session-${s.id ?? `${s.date}-${s.start}-${s.courseCode}`}@smarthelp.app`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(s.date, s.start)}`,
      `DTEND:${stamp(s.date, s.end)}`,
      `SUMMARY:${escapeText(`${s.courseCode} – ${s.title}`)}`,
      `DESCRIPTION:${escapeText(`${name(s.courseCode) ?? ''}\n${s.reason}`.trim())}`,
      `CATEGORIES:${escapeText(s.kind)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT10M', `DESCRIPTION:${escapeText(s.title)}`, 'END:VALARM',
      'END:VEVENT',
    )
  }

  // Lectures repeat weekly from the first to the last teaching day.
  if (teaching) {
    for (const l of lectures) {
      let first = teaching.start
      while (dayIndexOf(first) !== l.day) first = addDays(first, 1)
      if (first > teaching.end) continue
      lines.push(
        'BEGIN:VEVENT',
        `UID:smarthelp-lecture-${l.id ?? `${l.courseCode}-${l.day}-${l.start}`}@smarthelp.app`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART:${stamp(first, l.start)}`,
        `DTEND:${stamp(first, l.end)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[l.day]};UNTIL=${teaching.end.replace(/-/g, '')}T235959Z`,
        `SUMMARY:${escapeText(`${l.courseCode} lecture${name(l.courseCode) ? ` – ${name(l.courseCode)}` : ''}`)}`,
        ...(l.venue ? [`LOCATION:${escapeText(l.venue)}`] : []),
        'END:VEVENT',
      )
    }
  }

  // Midsems and exams as all-day events.
  for (const c of courses) {
    for (const [kind, date] of [['Midsem', c.midsemDate], ['Exam', c.examDate]] as const) {
      if (!date) continue
      lines.push(
        'BEGIN:VEVENT',
        `UID:smarthelp-${kind.toLowerCase()}-${c.code.replace(/\s/g, '')}@smarthelp.app`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`,
        `DTEND;VALUE=DATE:${addDays(date, 1).replace(/-/g, '')}`,
        `SUMMARY:${escapeText(`${c.code} ${kind}${c.name ? ` – ${c.name}` : ''}`)}`,
        'END:VEVENT',
      )
    }
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** Starts a download of the file in the browser. */
export function downloadFile(name: string, content: string, type = 'text/calendar;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
