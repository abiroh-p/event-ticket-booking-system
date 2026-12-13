import type { HTMLAttributes } from 'react'

export interface PageContainerProps
  extends HTMLAttributes<HTMLDivElement> {
  size?: 'narrow' | 'standard' | 'full'
}

export function PageContainer({
  children,
}: PageContainerProps) {
  return <div>{children}</div>
}
