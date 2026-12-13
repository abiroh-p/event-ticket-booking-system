export interface LoadingStateProps {
  message?: string
  description?: string
  className?: string
}

export function LoadingState({
  message = 'Loading...',
}: LoadingStateProps) {
  return <div>{message}</div>
}
