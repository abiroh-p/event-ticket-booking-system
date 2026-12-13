import { authApi } from '../api/auth'
import { tokenStorage } from './tokenStorage'
import { notifySessionExpired } from './sessionEvents'

interface PendingRefresh {
  refreshToken: string
  promise: Promise<string>
}

let pendingRefresh: PendingRefresh | null = null

export class SessionExpiredError extends Error {
  constructor() {
    super('Your session has expired. Please sign in again.')
    this.name = 'SessionExpiredError'
  }
}

export function expireSession(
  expectedRefreshToken: string,
): void {
  if (
    tokenStorage.getRefreshToken() !== expectedRefreshToken
  ) {
    return
  }

  tokenStorage.clearTokens()
  notifySessionExpired()
}

export function refreshSession(): Promise<string> {
  const refreshToken = tokenStorage.getRefreshToken()

  if (!refreshToken) {
    return Promise.reject(new SessionExpiredError())
  }

  if (pendingRefresh?.refreshToken === refreshToken) {
    return pendingRefresh.promise
  }

  const promise = Promise.resolve()
    .then(async () => {
      try {
        const response = await authApi.refresh({
          refresh: refreshToken,
        })

        if (tokenStorage.getRefreshToken() !== refreshToken) {
          throw new SessionExpiredError()
        }

        if (!tokenStorage.updateAccessToken(response.access)) {
          throw new SessionExpiredError()
        }

        return response.access
      } catch {
        expireSession(refreshToken)

        throw new SessionExpiredError()
      }
    })
    .finally(() => {
      if (pendingRefresh?.promise === promise) {
        pendingRefresh = null
      }
    })

  pendingRefresh = {
    refreshToken,
    promise,
  }

  return promise
}
