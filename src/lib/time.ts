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
