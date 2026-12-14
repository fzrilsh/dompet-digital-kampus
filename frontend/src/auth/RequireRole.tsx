// Penjaga route: halaman di dalamnya hanya untuk satu role. Role lain -> halaman /403.
// Dipasang di dalam <RequireAuth>, jadi di sini user pasti sudah login.

import { Navigate, Outlet } from 'react-router-dom'
import type { Role } from '../api/types'
import { useAuth } from './AuthContext'

export function RequireRole({ role }: { role: Role }) {
  const { user } = useAuth()
  if (user?.role !== role) return <Navigate to="/403" replace />
  return <Outlet />
}
