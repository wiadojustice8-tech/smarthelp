import { ShieldCheck } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { Dropzone } from '../components/upload/Dropzone'
import { DraftList } from '../components/upload/DraftList'
import { SavedFiles } from '../components/upload/SavedFiles'
import { addFiles } from '../components/upload/uploadQueue'
import { useFiles } from '../data/store'

export default function UploadsPage() {
  const files = useFiles()
  return (
    <div className="space-y-5">
      <PageHeader title="Your files" subtitle="Timetables and lecture notes. Files are read on this device only – nothing is uploaded anywhere." />
      <GlassCard highlight className="p-2">
        <Dropzone onFiles={(f) => addFiles(f)} />
      </GlassCard>
      <DraftList />
      <GlassCard>
        <CardTitle icon={<ShieldCheck size={18} />}>Saved on this device ({files.length})</CardTitle>
        {files.length ? <SavedFiles /> : <p className="text-sm text-slate-400">No files yet.</p>}
      </GlassCard>
    </div>
  )
}
