import { NavLink } from 'react-router-dom'
import type { Role } from '../api/types'

interface MenuItem {
  to: string
  label: string
}

const MENU_BY_ROLE: Record<Role, MenuItem[]> = {
  USER: [
    { to: '/app', label: 'Dashboard' },
    { to: '/app/transfer', label: 'Kirim saldo' },
    { to: '/app/history', label: 'Riwayat' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Daftar pengguna' },
    { to: '/admin/topup', label: 'Top up' },
    { to: '/admin/transactions', label: 'Semua transaksi' },
  ],
}

export function Navbar({ role }: { role: Role }) {
  const menu = MENU_BY_ROLE[role]
  return (
    <nav
      aria-label="Menu utama"
      className="flex gap-1 overflow-x-auto border-b border-line bg-surface p-2 nav:flex-col nav:border-r nav:border-b-0 nav:p-3"
    >
      {menu.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end
          className={({ isActive }) =>
            `flex min-h-11 items-center rounded-control px-3 whitespace-nowrap transition-colors nav:border-l-3 ${
              isActive
                ? 'bg-primary-soft font-semibold text-primary nav:border-primary'
                : 'text-ink hover:bg-bg nav:border-transparent'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
