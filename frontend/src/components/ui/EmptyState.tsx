import type { LucideIcon } from 'lucide-react'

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
}: EmptyStateProps) {
  return <div>{title}</div>
}
