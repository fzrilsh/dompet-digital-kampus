// AuthContext: menyimpan siapa yang sedang login dan menyediakan fungsi login() dan logout().
// Dipakai lewat hook useAuth(). <AuthProvider> mengisi datanya (RENCANA 12.2: auth/AuthContext.tsx).
//
// Alurnya:
//   1. Login (E1) -> simpan token di localStorage -> simpan data user di cache TanStack Query.
//   2. Refresh halaman -> token masih ada -> tanya backend "ini siapa?" lewat E2 (/auth/me).
//   3. Backend membalas 401 di request mana pun -> hapus token -> <RequireAuth> mengarahkan ke /login,
//      dan halaman login menampilkan pesan "Sesi berakhir, silakan login lagi" (dari `notice`).
//   4. Backend membalas 403 -> ke halaman /403.
//   5. Token diganti/dihapus dari tab lain (login akun lain atau logout di tab lain) -> buang cache akun
//      lama, tanya ulang E2 dengan token baru, lalu kembali ke "/" kalau akunnya berbeda.
 
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { setForbiddenHandler, setUnauthorizedHandler } from '../api/client'
import * as api from '../api/endpoints'
import { queryKeys } from '../api/queries'
import type { Role, User } from '../api/types'
import { tokenStorage } from './tokenStorage'
 
export interface AuthState {
  /**
   * loading       = punya token, sedang mengecek ke backend (E2) siapa pemiliknya
   * guest         = belum login
   * authenticated = sudah login, `user` terisi
   * error         = punya token, tapi E2 gagal bukan karena 401 (jaringan putus / server error);
   *                 token tetap disimpan, `error` terisi, dan `retry()` mengulang E2
   */
  status: 'loading' | 'guest' | 'authenticated' | 'error'
  user: User | null
  /** Error E2 saat status 'error'. null di status lain. */
  error: unknown
  /** Ulangi E2 (GET /auth/me). Dipakai tombol "Coba lagi" saat status 'error'. */
  retry: () => void
  /** Pesan info untuk halaman login, contoh "Sesi berakhir, silakan login lagi". null kalau tidak ada. */
  notice: string | null
  login: (username: string, password: string) => Promise<User>
  logout: () => void
}
 
const AuthContext = createContext<AuthState | null>(null)
 
// Hook dan fungsi bantu sengaja satu file dengan <AuthProvider> (RENCANA 12.2: auth/AuthContext.tsx)
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return auth
}
 
/** Halaman utama tiap role. Dipakai oleh "/" , setelah login, dan tombol di halaman 403. */
// eslint-disable-next-line react-refresh/only-export-components
export function homePathFor(role: Role): string {
  return role === 'ADMIN' ? '/admin' : '/app'
}
 
/** Pesan yang ditampilkan di halaman login setelah backend membalas 401. */
export const SESSION_EXPIRED_MESSAGE = 'Sesi berakhir, silakan login lagi'
 
/** Data yang dikirim ke halaman /login lewat `<Navigate to="/login" state={...} />`. */
export interface LoginLocationState {
  /** Alamat yang tadi mau dibuka sebelum diminta login */
  from?: string
}
 
export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Disimpan di state supaya React menggambar ulang halaman saat token berubah (login/logout)
  const [hasToken, setHasToken] = useState(() => tokenStorage.getToken() !== null)
  // Pesan untuk halaman login, misalnya setelah sesi berakhir (401)
  const [notice, setNotice] = useState<string | null>(null)
 
  // E2: hanya jalan kalau ada token. Setelah login, datanya sudah diisi langsung (setQueryData),
  // jadi E2 hanya benar-benar dipanggil saat halaman di-refresh.
  const me = useQuery({
    queryKey: queryKeys.me,
    queryFn: api.getMe,
    enabled: hasToken,
    staleTime: Infinity,
  })
 
  /** Hapus token dan semua data milik akun sebelumnya dari cache. */
  const clearSession = useCallback(() => {
    tokenStorage.clear()
    setHasToken(false)
    // Batalkan request yang masih berjalan supaya hasilnya tidak masuk lagi ke cache setelah dibersihkan
    void queryClient.cancelQueries()
    queryClient.clear()
  }, [queryClient])
 
  const login = useCallback(
    async (username: string, password: string) => {
      const res = await api.login({ username, password })
      tokenStorage.save(res.accessToken, res.expiresAt)
      // Buang sisa cache (misalnya E2 yang error) sebelum mengisi data user baru
      queryClient.clear()
      queryClient.setQueryData(queryKeys.me, res.user)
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
      // Cukup hapus sesi. Karena status berubah jadi "guest", <RequireAuth> otomatis membawa ke /login
      // dan mengingat halaman yang sedang dibuka, supaya setelah login lagi bisa kembali ke sana.
      clearSession()
      setNotice(SESSION_EXPIRED_MESSAGE)
    })
    setForbiddenHandler(() => navigate('/403', { replace: true }))
    return () => {
      setUnauthorizedHandler(() => {})
      setForbiddenHandler(() => {})
    }
  }, [clearSession, navigate])
 
  // Login/logout di tab lain mengganti token di localStorage, tapi cache tab ini masih milik akun lama
  // (E2 staleTime: Infinity). Tanpa ini, tab ini tetap menganggap user lama yang login dan menampilkan
  // data lama dari cache, padahal request berikutnya sudah memakai token akun lain.
  useEffect(() => {
    return tokenStorage.onChangeFromOtherTab(() => {
      const previousUserId = queryClient.getQueryData<User>(queryKeys.me)?.id
      void queryClient.cancelQueries()
      // Hapus semua data akun lama kecuali query E2; E2 di-reset (bukan dihapus) supaya useQuery di atas
      // langsung mengambil ulang data user dengan token baru.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.me[0] })
      const tokenExists = tokenStorage.getToken() !== null
      setHasToken(tokenExists)
      setNotice(null)
      if (!tokenExists) {
        // Logout di tab lain: <RequireAuth> otomatis membawa ke /login
        queryClient.removeQueries({ queryKey: queryKeys.me })
        return
      }
      void queryClient.resetQueries({ queryKey: queryKeys.me }).then(() => {
        const nextUser = queryClient.getQueryData<User>(queryKeys.me)
        // Akun berganti: halaman yang sedang dibuka milik akun lama, jadi kembali ke beranda akun baru
        if (nextUser && nextUser.id !== previousUserId) navigate('/', { replace: true })
      })
    })
  }, [queryClient, navigate])
 
  const { data: meData, isError: meIsError, isFetching: meIsFetching, error: meError, refetch: refetchMe } = me
  const value = useMemo<AuthState>(() => {
    const base = { notice, login, logout, error: null, retry: () => {} }
    if (!hasToken) return { ...base, status: 'guest', user: null }
    if (meData) return { ...base, status: 'authenticated', user: meData }
    // Token ada tapi E2 gagal karena alasan selain 401 (misalnya server mati): token tidak dihapus,
    // halaman menampilkan pesan error + tombol "Coba lagi". (Kalau 401, handler di atas sudah
    // menghapus token dan pindah ke /login.)
    if (meIsError && !meIsFetching)
      return { ...base, status: 'error', user: null, error: meError, retry: () => void refetchMe() }
    return { ...base, status: 'loading', user: null }
  }, [hasToken, meData, meIsError, meIsFetching, meError, refetchMe, notice, login, logout])
 
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
 
