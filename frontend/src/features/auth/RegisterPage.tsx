import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserRoundPlus } from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { normalizeApiError } from '../../lib/api/errors'
import { useAuth } from './AuthContext'

interface RegisterForm {
  first_name: string
  last_name: string
  email: string
  password: string
  confirmPassword: string
}

type FormErrors = Partial<Record<keyof RegisterForm, string>>

const initialForm: RegisterForm = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  confirmPassword: '',
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState<RegisterForm>(initialForm)
  const [errors, setErrors] = useState<FormErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submittingRef = useRef(false)

  function updateField(
    field: keyof RegisterForm,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
      ...(field === 'password'
        ? { confirmPassword: undefined }
        : {}),
    }))

    setGeneralError('')
  }

  function validate(): FormErrors {
    const result: FormErrors = {}
    const email = form.email.trim()

    if (!email) {
      result.email = 'Email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      result.email = 'Enter a valid email address.'
    }

    if (!form.password) {
      result.password = 'Password is required.'
    } else if (form.password.length < 8) {
      result.password = 'Password must contain at least 8 characters.'
    }

    if (!form.confirmPassword) {
      result.confirmPassword = 'Please confirm your password.'
    } else if (form.password !== form.confirmPassword) {
      result.confirmPassword = 'Passwords do not match.'
    }

    return result
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submittingRef.current) {
      return
    }

    const validationErrors = validate()

    setErrors(validationErrors)
    setGeneralError('')

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)

    try {
      await register({
        email: form.email.trim(),
        password: form.password,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
      })

      navigate('/login', {
        replace: true,
        state: {
          registrationSuccess: true,
        },
      })
    } catch (error) {
      const normalized = normalizeApiError(error)

      setErrors({
        first_name: normalized.fieldErrors.first_name?.join(' '),
        last_name: normalized.fieldErrors.last_name?.join(' '),
        email: normalized.fieldErrors.email?.join(' '),
        password: normalized.fieldErrors.password?.join(' '),
      })

      setGeneralError(normalized.message)
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-md">
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <UserRoundPlus
              className="size-7"
              aria-hidden="true"
            />
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Create an account
          </h1>

          <p className="mt-2 text-sm text-muted">
            Discover your next experience with Evently.
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          {generalError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-danger-soft p-3 text-sm text-danger"
            >
              {generalError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="First name"
              name="first_name"
              autoComplete="given-name"
              placeholder="First name"
              maxLength={150}
              value={form.first_name}
              error={errors.first_name}
              disabled={isSubmitting}
              onChange={(event) =>
                updateField('first_name', event.target.value)
              }
            />

            <Input
              label="Last name"
              name="last_name"
              autoComplete="family-name"
              placeholder="Last name"
              maxLength={150}
              value={form.last_name}
              error={errors.last_name}
              disabled={isSubmitting}
              onChange={(event) =>
                updateField('last_name', event.target.value)
              }
            />
          </div>

          <Input
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            maxLength={254}
            value={form.email}
            error={errors.email}
            disabled={isSubmitting}
            onChange={(event) =>
              updateField('email', event.target.value)
            }
          />

          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            helperText="Use at least 8 characters."
            required
            value={form.password}
            error={errors.password}
            disabled={isSubmitting}
            onChange={(event) =>
              updateField('password', event.target.value)
            }
          />

          <Input
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat your password"
            required
            value={form.confirmPassword}
            error={errors.confirmPassword}
            disabled={isSubmitting}
            onChange={(event) =>
              updateField('confirmPassword', event.target.value)
            }
          />

          <Button
            type="submit"
            size="lg"
            isLoading={isSubmitting}
            className="w-full"
          >
            {isSubmitting
              ? 'Creating account...'
              : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}

          <Link
            to="/login"
            className="rounded-sm font-semibold text-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Sign in
          </Link>
        </p>
      </div>
    </section>
  )
}
