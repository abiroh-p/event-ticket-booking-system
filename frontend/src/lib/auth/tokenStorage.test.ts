import { beforeEach, describe, expect, it } from 'vitest'

import { tokenStorage } from './tokenStorage'

const STORAGE_KEY = 'evently.auth.tokens'

const tokens = {
  access: 'example-access-token',
  refresh: 'example-refresh-token',
}

describe('tokenStorage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  it('returns null when no session exists', () => {
    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('stores authentication tokens', () => {
    tokenStorage.setTokens(tokens)

    expect(
      JSON.parse(sessionStorage.getItem(STORAGE_KEY)!),
    ).toEqual(tokens)
  })

  it('retrieves stored authentication tokens', () => {
    tokenStorage.setTokens(tokens)

    expect(tokenStorage.getTokens()).toEqual(tokens)
  })

  it('retrieves the access token independently', () => {
    tokenStorage.setTokens(tokens)

    expect(tokenStorage.getAccessToken()).toBe(tokens.access)
  })

  it('retrieves the refresh token independently', () => {
    tokenStorage.setTokens(tokens)

    expect(tokenStorage.getRefreshToken()).toBe(tokens.refresh)
  })

  it('returns null access token without a session', () => {
    expect(tokenStorage.getAccessToken()).toBeNull()
  })

  it('returns null refresh token without a session', () => {
    expect(tokenStorage.getRefreshToken()).toBeNull()
  })

  it('replaces tokens when a new session is stored', () => {
    tokenStorage.setTokens(tokens)

    const replacement = {
      access: 'new-access-token',
      refresh: 'new-refresh-token',
    }

    tokenStorage.setTokens(replacement)

    expect(tokenStorage.getTokens()).toEqual(replacement)
  })

  it('updates only the access token during refresh', () => {
    tokenStorage.setTokens(tokens)

    expect(
      tokenStorage.updateAccessToken('new-access-token'),
    ).toBe(true)

    expect(tokenStorage.getTokens()).toEqual({
      access: 'new-access-token',
      refresh: tokens.refresh,
    })
  })

  it('does not create a session during access token refresh', () => {
    expect(
      tokenStorage.updateAccessToken('new-access-token'),
    ).toBe(false)

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('clears authentication tokens during logout', () => {
    tokenStorage.setTokens(tokens)

    tokenStorage.clearTokens()

    expect(tokenStorage.getTokens()).toBeNull()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('allows repeated session clearing', () => {
    tokenStorage.clearTokens()
    tokenStorage.clearTokens()

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('preserves unrelated session storage values', () => {
    sessionStorage.setItem('unrelated-setting', 'example')

    tokenStorage.setTokens(tokens)
    tokenStorage.clearTokens()

    expect(
      sessionStorage.getItem('unrelated-setting'),
    ).toBe('example')
  })

  it('does not persist tokens in local storage', () => {
    tokenStorage.setTokens(tokens)

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it.each([
    '{invalid-json',
    '',
    'null',
    '42',
    '"invalid"',
    '[]',
    '{}',
    '{"access":"token"}',
    '{"refresh":"token"}',
    '{"access":123,"refresh":"token"}',
    '{"access":"token","refresh":false}',
    '{"access":"","refresh":"token"}',
    '{"access":"token","refresh":""}',
    '{"access":"   ","refresh":"token"}',
    '{"access":"token","refresh":"   "}',
  ])('removes invalid stored session: %s', (stored) => {
    sessionStorage.setItem(STORAGE_KEY, stored)

    expect(tokenStorage.getTokens()).toBeNull()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('discards unexpected stored fields', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...tokens,
        is_staff: true,
        password: 'unexpected-value',
      }),
    )

    expect(tokenStorage.getTokens()).toEqual(tokens)
  })

  it('stores only authentication token fields', () => {
    const unexpectedPayload = {
      ...tokens,
      is_staff: true,
    }

    tokenStorage.setTokens(unexpectedPayload)

    expect(
      JSON.parse(sessionStorage.getItem(STORAGE_KEY)!),
    ).toEqual(tokens)
  })

  it.each([
    { access: '', refresh: 'token' },
    { access: 'token', refresh: '' },
    { access: ' ', refresh: 'token' },
    { access: 'token', refresh: ' ' },
  ])('rejects invalid token pairs: %j', (invalidTokens) => {
    expect(() => {
      tokenStorage.setTokens(invalidTokens)
    }).toThrow('Invalid authentication tokens.')
  })

  it('preserves an existing session after invalid refresh', () => {
    tokenStorage.setTokens(tokens)

    expect(() => {
      tokenStorage.updateAccessToken('')
    }).toThrow('Invalid authentication tokens.')

    expect(tokenStorage.getTokens()).toEqual(tokens)
  })
})
