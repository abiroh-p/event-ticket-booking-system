import {
  ArrowLeft,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { Button } from '../ui/Button'
import { Brand } from './Brand'
import { PageContainer } from './PageContainer'

export interface AdminLayoutProps {
  children: ReactNode
  onLogout?: () => void
}

const navigationItems = [
  {
    to: '/admin',
    label: 'Overview',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/admin/events',
    label: 'Manage events',
    icon: CalendarDays,
    end: false,
  },
  {
    to: '/events',
    label: 'Customer portal',
    icon: ArrowLeft,
    end: false,
  },
] as const

function navigationClasses({
  isActive,
}: {
  isActive: boolean
}) {
  return [
    'flex min-h-11 items-center gap-3 rounded-lg',
    'px-3 py-2.5 text-sm font-medium',
    'transition-colors motion-reduce:transition-none',
    'focus-visible:outline-none focus-visible:ring-2',
    'focus-visible:ring-brand-400',
    isActive
      ? 'bg-brand-600 text-white'
      : 'text-zinc-300 hover:bg-zinc-800 hover:text-white',
  ].join(' ')
}

export function AdminLayout({
  children,
  onLogout,
}: AdminLayoutProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const navigationId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  function closeMenu() {
    setIsMenuOpen(false)
  }

  const sidebarClasses = [
    isMenuOpen ? 'flex' : 'hidden',
    'w-full flex-col gap-6 bg-zinc-900 p-4',
    'md:flex md:w-64 md:shrink-0 md:p-5',
  ].join(' ')

  return (
    <div
      className="flex min-h-screen flex-col bg-canvas"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isMenuOpen) {
          event.preventDefault()
          closeMenu()
          toggleRef.current?.focus()
        }
      }}
    >
      <a
        href="#admin-main-content"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-3 focus:text-white focus:outline-none focus:ring-2 focus:ring-brand-400"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="flex min-h-18 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Brand />

            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              Administration portal
            </span>
          </div>

          <button
            ref={toggleRef}
            type="button"
            aria-label={
              isMenuOpen
                ? 'Close administration menu'
                : 'Open administration menu'
            }
            aria-expanded={isMenuOpen}
            aria-controls={navigationId}
            onClick={() => {
              setIsMenuOpen((previous) => !previous)
            }}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-line text-foreground hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 md:hidden"
          >
            {isMenuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          id={navigationId}
          aria-label="Administration navigation"
          className={sidebarClasses}
        >
          <div className="flex flex-col gap-2">
            <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Management
            </p>

            {navigationItems.map(
              ({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={navigationClasses}
                  onClick={closeMenu}
                >
                  <Icon
                    className="size-5 shrink-0"
                    aria-hidden="true"
                  />

                  {label}
                </NavLink>
              ),
            )}
          </div>

          {onLogout && (
            <div className="mt-auto border-t border-zinc-700 pt-4">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  closeMenu()
                  onLogout()
                }}
              >
                <LogOut
                  className="size-4"
                  aria-hidden="true"
                />

                Sign out
              </Button>
            </div>
          )}
        </nav>

        <main
          id="admin-main-content"
          ref={mainRef}
          tabIndex={-1}
          className="min-w-0 flex-1 scroll-mt-24 focus:outline-none"
        >
          <PageContainer
            size="full"
            className="py-8 sm:py-10"
          >
            {children}
          </PageContainer>
        </main>
      </div>
    </div>
  )
}
