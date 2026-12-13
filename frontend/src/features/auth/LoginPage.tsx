import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { normalizeApiError } from '../../lib/api/errors'
import { useAuth } from './AuthContext'

interface LoginErrors {
  email?: string
  password?: string
}

export function LoginPage() {
  const { login } = useAuth()

  const location = useLocation()
  const registrationSuccess =
    location.state?.registrationSuccess === true

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submittingRef = useRef(false)

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submittingRef.current) {
      return
    }

    const validationErrors: LoginErrors = {}
    const normalizedEmail = email.trim()

    if (!normalizedEmail) {
      validationErrors.email = 'Email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      validationErrors.email = 'Enter a valid email address.'
    }

    if (!password) {
      validationErrors.password = 'Password is required.'
    }

    setErrors(validationErrors)
    setGeneralError('')

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)

    try {
      await login({
        email: normalizedEmail,
        password,
      })
    } catch (error) {
      const normalized = normalizeApiError(error)

      setErrors({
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
            <LockKeyhole
              className="size-7"
              aria-hidden="true"
            />
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Sign in
          </h1>

          <p className="mt-2 text-sm text-muted">
            Welcome back to Evently.
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          {registrationSuccess && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-success-soft p-3 text-sm text-success"
            >
              Account created successfully. You can now sign in.
            </div>
          )}

          {generalError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-danger-soft p-3 text-sm text-danger"
            >
              {generalError}
            </div>
          )}

          <Input
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            maxLength={254}
            value={email}
            error={errors.email}
            disabled={isSubmitting}
            onChange={(event) => {
              setEmail(event.target.value)
              setErrors((previous) => ({
                ...previous,
                email: undefined,
              }))
              setGeneralError('')
            }}
          />

          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            value={password}
            error={errors.password}
            disabled={isSubmitting}
            onChange={(event) => {
              setPassword(event.target.value)
              setErrors((previous) => ({
                ...previous,
                password: undefined,
              }))
              setGeneralError('')
            }}
          />

          <Button
            type="submit"
            size="lg"
            isLoading={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Don't have an account?{' '}

          <Link
            to="/register"
            className="rounded-sm font-semibold text-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Create an account
          </Link>
        </p>
      </div>
    </section>
  )
}
