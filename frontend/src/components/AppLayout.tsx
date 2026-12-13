// Kerangka halaman: header di atas, menu di samping, isi halaman di <Outlet />.
// Menu dikirim dari routes.tsx. Nama user, tombol Keluar, dan menu per role ditambahkan di FE-01 (#20).

import { Link, NavLink, Outlet } from 'react-router-dom'

interface Props {
  menu: { to: string; label: string }[]
}

export function AppLayout({ menu }: Props) {
  return (
    <div className="grid min-h-screen grid-cols-1 grid-rows-[auto_auto_1fr] nav:grid-cols-[220px_1fr] nav:grid-rows-[auto_1fr]">
      <header className="col-span-full flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <strong className="text-primary">Dompet Digital Kampus</strong>
        {/* Sementara: jalan kembali ke halaman Login (yang berisi link ke semua halaman) */}
        <Link to="/login" className="text-sm text-primary underline underline-offset-2">
          Semua halaman
        </Link>
      </header>

      <nav
        aria-label="Menu utama"
        className="flex gap-1 overflow-x-auto border-b border-line bg-surface p-2 nav:flex-col nav:border-r nav:border-b-0 nav:p-3"
      >
        {menu.map((item) => (
          // `end` supaya "/app" tidak ikut aktif saat berada di "/app/transfer"
          <NavLink
            key={item.to}
            to={item.to}
            end
            className={({ isActive }) =>
              `flex min-h-11 items-center rounded-control px-3 whitespace-nowrap ${
                isActive ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-bg'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="min-w-0 p-5 nav:p-6">
        <Outlet />
      </main>
    </div>
  )
}
