import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  helperText?: string
}

const baseClasses = [
  'block w-full min-h-11 rounded-lg border',
  'bg-surface px-3 py-2.5 text-sm text-foreground',
  'placeholder:text-muted',
  'transition-colors motion-reduce:transition-none',
  'focus-visible:outline-none focus-visible:ring-2',
  'disabled:cursor-not-allowed disabled:bg-zinc-100',
  'disabled:opacity-60',
].join(' ')

const normalClasses = [
  'border-zinc-300',
  'focus-visible:border-brand-500',
  'focus-visible:ring-brand-500/20',
].join(' ')

const errorClasses = [
  'border-danger',
  'focus-visible:border-danger',
  'focus-visible:ring-danger/20',
].join(' ')

export function Input({
  label,
  error,
  helperText,
  id,
  required,
  disabled,
  className = '',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  const helperId = `${inputId}-helper`
  const errorId = `${inputId}-error`

  const describedBy = [
    ariaDescribedBy,
    helperText ? helperId : undefined,
    error ? errorId : undefined,
  ]
    .filter(Boolean)
    .join(' ') || undefined

  const classes = [
    baseClasses,
    error ? errorClasses : normalClasses,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-foreground"
      >
        {label}

        {required && (
          <span
            className="ml-1 text-danger"
            aria-hidden="true"
          >
            *
          </span>
        )}
      </label>

      <input
        {...props}
        id={inputId}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={classes}
      />

      {helperText && (
        <p
          id={helperId}
          className="text-xs leading-relaxed text-muted"
        >
          {helperText}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          className="text-xs font-medium leading-relaxed text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}
