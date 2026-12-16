// Navigasi halaman standar untuk tabel dengan PagedResult (E6, E7, E9).

interface PaginationProps {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  /** Nama satuan untuk ringkasan, contoh "transaksi" atau "pengguna". */
  itemLabel: string
  /** True saat data halaman baru sedang dimuat di latar (keepPreviousData). */
  isLoading?: boolean
  onPageChange: (nextPage: number) => void
}

/** Menghasilkan daftar nomor halaman dengan ellipsis ('...') jika halaman banyak. */
function buildPageNumbers(current: number, total: number): Array<number | '...'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }

  const pages: Array<number | '...'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) pages.push('...')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push('...')
  pages.push(total)

  return pages
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  itemLabel,
  isLoading = false,
  onPageChange,
}: PaginationProps) {
  if (totalItems === 0) return null

  const safeTotalPages = Math.max(1, totalPages)
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, totalItems)
  const pages = buildPageNumbers(page, safeTotalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <p className="text-sm text-muted tabular-nums">
        Menampilkan {from}-{to} dari {totalItems} {itemLabel}
        {isLoading ? ' (memuat...)' : ''}
      </p>

      {safeTotalPages > 1 && (
        <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1 || isLoading}
            aria-label="Halaman sebelumnya"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-surface px-3 text-sm font-semibold text-ink transition-colors hover:bg-bg active:bg-line disabled:opacity-50"
          >
            Sebelumnya
          </button>

          {pages.map((entry, idx) =>
            entry === '...' ? (
              <span key={`ellipsis-${idx}`} className="px-2 text-sm text-muted" aria-hidden="true">
                ...
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => {
                  if (entry !== page) onPageChange(entry)
                }}
                disabled={isLoading}
                aria-current={entry === page ? 'page' : undefined}
                aria-label={`Halaman ${entry}`}
                className={`flex min-h-11 min-w-11 items-center justify-center rounded-control border px-3 text-sm font-semibold tabular-nums transition-colors ${
                  entry === page
                    ? 'cursor-default border-primary bg-primary text-white'
                    : 'border-line bg-surface text-ink hover:bg-bg active:bg-line disabled:opacity-50'
                }`}
              >
                {entry}
              </button>
            ),
          )}

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= safeTotalPages || isLoading}
            aria-label="Halaman berikutnya"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-surface px-3 text-sm font-semibold text-ink transition-colors hover:bg-bg active:bg-line disabled:opacity-50"
          >
            Berikutnya
          </button>
        </nav>
      )}
    </div>
  )
}
