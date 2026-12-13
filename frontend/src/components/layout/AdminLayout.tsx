import type { ReactNode } from 'react'

export interface AdminLayoutProps {
  children: ReactNode
  onLogout?: () => void
}

export function AdminLayout({
  children,
}: AdminLayoutProps) {
  return <main>{children}</main>
}
