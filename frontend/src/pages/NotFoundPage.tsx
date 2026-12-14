import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="grid place-content-center gap-3 py-16 text-center">
      <p className="text-saldo font-semibold">404</p>
      <h1 className="text-title font-semibold">Halaman tidak ditemukan</h1>
      <Link to="/" className="text-primary underline underline-offset-2">
        Kembali ke halaman utama
      </Link>
    </div>
  )
}
