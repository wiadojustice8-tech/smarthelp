export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="./favicon.svg" alt="" className="h-9 w-9 rounded-xl ring-glow" />
      {!compact && (
        <span className="font-display text-xl font-bold">
          <span className="text-gradient">Smart</span>
          <span className="text-slate-100">Help</span>
        </span>
      )}
    </div>
  )
}
