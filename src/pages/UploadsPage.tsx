import { FileText, ImageIcon, Presentation, UploadCloud } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { GlassCard } from '../components/ui/GlassCard'
import { Badge } from '../components/ui/Badge'

export default function UploadsPage() {
  return (
    <>
      <PageHeader title="Your files" subtitle="Timetable and lecture notes. Files are read on this device only." />
      <GlassCard highlight className="p-2">
        <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-gold/30 px-6 py-14 text-center">
          <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-gold/25 to-royal/40 text-gold-light">
            <UploadCloud size={30} />
          </div>
          <p className="text-lg font-semibold">Drag & drop files here</p>
          <p className="mt-1 text-sm text-slate-400">or tap to choose from your device</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Badge><FileText size={12} className="mr-1" /> PDF</Badge>
            <Badge tone="purple"><Presentation size={12} className="mr-1" /> PowerPoint</Badge>
            <Badge tone="slate"><ImageIcon size={12} className="mr-1" /> Photo / screenshot</Badge>
            <Badge tone="slate">Word · Excel · CSV</Badge>
          </div>
          <p className="mt-6 text-xs text-slate-500">File reading arrives in Phase 2.</p>
        </div>
      </GlassCard>
    </>
  )
}
