// Halaman 403: tampil saat user membuka halaman yang tidak sesuai role-nya.
// Pengarahan otomatis ke sini (route guard dan respons 403 dari backend) dikerjakan di FE-01 (#20).

export function ForbiddenPage() {
  return (
    <div className="grid place-content-center gap-2 py-16 text-center">
      <h1 className="text-saldo font-semibold">403</h1>
      <p>Kamu tidak punya akses ke halaman ini.</p>
    </div>
  )
}
