import { CalendarDays } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

export default function TimetablePage() {
  return (
    <>
      <PageHeader title="Lecture timetable" subtitle="Your weekly classes – edit anything the scanner got wrong." />
      <EmptyState icon={<CalendarDays size={26} />} title="No lectures yet">
        Upload your timetable (PDF, photo or screenshot) and it will appear here as an editable weekly grid. You
        can also add classes by hand.
      </EmptyState>
    </>
  )
}
