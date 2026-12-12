import type { InputHTMLAttributes } from 'react'

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  helperText?: string
}

export function Input({ label }: InputProps) {
  return (
    <div>
      <label>{label}</label>
      <input />
    </div>
  )
}
