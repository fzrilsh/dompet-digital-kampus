// Kotak merah untuk menampilkan error dari backend (ProblemDetails) atau error jaringan.
// Pakai di halaman mana pun: <ErrorBanner error={mutation.error} onRetry={() => query.refetch()} />

import { parseApiError } from '../api/errors'

interface Props {
  error: unknown
  /** Kalau diisi, muncul tombol "Coba lagi" */
  onRetry?: () => void
}

export function ErrorBanner({ error, onRetry }: Props) {
  const { message, fieldErrors } = parseApiError(error)
  return (
    <div role="alert" className="rounded-control border border-out bg-out-soft px-4 py-3 text-out">
      <p className="font-semibold">{message}</p>
      {fieldErrors.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-sm">
          {fieldErrors.map((msg, index) => (
            <li key={`${index}-${msg}`}>{msg}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 min-h-11 rounded-control border border-out px-3 text-sm font-semibold transition-colors hover:bg-surface"
        >
          Coba lagi
        </button>
      )}
    </div>
  )
}
