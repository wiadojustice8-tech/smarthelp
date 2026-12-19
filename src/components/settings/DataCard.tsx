/** Settings → Your data: back up, restore and reset the semester. */
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Database, Download, RotateCcw, Upload } from 'lucide-react'
import { CardTitle, GlassCard } from '../ui/GlassCard'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { Input } from '../ui/Field'
import { toast } from '../ui/toastStore'
import { downloadBackup, lastBackupAt, resetSemester, restoreBackup } from '../../data/backup'
import { parseBackup, type Backup } from '../../data/backupFormat'

function ago(ms: number) {
  const days = Math.floor((Date.now() - ms) / 86_400_000)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

export function DataCard() {
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(lastBackupAt)
  const [pending, setPending] = useState<{ backup: Backup; summary: string; name: string } | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function backup() {
    const name = await downloadBackup()
    setLast(lastBackupAt())
    toast(`Backup saved as ${name}`)
  }

  async function pickFile(f: File | undefined) {
    if (!f) return
    const r = parseBackup(await f.text())
    if (fileInput.current) fileInput.current.value = ''
    if (!r.ok) return toast(r.error, undefined, 7000)
    setPending({ backup: r.backup, summary: r.summary, name: f.name })
  }

  async function restore() {
    if (!pending) return
    setBusy(true)
    try {
      await restoreBackup(pending.backup)
      setPending(null)
      toast('Backup restored.')
      navigate('/')
    } catch (e) {
      toast(`Restore failed – nothing was changed. (${(e as Error).message})`, undefined, 8000)
    } finally {
      setBusy(false)
    }
  }

  return (
    <GlassCard>
      <CardTitle icon={<Database size={18} />}>Your data</CardTitle>
      <p className="mb-4 text-sm text-slate-400">
        Everything is stored in this browser only. Download a backup every week or two, and before you change phone or clear Safari.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={backup}><Download size={16} /> Back up</Button>
        <Button variant="secondary" onClick={() => fileInput.current?.click()}><Upload size={16} /> Restore</Button>
        <Button variant="danger" onClick={() => setResetOpen(true)}><RotateCcw size={16} /> Reset semester</Button>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" onChange={(e) => pickFile(e.target.files?.[0])} />
      <p className="mt-3 text-xs text-slate-500">{last ? `Last backup: ${ago(last)}.` : 'No backup downloaded on this device yet.'}</p>

      <Sheet open={!!pending} onClose={() => setPending(null)} title={<h2 className="text-lg font-semibold">Restore this backup?</h2>}>
        {pending && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-300">
              <b className="break-all">{pending.name}</b>
              {pending.backup.exportedAt && <> · made {new Date(pending.backup.exportedAt).toLocaleString('en-GB', { timeZone: 'Africa/Accra', dateStyle: 'medium', timeStyle: 'short' })}</>}
            </p>
            <p className="rounded-xl bg-white/5 p-3 text-slate-300">It contains {pending.summary}.</p>
            <p className="flex gap-2 rounded-xl bg-red-500/10 p-3 text-red-200">
              <AlertTriangle size={18} className="shrink-0" /> Everything currently in SmartHelp on this device will be replaced.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
              <Button disabled={busy} onClick={restore}><Upload size={16} /> Replace & restore</Button>
            </div>
          </div>
        )}
      </Sheet>

      <ResetSheet open={resetOpen} onClose={() => setResetOpen(false)} onBackup={backup} onDone={() => navigate('/setup')} />
    </GlassCard>
  )
}

function ResetSheet({ open, onClose, onBackup, onDone }: { open: boolean; onClose: () => void; onBackup: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState('')
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)
  const close = () => {
    setTyped('')
    onClose()
  }
  async function reset() {
    setBusy(true)
    await resetSemester(keep)
    setBusy(false)
    close()
    toast('Semester reset. Upload your new timetable to start again.')
    onDone()
  }
  return (
    <Sheet open={open} onClose={close} title={<h2 className="text-lg font-semibold">Reset semester</h2>}>
      <div className="space-y-4 text-sm">
        <p className="text-slate-300">
          This deletes your courses, lecture timetable, uploaded notes, study plan and progress from this device. Use it when a new semester starts.
        </p>
        <Button variant="secondary" className="w-full" onClick={onBackup}><Download size={16} /> Download a backup first</Button>
        <label className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#d4af37]" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          <span>
            <span className="font-medium text-slate-100">Keep my routine & study preferences</span>
            <span className="block text-xs text-slate-400">Sleep times, study hours, session length, rest day and blocked times.</span>
          </span>
        </label>
        <label className="block">
          <span className="mb-1 block text-slate-300">Type <b className="text-red-300">reset</b> to confirm</span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="reset" />
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="danger" disabled={busy || typed.trim().toLowerCase() !== 'reset'} onClick={reset}><RotateCcw size={16} /> Reset semester</Button>
        </div>
      </div>
    </Sheet>
  )
}
