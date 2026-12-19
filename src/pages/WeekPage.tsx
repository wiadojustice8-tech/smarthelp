import { CalendarRange } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { GlassCard } from '../components/ui/GlassCard'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7) // 07:00 – 21:00

export default function WeekPage() {
  return (
    <>
      <PageHeader title="This week" subtitle="Lectures and study sessions side by side. Drag sessions to move them (Phase 3)." />
      <GlassCard className="overflow-x-auto p-0">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] border-b border-white/10 text-xs text-slate-400">
            <div />
            {DAYS.map((d) => (
              <div key={d} className="py-3 text-center font-medium text-slate-300">{d}</div>
            ))}
          </div>
          <div className="relative grid grid-cols-[3.5rem_repeat(7,1fr)]">
            {HOURS.map((h) => (
              <div key={h} className="contents">
                <div className="h-12 pr-2 text-right text-[11px] text-slate-500">{String(h).padStart(2, '0')}:00</div>
                {DAYS.map((d) => (
                  <div key={d} className="h-12 border-t border-l border-white/5" />
                ))}
              </div>
            ))}
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="glass flex items-center gap-2 rounded-xl px-4 py-3 text-sm text-slate-300">
                <CalendarRange size={18} className="text-gold" />
                Your week fills in after setup.
              </div>
            </div>
          </div>
        </div>
      </GlassCard>
    </>
  )
}
