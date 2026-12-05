import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  phase?: string
  children?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  phase,
  children,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-center overflow-hidden rounded-2xl border border-dashed bg-card px-6 py-14 text-center',
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-accent/60 to-transparent"
      />
      <span className="relative grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground ring-8 ring-accent/40">
        <Icon className="size-6" aria-hidden />
      </span>
      {phase && (
        <Badge variant="secondary" className="relative mt-6 rounded-full">
          {phase}
        </Badge>
      )}
      <h2 className="relative mt-3 text-lg font-semibold tracking-tight">{title}</h2>
      <p className="relative mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      {children && <div className="relative mt-6">{children}</div>}
    </div>
  )
}
