import { WalletCards } from 'lucide-react'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'

export function AccountsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Money"
        title="Accounts"
        description="Bank accounts, cards and cash in AED, INR and USD."
      />
      <EmptyState
        icon={WalletCards}
        title="No accounts yet"
        description="Add bank accounts, credit cards and cash wallets. Each account keeps its own currency and balance."
        phase="Coming in the MVP"
      />
    </div>
  )
}
