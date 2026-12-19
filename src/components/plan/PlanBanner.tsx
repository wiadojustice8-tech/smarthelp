/** Tells you when the plan needs (re)building, with a one-tap button. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Wand2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { usePlanOutdated, useSetup } from '../../data/store'
import { buildPlanWithToast } from './sessionMeta'

export function PlanBanner({ showSetupHint = true }: { showSetupHint?: boolean }) {
  const { setup, loading } = useSetup()
  const outdated = usePlanOutdated()
  const [busy, setBusy] = useState(false)
  if (loading) return null
  const run = async () => {
    setBusy(true)
    try {
      await buildPlanWithToast()
    } finally {
      setBusy(false)
    }
  }

  if (!setup.done.generated) {
    if (!showSetupHint) return null
    return (
      <div className="no-print glass mb-5 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-gold/30">
        <Wand2 size={18} className="text-gold" />
        <span className="flex-1">You haven't built your study timetable yet.</span>
        <Link to="/setup?step=6" className="font-semibold text-gold-light hover:underline">
          Finish setup →
        </Link>
      </div>
    )
  }
  if (!outdated) return null
  return (
    <div className="no-print glass mb-5 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-royal-light/40">
      <RefreshCw size={18} className="text-royal-light" />
      <span className="flex-1">You changed your timetable, topics or answers. Update the plan to match? Sessions you've done or moved stay put.</span>
      <Button variant="secondary" disabled={busy} onClick={run}>
        <RefreshCw size={16} className={busy ? 'animate-spin' : ''} /> Update plan
      </Button>
    </div>
  )
}
