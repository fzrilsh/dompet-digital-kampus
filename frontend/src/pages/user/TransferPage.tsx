// Kirim saldo USER (wireframe 03 dan 03b): cari penerima (E4), nominal, catatan, konfirmasi, lalu Bayar (E5).
//
// Perilaku Bayar mengikuti RENCANA 11.2:
//   1. Idempotency-Key dibuat saat Bayar ditekan (crypto.randomUUID), disimpan di state.
//   2. Gagal jaringan/timeout -> dikirim ulang otomatis maks 2x dengan key yang sama (useCreateTransfer).
//   3. Key dibuang setelah sukses (201 atau 200 replay), atau saat penerima, nominal, atau catatan diubah.
//   4. Tombol Bayar nonaktif dan menampilkan "Memproses..." selama request berjalan.
//   5. 200 + Idempotent-Replayed: true ditampilkan sebagai transaksi berhasil.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCreateTransfer, useMyWallet, useRecipients } from '../../api/queries'
import type { Recipient, TransferResponse } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { formatDateTimeWib, formatRupiah } from '../../utils/format'
import { newIdempotencyKey } from '../../utils/idempotency'

// Batas dari kontrak API (E4, E5)
const MIN_AMOUNT = 1
const MAX_AMOUNT = 5_000_000
const MAX_NOTE = 140
const MAX_SEARCH = 50

const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** "15.000" atau "15000" -> 15000. Isian kosong -> null. */
function parseAmount(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  return digits === '' ? null : Number(digits)
}

/** Tunggu user berhenti mengetik sebentar sebelum mencari, supaya tidak request di setiap huruf. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

interface FieldErrors {
  recipient?: string
  amount?: string
}

export function TransferPage() {
  const wallet = useMyWallet()
  const transfer = useCreateTransfer()

  const [search, setSearch] = useState('')
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [amountText, setAmountText] = useState('')
  const [note, setNote] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  // Idempotency-Key untuk isi form saat ini. null = belum pernah menekan Bayar sejak form terakhir diubah.
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)
  // Hasil transfer yang berhasil (201 atau 200 replay)
  const [result, setResult] = useState<{ data: TransferResponse; replayed: boolean } | null>(null)

  // Guard sinkron anti klik ganda: state React baru berubah setelah render, ref berubah seketika
  const payingRef = useRef(false)

  const amount = parseAmount(amountText)

  /** Isi form berubah: key lama tidak boleh dipakai lagi (RENCANA 11.2 poin 3), error lama dihapus. */
  function onFormChange() {
    setIdempotencyKey(null)
    if (transfer.isError) transfer.reset()
  }

  function selectRecipient(next: Recipient) {
    if (next.id !== recipient?.id) onFormChange()
    setRecipient(next)
    // Kolom cari diisi username lengkap, daftar hasil ditutup (lihat RecipientPicker)
    setSearch(next.username)
    setFieldErrors((prev) => ({ ...prev, recipient: undefined }))
  }

  /** Mengetik lagi setelah memilih: pilihan dibatalkan dan pencarian dibuka lagi. */
  function changeSearch(value: string) {
    setSearch(value)
    if (recipient) {
      setRecipient(null)
      onFormChange()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: FieldErrors = {}
    if (!recipient) errors.recipient = 'Pilih penerima dulu.'
    if (amount === null || amount < MIN_AMOUNT) errors.amount = `Isi nominal minimal ${formatRupiah(MIN_AMOUNT)}.`
    else if (amount > MAX_AMOUNT) errors.amount = `Nominal maksimal ${formatRupiah(MAX_AMOUNT)}.`
    setFieldErrors(errors)
    if (errors.recipient || errors.amount) return
    setConfirmOpen(true)
  }

  function handlePay() {
    if (!recipient || amount === null || transfer.isPending || payingRef.current) return
    payingRef.current = true
    // Pakai key yang sudah ada (Bayar ulang setelah gagal jaringan), atau buat baru
    const key = idempotencyKey ?? newIdempotencyKey()
    setIdempotencyKey(key)
    const trimmedNote = note.trim()
    transfer.mutate(
      {
        req: { recipientUserId: recipient.id, amount, ...(trimmedNote ? { note: trimmedNote } : {}) },
        idempotencyKey: key,
      },
      {
        onSuccess: ({ transfer: data, replayed }) => {
          setIdempotencyKey(null)
          setConfirmOpen(false)
          setResult({ data, replayed })
        },
        // Error ditampilkan di form (kotak merah di atas tombol Kirim), key disimpan untuk Bayar ulang
        onError: () => setConfirmOpen(false),
        onSettled: () => {
          payingRef.current = false
        },
      },
    )
  }

  const balanceAfter = wallet.data && amount !== null ? wallet.data.balance - amount : null

  return (
    <section className="grid max-w-xl gap-4">
      <div className="grid gap-1">
        <h1 className="text-title font-semibold">Kirim saldo</h1>
        <p className="text-muted">
          {(wallet.isPending || (wallet.isError && wallet.isFetching)) && 'Memuat saldo...'}
          {wallet.data && (
            <>
              Saldo kamu:{' '}
              <span className="font-semibold text-ink tabular-nums">{formatRupiah(wallet.data.balance)}</span>
            </>
          )}
        </p>
        {wallet.isError && !wallet.isFetching && <ErrorBanner error={wallet.error} onRetry={() => wallet.refetch()} />}
      </div>

      {result ? (
        <TransferResult result={result} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="grid gap-5 rounded-card border border-line bg-surface p-5">
          <RecipientPicker
            search={search}
            onSearchChange={changeSearch}
            selected={recipient}
            onSelect={selectRecipient}
            error={fieldErrors.recipient}
          />

          <label className="grid gap-1">
            <span className="font-semibold">Nominal</span>
            <div className="flex min-h-11 items-center rounded-control border border-line bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
              <span className="pl-3 text-muted" aria-hidden="true">
                Rp
              </span>
              <input
                name="amount"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={amountText}
                onChange={(e) => {
                  const next = parseAmount(e.target.value)
                  // Maksimal 8 digit: cukup untuk menampilkan pesan "Nominal maksimal" kalau lewat batas
                  setAmountText(next === null ? '' : numberFormatter.format(Math.min(next, 99_999_999)))
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }))
                  onFormChange()
                }}
                aria-invalid={fieldErrors.amount ? true : undefined}
                aria-describedby="amount-hint"
                className="min-w-0 flex-1 bg-transparent px-2 py-2 tabular-nums outline-none"
              />
            </div>
            <span id="amount-hint" className={`text-sm ${fieldErrors.amount ? 'text-out' : 'text-muted'}`}>
              {fieldErrors.amount ?? `${formatRupiah(MIN_AMOUNT)} sampai ${formatRupiah(MAX_AMOUNT)}`}
            </span>
          </label>

          <label className="grid gap-1">
            <span className="font-semibold">Catatan (opsional)</span>
            <textarea
              name="note"
              rows={3}
              maxLength={MAX_NOTE}
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                onFormChange()
              }}
              aria-describedby="note-hint"
              className="resize-y rounded-control border border-line bg-surface px-3 py-2"
            />
            <span id="note-hint" className="text-sm text-muted">
              maks. {MAX_NOTE} karakter
            </span>
          </label>

          {/* Error dari backend, contoh "Saldo kamu Rp20.000, kurang untuk transfer Rp25.000." */}
          {transfer.isError && <ErrorBanner error={transfer.error} />}

          <button
            type="submit"
            disabled={transfer.isPending}
            className="min-h-11 rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            Kirim
          </button>
        </form>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi kirim saldo"
        confirmLabel="Bayar"
        pending={transfer.isPending}
        onConfirm={handlePay}
        onCancel={() => setConfirmOpen(false)}
        rows={[
          { label: 'Penerima', value: recipient ? `${recipient.fullName} (${recipient.username})` : '-' },
          {
            label: 'Nominal',
            value: <span className="font-bold tabular-nums">{amount !== null ? formatRupiah(amount) : '-'}</span>,
          },
          { label: 'Catatan', value: note.trim() || '-' },
          {
            label: 'Saldo setelah kirim',
            value: (
              <span className={`tabular-nums ${balanceAfter !== null && balanceAfter < 0 ? 'text-out' : ''}`}>
                {balanceAfter !== null ? formatRupiah(balanceAfter) : '-'}
              </span>
            ),
          },
        ]}
      />
    </section>
  )
}

interface RecipientPickerProps {
  search: string
  onSearchChange: (value: string) => void
  selected: Recipient | null
  onSelect: (recipient: Recipient) => void
  error?: string
}

/**
 * Kolom cari penerima + daftar hasil E4 (maks 10 akun, urut username).
 * Setelah penerima dipilih, daftar ditutup dan E4 tidak dipanggil sampai user mengetik lagi.
 */
function RecipientPicker({ search, onSearchChange, selected, onSelect, error }: RecipientPickerProps) {
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const recipients = useRecipients(debouncedSearch, !selected)
  const listId = useId()

  return (
    <div className="grid gap-1">
      <label htmlFor={`${listId}-search`} className="font-semibold">
        Penerima
      </label>
      <input
        id={`${listId}-search`}
        type="search"
        name="recipientSearch"
        autoComplete="off"
        autoCapitalize="none"
        maxLength={MAX_SEARCH}
        placeholder="Cari username atau nama"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-controls={selected ? undefined : listId}
        aria-invalid={error ? true : undefined}
        className="min-h-11 rounded-control border border-line bg-surface px-3"
      />

      {!selected && (
        <div
          id={listId}
          role="group"
          aria-label="Hasil pencarian penerima"
          className="rounded-control border border-line"
        >
          {(recipients.isPending || (recipients.isError && recipients.isFetching)) && (
            <p className="px-3 py-3 text-sm text-muted">Mencari penerima...</p>
          )}
          {recipients.isError && !recipients.isFetching && (
            <div className="p-2">
              <ErrorBanner error={recipients.error} onRetry={() => recipients.refetch()} />
            </div>
          )}
          {recipients.data && recipients.data.length === 0 && (
            <p className="px-3 py-3 text-sm text-muted">Tidak ada penerima yang cocok. Coba kata lain.</p>
          )}
          {recipients.data && recipients.data.length > 0 && (
            <ul className="max-h-60 overflow-y-auto">
              {recipients.data.map((item) => (
                <li key={item.id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-bg"
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-semibold">{item.username}</span>
                      <span className="text-muted"> · {item.fullName}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <span className="text-sm text-out">{error}</span>}
      {selected && !error && (
        <span className="text-sm text-muted">
          Kirim ke <span className="font-semibold text-ink">{selected.fullName}</span> ({selected.username})
        </span>
      )}
    </div>
  )
}

interface TransferResultProps {
  result: { data: TransferResponse; replayed: boolean }
}

/** Hasil transfer. 200 replay (request kembar) juga ditampilkan sebagai berhasil (RENCANA 11.2 poin 5). */
function TransferResult({ result }: TransferResultProps) {
  const { data, replayed } = result
  return (
    <div role="status" className="grid gap-4 rounded-card border border-line bg-surface p-5">
      <div className="grid gap-1">
        <h2 className="text-title font-semibold text-in">Saldo berhasil dikirim</h2>
        {replayed && (
          <p className="text-sm text-muted">Transaksi ini sudah tercatat sebelumnya, saldo hanya terpotong sekali.</p>
        )}
      </div>
      <dl className="grid">
        {[
          { label: 'Penerima', value: `${data.recipient.fullName} (${data.recipient.username})` },
          {
            label: 'Nominal',
            value: <span className="font-semibold text-out tabular-nums">- {formatRupiah(data.amount)}</span>,
          },
          { label: 'Catatan', value: data.note ?? '-' },
          { label: 'Waktu', value: formatDateTimeWib(data.createdAt) },
          {
            label: 'Saldo kamu sekarang',
            value: <span className="font-semibold tabular-nums">{formatRupiah(data.senderBalanceAfter)}</span>,
          },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0"
          >
            <dt className="shrink-0 text-muted">{row.label}</dt>
            <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid">
        <Link
          to="/app"
          className="flex min-h-11 items-center justify-center rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark"
        >
          Ke Dashboard
        </Link>
      </div>
    </div>
  )
}
