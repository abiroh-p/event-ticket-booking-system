import type { LoginResponse } from '../../types/api'

const STORAGE_KEY = 'evently.auth.tokens'

function isTokenPair(value: unknown): value is LoginResponse {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const tokens = value as Record<string, unknown>

  return (
    typeof tokens.access === 'string' &&
    tokens.access.trim().length > 0 &&
    typeof tokens.refresh === 'string' &&
    tokens.refresh.trim().length > 0
  )
}

function getTokens(): LoginResponse | null {
  const stored = sessionStorage.getItem(STORAGE_KEY)

  if (stored === null) {
    return null
  }

  try {
    const parsed: unknown = JSON.parse(stored)

    if (isTokenPair(parsed)) {
      return {
        access: parsed.access,
        refresh: parsed.refresh,
      }
    }
  } catch {
    // Invalid stored JSON is treated as an invalid session.
  }

  sessionStorage.removeItem(STORAGE_KEY)

  return null
}

function setTokens(tokens: LoginResponse): void {
  if (!isTokenPair(tokens)) {
    throw new Error('Invalid authentication tokens.')
  }

  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      access: tokens.access,
      refresh: tokens.refresh,
    }),
  )
}

function getAccessToken(): string | null {
  return getTokens()?.access ?? null
}

function getRefreshToken(): string | null {
  return getTokens()?.refresh ?? null
}

function updateAccessToken(access: string): boolean {
  const tokens = getTokens()

  if (!tokens) {
    return false
  }

  setTokens({
    ...tokens,
    access,
  })

  return true
}

function clearTokens(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}

export const tokenStorage = {
  getTokens,
  setTokens,
  getAccessToken,
  getRefreshToken,
  updateAccessToken,
  clearTokens,
}
