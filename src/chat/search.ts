/**
 * Searching your notes (the text SmartHelp pulled out of your PDFs and slides).
 * Everything happens on your device.
 */
import type { StoredFile } from '../data/types'
import type { ReplySnippet } from './types'

const SNIPPET_CHARS = 70

/** Same text, simplified for matching (lower case, plain quotes, no accents). Keeps the same length so positions line up. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[àáâãäå]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o')
    .replace(/[ùúûü]/g, 'u')
}

const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'or', 'to', 'in', 'on', 'for', 'is', 'are', 'my', 'what', 'how', 'with'])

export interface SearchResult {
  snippets: ReplySnippet[]
  /** Total matching pages (may be more than the snippets shown). */
  total: number
}

/**
 * Looks for the whole phrase first. If it's nowhere, looks for pages that contain
 * all of the important words (so "gauss law" still finds "Gauss's Law").
 */
export function searchNotes(query: string, files: StoredFile[], limit = 5): SearchResult {
  const q = fold(query).trim()
  if (q.length < 2) return { snippets: [], total: 0 }
  const terms = q.split(/\s+/).map((w) => w.replace(/'s$/, '').replace(/[^a-z0-9-]/g, '')).filter((w) => w.length >= 2 && !STOP.has(w))

  type Hit = { file: StoredFile; page: number; index: number; length: number; score: number }
  const hits: Hit[] = []
  for (const file of files) {
    file.pages.forEach((text, page) => {
      const folded = fold(text)
      // 1. The exact phrase
      let index = folded.indexOf(q)
      if (index >= 0) {
        const count = folded.split(q).length - 1
        hits.push({ file, page, index, length: q.length, score: 100 + count })
        return
      }
      // 2. All the words, anywhere on the page
      if (terms.length && terms.every((t) => folded.includes(t))) {
        index = folded.indexOf(terms[0])
        hits.push({ file, page, index, length: terms[0].length, score: 10 + terms.length })
      }
    })
  }
  hits.sort((a, b) => b.score - a.score || a.page - b.page)

  const snippets = hits.slice(0, limit).map(({ file, page, index, length }) => {
    const text = file.pages[page].replace(/\s+/g, ' ')
    // Positions are computed on the original text with whitespace kept, so recompute on the flattened version.
    const flatIndex = fold(text).indexOf(fold(file.pages[page]).slice(index, index + length).replace(/\s+/g, ' '))
    const i = flatIndex >= 0 ? flatIndex : 0
    const start = Math.max(0, i - SNIPPET_CHARS)
    const end = Math.min(text.length, i + length + SNIPPET_CHARS)
    return {
      file: file.name,
      where: `${file.format === 'pptx' ? 'slide' : 'page'} ${page + 1}`,
      course: file.courseCode,
      before: (start > 0 ? '…' : '') + text.slice(start, i).trimStart(),
      match: text.slice(i, i + length),
      after: text.slice(i + length, end).trimEnd() + (end < text.length ? '…' : ''),
    }
  })
  return { snippets, total: hits.length }
}
