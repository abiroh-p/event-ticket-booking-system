import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { authApi } from './auth'

import type {
  LoginResponse,
  RegisterResponse,
  RefreshResponse,
  UserProfile,
} from '../../types/api'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

const credentials = {
  email: 'customer@example.com',
  password: 'ExamplePassword123!',
}

const registeredUser: RegisterResponse = {
  id: 1,
  email: credentials.email,
  first_name: 'Test',
  last_name: 'Customer',
}

const tokens: LoginResponse = {
  access: 'example-access-token',
  refresh: 'example-refresh-token',
}

const profile: UserProfile = {
  ...registeredUser,
  is_staff: false,
}

describe('authApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('register', () => {
    it('sends registration data to the correct endpoint', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: registeredUser,
      })

      const payload = {
        ...credentials,
        first_name: 'Test',
        last_name: 'Customer',
      }

      await authApi.register(payload)

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/auth/register',
        payload,
      )
    })

    it('returns the registered user', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: registeredUser,
      })

      expect(
        await authApi.register(credentials),
      ).toEqual(registeredUser)
    })

    it('supports registration without optional names', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: {
          ...registeredUser,
          first_name: '',
          last_name: '',
        },
      })

      await authApi.register(credentials)

      expect(apiClient.post).toHaveBeenCalledWith(
        '/auth/register',
        credentials,
      )
    })

    it('propagates registration failures', async () => {
      const error = new Error('Duplicate email')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        authApi.register(credentials),
      ).rejects.toBe(error)
    })
  })

  describe('login', () => {
    it('sends credentials to the login endpoint', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: tokens,
      })

      await authApi.login(credentials)

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/auth/login',
        credentials,
      )
    })

    it('returns access and refresh tokens', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: tokens,
      })

      expect(
        await authApi.login(credentials),
      ).toEqual(tokens)
    })

    it('propagates authentication failures', async () => {
      const error = new Error('Invalid credentials')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        authApi.login(credentials),
      ).rejects.toBe(error)
    })
  })

  describe('refresh', () => {
    it('sends the refresh token to the correct endpoint', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: {
          access: 'new-access-token',
        },
      })

      await authApi.refresh({
        refresh: tokens.refresh,
      })

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/auth/refresh',
        {
          refresh: tokens.refresh,
        },
      )
    })

    it('returns the new access token', async () => {
      const response: RefreshResponse = {
        access: 'new-access-token',
      }

      vi.mocked(apiClient.post).mockResolvedValue({
        data: response,
      })

      expect(
        await authApi.refresh({
          refresh: tokens.refresh,
        }),
      ).toEqual(response)
    })

    it('propagates refresh failures', async () => {
      const error = new Error('Expired refresh token')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        authApi.refresh({
          refresh: tokens.refresh,
        }),
      ).rejects.toBe(error)
    })
  })

  describe('getProfile', () => {
    it('requests the authenticated user profile', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: profile,
      })

      await authApi.getProfile(tokens.access)

      expect(apiClient.get).toHaveBeenCalledExactlyOnceWith(
        '/auth/me',
        {
          headers: {
            Authorization: `Bearer ${tokens.access}`,
          },
        },
      )
    })

    it('returns the customer profile', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: profile,
      })

      expect(
        await authApi.getProfile(tokens.access),
      ).toEqual(profile)
    })

    it('preserves administrator status from the backend', async () => {
      const adminProfile: UserProfile = {
        ...profile,
        is_staff: true,
      }

      vi.mocked(apiClient.get).mockResolvedValue({
        data: adminProfile,
      })

      expect(
        await authApi.getProfile(tokens.access),
      ).toEqual(adminProfile)
    })

    it('propagates profile retrieval failures', async () => {
      const error = new Error('Invalid access token')

      vi.mocked(apiClient.get).mockRejectedValue(error)

      await expect(
        authApi.getProfile(tokens.access),
      ).rejects.toBe(error)
    })
  })
})
