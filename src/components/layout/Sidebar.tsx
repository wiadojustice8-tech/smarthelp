import { NavLink } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { NAV } from './nav'
import { Logo } from './Logo'

/** Left navigation on tablets/laptops (hidden on phones). */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-white/5 bg-ink/40 p-5 backdrop-blur-xl md:flex">
      <Logo />
      <nav className="flex flex-col gap-1" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                isActive
                  ? 'bg-gradient-to-r from-gold/20 to-royal/20 text-white ring-1 ring-gold/30'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={18} className={isActive ? 'text-gold' : 'text-slate-500 group-hover:text-slate-300'} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex items-start gap-2 rounded-xl bg-white/[0.03] p-3 text-xs text-slate-400 ring-1 ring-white/5">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-gold" />
        Your files and data stay on this device. Nothing is uploaded.
      </div>
    </aside>
  )
}
