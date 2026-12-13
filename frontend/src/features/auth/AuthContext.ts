import { createContext, useContext } from 'react'

import type {
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  UserProfile,
} from '../../types/api'

export interface AuthContextValue {
  user: UserProfile | null
  isAuthenticated: boolean
  isAdmin: boolean
  isInitializing: boolean
  login: (payload: LoginRequest) => Promise<UserProfile>
  register: (payload: RegisterRequest) => Promise<RegisterResponse>
  logout: () => void
}

export const AuthContext =
  createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider.',
    )
  }

  return context
}
