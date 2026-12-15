// Riwayat transaksi USER (wireframe 04): tabel IN/OUT dengan paging (E6).

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMyTransactions } from '../../api/queries'
import { ErrorBanner } from '../../components/ErrorBanner'
import { MoneyText } from '../../components/MoneyText'
import { Pagination } from '../../components/Pagination'
import { formatDateTimeWib, transactionTypeLabel } from '../../utils/format'

const PAGE_SIZE = 20

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const transactions = useMyTransactions(page, PAGE_SIZE)

  return (
    <section className="grid max-w-5xl gap-5">
      <div className="grid gap-1">
        <h1 className="text-title font-semibold">Riwayat transaksi</h1>
        <p className="text-muted">Semua uang masuk dan keluar di dompet kamu, urut dari yang terbaru.</p>
      </div>

      {(transactions.isPending || (transactions.isError && transactions.isFetching)) && (
        <p className="text-muted">Memuat riwayat transaksi...</p>
      )}

      {transactions.isError && !transactions.isFetching && (
        <ErrorBanner error={transactions.error} onRetry={() => transactions.refetch()} />
      )}

      {transactions.data && transactions.data.items.length === 0 && (
        <div className="grid gap-3 rounded-card border border-line bg-surface p-5">
          <p className="text-muted">
            Belum ada transaksi. Minta admin top up atau terima transfer dari teman untuk mulai memakai dompet.
          </p>
          <div>
            <Link
              to="/app"
              className="inline-flex min-h-11 items-center rounded-control border border-line px-4 text-sm font-semibold text-ink transition-colors hover:bg-bg active:bg-line"
            >
              Kembali ke Dashboard
            </Link>
          </div>
        </div>
      )}

      {transactions.data && transactions.data.items.length > 0 && (
        <div className="grid gap-3">
          <div
            className={`overflow-x-auto rounded-card border border-line bg-surface ${
              transactions.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            <table className="w-full min-w-[44rem] text-left">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Waktu
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Jenis
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Arah
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Lawan transaksi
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
                {transactions.data.items.map((tx) => {
                  const isIn = tx.direction === 'IN'
                  return (
                    <tr key={tx.transactionId} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatDateTimeWib(tx.createdAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{transactionTypeLabel(tx)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-control px-2 py-0.5 text-sm font-semibold ${
                            isIn ? 'bg-in-soft text-in' : 'bg-out-soft text-out'
                          }`}
                        >
                          {isIn ? 'Masuk (IN)' : 'Keluar (OUT)'}
                        </span>
                      </td>
                      <td className="max-w-56 px-4 py-3">
                        {tx.counterparty ? (
                          <span
                            className="block truncate"
                            title={`${tx.counterparty.fullName} (${tx.counterparty.username})`}
                          >
                            {tx.counterparty.fullName}{' '}
                            <span className="text-sm text-muted">({tx.counterparty.username})</span>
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
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={transactions.data.page}
            pageSize={transactions.data.pageSize}
            totalItems={transactions.data.totalItems}
            totalPages={transactions.data.totalPages}
            itemLabel="transaksi"
            isLoading={transactions.isPlaceholderData}
            onPageChange={setPage}
          />
        </div>
      )}
    </section>
  )
}
