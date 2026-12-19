/** Shows each file being read, then its editable review. */
import { AlertCircle, CalendarDays, FileText, Loader2, X } from 'lucide-react'
import { removeDraft, setDraftKind, useDrafts, type Draft } from './uploadQueue'
import { GlassCard } from '../ui/GlassCard'
import { ProgressBar } from '../ui/ProgressBar'
import { NotesReview } from './NotesReview'
import { TimetableReview } from './TimetableReview'
import type { FileKind } from '../../data/types'

export function DraftList({ only, onSaved, allowKindSwitch = true }: { only?: FileKind; onSaved?: () => void; allowKindSwitch?: boolean }) {
  const drafts = useDrafts().filter((d) => !only || d.kind === only || d.status !== 'ready')
  if (!drafts.length) return null
  return (
    <div className="space-y-4">
      {drafts.map((d) => (
        <DraftCard key={d.id} draft={d} onSaved={onSaved} allowKindSwitch={allowKindSwitch} />
      ))}
    </div>
  )
}

function DraftCard({ draft, onSaved, allowKindSwitch }: { draft: Draft; onSaved?: () => void; allowKindSwitch: boolean }) {
  return (
    <GlassCard highlight={draft.status === 'ready'}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{draft.file.name}</p>
          <p className="text-xs text-slate-400">{(draft.file.size / 1024 / 1024).toFixed(1)} MB</p>
        </div>
        <button type="button" aria-label="Remove" onClick={() => removeDraft(draft.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/5">
          <X size={18} />
        </button>
      </div>

      {(draft.status === 'waiting' || draft.status === 'reading') && (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 size={16} className="animate-spin text-gold" /> {draft.message}
          </p>
          <ProgressBar value={draft.fraction} label="Reading progress" />
          {draft.message.toLowerCase().includes('text reader') && (
            <p className="text-xs text-slate-500">The first photo takes longer while the text reader loads (about 7 MB, saved for next time).</p>
          )}
        </div>
      )}

      {draft.status === 'error' && (
        <p className="flex gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-200">
          <AlertCircle size={18} className="shrink-0" /> {draft.error}
        </p>
      )}

      {draft.status === 'ready' && (
        <>
          {allowKindSwitch && (
            <div role="radiogroup" aria-label="What is this file?" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1 sm:max-w-sm">
              {(['notes', 'timetable'] as const).map((k) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={draft.kind === k}
                  onClick={() => draft.kind !== k && setDraftKind(draft.id, k)}
                  className={`flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm ${draft.kind === k ? 'bg-gradient-to-r from-gold/30 to-royal/40 text-white ring-1 ring-gold/40' : 'text-slate-400'}`}
                >
                  {k === 'notes' ? <FileText size={15} /> : <CalendarDays size={15} />}
                  {k === 'notes' ? 'Lecture notes' : 'Timetable'}
                </button>
              ))}
            </div>
          )}
          {draft.kind === 'notes' ? <NotesReview key={`n-${draft.id}`} draft={draft} onSaved={onSaved} /> : <TimetableReview key={`t-${draft.id}`} draft={draft} onSaved={onSaved} />}
        </>
      )}
    </GlassCard>
  )
}
