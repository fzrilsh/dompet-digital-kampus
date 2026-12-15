// Dashboard USER (wireframe 02): saldo (E3) + 5 transaksi terakhir (E6 pageSize=5) + tombol Kirim saldo.

import { Link } from 'react-router-dom'
import { useMyTransactions, useMyWallet } from '../../api/queries'
import { ErrorBanner } from '../../components/ErrorBanner'
import { MoneyText } from '../../components/MoneyText'
import { formatDateTimeWib, formatRupiah, transactionTypeLabel } from '../../utils/format'

const RECENT_COUNT = 5

export function DashboardPage() {
  return (
    <section className="grid max-w-5xl gap-6">
      <h1 className="text-title font-semibold">Dashboard</h1>
      <BalanceCard />
      <RecentTransactions />
    </section>
  )
}

function BalanceCard() {
  const wallet = useMyWallet()

  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="grid min-w-0 gap-1">
        <p className="text-sm text-muted">Saldo kamu</p>
        {(wallet.isPending || (wallet.isError && wallet.isFetching)) && (
          <p className="flex min-h-11 items-center text-muted">Memuat saldo...</p>
        )}
        {wallet.isError && !wallet.isFetching && <ErrorBanner error={wallet.error} onRetry={() => wallet.refetch()} />}
        {wallet.data && <p className="text-saldo font-bold tabular-nums">{formatRupiah(wallet.data.balance)}</p>}
      </div>
      <Link
        to="/app/transfer"
        className="flex min-h-11 shrink-0 items-center justify-center rounded-control bg-primary px-6 font-semibold text-white transition-colors hover:bg-primary-dark"
      >
        Kirim saldo
      </Link>
    </div>
  )
}

function RecentTransactions() {
  const transactions = useMyTransactions(1, RECENT_COUNT)

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">{RECENT_COUNT} transaksi terakhir</h2>
        <Link to="/app/history" className="text-sm text-primary underline underline-offset-2">
          Lihat semua riwayat
        </Link>
      </div>

      {(transactions.isPending || (transactions.isError && transactions.isFetching)) && (
        <p className="text-muted">Memuat transaksi...</p>
      )}
      {transactions.isError && !transactions.isFetching && (
        <ErrorBanner error={transactions.error} onRetry={() => transactions.refetch()} />
      )}
      {transactions.data && transactions.data.items.length === 0 && (
        <p className="rounded-card border border-line bg-surface p-5 text-muted">
          Belum ada transaksi. Minta admin top up atau terima transfer dari teman.
        </p>
      )}
      {transactions.data && transactions.data.items.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[40rem] text-left">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Waktu
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Jenis
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Ke / Dari
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Catatan
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.data.items.map((tx) => (
                <tr key={tx.transactionId} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatDateTimeWib(tx.createdAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{transactionTypeLabel(tx)}</td>
                  <td className="max-w-56 px-4 py-3">
                    {tx.counterparty ? (
                      <span
                        className="block truncate"
                        title={`${tx.counterparty.fullName} (${tx.counterparty.username})`}
                      >
                        {tx.direction === 'IN' ? 'Dari: ' : 'Ke: '}
                        {tx.counterparty.fullName}
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="max-w-64 px-4 py-3">
                    {tx.note ? (
                      <span className="block truncate" title={tx.note}>
                        {tx.note}
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <MoneyText amount={tx.amount} direction={tx.direction} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
