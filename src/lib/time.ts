/**
 * Date/time helpers. Everything is shown in Ghana time (GMT, Africa/Accra)
 * using British-style dates, e.g. "Sat, 19 Dec 2026".
 */
export const TIME_ZONE = 'Africa/Accra'
export const LOCALE = 'en-GB'

export function formatLongDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export function formatTime(d: Date = new Date()): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/** Hour of day (0–23) in Ghana time. */
export function ghanaHour(d: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }).format(d),
  )
}

export function greeting(d: Date = new Date()): string {
  const h = ghanaHour(d)
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/* ───────── ISO date helpers ("YYYY-MM-DD"). Ghana is GMT all year (no daylight saving). ───────── */

/** Today's date in Ghana as "YYYY-MM-DD". */
export function todayISO(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Monday = 0 … Sunday = 6 */
export function dayIndexOf(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** The Monday on or before the given date. */
export function mondayOf(iso: string): string {
  return addDays(iso, -dayIndexOf(iso))
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(`${toISO}T00:00:00Z`) - Date.parse(`${fromISO}T00:00:00Z`)) / 86_400_000)
}

/** "2026-12-19" → "Sat 19 Dec 2026" */
export function formatISO(iso: string, withWeekday = true): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: 'UTC',
    weekday: withWeekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${iso}T00:00:00Z`))
}

/** Minutes after midnight right now, Ghana time. */
export function nowMinutes(d: Date = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(d)
    .split(':')
    .map(Number)
  return h * 60 + m
}
