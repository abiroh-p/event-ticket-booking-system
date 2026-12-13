import { Link } from 'react-router-dom'

import { Brand } from './Brand'
import { PageContainer } from './PageContainer'

export function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-line bg-surface">
      <PageContainer>
        <div className="flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-3">
            <Brand size="sm" />

            <p className="text-sm text-muted">
              Discover. Book. Experience.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-4"
          >
            <Link
              to="/events"
              className="rounded-sm text-sm font-medium text-muted transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none"
            >
              Explore events
            </Link>
          </nav>
        </div>

        <div className="border-t border-line py-5">
          <p className="text-xs text-muted">
            © {year} Evently. All rights reserved.
          </p>
        </div>
      </PageContainer>
    </footer>
  )
}
