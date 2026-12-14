// Halaman 403: tampil saat membuka halaman role lain (route guard RequireRole)
// atau saat backend membalas 403 (client.ts -> AuthProvider).

import { Link } from 'react-router-dom'
import { homePathFor, useAuth } from '../auth/AuthContext'

export function ForbiddenPage() {
  const { status, user, logout } = useAuth()

  // Sedang mengecek akun (refresh halaman): tunggu dulu supaya tombol tidak berkedip
  if (status === 'loading') return <p className="p-6 text-muted">Memuat data akun...</p>

  return (
    <div className="mx-auto mt-8 grid max-w-md gap-3 rounded-card border border-line bg-surface p-8 text-center">
      <p className="text-saldo font-semibold">403</p>
      <h1 className="text-title font-semibold">Tidak punya akses</h1>
      <p className="text-muted">
        Halaman ini tidak tersedia untuk akun kamu. Kembali ke beranda atau keluar lalu masuk dengan akun lain.
      </p>
      <div className="mt-2 grid gap-2">
        <Link
          to={user ? homePathFor(user.role) : '/login'}
          className="flex min-h-11 items-center justify-center rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark"
        >
          {user ? 'Kembali ke beranda' : 'Ke halaman login'}
        </Link>
        {user && (
          <button
            type="button"
            onClick={logout}
            className="min-h-11 rounded-control border border-line px-4 font-semibold transition-colors hover:bg-bg"
          >
            Keluar
          </button>
        )}
      </div>
    </div>
  )
}
