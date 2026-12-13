import { CircleAlert, RefreshCw } from 'lucide-react'

import { Button } from './Button'

export interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  retryLabel?: string
  isRetrying?: boolean
  className?: string
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'Please try again later.',
  onRetry,
  retryLabel = 'Try again',
  isRetrying = false,
  className = '',
}: ErrorStateProps) {
  const classes = [
    'flex min-h-64 flex-col items-center justify-center',
    'gap-4 rounded-xl border border-line bg-surface',
    'px-6 py-12 text-center',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes}>
      <div className="flex size-16 items-center justify-center rounded-full bg-danger-soft">
        <CircleAlert
          className="size-8 text-danger"
          aria-hidden="true"
        />
      </div>

      <div
        role="alert"
        className="flex flex-col gap-2"
      >
        <h2 className="text-lg font-semibold text-foreground">
          {title}
        </h2>

        <p className="max-w-sm text-sm leading-relaxed text-muted">
          {description}
        </p>
      </div>

      {onRetry && (
        <Button
          onClick={onRetry}
          isLoading={isRetrying}
        >
          {!isRetrying && (
            <RefreshCw
              className="size-4"
              aria-hidden="true"
            />
          )}

          {retryLabel}
        </Button>
      )}
    </div>
  )
}
