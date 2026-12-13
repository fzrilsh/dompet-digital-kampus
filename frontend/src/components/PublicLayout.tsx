// Kerangka halaman publik (Login, 404): header berisi nama aplikasi dan link ke semua halaman.
// Link ini hanya untuk menjelajahi kerangka selama belum ada login. Setelah FE-01 (#20), menu
// mengikuti role user yang login.

import { Link, Outlet } from 'react-router-dom'

const ALL_PAGES = [
  { to: '/login', label: 'Login' },
  { to: '/app', label: 'Dashboard' },
  { to: '/app/transfer', label: 'Kirim saldo' },
  { to: '/app/history', label: 'Riwayat' },
  { to: '/admin', label: 'Daftar pengguna' },
  { to: '/admin/topup', label: 'Top up' },
  { to: '/admin/transactions', label: 'Semua transaksi' },
]

export function PublicLayout() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface px-5 py-3">
        <Link to="/" className="font-semibold text-primary">
          Dompet Digital Kampus
        </Link>
        <nav aria-label="Semua halaman" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="text-muted">Lihat halaman:</span>
          {ALL_PAGES.map((page) => (
            <Link key={page.to} to={page.to} className="text-primary underline underline-offset-2">
              {page.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="p-5 nav:p-6">
        <Outlet />
      </main>
    </div>
  )
}
