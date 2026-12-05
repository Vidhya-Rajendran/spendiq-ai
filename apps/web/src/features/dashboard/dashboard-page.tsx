import {
  ArrowDownRight,
  ArrowUpRight,
  CircleCheck,
  Circle,
  Percent,
  PiggyBank,
  Sparkles,
} from 'lucide-react'

import { SystemStatusCard } from '@/features/settings/system-status-card'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/stat-card'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const milestones = [
  { label: 'Application foundation', done: true },
  { label: 'Secure sign-in and accounts', done: false },
  { label: 'Transactions and transfers', done: false },
  { label: 'Budgets and dashboard analytics', done: false },
  { label: 'What-if financial simulator', done: false },
]

export function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Your financial position across AED, INR and USD accounts, reported in AED."
      />

      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-hero-from via-hero-from to-brand-deep p-6 text-white shadow-lg sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-black/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl space-y-3">
            <Badge className="rounded-full border-white/25 bg-white/15 text-white backdrop-blur hover:bg-white/15">
              <Sparkles className="size-3.5" /> Welcome to SpendIQ
            </Badge>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Financial clarity for life in the UAE
            </h2>
            <p className="text-sm text-white/80 sm:text-base">
              Track spending across currencies, stay on budget and model your next big decision.
              Your insights will appear here once accounts and transactions are added.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:min-w-80">
            <div className="rounded-2xl bg-white/12 p-4 ring-1 ring-white/15 backdrop-blur">
              <dt className="text-white/70">Reporting currency</dt>
              <dd className="mt-1 text-lg font-semibold whitespace-nowrap">AED</dd>
            </div>
            <div className="rounded-2xl bg-white/12 p-4 ring-1 ring-white/15 backdrop-blur">
              <dt className="text-white/70">Account currencies</dt>
              <dd className="mt-1 text-lg font-semibold whitespace-nowrap">AED · INR · USD</dd>
            </div>
          </dl>
        </div>
      </section>

      <section aria-label="Monthly summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Income"
          value="—"
          currency="AED"
          hint="No transactions yet"
          icon={ArrowUpRight}
          tone="success"
        />
        <StatCard
          label="Expenses"
          value="—"
          currency="AED"
          hint="No transactions yet"
          icon={ArrowDownRight}
          tone="destructive"
        />
        <StatCard
          label="Net savings"
          value="—"
          currency="AED"
          hint="Income minus expenses"
          icon={PiggyBank}
          tone="primary"
        />
        <StatCard label="Savings rate" value="—" hint="Share of income saved" icon={Percent} />
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="rounded-2xl shadow-xs lg:col-span-3">
          <CardHeader>
            <CardTitle>Getting started</CardTitle>
            <CardDescription>SpendIQ is being delivered in incremental releases.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {milestones.map((milestone) => (
                <li key={milestone.label} className="flex items-center gap-3 text-sm">
                  {milestone.done ? (
                    <CircleCheck className="size-5 text-success" aria-label="Done" />
                  ) : (
                    <Circle className="size-5 text-muted-foreground/50" aria-label="Upcoming" />
                  )}
                  <span className={milestone.done ? 'font-medium' : 'text-muted-foreground'}>
                    {milestone.label}
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <SystemStatusCard className="lg:col-span-2" />
      </section>
    </div>
  )
}
