import { useRef } from 'react'
import type { ReactNode } from 'react'

import { CustomerHeader } from './CustomerHeader'
import type { CustomerHeaderProps } from './CustomerHeader'
import { Footer } from './Footer'
import { PageContainer } from './PageContainer'
import type { PageContainerProps } from './PageContainer'

export interface CustomerLayoutProps
  extends CustomerHeaderProps {
  children: ReactNode
  containerSize?: PageContainerProps['size']
  contentClassName?: string
}

export function CustomerLayout({
  children,
  isAuthenticated,
  isAdmin,
  onLogout,
  containerSize = 'standard',
  contentClassName = '',
}: CustomerLayoutProps) {
  const mainRef = useRef<HTMLElement>(null)

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-3 focus:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
      >
        Skip to main content
      </a>

      <CustomerHeader
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        onLogout={onLogout}
      />

      <main
        ref={mainRef}
        id="main-content"
        tabIndex={-1}
        className="flex-1 scroll-mt-24 focus:outline-none"
      >
        <PageContainer
          size={containerSize}
          className={`py-8 sm:py-10 ${contentClassName}`.trim()}
        >
          {children}
        </PageContainer>
      </main>

      <Footer />
    </div>
  )
}
