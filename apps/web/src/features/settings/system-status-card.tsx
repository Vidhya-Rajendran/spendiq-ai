import { RefreshCw } from 'lucide-react'

import { StatusDot } from '@/components/api-status'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useReadiness } from '@/lib/api/health'
import { cn } from '@/lib/utils'

export function SystemStatusCard({ className }: { className?: string }) {
  const { data, isPending, isError, error, refetch, isFetching } = useReadiness()
  const status = isPending ? 'checking' : isError ? 'offline' : 'online'

  const rows = [
    { label: 'API', value: isError ? 'Unavailable' : 'Connected' },
    { label: 'Database', value: isError ? 'Unknown' : 'Connected' },
    { label: 'Version', value: data?.version ?? '—' },
    { label: 'Environment', value: data?.environment ?? '—' },
  ]

  return (
    <Card className={cn('rounded-2xl shadow-xs', className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            <StatusDot status={status} /> System status
          </CardTitle>
          <CardDescription>Live readiness check of the API and database.</CardDescription>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="size-8 rounded-full"
          aria-label="Refresh status"
          onClick={() => void refetch()}
        >
          <RefreshCw className={cn('size-4', isFetching && 'animate-spin')} />
        </Button>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-3">
            {rows.map((row) => (
              <Skeleton key={row.label} className="h-5 w-full" />
            ))}
          </div>
        ) : (
          <dl className="divide-y text-sm">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
              >
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd
                  className={cn(
                    'font-medium capitalize',
                    row.value === 'Connected' && 'text-success',
                    row.value === 'Unavailable' && 'text-destructive',
                  )}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {isError && (
          <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error.message}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
