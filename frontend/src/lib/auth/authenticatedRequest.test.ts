import { AxiosError, AxiosHeaders } from 'axios'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { authApi } from '../api/auth'
import { tokenStorage } from './tokenStorage'
import { authenticatedRequest } from './authenticatedRequest'
import { SessionExpiredError } from './sessionRefresh'

vi.mock('../api/auth', () => ({
  authApi: {
    refresh: vi.fn(),
  },
}))

const tokens = {
  access: 'old-access-token',
  refresh: 'refresh-token',
}

function httpError(status: number) {
  return new AxiosError(
    `HTTP ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      data: {},
      statusText: '',
      headers: new AxiosHeaders(),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

describe('authenticatedRequest', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
  })

  it('rejects requests without an authenticated session', async () => {
    const operation = vi.fn()

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(operation).not.toHaveBeenCalled()
  })

  it('uses the stored access token', async () => {
    tokenStorage.setTokens(tokens)

    const operation = vi.fn().mockResolvedValue('success')

    expect(
      await authenticatedRequest(operation),
    ).toBe('success')

    expect(operation).toHaveBeenCalledExactlyOnceWith(
      tokens.access,
    )

    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('refreshes the access token after a 401 response', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const operation = vi.fn()
      .mockRejectedValueOnce(httpError(401))
      .mockResolvedValueOnce('success')

    expect(
      await authenticatedRequest(operation),
    ).toBe('success')

    expect(authApi.refresh).toHaveBeenCalledTimes(1)
    expect(operation).toHaveBeenCalledTimes(2)

    expect(operation).toHaveBeenNthCalledWith(
      2,
      'new-access-token',
    )
  })

  it.each([400, 403, 404, 409, 429, 500, 503])(
    'does not refresh after HTTP %s',
    async (status) => {
      tokenStorage.setTokens(tokens)

      const error = httpError(status)
      const operation = vi.fn().mockRejectedValue(error)

      await expect(
        authenticatedRequest(operation),
      ).rejects.toBe(error)

      expect(operation).toHaveBeenCalledTimes(1)
      expect(authApi.refresh).not.toHaveBeenCalled()
    },
  )

  it('does not retry network failures', async () => {
    tokenStorage.setTokens(tokens)

    const error = new AxiosError(
      'Network error',
      'ERR_NETWORK',
    )

    const operation = vi.fn().mockRejectedValue(error)

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBe(error)

    expect(operation).toHaveBeenCalledTimes(1)
    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('propagates unexpected errors', async () => {
    tokenStorage.setTokens(tokens)

    const error = new Error('Unexpected error')
    const operation = vi.fn().mockRejectedValue(error)

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBe(error)

    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('does not enter an infinite retry loop', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const operation = vi.fn().mockRejectedValue(
      httpError(401),
    )

    await expect(
      authenticatedRequest(operation),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    })

    expect(operation).toHaveBeenCalledTimes(2)
    expect(authApi.refresh).toHaveBeenCalledTimes(1)
  })

  it('does not retry the operation when refresh fails', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockRejectedValue(
      httpError(401),
    )

    const operation = vi.fn().mockRejectedValue(
      httpError(401),
    )

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(operation).toHaveBeenCalledTimes(1)
    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('reuses an access token refreshed by another request', async () => {
    tokenStorage.setTokens(tokens)

    const operation = vi.fn()
      .mockImplementationOnce(async () => {
        tokenStorage.updateAccessToken(
          'already-refreshed-token',
        )

        throw httpError(401)
      })
      .mockResolvedValueOnce('success')

    expect(
      await authenticatedRequest(operation),
    ).toBe('success')

    expect(operation).toHaveBeenNthCalledWith(
      2,
      'already-refreshed-token',
    )

    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('coordinates refresh across simultaneous requests', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const operation = vi.fn(
      async (accessToken: string) => {
        if (accessToken === tokens.access) {
          throw httpError(401)
        }

        return 'success'
      },
    )

    const results = await Promise.all([
      authenticatedRequest(operation),
      authenticatedRequest(operation),
      authenticatedRequest(operation),
    ])

    expect(results).toEqual([
      'success',
      'success',
      'success',
    ])

    expect(authApi.refresh).toHaveBeenCalledTimes(1)
    expect(operation).toHaveBeenCalledTimes(6)
  })

  it('does not retry after logout', async () => {
    tokenStorage.setTokens(tokens)

    const operation = vi.fn().mockImplementation(
      async () => {
        tokenStorage.clearTokens()
        throw httpError(401)
      },
    )

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(operation).toHaveBeenCalledTimes(1)
    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('does not retry under a different authenticated user', async () => {
    tokenStorage.setTokens(tokens)

    const replacement = {
      access: 'different-access-token',
      refresh: 'different-refresh-token',
    }

    const operation = vi.fn().mockImplementation(
      async () => {
        tokenStorage.setTokens(replacement)
        throw httpError(401)
      },
    )

    await expect(
      authenticatedRequest(operation),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(operation).toHaveBeenCalledTimes(1)
    expect(authApi.refresh).not.toHaveBeenCalled()
    expect(tokenStorage.getTokens()).toEqual(replacement)
  })
})
