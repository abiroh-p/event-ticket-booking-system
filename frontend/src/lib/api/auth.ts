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
    void payload
    throw new Error('Not implemented')
  },

  async login(
    payload: LoginRequest,
  ): Promise<LoginResponse> {
    void payload
    throw new Error('Not implemented')
  },

  async refresh(
    payload: RefreshRequest,
  ): Promise<RefreshResponse> {
    void payload
    throw new Error('Not implemented')
  },

  async getProfile(
    accessToken: string,
  ): Promise<UserProfile> {
    void accessToken
    throw new Error('Not implemented')
  },
}
