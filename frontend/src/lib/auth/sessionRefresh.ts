import { authApi } from '../api/auth'
import { tokenStorage } from './tokenStorage'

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

        // Do not restore a session that was removed or replaced
        // while the refresh request was in progress.
        if (tokenStorage.getRefreshToken() !== refreshToken) {
          throw new SessionExpiredError()
        }

        if (!tokenStorage.updateAccessToken(response.access)) {
          throw new SessionExpiredError()
        }

        return response.access
      } catch {
        if (tokenStorage.getRefreshToken() === refreshToken) {
          tokenStorage.clearTokens()
        }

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
