// Idempotency-Key untuk request yang mengubah saldo (E5 kirim saldo, E8 top up). Lihat RENCANA 11.2.
//
// Aturan pakainya di halaman:
//   1. Key dibuat saat user menekan Bayar, lalu disimpan di state.
//   2. Retry otomatis (gagal jaringan/timeout, maks 2x) memakai key yang SAMA, jadi saldo tidak terpotong dua kali.
//   3. Key dibuang setelah sukses (201 atau 200 replay), atau saat user mengubah isi form.

/** UUID v4 baru, contoh "6f1c2b7e-8a3d-4f5e-9b1a-2c3d4e5f6a7b". */
export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}
