import { NavLink } from 'react-router'

import type { NavItem } from '@/app/navigation'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface SidebarNavProps {
  items: NavItem[]
  collapsed?: boolean
  onNavigate?: () => void
}

export function SidebarNav({ items, collapsed = false, onNavigate }: SidebarNavProps) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const link = (
          <NavLink
            to={item.path}
            end={item.path === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-sidebar-foreground/80 transition-colors',
                'hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
                isActive && 'bg-sidebar-accent text-sidebar-accent-foreground',
                collapsed && 'justify-center px-0',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-sidebar-primary"
                  />
                )}
                <item.icon
                  className={cn(
                    'size-[18px] shrink-0',
                    isActive ? 'text-sidebar-primary' : 'text-muted-foreground',
                  )}
                  aria-hidden
                />
                {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
              </>
            )}
          </NavLink>
        )
        return (
          <li key={item.path}>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            )}
          </li>
        )
      })}
    </ul>
  )
}
