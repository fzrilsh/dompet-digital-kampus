import type { MyTransaction } from '../api/types'

// Format angka dan waktu untuk ditampilkan ke user (RENCANA 11.3).
// - Uang dari backend selalu integer rupiah, contoh 15000 -> "Rp 15.000"
// - Waktu dari backend selalu ISO-8601 UTC, ditampilkan dalam WIB (Asia/Jakarta)

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const integerFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
})

const wibFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** 15000 -> "Rp 15.000" */
export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount)
}

/** 15000 -> "15.000" (tanpa simbol Rp, untuk input nominal) */
export function formatIntegerId(amount: number): string {
  return integerFormatter.format(amount)
}

/** "15.000" atau "15000" -> 15000. Isian kosong -> null. */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  return digits === '' ? null : Number(digits)
}

/** "2026-12-10T03:15:00Z" -> "10 Des 2026, 10.15 WIB" */
export function formatDateTimeWib(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  return `${wibFormatter.format(date)} WIB`
}

/** TRANSFER keluar -> "Kirim saldo", TRANSFER masuk -> "Terima saldo", TOPUP -> "Top up" */
export function transactionTypeLabel(tx: Pick<MyTransaction, 'type' | 'direction'>): string {
  if (tx.type === 'TOPUP') return 'Top up'
  return tx.direction === 'OUT' ? 'Kirim saldo' : 'Terima saldo'
}
