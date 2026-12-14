//Jumlah uang dengan tanda + / - dan warna masuk/keluar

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
