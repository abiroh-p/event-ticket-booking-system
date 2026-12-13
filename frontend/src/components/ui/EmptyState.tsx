import { Inbox } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from './Button'

export interface EmptyStateProps {
  title: string
  description?: string
  icon?: LucideIcon
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) {
  const headingId = useId()

  const classes = [
    'flex min-h-64 flex-col items-center justify-center',
    'gap-4 rounded-xl border border-line bg-surface',
    'px-6 py-12 text-center',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      aria-labelledby={headingId}
      className={classes}
    >
      <div className="flex size-16 items-center justify-center rounded-full bg-brand-50">
        <Icon
          className="size-8 text-brand-600"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-col gap-2">
        <h2
          id={headingId}
          className="text-lg font-semibold text-foreground"
        >
          {title}
        </h2>

        {description && (
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            {description}
          </p>
        )}
      </div>

      {actionLabel && onAction && (
        <Button onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </section>
  )
}
