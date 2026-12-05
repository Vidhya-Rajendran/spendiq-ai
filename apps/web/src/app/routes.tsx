import type { RouteObject } from 'react-router'

import { AppLayout } from '@/app/layout/app-layout'
import { AccountsPage } from '@/features/accounts/accounts-page'
import { BudgetsPage } from '@/features/budgets/budgets-page'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { NotFoundPage } from '@/features/not-found-page'
import { SettingsPage } from '@/features/settings/settings-page'
import { SimulatorPage } from '@/features/simulator/simulator-page'
import { TransactionsPage } from '@/features/transactions/transactions-page'

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'transactions', element: <TransactionsPage /> },
      { path: 'accounts', element: <AccountsPage /> },
      { path: 'budgets', element: <BudgetsPage /> },
      { path: 'simulator', element: <SimulatorPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
