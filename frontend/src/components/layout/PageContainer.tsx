import type { HTMLAttributes } from 'react'

export interface PageContainerProps
  extends HTMLAttributes<HTMLDivElement> {
  size?: 'narrow' | 'standard' | 'full'
}

const widthClasses = {
  narrow: 'max-w-3xl',
  standard: 'max-w-7xl',
  full: 'max-w-none',
} as const

export function PageContainer({
  size = 'standard',
  className = '',
  children,
  ...props
}: PageContainerProps) {
  const classes = [
    'mx-auto w-full px-4 sm:px-6 lg:px-8',
    widthClasses[size],
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div {...props} className={classes}>
      {children}
    </div>
  )
}
