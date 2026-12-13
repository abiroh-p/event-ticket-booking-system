import type { InputHTMLAttributes } from 'react'

import { FormField } from './FormField'
import { useFormField } from './useFormField'

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  helperText?: string
}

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
  const {
    fieldId,
    helperId,
    errorId,
    controlProps,
  } = useFormField({
    id,
    error,
    helperText,
    ariaDescribedBy,
    ariaInvalid,
    className: `placeholder:text-muted ${className}`,
  })

  return (
    <FormField
      fieldId={fieldId}
      helperId={helperId}
      errorId={errorId}
      label={label}
      required={required}
      helperText={helperText}
      error={error}
    >
      <input
        {...props}
        {...controlProps}
        required={required}
        disabled={disabled}
      />
    </FormField>
  )
}
