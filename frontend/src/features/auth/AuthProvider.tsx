import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { authApi } from '../../lib/api/auth'
import { tokenStorage } from '../../lib/auth/tokenStorage'
import { authenticatedRequest } from '../../lib/auth/authenticatedRequest'
import { SessionExpiredError } from '../../lib/auth/sessionRefresh'

import type {
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '../../types/api'

import { subscribeToSessionExpiry } from '../../lib/auth/sessionEvents'

import { AuthContext } from './AuthContext'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const queryClient = useQueryClient()

  const [user, setUser] = useState<UserProfile | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  const generation = useRef(0)

  const logout = useCallback(() => {
    generation.current += 1

    tokenStorage.clearTokens()
    queryClient.clear()

    setUser(null)
    setIsInitializing(false)
  }, [queryClient])

  useEffect(() => {
    return subscribeToSessionExpiry(logout)
  }, [logout])

  useEffect(() => {
    const currentGeneration = ++generation.current

    async function restoreSession() {
      if (!tokenStorage.getTokens()) {
        setIsInitializing(false)
        return
      }

      try {
        const profile = await authenticatedRequest(
          (accessToken) => authApi.getProfile(accessToken),
        )

        if (generation.current === currentGeneration) {
          setUser(profile)
        }
      } catch {
        if (generation.current === currentGeneration) {
          logout()
        }
      } finally {
        if (generation.current === currentGeneration) {
          setIsInitializing(false)
        }
      }
    }

    void restoreSession()

    return () => {
      generation.current += 1
    }
  }, [logout])

  const login = useCallback(
    async (payload: LoginRequest): Promise<UserProfile> => {
      const currentGeneration = ++generation.current

      tokenStorage.clearTokens()
      queryClient.clear()
      setUser(null)
      setIsInitializing(false)

      try {
        const tokens = await authApi.login(payload)

        if (generation.current !== currentGeneration) {
          throw new SessionExpiredError()
        }

        tokenStorage.setTokens(tokens)

        const profile = await authenticatedRequest(
          (accessToken) => authApi.getProfile(accessToken),
        )

        if (generation.current !== currentGeneration) {
          throw new SessionExpiredError()
        }

        setUser(profile)

        return profile
      } catch (error) {
        if (generation.current === currentGeneration) {
          logout()
        }

        throw error
      }
    },
    [logout, queryClient],
  )

  const register = useCallback(
    (payload: RegisterRequest) => authApi.register(payload),
    [],
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isAdmin: user?.is_staff === true,
        isInitializing,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
