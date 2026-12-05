import { Check } from 'lucide-react'

import { themeOptions } from '@/app/theme-options'
import { useTheme } from '@/app/theme-context'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SystemStatusCard } from '@/features/settings/system-status-card'
import { cn } from '@/lib/utils'

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Appearance, preferences and system status."
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card className="rounded-2xl shadow-xs">
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Choose a theme, or follow your device setting.</CardDescription>
            </CardHeader>
            <CardContent>
              <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
                {themeOptions.map((option) => {
                  const selected = theme === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setTheme(option.value)
                      }}
                      className={cn(
                        'relative flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors',
                        'hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        selected && 'border-primary bg-accent/60 text-accent-foreground',
                      )}
                    >
                      <option.icon className="size-5" aria-hidden />
                      {option.label}
                      {selected && (
                        <Check className="absolute top-2 right-2 size-4 text-primary" aria-hidden />
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-xs">
            <CardHeader>
              <CardTitle>Currency</CardTitle>
              <CardDescription>
                Totals and analytics are reported in a single currency.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium">Reporting currency</p>
                <p className="text-muted-foreground">
                  Default for new profiles. Account currencies: AED, INR, USD.
                </p>
              </div>
              <Badge variant="secondary" className="rounded-full px-3 text-sm">
                AED
              </Badge>
            </CardContent>
          </Card>
        </div>
        <SystemStatusCard className="self-start lg:col-span-2" />
      </div>
    </div>
  )
}
