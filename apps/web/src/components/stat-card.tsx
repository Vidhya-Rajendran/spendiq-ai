import type { LucideIcon } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string
  currency?: string
  hint: string
  icon: LucideIcon
  tone?: 'primary' | 'success' | 'destructive' | 'neutral'
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/12 text-success',
  destructive: 'bg-destructive/10 text-destructive',
  neutral: 'bg-muted text-muted-foreground',
}

export function StatCard({
  label,
  value,
  currency,
  hint,
  icon: Icon,
  tone = 'neutral',
}: StatCardProps) {
  return (
    <Card className="gap-0 rounded-2xl p-5 shadow-xs transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn('grid size-9 place-items-center rounded-xl', toneClasses[tone])}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
      </div>
      <p className="mt-4 flex items-baseline gap-1.5 tabular-nums">
        {currency && <span className="text-sm font-medium text-muted-foreground">{currency}</span>}
        <span className="text-[28px] font-semibold tracking-tight">{value}</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  )
}
