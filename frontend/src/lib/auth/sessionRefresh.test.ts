import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { authApi } from '../api/auth'
import { tokenStorage } from './tokenStorage'
import {
  refreshSession,
  SessionExpiredError,
} from './sessionRefresh'

vi.mock('../api/auth', () => ({
  authApi: {
    refresh: vi.fn(),
  },
}))

const tokens = {
  access: 'old-access-token',
  refresh: 'refresh-token',
}

describe('refreshSession', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
  })

  it('rejects refresh when no session exists', async () => {
    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(authApi.refresh).not.toHaveBeenCalled()
  })

  it('sends the stored refresh token', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    await refreshSession()

    expect(authApi.refresh).toHaveBeenCalledExactlyOnceWith({
      refresh: tokens.refresh,
    })
  })

  it('returns and persists the refreshed access token', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    expect(await refreshSession()).toBe('new-access-token')

    expect(tokenStorage.getTokens()).toEqual({
      access: 'new-access-token',
      refresh: tokens.refresh,
    })
  })

  it('shares one refresh request across concurrent callers', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: 'new-access-token',
    })

    const results = await Promise.all([
      refreshSession(),
      refreshSession(),
      refreshSession(),
    ])

    expect(results).toEqual([
      'new-access-token',
      'new-access-token',
      'new-access-token',
    ])

    expect(authApi.refresh).toHaveBeenCalledTimes(1)
  })

  it('allows subsequent refresh operations', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh)
      .mockResolvedValueOnce({
        access: 'first-access-token',
      })
      .mockResolvedValueOnce({
        access: 'second-access-token',
      })

    expect(await refreshSession()).toBe(
      'first-access-token',
    )

    expect(await refreshSession()).toBe(
      'second-access-token',
    )

    expect(authApi.refresh).toHaveBeenCalledTimes(2)
  })

  it('clears the session after refresh failure', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockRejectedValue(
      new Error('Expired refresh token'),
    )

    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('clears the session after an invalid refresh response', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockResolvedValue({
      access: '',
    })

    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('does not restore a session after logout', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockImplementation(async () => {
      tokenStorage.clearTokens()

      return {
        access: 'new-access-token',
      }
    })

    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('does not overwrite a replacement session', async () => {
    tokenStorage.setTokens(tokens)

    const replacement = {
      access: 'replacement-access',
      refresh: 'replacement-refresh',
    }

    vi.mocked(authApi.refresh).mockImplementation(async () => {
      tokenStorage.setTokens(replacement)

      return {
        access: 'stale-access-token',
      }
    })

    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toEqual(replacement)
  })

  it('does not clear a replacement session on refresh failure', async () => {
    tokenStorage.setTokens(tokens)

    const replacement = {
      access: 'replacement-access',
      refresh: 'replacement-refresh',
    }

    vi.mocked(authApi.refresh).mockImplementation(async () => {
      tokenStorage.setTokens(replacement)

      throw new Error('Refresh failed')
    })

    await expect(
      refreshSession(),
    ).rejects.toBeInstanceOf(SessionExpiredError)

    expect(tokenStorage.getTokens()).toEqual(replacement)
  })

  it('rejects all concurrent callers when refresh fails', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.refresh).mockRejectedValue(
      new Error('Expired refresh token'),
    )

    const results = await Promise.allSettled([
      refreshSession(),
      refreshSession(),
      refreshSession(),
    ])

    expect(results.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
      'rejected',
    ])

    expect(authApi.refresh).toHaveBeenCalledTimes(1)
    expect(tokenStorage.getTokens()).toBeNull()
  })
})
