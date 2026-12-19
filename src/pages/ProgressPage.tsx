import { BarChart3 } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

export default function ProgressPage() {
  return (
    <>
      <PageHeader title="Progress" subtitle="Topics reviewed, study streak and hours this week." />
      <EmptyState icon={<BarChart3 size={26} />} title="Nothing to track yet">
        Once you start ticking off sessions, you'll see a progress bar for every course here.
      </EmptyState>
    </>
  )
}
