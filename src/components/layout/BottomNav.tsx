import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { NAV } from './nav'

/** Bottom tab bar on phones, with a "More" sheet for the remaining pages. */
export function BottomNav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const main = NAV.filter((n) => n.mobile)
  const more = NAV.filter((n) => !n.mobile)
  const moreActive = more.some((n) => n.to === pathname)

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-ink/60 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)}>
          <div
            className="glass absolute inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] rounded-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            {more.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${isActive ? 'bg-white/10 text-white' : 'text-slate-300'}`
                }
              >
                <Icon size={18} className="text-gold" />
                {label}
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-ink/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-5">
          {main.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[11px] ${isActive ? 'text-gold-light' : 'text-slate-400'}`
              }
            >
              <Icon size={21} />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${open || moreActive ? 'text-gold-light' : 'text-slate-400'}`}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
            More
          </button>
        </div>
      </nav>
    </>
  )
}
