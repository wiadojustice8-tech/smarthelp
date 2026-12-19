/** Labels and shared actions for study sessions. */
import type { SessionKind, StudySession } from '../../data/types'
import { deleteSession, generateAndSavePlan, markSessionDone, markSessionMissed, markSessionPlanned } from '../../data/store'
import { toast } from '../ui/toastStore'
import { formatISO } from '../../lib/time'

export const KIND_LABEL: Record<SessionKind, string> = {
  review: 'Lecture review',
  study: 'Study',
  'exam-prep': 'Exam prep',
  practice: 'Past questions',
}

export const KIND_TONE: Record<SessionKind, 'gold' | 'purple' | 'slate'> = {
  review: 'purple',
  study: 'slate',
  'exam-prep': 'gold',
  practice: 'gold',
}

export async function doneWithToast(s: StudySession) {
  await markSessionDone(s.id!)
  toast('Nice work! Session marked as done.', { label: 'Undo', run: () => void markSessionPlanned(s.id!) })
}

export async function missedWithToast(s: StudySession) {
  const slot = await markSessionMissed(s.id!)
  if (slot) toast(`No problem – moved to ${formatISO(slot.date)} at ${slot.start}.`)
  else toast('Marked as missed. No free time in the next week – move it yourself from the Week page if you still need it.', undefined, 7000)
}

export async function deleteWithToast(s: StudySession) {
  await deleteSession(s.id!)
  toast('Session removed.')
}

export async function buildPlanWithToast() {
  const { count, until } = await generateAndSavePlan()
  toast(count ? `Plan ready: ${count} study sessions${until ? ` until ${formatISO(until)}` : ''}.` : 'No sessions could be planned – check your courses and study hours.')
}

