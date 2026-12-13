import type { SelectHTMLAttributes } from 'react'

import { FormField } from './FormField'
import { useFormField } from './useFormField'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: readonly SelectOption[]
  placeholder?: string
  error?: string
  helperText?: string
}

export function Select({
  label,
  options,
  placeholder,
  error,
  helperText,
  id,
  required,
  disabled,
  className = '',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: SelectProps) {
  const {
    fieldId,
    helperId,
    errorId,
    controlProps,
  } = useFormField({
    id,
    error,
    helperText,
    className,
    ariaDescribedBy,
    ariaInvalid,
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
      <select
        {...props}
        {...controlProps}
        required={required}
        disabled={disabled}
      >
        {placeholder !== undefined && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  )
}
