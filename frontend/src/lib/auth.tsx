import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, attemptRefresh, clearSession, hasToken, setAccessToken } from './api'
import type { AuthResponse, UserSummary } from '../types'

interface AuthContextValue {
  user: UserSummary | null
  booting: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let cancelled = false

    const bootstrap = async () => {
      try {
        if (!hasToken()) {
          const refreshed = await attemptRefresh()
          if (!refreshed) return
        }
        const me = await api<UserSummary>('/api/auth/me')
        if (!cancelled) setUser(me)
      } catch {
        setAccessToken(null)
      } finally {
        if (!cancelled) setBooting(false)
      }
    }

    void bootstrap()

    const onExpired = () => setUser(null)
    window.addEventListener('ss:session-expired', onExpired)
    return () => {
      cancelled = true
      window.removeEventListener('ss:session-expired', onExpired)
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await api<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setAccessToken(response.accessToken)
    setUser(response.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } catch {
      /* the local session is cleared regardless */
    }
    clearSession(false)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, booting, login, logout }),
    [user, booting, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
