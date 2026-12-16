// Daftar pengguna ADMIN (wireframe 05): tabel semua user beserta saldo, pencarian, dan paging (E7).

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAdminUsers } from '../../api/queries'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Pagination } from '../../components/Pagination'
import { formatRupiah } from '../../utils/format'

const PAGE_SIZE = 20
const MAX_SEARCH = 50

export function UsersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(1)

  const users = useAdminUsers({
    ...(appliedSearch ? { search: appliedSearch } : {}),
    page,
    pageSize: PAGE_SIZE,
  })

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAppliedSearch(searchInput.trim())
    setPage(1)
  }

  function handleResetSearch() {
    setSearchInput('')
    setAppliedSearch('')
    setPage(1)
  }

  return (
    <section className="grid max-w-5xl gap-5">
      <div className="grid gap-1">
        <h1 className="text-title font-semibold">Daftar pengguna</h1>
        <p className="text-muted">Daftar seluruh akun beserta saldo dompetnya. Akun admin tidak memiliki dompet.</p>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-end gap-3">
        <label className="grid w-full min-w-0 flex-1 gap-1 sm:max-w-md sm:min-w-[16rem]">
          <span className="text-sm font-semibold">Cari pengguna</span>
          <div className="flex min-h-11 items-center rounded-control border border-line bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
            <input
              type="text"
              name="search"
              maxLength={MAX_SEARCH}
              placeholder="Username atau nama lengkap"
              value={searchInput}
              onChange={(e) => {
                const next = e.target.value
                setSearchInput(next)
                if (next === '' && appliedSearch !== '') {
                  setAppliedSearch('')
                  setPage(1)
                }
              }}
              className="min-w-0 flex-1 bg-transparent py-2 pr-2 pl-3 outline-none"
            />
            {(searchInput || appliedSearch) && (
              <button
                type="button"
                onClick={handleResetSearch}
                aria-label="Hapus pencarian"
                className="grid size-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:text-ink active:bg-bg"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        </label>

        <button
          type="submit"
          className="min-h-11 rounded-control bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary-dark active:opacity-90"
        >
          Cari
        </button>
      </form>

      {(users.isPending || (users.isError && users.isFetching)) && (
        <p className="text-muted">Memuat daftar pengguna...</p>
      )}

      {users.isError && !users.isFetching && <ErrorBanner error={users.error} onRetry={() => users.refetch()} />}

      {users.data && users.data.items.length === 0 && (
        <p className="rounded-card border border-line bg-surface p-5 text-muted">
          {appliedSearch
            ? `Tidak ada pengguna yang cocok dengan "${appliedSearch}". Coba kata lain.`
            : 'Belum ada pengguna terdaftar di sistem.'}
        </p>
      )}

      {users.data && users.data.items.length > 0 && (
        <div className="grid gap-3">
          <div
            className={`overflow-x-auto rounded-card border border-line bg-surface ${
              users.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            <table className="w-full min-w-[44rem] text-left">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Username
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Nama lengkap
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Saldo
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.data.items.map((item) => {
                  const canTopup = item.role === 'USER' && item.isActive
                  return (
                    <tr key={item.id} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">{item.username}</td>
                      <td className="max-w-56 px-4 py-3">
                        <span className="block truncate" title={item.fullName}>
                          {item.fullName}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-block rounded-full bg-primary-soft px-2 py-0.5 text-sm font-semibold text-primary">
                          {item.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-control px-2 py-0.5 text-sm font-semibold ${
                            item.isActive ? 'bg-in-soft text-in' : 'bg-out-soft text-out'
                          }`}
                        >
                          {item.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        {item.balance !== null ? (
                          <span className="font-semibold">{formatRupiah(item.balance)}</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canTopup ? (
                          <Link
                            to={`/admin/topup?userId=${encodeURIComponent(item.id)}`}
                            state={{ preselectedUser: item }}
                            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 transition-colors hover:text-primary-dark"
                          >
                            Top up
                          </Link>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={users.data.page}
            pageSize={users.data.pageSize}
            totalItems={users.data.totalItems}
            totalPages={users.data.totalPages}
            itemLabel="pengguna"
            isLoading={users.isPlaceholderData}
            onPageChange={setPage}
          />
        </div>
      )}
    </section>
  )
}
