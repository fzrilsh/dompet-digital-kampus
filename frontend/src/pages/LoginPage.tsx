// Halaman login (E1). Sukses -> ke halaman sesuai role (USER /app, ADMIN /admin).
// Gagal -> pesan `detail` dari backend tampil di kotak merah, contoh "Username atau password salah".

import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import type { User } from '../api/types'
import { homePathFor, useAuth, type LoginLocationState } from '../auth/AuthContext'
import { ErrorBanner } from '../components/ErrorBanner'

/** Setelah login, kembali ke halaman yang tadi mau dibuka, asal halaman itu milik role-nya. */
function pathAfterLogin(user: User, from?: string): string {
  const home = homePathFor(user.role)
  return from && (from === home || from.startsWith(`${home}/`) || from.startsWith(`${home}?`)) ? from : home
}

export function LoginPage() {
  const { status, user, notice, login } = useAuth()
  const location = useLocation()
  const state = (location.state ?? {}) as LoginLocationState

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const loginMutation = useMutation({
    mutationFn: () => login(username.trim(), password),
  })

  // Sudah login (atau baru saja berhasil login): pindah ke halaman tujuan
  if (status === 'authenticated' && user) {
    return <Navigate to={pathAfterLogin(user, state.from)} replace />
  }

  // Punya token dan sedang dicek ke E2: tunggu dulu supaya form tidak sempat berkedip
  if (status === 'loading') return <p className="p-6 text-muted">Memuat data akun...</p>

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Cegah klik ganda saat request masih jalan
    if (loginMutation.isPending) return
    if (!username.trim() || !password) {
      setFormError('Username dan password wajib diisi.')
      loginMutation.reset()
      return
    }
    setFormError(null)
    loginMutation.mutate()
  }

  return (
    <main className="grid min-h-screen place-items-center p-5">
      <form
        onSubmit={handleSubmit}
        className="grid w-full max-w-sm gap-4 rounded-card border border-line bg-surface p-6"
        noValidate
      >
        <div className="text-center">
          <h1 className="text-title font-semibold text-primary">Dompet Digital Kampus</h1>
          <p className="text-muted">Masuk untuk melanjutkan</p>
        </div>

        {/* Pesan info, misalnya setelah sesi berakhir (401). Disembunyikan saat ada error baru. */}
        {notice && !loginMutation.isError && (
          <p role="status" className="rounded-control bg-primary-soft px-4 py-3 text-primary">
            {notice}
          </p>
        )}

        {formError && (
          <p role="alert" className="rounded-control border border-out bg-out-soft px-4 py-3 font-semibold text-out">
            {formError}
          </p>
        )}

        {loginMutation.isError && <ErrorBanner error={loginMutation.error} />}

        <label className="grid gap-1">
          <span className="text-sm font-semibold">Username</span>
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            placeholder="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-h-11 rounded-control border border-line bg-surface px-3 transition-colors"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-sm font-semibold">Password</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 rounded-control border border-line bg-surface px-3 transition-colors"
          />
        </label>

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="min-h-11 rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loginMutation.isPending ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </main>
  )
}
