import { LoadingState } from '../components/ui/LoadingState'
import { useAuth } from '../features/auth/AuthContext'

import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'

import { EventsPage } from '../features/events/EventsPage'

import { MyBookingsPage } from '../features/bookings/MyBookingsPage'




import { AdminDashboardPage } from '../features/admin/AdminDashboardPage'
import { AdminEventsPage } from '../features/admin/AdminEventsPage'
import { AppRoutes } from './AppRoutes'

export function AuthenticatedApp() {
  const {
    isInitializing,
    isAuthenticated,
    isAdmin,
    logout,
  } = useAuth()

  if (isInitializing) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <LoadingState
          message="Restoring your session..."
          description="Please wait while we verify your account."
        />
      </main>
    )
  }

  return (
    <AppRoutes
      isAuthenticated={isAuthenticated}
      isAdmin={isAdmin}
      onLogout={logout}
      loginPage={<LoginPage />}
      registerPage={<RegisterPage />}
      eventsPage={<EventsPage />}
      bookingsPage={<MyBookingsPage />}
      adminEventsPage={<AdminEventsPage />}
      adminDashboardPage={<AdminDashboardPage />}
    />
  )
}
