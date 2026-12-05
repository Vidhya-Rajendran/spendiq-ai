import { ArrowLeftRight } from 'lucide-react'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function TransactionsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Activity"
        title="Transactions"
        description="Income, expenses and transfers across every account."
      />
      <EmptyState
        icon={ArrowLeftRight}
        title="No transactions yet"
        description="Record income and expenses in AED, INR or USD. Transfers between your own accounts are kept separate from income and spending."
        phase="Coming in the MVP"
      />
    </div>
  )
}
