import { Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface BrandProps {
  size?: 'sm' | 'md' | 'lg'
  iconOnly?: boolean
  className?: string
}

const sizeClasses = {
  sm: {
    container: 'gap-2',
    badge: 'size-8 rounded-lg',
    icon: 'size-5',
    text: 'text-lg',
  },
  md: {
    container: 'gap-2.5',
    badge: 'size-10 rounded-xl',
    icon: 'size-6',
    text: 'text-xl',
  },
  lg: {
    container: 'gap-3',
    badge: 'size-12 rounded-xl',
    icon: 'size-7',
    text: 'text-3xl',
  },
} as const

export function Brand({
  size = 'md',
  iconOnly = false,
  className = '',
}: BrandProps) {
  const styles = sizeClasses[size]

  const classes = [
    'inline-flex shrink-0 items-center rounded-lg',
    'focus-visible:outline-none',
    'focus-visible:ring-2 focus-visible:ring-brand-500',
    'focus-visible:ring-offset-4',
    styles.container,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Link
      to="/"
      aria-label="Evently home"
      className={classes}
    >
      <span
        className={[
          'flex shrink-0 items-center justify-center',
          'bg-brand-600 text-white',
          styles.badge,
        ].join(' ')}
      >
        <Ticket
          className={styles.icon}
          aria-hidden="true"
        />
      </span>

      {!iconOnly && (
        <span
          className={[
            'font-bold tracking-tight text-foreground',
            styles.text,
          ].join(' ')}
        >
          Evently
        </span>
      )}
    </Link>
  )
}
