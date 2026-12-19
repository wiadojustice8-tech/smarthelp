import type { HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** Adds a gold/purple glow ring – use for the most important card on a page. */
  highlight?: boolean
}

export function GlassCard({ highlight, className = '', ...rest }: Props) {
  return (
    <div
      className={`glass rounded-2xl p-5 ${highlight ? 'ring-glow' : ''} ${className}`}
      {...rest}
    />
  )
}

export function CardTitle({ icon, children, right }: { icon?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
        {icon && <span className="text-gold">{icon}</span>}
        {children}
      </h2>
      {right}
    </div>
  )
}
