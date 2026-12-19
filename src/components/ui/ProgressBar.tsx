export function ProgressBar({ value, label, color }: { value: number; label?: string; color?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full bg-gradient-to-r from-gold to-royal-light transition-[width] duration-300" style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </div>
  )
}
