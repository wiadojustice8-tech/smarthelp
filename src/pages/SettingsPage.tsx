import { Info, Monitor } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { CardTitle, GlassCard } from '../components/ui/GlassCard'
import { Toggle } from '../components/ui/Toggle'
import { DataCard } from '../components/settings/DataCard'
import { InstallCard } from '../components/settings/InstallCard'
import { setPrefs, usePrefs, type Quality } from '../lib/prefs'
import { isLowPowerDevice, useReducedMotion } from '../lib/media'
import { formatTime } from '../lib/time'

const QUALITIES: { value: Quality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Battery saver' },
  { value: 'high', label: 'High' },
]

export default function SettingsPage() {
  const prefs = usePrefs()
  const reducedMotion = useReducedMotion()
  const autoPick = isLowPowerDevice() ? 'battery saver' : 'high'

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-5 lg:grid-cols-2">
        <GlassCard>
          <CardTitle icon={<Monitor size={18} />}>Appearance</CardTitle>
          <Toggle
            label="3D background"
            description="Floating gold & purple shapes. Turn off to save battery."
            checked={prefs.background3d}
            onChange={(v) => setPrefs({ background3d: v })}
          />
          <div className={`mt-3 ${prefs.background3d ? '' : 'pointer-events-none opacity-40'}`}>
            <p className="mb-2 text-sm font-medium">3D quality</p>
            <div role="radiogroup" aria-label="3D quality" className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1">
              {QUALITIES.map((q) => (
                <button
                  key={q.value}
                  role="radio"
                  aria-checked={prefs.quality === q.value}
                  onClick={() => setPrefs({ quality: q.value })}
                  className={`min-h-10 rounded-lg text-sm transition ${
                    prefs.quality === q.value ? 'bg-gradient-to-r from-gold/30 to-royal/40 text-white ring-1 ring-gold/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">Auto picked <b className="text-slate-300">{autoPick}</b> for this device.</p>
          </div>
          {reducedMotion && (
            <p className="mt-4 rounded-lg bg-royal/20 p-3 text-xs text-slate-300">
              Your device asks for reduced motion, so the background stays still.
            </p>
          )}
        </GlassCard>

        <DataCard />
        <InstallCard />

        <GlassCard>
          <CardTitle icon={<Info size={18} />}>About</CardTitle>
          <ul className="space-y-1 text-sm text-slate-400">
            <li>Time zone: <span className="text-slate-200">Ghana (GMT)</span> – it's {formatTime()} now.</li>
            <li>No account, no server: files are read inside your browser and never uploaded.</li>
            <li>SmartHelp v1.0</li>
          </ul>
        </GlassCard>
      </div>
    </>
  )
}
