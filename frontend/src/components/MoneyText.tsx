// Jumlah uang dengan tanda + / - dan warna masuk/keluar (DESIGN.md: motif identitas).
// Warna tidak berdiri sendiri: selalu ada tanda + atau - di depan angka.

import { formatRupiah } from '../utils/format'

interface Props {
  amount: number
  direction: 'IN' | 'OUT'
  className?: string
}

export function MoneyText({ amount, direction, className = '' }: Props) {
  const isIn = direction === 'IN'
  return (
    <span className={`font-semibold whitespace-nowrap tabular-nums ${isIn ? 'text-in' : 'text-out'} ${className}`}>
      {isIn ? '+' : '-'} {formatRupiah(amount)}
    </span>
  )
}
