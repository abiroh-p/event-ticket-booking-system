import { LoaderCircle } from 'lucide-react'

export interface LoadingStateProps {
  message?: string
  description?: string
  className?: string
}

export function LoadingState({
  message = 'Loading...',
  description,
  className = '',
}: LoadingStateProps) {
  const classes = [
    'flex min-h-48 flex-col items-center justify-center',
    'gap-3 px-6 py-12 text-center',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      role="status"
      aria-busy="true"
      className={classes}
    >
      <LoaderCircle
        className="size-8 animate-spin text-brand-600 motion-reduce:animate-none"
        aria-hidden="true"
      />

      <p className="text-sm font-medium text-foreground">
        {message}
      </p>

      {description && (
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          {description}
        </p>
      )}
    </div>
  )
}
