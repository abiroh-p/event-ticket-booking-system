import axios from 'axios'

import { tokenStorage } from './tokenStorage'
import {
  expireSession,
  refreshSession,
  SessionExpiredError,
} from './sessionRefresh'

function isUnauthorized(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 401
  )
}

function assertCurrentSession(refreshToken: string): void {
  if (tokenStorage.getRefreshToken() !== refreshToken) {
    throw new SessionExpiredError()
  }
}

export async function authenticatedRequest<T>(
  operation: (accessToken: string) => Promise<T>,
): Promise<T> {
  const tokens = tokenStorage.getTokens()

  if (!tokens) {
    throw new SessionExpiredError()
  }

  try {
    const result = await operation(tokens.access)

    assertCurrentSession(tokens.refresh)

    return result
  } catch (error) {
    if (!isUnauthorized(error)) {
      throw error
    }
  }

  const currentTokens = tokenStorage.getTokens()

  if (
    !currentTokens ||
    currentTokens.refresh !== tokens.refresh
  ) {
    throw new SessionExpiredError()
  }

  const accessToken =
    currentTokens.access !== tokens.access
      ? currentTokens.access
      : await refreshSession()

  assertCurrentSession(tokens.refresh)

  try {
    const result = await operation(accessToken)

    assertCurrentSession(tokens.refresh)

    return result
  } catch (error) {
    if (isUnauthorized(error)) {
      expireSession(tokens.refresh)
    }

    throw error
  }
}
