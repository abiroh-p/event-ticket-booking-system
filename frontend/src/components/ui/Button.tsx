import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'ghost'

export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
}

const baseClasses = [
  'inline-flex items-center justify-center gap-2',
  'rounded-lg font-medium whitespace-nowrap',
  'transition-colors motion-reduce:transition-none',
  'focus-visible:outline-none',
  'focus-visible:ring-2 focus-visible:ring-brand-500',
  'focus-visible:ring-offset-2',
  'disabled:cursor-not-allowed disabled:opacity-50',
].join(' ')

const variantClasses: Record<ButtonVariant, string> = {
  primary: [
    'bg-brand-600 text-white',
    'enabled:hover:bg-brand-700',
    'enabled:active:bg-brand-800',
  ].join(' '),

  secondary: [
    'border border-line bg-surface text-foreground',
    'enabled:hover:bg-zinc-100',
    'enabled:active:bg-zinc-200',
  ].join(' '),

  danger: [
    'bg-danger text-white',
    'enabled:hover:bg-danger-hover',
    'enabled:active:bg-red-800',
  ].join(' '),

  ghost: [
    'bg-transparent text-foreground',
    'enabled:hover:bg-zinc-100',
    'enabled:active:bg-zinc-200',
  ].join(' '),
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-2 text-sm',
  md: 'min-h-11 px-4 py-2.5 text-sm',
  lg: 'min-h-12 px-6 py-3 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  'aria-busy': ariaBusy,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading

  const classes = [
    baseClasses,
    variantClasses[variant],
    sizeClasses[size],
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      {...props}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading ? true : ariaBusy}
      className={classes}
    >
      {isLoading && (
        <LoaderCircle
          className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}

      {children}
    </button>
  )
}
