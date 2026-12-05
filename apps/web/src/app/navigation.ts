import {
  ArrowLeftRight,
  FlaskConical,
  LayoutDashboard,
  PiggyBank,
  Settings,
  WalletCards,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  description: string
}

export const primaryNavigation: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    description: 'Your financial position at a glance.',
  },
  {
    label: 'Transactions',
    path: '/transactions',
    icon: ArrowLeftRight,
    description: 'Income, expenses and transfers across every account.',
  },
  {
    label: 'Accounts',
    path: '/accounts',
    icon: WalletCards,
    description: 'Bank accounts, cards and cash in AED, INR and USD.',
  },
  {
    label: 'Budgets',
    path: '/budgets',
    icon: PiggyBank,
    description: 'Monthly spending limits by category.',
  },
  {
    label: 'Financial Simulator',
    path: '/simulator',
    icon: FlaskConical,
    description: 'Model what-if changes to income, expenses and savings.',
  },
]

export const secondaryNavigation: NavItem[] = [
  {
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    description: 'Appearance, preferences and system status.',
  },
]

export const allNavigation = [...primaryNavigation, ...secondaryNavigation]

export function findNavItem(pathname: string): NavItem | undefined {
  return allNavigation.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  )
}
