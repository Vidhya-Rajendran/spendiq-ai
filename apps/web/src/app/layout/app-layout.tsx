import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { SidebarNav } from '@/app/layout/sidebar-nav'
import { ThemeToggle } from '@/app/layout/theme-toggle'
import { findNavItem, primaryNavigation, secondaryNavigation } from '@/app/navigation'
import { ApiStatusPill } from '@/components/api-status'
import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { readStorage, writeStorage } from '@/lib/storage'
import { cn } from '@/lib/utils'

const COLLAPSED_KEY = 'spendiq-sidebar-collapsed'

function SidebarBody({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
      <div className="space-y-2">
        {!collapsed && (
          <p className="px-3 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Overview
          </p>
        )}
        <SidebarNav items={primaryNavigation} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      <div className="mt-auto space-y-2">
        <SidebarNav items={secondaryNavigation} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </nav>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => readStorage(COLLAPSED_KEY) === 'true')
  const current = findNavItem(pathname)

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      writeStorage(COLLAPSED_KEY, String(!value))
      return !value
    })
  }

  return (
    <div className="flex min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="hidden shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        <aside
          className={cn(
            'sticky top-0 flex h-dvh flex-col transition-[width] duration-200',
            collapsed ? 'w-[76px]' : 'w-[264px]',
          )}
        >
          <div className={cn('flex h-16 items-center px-5', collapsed && 'justify-center px-0')}>
            <BrandLogo collapsed={collapsed} />
          </div>
          <SidebarBody collapsed={collapsed} />
          <div
            className={cn(
              'flex items-center gap-2 border-t border-sidebar-border p-3',
              collapsed ? 'flex-col' : 'justify-between',
            )}
          >
            <ApiStatusPill compact={collapsed} />
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-[18px]" />
              ) : (
                <PanelLeftClose className="size-[18px]" />
              )}
            </Button>
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-ml-1 rounded-full lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[284px] gap-0 bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription className="sr-only">Main application navigation</SheetDescription>
              <div className="flex h-16 items-center px-5">
                <BrandLogo />
              </div>
              <SidebarBody
                onNavigate={() => {
                  setMobileOpen(false)
                }}
              />
              <div className="border-t border-sidebar-border p-3">
                <ApiStatusPill />
              </div>
            </SheetContent>
          </Sheet>
          <div className="lg:hidden">
            <BrandLogo collapsed />
          </div>
          <p className="truncate text-sm font-medium text-muted-foreground">
            <span className="hidden sm:inline">SpendIQ / </span>
            <span className="text-foreground">{current?.label ?? 'Not found'}</span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground md:inline-flex">
              Reporting in <span className="ml-1 font-semibold text-foreground">AED</span>
            </span>
            <ThemeToggle />
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
