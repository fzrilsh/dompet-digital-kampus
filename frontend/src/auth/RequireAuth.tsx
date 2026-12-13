// Penjaga route: halaman di dalamnya hanya boleh dibuka kalau sudah login.
// Belum login -> ke /login (alamat tujuan diingat supaya setelah login bisa kembali ke sana).

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth, type LoginLocationState } from './AuthContext'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <p className="p-6 text-muted">Memuat data akun...</p>
  if (status === 'guest') {
    const state: LoginLocationState = { from: location.pathname + location.search }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}
