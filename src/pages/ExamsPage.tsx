import { Hourglass } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

export default function ExamsPage() {
  return (
    <>
      <PageHeader title="Exam countdown" subtitle="Midsems and end-of-semester exams, closest first." />
      <EmptyState icon={<Hourglass size={26} />} title="No exams yet">
        During setup you'll add each course's midsem and exam dates. A countdown card for each one will show
        here, and revision ramps up automatically as they get closer.
      </EmptyState>
    </>
  )
}
