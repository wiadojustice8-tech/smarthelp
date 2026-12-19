import { CalendarDays, FileText, Trash2 } from 'lucide-react'
import { deleteFile, useFiles } from '../../data/store'
import type { FileKind } from '../../data/types'

export function SavedFiles({ kind }: { kind?: FileKind }) {
  const files = useFiles().filter((f) => !kind || f.kind === kind)
  if (!files.length) return null
  return (
    <ul className="divide-y divide-white/5">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 py-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-gold-light">
            {f.kind === 'timetable' ? <CalendarDays size={17} /> : <FileText size={17} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm">{f.name}</span>
            <span className="block text-xs text-slate-400">
              {f.kind === 'timetable' ? 'Timetable' : f.courseCode || 'Notes'} · {f.pages.length} {f.format === 'pptx' ? 'slides' : 'pages'}
            </span>
          </span>
          <button
            type="button"
            aria-label={`Delete ${f.name}`}
            onClick={() => {
              if (!confirm(`Delete “${f.name}”?`)) return
              const alsoTopics = f.kind === 'notes' && confirm('Also remove the topics that came from this file? (OK = remove, Cancel = keep them)')
              void deleteFile(f.id!, alsoTopics)
            }}
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-300"
          >
            <Trash2 size={17} />
          </button>
        </li>
      ))}
    </ul>
  )
}
