/** Settings → Install: how to put SmartHelp on your home screen. */
import { CheckCircle2, Share, Smartphone, SquarePlus } from 'lucide-react'
import { CardTitle, GlassCard } from '../ui/GlassCard'
import { Button } from '../ui/Button'
import { isIOS, isStandalone, promptInstall, useCanInstall } from '../../lib/pwa'

export function InstallCard() {
  const canInstall = useCanInstall()
  const installed = isStandalone()
  return (
    <GlassCard>
      <CardTitle icon={<Smartphone size={18} />}>Install as an app</CardTitle>
      {installed ? (
        <p className="flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 size={18} /> You're using the installed app. It works offline.</p>
      ) : (
        <div className="space-y-3 text-sm text-slate-300">
          {canInstall && (
            <Button onClick={promptInstall}><SquarePlus size={16} /> Install SmartHelp</Button>
          )}
          <div>
            <p className="font-medium text-slate-100">{isIOS() ? 'On this iPhone:' : 'On iPhone:'}</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-slate-400">
              <li>Open this site in <b className="text-slate-200">Safari</b>.</li>
              <li>Tap <Share size={14} className="inline align-[-2px]" /> <b className="text-slate-200">Share</b>, then <b className="text-slate-200">Add to Home Screen</b>.</li>
              <li>Open SmartHelp from the new icon.</li>
            </ol>
          </div>
          {!canInstall && !isIOS() && (
            <p className="text-slate-400">On a laptop (Chrome or Edge), use the install icon at the right of the address bar.</p>
          )}
          <p className="rounded-xl bg-gold/10 p-3 text-xs text-gold-light">
            Tip: on iPhone the home-screen app keeps its own data, separate from Safari. Set it up inside the app – or back up in Safari and restore in the app.
          </p>
        </div>
      )}
    </GlassCard>
  )
}
