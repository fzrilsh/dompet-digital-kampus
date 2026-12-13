// Daftar semua halaman (route) aplikasi.
//
//   <RequireAuth>         belum login -> /login
//   <RequireRole role>    role tidak cocok -> /403
//   <HomeRedirect>        "/" -> /app (USER) atau /admin (ADMIN)

import { Navigate, Route, Routes } from 'react-router-dom'
import { homePathFor, useAuth } from './auth/AuthContext'
import { RequireAuth } from './auth/RequireAuth'
import { RequireRole } from './auth/RequireRole'
import { Layout, PublicLayout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { DashboardPage } from './pages/user/DashboardPage'
import { TransferPage } from './pages/user/TransferPage'
import { HistoryPage } from './pages/user/HistoryPage'
import { UsersPage } from './pages/admin/UsersPage'
import { TopupPage } from './pages/admin/TopupPage'
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage'

/** Alamat "/": USER ke /app, ADMIN ke /admin. Belum login sudah ditangani <RequireAuth>. */
function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Halaman publik */}
      <Route path="/login" element={<LoginPage />} />
      <Route element={<PublicLayout />}>
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Semua halaman di bawah ini wajib login */}
      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomeRedirect />} />

        {/* Halaman USER (mahasiswa) */}
        <Route element={<RequireRole role="USER" />}>
          <Route path="/app" element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="transfer" element={<TransferPage />} />
            <Route path="history" element={<HistoryPage />} />
          </Route>
        </Route>

        {/* Halaman ADMIN */}
        <Route element={<RequireRole role="ADMIN" />}>
          <Route path="/admin" element={<Layout />}>
            <Route index element={<UsersPage />} />
            <Route path="topup" element={<TopupPage />} />
            <Route path="transactions" element={<AdminTransactionsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
