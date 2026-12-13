import { Brand } from './Brand'

export interface CustomerHeaderProps {
  isAuthenticated?: boolean
  isAdmin?: boolean
  onLogout?: () => void
}

export function CustomerHeader(
  _props: CustomerHeaderProps,
) {
  return (
    <header>
      <Brand />
    </header>
  )
}
