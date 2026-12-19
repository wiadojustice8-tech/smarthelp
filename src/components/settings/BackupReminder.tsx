/** A gentle nudge on the Today page when you haven't downloaded a backup for two weeks. */
import { useState } from 'react'
import { HardDriveDownload, X } from 'lucide-react'
import { Button } from '../ui/Button'
import { toast } from '../ui/toastStore'
import { downloadBackup, lastBackupAt } from '../../data/backup'

const SNOOZE_KEY = 'smarthelp.backupSnooze'
const DAY = 86_400_000

function due() {
  const snoozed = Number(localStorage.getItem(SNOOZE_KEY)) || 0
  if (Date.now() < snoozed) return false
  const last = lastBackupAt()
  return !last || Date.now() - last > 14 * DAY
}

export function BackupReminder({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(due)
  if (!show || !visible) return null
  const hide = () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + 7 * DAY))
    setVisible(false)
  }
  return (
    <div className="glass flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-gold/30">
      <HardDriveDownload size={18} className="text-gold" />
      <span className="min-w-0 flex-1">Your plan and progress live only on this device. Download a backup so you never lose them.</span>
      <Button
        variant="secondary"
        onClick={async () => {
          const name = await downloadBackup()
          toast(`Backup saved as ${name}`)
          setVisible(false)
        }}
      >
        Back up now
      </Button>
      <button type="button" onClick={hide} aria-label="Remind me later" className="grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white">
        <X size={16} />
      </button>
    </div>
  )
}
