export function Badge({ children, tone = 'gold' }: { children: React.ReactNode; tone?: 'gold' | 'purple' | 'slate' }) {
  const tones = {
    gold: 'bg-gold/15 text-gold-light ring-gold/30',
    purple: 'bg-royal/25 text-royal-light ring-royal-light/30',
    slate: 'bg-white/5 text-slate-300 ring-white/10',
  }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}>{children}</span>
}
