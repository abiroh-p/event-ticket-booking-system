import type { ReactNode } from 'react'
import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import { AdminLayout } from '../components/layout/AdminLayout'
import { CustomerLayout } from '../components/layout/CustomerLayout'

import {
  AccessDeniedPage,
  HomePage,
  NotFoundPage,
  PlaceholderPage,
} from '../pages/RoutePages'

export interface AppRoutesProps {
  isAuthenticated?: boolean
  isAdmin?: boolean
  onLogout?: () => void
  loginPage?: ReactNode
  registerPage?: ReactNode
  eventsPage?: ReactNode
  bookingsPage?: ReactNode
  adminEventsPage?: ReactNode
  adminDashboardPage?: ReactNode
}

export function AppRoutes({
  isAuthenticated = false,
  isAdmin = false,
  onLogout,
  loginPage = (
    <PlaceholderPage
      title="Sign in"
      description="Sign in to your Evently account."
    />
  ),
  registerPage = (
    <PlaceholderPage
            title="Create an account"
            description="Join Evently to discover and book events."
          />
  ),
  eventsPage = (
    <PlaceholderPage
            title="Upcoming events"
            description="Discover your next great experience."
          />
  ),
  bookingsPage = (
    <PlaceholderPage
            title="My bookings"
            description="View and manage your event tickets."
          />
  ),
  adminDashboardPage = (
    <PlaceholderPage
      title="Administration overview"
      description="Monitor upcoming events and ticket availability."
    />
  ),
  adminEventsPage = (
    <PlaceholderPage
      title="Manage events"
      description="Create, update and manage upcoming events."
    />
  ),
}: AppRoutesProps) {
  function customerPage(
    children: ReactNode,
    containerSize: 'standard' | 'narrow' = 'standard',
  ) {
    return (
      <CustomerLayout
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        onLogout={onLogout}
        containerSize={containerSize}
      >
        {children}
      </CustomerLayout>
    )
  }

  function authenticatedPage(children: ReactNode) {
    if (!isAuthenticated) {
      return <Navigate to="/login" replace />
    }

    return customerPage(children)
  }

  function guestPage(children: ReactNode) {
    if (isAuthenticated) {
      return <Navigate to="/events" replace />
    }

    return customerPage(children, 'narrow')
  }

  function administratorPage(children: ReactNode) {
    if (!isAuthenticated) {
      return <Navigate to="/login" replace />
    }

    if (!isAdmin) {
      return customerPage(<AccessDeniedPage />)
    }

    return (
      <AdminLayout onLogout={onLogout}>
        {children}
      </AdminLayout>
    )
  }

  return (
    <Routes>
      <Route
        path="/"
        element={customerPage(<HomePage />)}
      />

      <Route
        path="/login"
        element={guestPage(loginPage)}
      />

      <Route
        path="/register"
        element={guestPage(registerPage)}
      />

      <Route
        path="/events"
        element={authenticatedPage(
          eventsPage,
        )}
      />

      <Route
        path="/bookings"
        element={authenticatedPage(
          bookingsPage,
        )}
      />

      <Route
        path="/admin"
        element={administratorPage(
          adminDashboardPage,
        )}
      />

      <Route
        path="/admin/events"
        element={administratorPage(
          adminEventsPage,
        )}
      />

      <Route
        path="*"
        element={customerPage(<NotFoundPage />)}
      />
    </Routes>
  )
}
