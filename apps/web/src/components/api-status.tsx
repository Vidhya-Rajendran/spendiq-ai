import { useApiStatus, type ApiStatus } from '@/lib/api/use-api-status'
import { cn } from '@/lib/utils'

type Status = ApiStatus

const labels: Record<Status, string> = {
  checking: 'Checking API…',
  online: 'API connected',
  offline: 'API unavailable',
}

const dotClasses: Record<Status, string> = {
  checking: 'bg-warning',
  online: 'bg-success',
  offline: 'bg-destructive',
}

export function StatusDot({ status, className }: { status: Status; className?: string }) {
  return (
    <span className={cn('relative flex size-2.5', className)} aria-hidden>
      {status === 'online' && (
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50" />
      )}
      <span className={cn('relative inline-flex size-2.5 rounded-full', dotClasses[status])} />
    </span>
  )
}

export function ApiStatusPill({ compact = false }: { compact?: boolean }) {
  const status = useApiStatus()
  return (
    <div
      role="status"
      aria-label={labels[status]}
      title={labels[status]}
      className={cn(
        'flex items-center gap-2 rounded-full border bg-background/60 text-xs font-medium text-muted-foreground',
        compact ? 'size-8 justify-center' : 'px-3 py-1.5',
      )}
    >
      <StatusDot status={status} />
      {!compact && <span>{labels[status]}</span>}
    </div>
  )
}
