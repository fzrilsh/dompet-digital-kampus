// Penjaga route: halaman di dalamnya hanya boleh dibuka kalau sudah login.
// Belum login -> ke /login (alamat tujuan diingat supaya setelah login bisa kembali ke sana).

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorBanner } from '../components/ErrorBanner'
import { useAuth, type LoginLocationState } from './AuthContext'

export function RequireAuth() {
  const { status, error, retry } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <p className="p-6 text-muted">Memuat data akun...</p>
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-lg p-6">
        <ErrorBanner error={error} onRetry={retry} />
      </div>
    )
  }
  if (status === 'guest') {
    const state: LoginLocationState = { from: location.pathname + location.search }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}
