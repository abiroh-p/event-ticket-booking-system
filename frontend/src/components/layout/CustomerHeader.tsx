import { LogOut } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { Button } from '../ui/Button'
import { Brand } from './Brand'

export interface CustomerHeaderProps {
  isAuthenticated?: boolean
  isAdmin?: boolean
  onLogout?: () => void
}

const navigationBase = [
  'inline-flex items-center rounded-lg px-3 py-2',
  'text-sm font-medium whitespace-nowrap',
  'transition-colors motion-reduce:transition-none',
  'focus-visible:outline-none',
  'focus-visible:ring-2 focus-visible:ring-brand-500',
].join(' ')

function navigationClasses({
  isActive,
}: {
  isActive: boolean
}) {
  return [
    navigationBase,
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-muted hover:bg-zinc-100 hover:text-foreground',
  ].join(' ')
}

const registerClasses = [
  'inline-flex min-h-11 items-center justify-center',
  'rounded-lg bg-brand-600 px-4 py-2.5',
  'text-sm font-medium text-white whitespace-nowrap',
  'hover:bg-brand-700',
  'transition-colors motion-reduce:transition-none',
  'focus-visible:outline-none',
  'focus-visible:ring-2 focus-visible:ring-brand-500',
  'focus-visible:ring-offset-2',
].join(' ')

export function CustomerHeader({
  isAuthenticated = false,
  isAdmin = false,
  onLogout,
}: CustomerHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <Brand />

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-2"
        >
          <NavLink
            to="/events"
            className={navigationClasses}
          >
            Explore events
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink
                to="/bookings"
                className={navigationClasses}
              >
                My bookings
              </NavLink>

              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={navigationClasses}
                >
                  Admin
                </NavLink>
              )}

              {onLogout && (
                <Button
                  variant="secondary"
                  onClick={onLogout}
                  className="ml-2"
                >
                  <LogOut
                    className="size-4"
                    aria-hidden="true"
                  />

                  Sign out
                </Button>
              )}
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className={navigationClasses}
              >
                Sign in
              </NavLink>

              <NavLink
                to="/register"
                className={registerClasses}
              >
                Register
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
