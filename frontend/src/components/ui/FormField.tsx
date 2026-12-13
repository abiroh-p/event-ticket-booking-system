import type { ReactNode } from 'react'

interface FormFieldProps {
  fieldId: string
  helperId: string
  errorId: string
  label: string
  required?: boolean
  helperText?: string
  error?: string
  children: ReactNode
}

export function FormField({
  fieldId,
  helperId,
  errorId,
  label,
  required,
  helperText,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={fieldId}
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

      {children}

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
