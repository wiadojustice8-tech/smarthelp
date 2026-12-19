import { useRef, useState } from 'react'
import { FileText, ImageIcon, Presentation, UploadCloud } from 'lucide-react'
import { ACCEPT } from '../../parsing'
import { Badge } from '../ui/Badge'

interface Props {
  onFiles: (files: File[]) => void
  title?: string
  hint?: string
  formats?: 'timetable' | 'notes' | 'all'
}

/** Drag-and-drop area that also opens the file picker when tapped. */
export function Dropzone({ onFiles, title = 'Drag & drop files here', hint = 'or tap to choose from your device', formats = 'all' }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const take = (list: FileList | null) => {
    if (list?.length) onFiles(Array.from(list))
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        take(e.dataTransfer.files)
      }}
      className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
        over ? 'border-gold bg-gold/10' : 'border-gold/30 hover:border-gold/60 hover:bg-white/[0.03]'
      }`}
    >
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-gold/25 to-royal/40 text-gold-light">
        <UploadCloud size={28} />
      </div>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-400">{hint}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Badge><FileText size={12} className="mr-1" /> PDF</Badge>
        {formats !== 'timetable' && <Badge tone="purple"><Presentation size={12} className="mr-1" /> PowerPoint</Badge>}
        <Badge tone="slate"><ImageIcon size={12} className="mr-1" /> Photo / screenshot</Badge>
        <Badge tone="slate">{formats === 'timetable' ? 'Excel · CSV' : 'Word · Excel · CSV'}</Badge>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          take(e.target.files)
          e.target.value = '' // allow picking the same file again
        }}
      />
    </div>
  )
}
