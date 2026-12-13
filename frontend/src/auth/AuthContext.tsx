// AuthContext: menyimpan siapa yang sedang login dan menyediakan fungsi login() dan logout().
// Dipakai lewat hook useAuth(). <AuthProvider> mengisi datanya (RENCANA 12.2: auth/AuthContext.tsx).
//
// Alurnya:
//   1. Login (E1) -> simpan token di localStorage -> simpan data user di cache TanStack Query.
//   2. Refresh halaman -> token masih ada -> tanya backend "ini siapa?" lewat E2 (/auth/me).
//   3. Backend membalas 401 di request mana pun -> hapus token -> <RequireAuth> mengarahkan ke /login,
//      dan halaman login menampilkan pesan "Sesi berakhir, silakan login lagi" (dari `notice`).
//   4. Backend membalas 403 -> ke halaman /403.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { setForbiddenHandler, setUnauthorizedHandler } from '../api/client'
import * as api from '../api/endpoints'
import type { Role, User } from '../api/types'
import { tokenStorage } from './tokenStorage'

export interface AuthState {
  status: 'loading' | 'guest' | 'authenticated'
  user: User | null
  notice: string | null
  login: (username: string, password: string) => Promise<User>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return auth
}
export function homePathFor(role: Role): string {
  return role === 'ADMIN' ? '/admin' : '/app'
}

export const SESSION_EXPIRED_MESSAGE = 'Sesi berakhir, silakan login lagi'

export interface LoginLocationState {
  from?: string
}

const ME_QUERY_KEY = ['auth', 'me'] as const

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [hasToken, setHasToken] = useState(() => tokenStorage.getToken() !== null)
  const [notice, setNotice] = useState<string | null>(null)

  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: api.getMe,
    enabled: hasToken,
    staleTime: Infinity,
  })

  const clearSession = useCallback(() => {
    tokenStorage.clear()
    setHasToken(false)
    queryClient.clear()
  }, [queryClient])

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await api.login({ username, password })
      tokenStorage.save(res.accessToken, res.expiresAt)
      queryClient.setQueryData(ME_QUERY_KEY, res.user)
      setHasToken(true)
      setNotice(null)
      return res.user
    },
    [queryClient],
  )

  const logout = useCallback(() => {
    clearSession()
    setNotice(null)
    navigate('/login', { replace: true })
  }, [clearSession, navigate])

  // Sambungkan client.ts (Axios) dengan router: apa yang terjadi saat backend membalas 401 atau 403.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession()
      setNotice(SESSION_EXPIRED_MESSAGE)
    })
    setForbiddenHandler(() => navigate('/403', { replace: true }))
    return () => {
      setUnauthorizedHandler(() => {})
      setForbiddenHandler(() => {})
    }
  }, [clearSession, navigate])

  const value = useMemo<AuthState>(() => {
    if (!hasToken) return { status: 'guest', user: null, notice, login, logout }
    if (me.data) return { status: 'authenticated', user: me.data, notice, login, logout }
    if (me.isError) return { status: 'guest', user: null, notice, login, logout }
    return { status: 'loading', user: null, notice, login, logout }
  }, [hasToken, me.data, me.isError, notice, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
