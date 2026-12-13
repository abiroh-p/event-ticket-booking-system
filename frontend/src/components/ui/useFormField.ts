import { useId } from 'react'
import type { AriaAttributes } from 'react'

interface FormFieldOptions {
  id?: string
  error?: string
  helperText?: string
  className?: string
  ariaDescribedBy?: string
  ariaInvalid?: AriaAttributes['aria-invalid']
}

const baseClasses = [
  'block w-full min-h-11 rounded-lg border',
  'bg-surface px-3 py-2.5 text-sm text-foreground',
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

export function useFormField({
  id,
  error,
  helperText,
  className,
  ariaDescribedBy,
  ariaInvalid,
}: FormFieldOptions) {
  const generatedId = useId()
  const fieldId = id ?? generatedId

  const helperId = `${fieldId}-helper`
  const errorId = `${fieldId}-error`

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

  return {
    fieldId,
    helperId,
    errorId,

    controlProps: {
      id: fieldId,
      'aria-invalid': error ? true : ariaInvalid,
      'aria-describedby': describedBy,
      className: classes,
    },
  }
}
