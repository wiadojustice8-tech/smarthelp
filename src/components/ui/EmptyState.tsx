import type { ReactNode } from 'react'
import { GlassCard } from './GlassCard'

/** Friendly placeholder shown before there is any data. */
export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <GlassCard className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-gold/25 to-royal/35 text-gold-light ring-1 ring-white/10">
        {icon}
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mt-2 max-w-md text-sm text-slate-400">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </GlassCard>
  )
}
