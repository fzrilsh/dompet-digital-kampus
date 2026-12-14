// Kerangka halaman setelah login: header (nama user, role, tombol Keluar), menu samping, isi di <Outlet />.
// Menu ada di Navbar.tsx. Layout.tsx juga memuat PublicLayout untuk halaman 403 dan 404.

import { Link, Outlet } from 'react-router-dom'
import { homePathFor, useAuth } from '../auth/AuthContext'
import { Navbar } from './Navbar'

export function Layout() {
  const { user, logout } = useAuth()
  // Layout selalu dipasang di dalam <RequireAuth>, jadi user pasti ada
  if (!user) return null

  return (
    <div className="grid min-h-screen grid-cols-1 grid-rows-[auto_auto_1fr] nav:grid-cols-[220px_1fr] nav:grid-rows-[auto_1fr]">
      <header className="col-span-full flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <Link to={homePathFor(user.role)} className="shrink-0 font-semibold text-primary">
          Dompet Digital Kampus
        </Link>
        {/* min-w-0 + truncate: nama yang panjang terpotong, label role dan tombol Keluar tetap terlihat */}
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden min-w-0 truncate text-sm sm:inline" title={user.fullName}>
            {user.fullName}
          </span>
          <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-primary">
            {user.role}
          </span>
          <button
            type="button"
            onClick={logout}
            className="min-h-11 shrink-0 rounded-control border border-line px-3 text-sm font-semibold transition-colors hover:bg-bg"
          >
            Keluar
          </button>
        </div>
      </header>

      <Navbar role={user.role} />

      <main className="min-w-0 p-5 nav:p-6">
        <Outlet />
      </main>
    </div>
  )
}

export function PublicLayout() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface px-5 py-3">
        <Link to="/" className="font-semibold text-primary">
          Dompet Digital Kampus
        </Link>
      </header>
      <main className="p-5 nav:p-6">
        <Outlet />
      </main>
    </div>
  )
}
