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
}: ErrorStateProps) {
  return <div>{title}</div>
}
