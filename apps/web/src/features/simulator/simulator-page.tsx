import { FlaskConical } from 'lucide-react'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function SimulatorPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planning"
        title="Financial Simulator"
        description="Model what-if changes to income, expenses and savings."
      />
      <EmptyState
        icon={FlaskConical}
        title="Plan your next decision"
        description="Explore changes to income, expenses and recurring commitments, and see projected savings month by month."
        phase="Coming in the MVP"
      />
    </div>
  )
}
