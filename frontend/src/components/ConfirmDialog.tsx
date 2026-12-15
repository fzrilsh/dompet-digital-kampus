// Kotak konfirmasi sebelum uang berpindah (wireframe 03b dan 06b).
// Memakai <dialog> bawaan browser: fokus terkunci di dalam kotak dan bisa ditutup dengan Escape.
// Selama request berjalan (`pending`), kotak tidak bisa ditutup dan tombol konfirmasi nonaktif.

import { useEffect, useId, useRef, type ReactNode } from 'react'

export interface ConfirmRow {
  label: string
  value: ReactNode
}

interface Props {
  open: boolean
  title: string
  rows: ConfirmRow[]
  confirmLabel: string
  pending: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, rows, confirmLabel, pending, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape: tutup kotak, kecuali sedang memproses
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-card border border-line bg-surface p-0 text-ink"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id={titleId} className="text-title font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          aria-label="Tutup"
          className="grid size-11 shrink-0 place-items-center rounded-control transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <dl className="px-5 py-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0"
          >
            <dt className="shrink-0 text-muted">{row.label}</dt>
            <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{row.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-2 gap-3 px-5 pt-2 pb-5">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="min-h-11 rounded-control border border-line px-4 font-semibold transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-60"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          aria-busy={pending}
          className="min-h-11 rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
