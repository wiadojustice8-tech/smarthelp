import { BarChart3, CalendarDays, CalendarRange, FileUp, Hourglass, Settings, Sun, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Shown in the phone's bottom bar (the rest live under "More"). */
  mobile?: boolean
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Today', icon: Sun, mobile: true },
  { to: '/week', label: 'Week', icon: CalendarRange, mobile: true },
  { to: '/exams', label: 'Exams', icon: Hourglass, mobile: true },
  { to: '/uploads', label: 'Files', icon: FileUp, mobile: true },
  { to: '/timetable', label: 'Lectures', icon: CalendarDays },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]
