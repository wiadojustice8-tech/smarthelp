/**
 * One entry point for every file type:
 *   extractFile(file)      → raw text (+ positions)
 *   analyzeAsNotes(...)    → course + topics guess
 *   analyzeAsTimetable(...)→ weekly lectures guess
 * Heavy libraries are loaded only when a file of that type is opened.
 */
import { extractTopics, guessCourseCode, guessCourseName } from './analyze'
import { parseTimetable, type TimetableParseResult } from './timetable'
import type { ExtractResult, FileFormat, ProgressFn } from './types'

export function detectFormat(file: File): FileFormat {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf'
  if (name.endsWith('.pptx')) return 'pptx'
  if (name.endsWith('.docx')) return 'docx'
  if (/\.(xlsx|xls|ods)$/.test(name)) return 'xlsx'
  if (name.endsWith('.csv') || file.type === 'text/csv') return 'csv'
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif|heic)$/.test(name)) return 'image'
  if (name.endsWith('.txt') || file.type === 'text/plain') return 'text'
  return 'unknown'
}

export const ACCEPT =
  '.pdf,.pptx,.docx,.xlsx,.xls,.csv,.txt,image/*,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export type FullExtract = ExtractResult & { merges?: { s: { r: number; c: number }; e: { r: number; c: number } }[] }

export async function extractFile(file: File, onProgress: ProgressFn): Promise<FullExtract> {
  const format = detectFormat(file)
  switch (format) {
    case 'pdf':
      return (await import('./pdf')).extractPdf(file, onProgress)
    case 'pptx':
      return (await import('./pptx')).extractPptx(file, onProgress)
    case 'docx':
      return (await import('./docx')).extractDocx(file, onProgress)
    case 'xlsx':
    case 'csv':
      return (await import('./sheet')).extractSheet(file, onProgress)
    case 'image': {
      const page = await (await import('./ocr')).ocrImage(file, onProgress)
      return { format, pages: [page], usedOcr: true }
    }
    case 'text': {
      const text = await file.text()
      return { format, pages: [{ text, items: [] }], usedOcr: false }
    }
    default:
      throw new Error('This file type is not supported yet. Try PDF, PowerPoint, Word, Excel/CSV or a photo.')
  }
}

export interface NotesGuess {
  courseCode: string
  courseName: string
  topics: string[]
}

export function analyzeAsNotes(fileName: string, ex: ExtractResult, knownCodes: string[]): NotesGuess {
  const fullText = ex.pages.map((p) => p.text).join('\n')
  const courseCode = guessCourseCode(fullText, fileName, knownCodes) ?? ''
  const courseName = guessCourseName(fullText, courseCode)
  let titles = ex.pages.map((p) => p.title).filter((t): t is string => !!t)
  // No titles at all (e.g. a photo): use short lines as candidates.
  if (!titles.length) titles = fullText.split('\n').filter((l) => l.length > 3 && l.length < 60)
  const topics = extractTopics(titles, courseCode, courseName)
  return { courseCode, courseName, topics }
}

export function analyzeAsTimetable(ex: FullExtract, knownCodes: string[]): TimetableParseResult {
  return parseTimetable(
    {
      items: ex.pages.filter((p) => p.items.length).map((p) => p.items),
      text: ex.pages.map((p) => p.text).join('\n'),
      rows: ex.rows,
      merges: ex.merges,
    },
    knownCodes,
  )
}

/** Quick guess: does this file look like a timetable rather than lecture notes? */
export function looksLikeTimetable(fileName: string, ex: FullExtract): boolean {
  if (/time\s?-?table|schedule/i.test(fileName)) return true
  const text = ex.pages.map((p) => p.text).join('\n')
  const days = (text.match(/\b(mon|tue|wed|thu|fri)(day)?\b/gi) ?? []).length
  const times = (text.match(/\b\d{1,2}[:.]\d{2}\b/g) ?? []).length
  return ex.pages.length <= 3 && days >= 3 && times >= 4
}
