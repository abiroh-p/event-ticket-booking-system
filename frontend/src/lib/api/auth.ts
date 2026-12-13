import { apiClient } from './client'

import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  RefreshRequest,
  RefreshResponse,
  UserProfile,
} from '../../types/api'

export const authApi = {
  async register(
    payload: RegisterRequest,
  ): Promise<RegisterResponse> {
    const response = await apiClient.post<RegisterResponse>(
      '/auth/register',
      payload,
    )

    return response.data
  },

  async login(
    payload: LoginRequest,
  ): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>(
      '/auth/login',
      payload,
    )

    return response.data
  },

  async refresh(
    payload: RefreshRequest,
  ): Promise<RefreshResponse> {
    const response = await apiClient.post<RefreshResponse>(
      '/auth/refresh',
      payload,
    )

    return response.data
  },

  async getProfile(
    accessToken: string,
  ): Promise<UserProfile> {
    const response = await apiClient.get<UserProfile>(
      '/auth/me',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )

    return response.data
  },
}
