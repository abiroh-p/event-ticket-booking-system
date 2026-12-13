import axios from 'axios'

import { tokenStorage } from './tokenStorage'
import {
  refreshSession,
  SessionExpiredError,
} from './sessionRefresh'

function isUnauthorized(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 401
  )
}

export async function authenticatedRequest<T>(
  operation: (accessToken: string) => Promise<T>,
): Promise<T> {
  const tokens = tokenStorage.getTokens()

  if (!tokens) {
    throw new SessionExpiredError()
  }

  try {
    return await operation(tokens.access)
  } catch (error) {
    if (!isUnauthorized(error)) {
      throw error
    }
  }

  const currentTokens = tokenStorage.getTokens()

  // The original request must never be replayed under
  // a different authenticated session.
  if (
    !currentTokens ||
    currentTokens.refresh !== tokens.refresh
  ) {
    throw new SessionExpiredError()
  }

  // Another request may already have refreshed the token.
  const accessToken =
    currentTokens.access !== tokens.access
      ? currentTokens.access
      : await refreshSession()

  if (tokenStorage.getRefreshToken() !== tokens.refresh) {
    throw new SessionExpiredError()
  }

  // Retry at most once.
  return operation(accessToken)
}
