/**
 * Helpers for turning positioned text into lines and phrases.
 * Pure functions (no browser APIs) so they can be unit-tested.
 */
import type { TextItem } from './types'

function median(values: number[]): number {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** Groups items that sit on the same line (similar vertical centre). Lines are top→bottom, items left→right. */
export function groupIntoLines(items: TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))
  const lines: TextItem[][] = []
  for (const it of sorted) {
    const cy = it.y + it.h / 2
    const line = lines.find((l) => {
      const ref = l[0]
      return Math.abs(ref.y + ref.h / 2 - cy) <= Math.max(ref.h, it.h) * 0.5
    })
    if (line) line.push(it)
    else lines.push([it])
  }
  for (const l of lines) l.sort((a, b) => a.x - b.x)
  return lines
}

/** Plain text from positioned items, one line per row. */
export function itemsToText(items: TextItem[]): string {
  return groupIntoLines(items)
    .map((l) => l.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

/**
 * Joins words that are close together on the same line into phrases,
 * e.g. ["EE", "251"] → "EE 251". A big horizontal gap starts a new phrase
 * (that's usually a new table cell).
 */
export function mergeIntoPhrases(items: TextItem[]): TextItem[] {
  const out: TextItem[] = []
  for (const line of groupIntoLines(items)) {
    const h = median(line.map((i) => i.h)) || 10
    let cur: TextItem | null = null
    for (const it of line) {
      if (cur && it.x - (cur.x + cur.w) <= h * 0.6) {
        const right = Math.max(cur.x + cur.w, it.x + it.w)
        const top = Math.min(cur.y, it.y)
        const bottom = Math.max(cur.y + cur.h, it.y + it.h)
        cur = { text: `${cur.text} ${it.text}`.replace(/\s+/g, ' '), x: cur.x, y: top, w: right - cur.x, h: bottom - top }
      } else {
        if (cur) out.push(cur)
        cur = { ...it, text: it.text.trim() }
      }
    }
    if (cur) out.push(cur)
  }
  return out.filter((i) => i.text.trim().length > 0)
}

export { median }
