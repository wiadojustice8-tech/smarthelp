import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const styles: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-gold to-gold-light text-ink font-semibold shadow-[0_0_24px_-6px_var(--color-gold)] hover:brightness-110',
  secondary: 'border border-royal-light/40 bg-royal/25 text-slate-100 hover:bg-royal/40',
  ghost: 'text-slate-300 hover:bg-white/5 hover:text-white',
  danger: 'border border-red-400/40 bg-red-500/15 text-red-200 hover:bg-red-500/25',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
}

export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...rest}
    />
  )
}
