import { Link } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { Logo } from './Logo'

export function MobileTopBar() {
  return (
    <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] md:hidden">
      <Logo />
      <Link to="/settings" aria-label="Settings" className="grid h-10 w-10 place-items-center rounded-xl text-slate-300 hover:bg-white/5">
        <Settings size={20} />
      </Link>
    </div>
  )
}
