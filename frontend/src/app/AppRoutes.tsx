export interface AppRoutesProps {
  isAuthenticated?: boolean
  isAdmin?: boolean
  onLogout?: () => void
}

export function AppRoutes(_props: AppRoutesProps) {
  return <main>Evently</main>
}
