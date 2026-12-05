import { PiggyBank } from 'lucide-react'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function BudgetsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planning"
        title="Budgets"
        description="Monthly spending limits by category."
      />
      <EmptyState
        icon={PiggyBank}
        title="No budgets yet"
        description="Set monthly limits per category and see how much is left before the month ends."
        phase="Coming in the MVP"
      />
    </div>
  )
}
