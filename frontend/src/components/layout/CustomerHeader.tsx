import { LogOut, Menu, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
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
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const navigationId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)

  function closeMenu() {
    setIsMenuOpen(false)
  }

  const navigationLayout = [
    isMenuOpen ? 'flex' : 'hidden',
    'w-full flex-col items-stretch gap-2 pb-4',
    'md:flex md:w-auto md:flex-row',
    'md:items-center md:pb-0',
  ].join(' ')

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-surface"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isMenuOpen) {
          event.preventDefault()
          closeMenu()
          toggleRef.current?.focus()
        }
      }}
    >
      <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 lg:px-8">

        <div
          className="flex min-h-18 items-center"
          onClick={closeMenu}
        >
          <Brand />
        </div>

        <button
          ref={toggleRef}
          type="button"
          aria-label={
            isMenuOpen
              ? 'Close navigation menu'
              : 'Open navigation menu'
          }
          aria-expanded={isMenuOpen}
          aria-controls={navigationId}
          onClick={() => {
            setIsMenuOpen((previous) => !previous)
          }}
          className="inline-flex size-11 items-center justify-center rounded-lg border border-line text-foreground hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 md:hidden"
        >
          {isMenuOpen ? (
            <X
              className="size-5"
              aria-hidden="true"
            />
          ) : (
            <Menu
              className="size-5"
              aria-hidden="true"
            />
          )}
        </button>

        <nav
          id={navigationId}
          aria-label="Main navigation"
          className={navigationLayout}
        >
          <NavLink
            to="/events"
            className={navigationClasses}
            onClick={closeMenu}
          >
            Explore events
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink
                to="/bookings"
                className={navigationClasses}
                onClick={closeMenu}
              >
                My bookings
              </NavLink>

              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={navigationClasses}
                  onClick={closeMenu}
                >
                  Admin
                </NavLink>
              )}

              {onLogout && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    closeMenu()
                    onLogout()
                  }}
                  className="w-full md:ml-2 md:w-auto"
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
                onClick={closeMenu}
              >
                Sign in
              </NavLink>

              <NavLink
                to="/register"
                className={registerClasses}
                onClick={closeMenu}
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
