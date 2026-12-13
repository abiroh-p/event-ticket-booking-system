import type { ReactNode } from 'react'

import type { CustomerHeaderProps } from './CustomerHeader'
import type { PageContainerProps } from './PageContainer'

export interface CustomerLayoutProps
  extends CustomerHeaderProps {
  children: ReactNode
  containerSize?: PageContainerProps['size']
  contentClassName?: string
}

export function CustomerLayout({
  children,
}: CustomerLayoutProps) {
  return <main>{children}</main>
}
