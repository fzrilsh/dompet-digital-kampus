// Daftar semua halaman (route) aplikasi.
// Semua halaman masih kosong. Penjaga login dan role ditambahkan di FE-01 (#20).

import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { PublicLayout } from './components/PublicLayout'
import { LoginPage } from './pages/LoginPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { DashboardPage } from './pages/user/DashboardPage'
import { TransferPage } from './pages/user/TransferPage'
import { HistoryPage } from './pages/user/HistoryPage'
import { UsersPage } from './pages/admin/UsersPage'
import { TopupPage } from './pages/admin/TopupPage'
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage'

const USER_MENU = [
  { to: '/app', label: 'Dashboard' },
  { to: '/app/transfer', label: 'Kirim saldo' },
  { to: '/app/history', label: 'Riwayat' },
]

const ADMIN_MENU = [
  { to: '/admin', label: 'Daftar pengguna' },
  { to: '/admin/topup', label: 'Top up' },
  { to: '/admin/transactions', label: 'Semua transaksi' },
]

export function AppRoutes() {
  return (
    <Routes>
      {/* Sementara selalu ke /login. Di FE-01 (#20): USER ke /app, ADMIN ke /admin, belum login ke /login */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      {/* Halaman publik: header berisi link ke semua halaman */}
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Halaman USER (mahasiswa) */}
      <Route path="/app" element={<AppLayout menu={USER_MENU} />}>
        <Route index element={<DashboardPage />} />
        <Route path="transfer" element={<TransferPage />} />
        <Route path="history" element={<HistoryPage />} />
      </Route>

      {/* Halaman ADMIN */}
      <Route path="/admin" element={<AppLayout menu={ADMIN_MENU} />}>
        <Route index element={<UsersPage />} />
        <Route path="topup" element={<TopupPage />} />
        <Route path="transactions" element={<AdminTransactionsPage />} />
      </Route>
    </Routes>
  )
}
