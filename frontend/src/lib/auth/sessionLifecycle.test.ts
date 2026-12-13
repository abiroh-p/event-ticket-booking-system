import { AxiosError, AxiosHeaders } from 'axios'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { authApi } from '../api/auth'
import { normalizeApiError } from '../api/errors'
import { tokenStorage } from './tokenStorage'
import { authenticatedRequest } from './authenticatedRequest'

import {
  expireSession,
  refreshSession,
  SessionExpiredError,
} from './sessionRefresh'

import { subscribeToSessionExpiry } from './sessionEvents'

vi.mock('../api/auth', () => ({
  authApi: {
    refresh: vi.fn(),
  },
}))

const tokens = {
  access: 'old-access-token',
  refresh: 'refresh-token',
}

function unauthorizedError() {
  return new AxiosError(
    'Unauthorized',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status: 401,
      data: {},
      statusText: '',
      headers: new AxiosHeaders(),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

describe('session lifecycle', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
    tokenStorage.setTokens(tokens)
  })

  it('notifies listeners when the current session expires', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    try {
      expireSession(tokens.refresh)

      expect(tokenStorage.getTokens()).toBeNull()
      expect(listener).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribe()
    }
  })

  it('does not expire a replacement session', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    try {
      expireSession('different-refresh-token')

      expect(tokenStorage.getTokens()).toEqual(tokens)
      expect(listener).not.toHaveBeenCalled()
    } finally {
      unsubscribe()
    }
  })

  it('notifies listeners only once for an expired session', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    try {
      expireSession(tokens.refresh)
      expireSession(tokens.refresh)

      expect(listener).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribe()
    }
  })

  it('notifies listeners when token refresh fails', async () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    vi.mocked(authApi.refresh).mockRejectedValue(
      unauthorizedError(),
    )

    try {
      await expect(
        refreshSession(),
      ).rejects.toBeInstanceOf(SessionExpiredError)

      expect(listener).toHaveBeenCalledTimes(1)
      expect(tokenStorage.getTokens()).toBeNull()
    } finally {
      unsubscribe()
    }
  })

  it('expires the session after a second unauthorized response', async () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const operation = vi.fn().mockRejectedValue(
      unauthorizedError(),
    )

    try {
      await expect(
        authenticatedRequest(operation),
      ).rejects.toMatchObject({
        response: {
          status: 401,
        },
      })

      expect(operation).toHaveBeenCalledTimes(2)
      expect(authApi.refresh).toHaveBeenCalledTimes(1)
      expect(listener).toHaveBeenCalledTimes(1)
      expect(tokenStorage.getTokens()).toBeNull()
    } finally {
      unsubscribe()
    }
  })

  it('rejects successful responses from logged-out sessions', async () => {
    const operation = vi.fn(async () => {
      tokenStorage.clearTokens()

      return 'private data'
    })

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('rejects successful responses from replaced sessions', async () => {
    const replacement = {
      access: 'replacement-access',
      refresh: 'replacement-refresh',
    }

    const operation = vi.fn(async () => {
      tokenStorage.setTokens(replacement)

      return 'previous user data'
    })

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toEqual(replacement)
  })

  it('rejects successful retried responses after logout', async () => {
    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const operation = vi.fn()
      .mockRejectedValueOnce(unauthorizedError())
      .mockImplementationOnce(async () => {
        tokenStorage.clearTokens()

        return 'private data'
      })

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('normalizes session expiry as an authentication error', () => {
    expect(
      normalizeApiError(new SessionExpiredError()),
    ).toMatchObject({
      kind: 'authentication',
      status: null,
      message: 'Your session has expired. Please sign in again.',
      fieldErrors: {},
    })
  })
})
