// Semua transaksi ADMIN (wireframe 07): filter tipe, pengguna, tanggal WIB inklusif, dan paging (E9).

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useAdminTransactions } from '../../api/queries'
import type { AdminTransactionFilter, AdminUser, TransactionType } from '../../api/types'
import { AdminUserPicker } from '../../components/AdminUserPicker'
import { ErrorBanner } from '../../components/ErrorBanner'
import { MoneyText } from '../../components/MoneyText'
import { Pagination } from '../../components/Pagination'
import { formatDateTimeWib, formatRupiah } from '../../utils/format'

const PAGE_SIZE = 20

interface FilterDraft {
  type: '' | TransactionType
  userId: string
  from: string
  to: string
}

const EMPTY_FILTER: FilterDraft = {
  type: '',
  userId: '',
  from: '',
  to: '',
}

export function AdminTransactionsPage() {
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_FILTER)
  const [applied, setApplied] = useState<FilterDraft>(EMPTY_FILTER)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [userSearchText, setUserSearchText] = useState('')
  const [filterError, setFilterError] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const queryParams: AdminTransactionFilter = {
    ...(applied.type ? { type: applied.type } : {}),
    ...(applied.userId ? { userId: applied.userId } : {}),
    ...(applied.from ? { from: applied.from } : {}),
    ...(applied.to ? { to: applied.to } : {}),
    page,
    pageSize: PAGE_SIZE,
  }

  const transactions = useAdminTransactions(queryParams)

  const hasActiveFilter = Boolean(applied.type || applied.userId || applied.from || applied.to)

  function handleSelectUser(user: AdminUser | null) {
    setSelectedUser(user)
    setUserSearchText(user ? user.username : '')
    setDraft((prev) => ({ ...prev, userId: user?.id ?? '' }))
    setFilterError(null)
  }

  function handleUserSearchChange(text: string) {
    setUserSearchText(text)
    setFilterError(null)
    if (selectedUser) {
      setSelectedUser(null)
      setDraft((prev) => ({ ...prev, userId: '' }))
    }
  }

  function handleApplyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (userSearchText.trim() && !selectedUser) {
      setFilterError('Pilih salah satu pengguna dari daftar hasil pencarian, atau hapus teks pencarian.')
      return
    }
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError('Tanggal "Dari" tidak boleh lebih besar dari tanggal "Sampai".')
      return
    }
    setFilterError(null)
    setApplied(draft)
    setPage(1)
  }

  function handleResetFilter() {
    setDraft(EMPTY_FILTER)
    setApplied(EMPTY_FILTER)
    setSelectedUser(null)
    setUserSearchText('')
    setFilterError(null)
    setPage(1)
  }

  return (
    <section className="grid max-w-6xl gap-5">
      <div className="grid gap-1">
        <h1 className="text-title font-semibold">Semua transaksi</h1>
        <p className="text-muted">Seluruh transaksi transfer dan top up di sistem, urut dari yang terbaru (WIB).</p>
      </div>

      <form
        onSubmit={handleApplyFilter}
        noValidate
        className="grid gap-4 rounded-card border border-line bg-surface p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <TransactionTypePicker
            value={draft.type}
            onChange={(nextType) => setDraft((prev) => ({ ...prev, type: nextType }))}
          />

          <AdminUserPicker
            search={userSearchText}
            selected={selectedUser}
            placeholder="Semua pengguna"
            labelSize="sm"
            allowAllOption
            rightMeta="role"
            onSearchChange={handleUserSearchChange}
            onSelect={handleSelectUser}
          />

          <label className="grid min-w-0 gap-1">
            <span className="text-sm font-semibold">Dari tanggal</span>
            <input
              type="date"
              name="from"
              value={draft.from}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, from: e.target.value }))
                setFilterError(null)
              }}
              aria-invalid={filterError ? true : undefined}
              className={`min-h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 ${
                draft.from ? 'text-ink' : 'text-muted'
              }`}
            />
          </label>

          <label className="grid min-w-0 gap-1">
            <span className="text-sm font-semibold">Sampai tanggal</span>
            <input
              type="date"
              name="to"
              value={draft.to}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, to: e.target.value }))
                setFilterError(null)
              }}
              aria-invalid={filterError ? true : undefined}
              className={`min-h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 ${
                draft.to ? 'text-ink' : 'text-muted'
              }`}
            />
          </label>
        </div>

        {filterError && (
          <p role="alert" className="text-sm font-semibold text-out">
            {filterError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="min-h-11 rounded-control bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-dark active:opacity-90"
          >
            Terapkan
          </button>
          <button
            type="button"
            onClick={handleResetFilter}
            className="min-h-11 rounded-control border border-line bg-surface px-4 font-semibold text-ink transition-colors hover:bg-bg active:bg-line"
          >
            Reset
          </button>
        </div>
      </form>

      {(transactions.isPending || (transactions.isError && transactions.isFetching)) && (
        <p className="text-muted">Memuat transaksi...</p>
      )}

      {transactions.isError && !transactions.isFetching && (
        <ErrorBanner error={transactions.error} onRetry={() => transactions.refetch()} />
      )}

      {transactions.data && transactions.data.items.length === 0 && (
        <p className="rounded-card border border-line bg-surface p-5 text-muted">
          {hasActiveFilter
            ? 'Tidak ada transaksi yang cocok dengan filter ini. Ubah kriteria atau klik Reset.'
            : 'Belum ada transaksi di sistem.'}
        </p>
      )}

      {transactions.data && transactions.data.items.length > 0 && (
        <div className="grid gap-3">
          <div
            className={`overflow-x-auto rounded-card border border-line bg-surface ${
              transactions.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            <table className="w-full min-w-[52rem] text-left">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Waktu
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Tipe
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Pengirim
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Penerima
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Oleh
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
                  const isTopup = tx.type === 'TOPUP'
                  return (
                    <tr key={tx.transactionId} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatDateTimeWib(tx.createdAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-control px-2 py-0.5 text-sm font-semibold ${
                            isTopup ? 'bg-in-soft text-in' : 'bg-primary-soft text-primary'
                          }`}
                        >
                          {isTopup ? 'Top up' : 'Transfer'}
                        </span>
                      </td>
                      <td className="max-w-44 px-4 py-3">
                        {tx.sender ? (
                          <span className="block truncate" title={`${tx.sender.fullName} (${tx.sender.username})`}>
                            {tx.sender.username}
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="max-w-44 px-4 py-3">
                        <span className="block truncate" title={`${tx.receiver.fullName} (${tx.receiver.username})`}>
                          {tx.receiver.username}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{tx.initiatedBy.username}</td>
                      <td className="max-w-56 px-4 py-3">
                        {tx.note ? (
                          <span className="block truncate" title={tx.note}>
                            {tx.note}
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isTopup ? (
                          <MoneyText amount={tx.amount} direction="IN" />
                        ) : (
                          <span className="font-semibold whitespace-nowrap tabular-nums">
                            {formatRupiah(tx.amount)}
                          </span>
                        )}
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

const TYPE_OPTIONS: Array<{ value: '' | TransactionType; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'TOPUP', label: 'Top up' },
]

interface TransactionTypePickerProps {
  value: '' | TransactionType
  onChange: (value: '' | TransactionType) => void
}

/** Dropdown tipe transaksi dengan gaya konsisten terhadap AdminUserPicker (tanpa menu biru bawaan OS). */
function TransactionTypePicker({ value, onChange }: TransactionTypePickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonId = useId()
  const listId = useId()

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const activeLabel = TYPE_OPTIONS.find((opt) => opt.value === value)?.label ?? 'Semua'

  return (
    <div
      ref={containerRef}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
        }
      }}
      className="relative grid min-w-0 gap-1"
    >
      <label htmlFor={buttonId} className="text-sm font-semibold">
        Tipe
      </label>

      <button
        id={buttonId}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
        }}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className={`flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-control border border-line bg-surface pl-3 text-left transition-colors hover:bg-bg/40 ${
          value ? 'text-ink' : 'text-muted'
        }`}
      >
        <span className="min-w-0 truncate">{activeLabel}</span>
        <span className="grid size-11 shrink-0 place-items-center text-muted" aria-hidden="true">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={listId}
          role="group"
          aria-label="Pilihan tipe transaksi"
          className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-control border border-line bg-surface"
        >
          <ul>
            {TYPE_OPTIONS.map((opt) => {
              const isSelected = value === opt.value
              return (
                <li key={opt.value || 'ALL'} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value)
                      setOpen(false)
                    }}
                    className={`flex min-h-11 w-full items-center px-3 py-2 text-left text-sm transition-colors hover:bg-bg active:bg-line ${
                      isSelected ? 'bg-primary-soft font-semibold text-primary' : 'text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
