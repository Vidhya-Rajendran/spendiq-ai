import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-primary to-brand-deep text-primary-foreground shadow-sm ring-1 ring-black/5',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
      >
        <path d="M4 16.5 9.5 11l3.5 3.5L20 7.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 7.5h5v5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export function BrandLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark />
      {!collapsed && (
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight">SpendIQ</p>
          <p className="text-xs text-muted-foreground">Financial intelligence</p>
        </div>
      )}
    </div>
  )
}
