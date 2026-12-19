/**
 * Keeps track of files being read and waiting for your review.
 * Lives outside React so reading continues if you switch pages.
 */
import { useSyncExternalStore } from 'react'
import { db } from '../../data/db'
import { analyzeAsNotes, analyzeAsTimetable, extractFile, looksLikeTimetable, type FullExtract, type NotesGuess } from '../../parsing'
import type { TimetableParseResult } from '../../parsing/timetable'
import type { FileKind } from '../../data/types'

export interface Draft {
  id: string
  file: File
  status: 'waiting' | 'reading' | 'ready' | 'error'
  message: string
  fraction: number
  error?: string
  kind: FileKind
  /** True if you chose the kind (or the wizard did) rather than SmartHelp guessing. */
  kindFixed: boolean
  extract?: FullExtract
  notes?: NotesGuess
  timetable?: TimetableParseResult
}

let drafts: Draft[] = []
const listeners = new Set<() => void>()
let running = false

function emit() {
  drafts = [...drafts]
  listeners.forEach((l) => l())
}
function patch(id: string, p: Partial<Draft>) {
  const d = drafts.find((x) => x.id === id)
  if (d) Object.assign(d, p)
  emit()
}

export function useDrafts(): Draft[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => drafts,
  )
}

export function addFiles(files: File[], kind?: FileKind) {
  for (const file of files) {
    drafts.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      status: 'waiting',
      message: 'Waiting…',
      fraction: 0,
      kind: kind ?? 'notes',
      kindFixed: !!kind,
    })
  }
  emit()
  void processQueue()
}

export function removeDraft(id: string) {
  drafts = drafts.filter((d) => d.id !== id)
  emit()
}

/** Re-analyse a file as the other kind (notes ↔ timetable) without reading it again. */
export async function setDraftKind(id: string, kind: FileKind) {
  const d = drafts.find((x) => x.id === id)
  if (!d?.extract) return
  await analyze(d, kind)
  patch(id, { kindFixed: true })
}

async function analyze(d: Draft, kind: FileKind) {
  const known = (await db.courses.toArray()).map((c) => c.code)
  if (kind === 'notes') patch(d.id, { kind, notes: analyzeAsNotes(d.file.name, d.extract!, known) })
  else patch(d.id, { kind, timetable: analyzeAsTimetable(d.extract!, known) })
}

/** Files are read one at a time (OCR is heavy, especially on phones). */
async function processQueue() {
  if (running) return
  running = true
  try {
    let next: Draft | undefined
    while ((next = drafts.find((d) => d.status === 'waiting'))) {
      const d = next
      patch(d.id, { status: 'reading', message: 'Opening file…' })
      try {
        const extract = await extractFile(d.file, (message, fraction) => patch(d.id, { message, fraction: fraction ?? d.fraction }))
        patch(d.id, { extract })
        const kind = d.kindFixed ? d.kind : looksLikeTimetable(d.file.name, extract) ? 'timetable' : 'notes'
        await analyze(d, kind)
        patch(d.id, { status: 'ready', message: 'Ready for review', fraction: 1 })
      } catch (e) {
        console.error(e)
        patch(d.id, { status: 'error', error: e instanceof Error ? e.message : 'Could not read this file.' })
      }
    }
  } finally {
    running = false
  }
}
