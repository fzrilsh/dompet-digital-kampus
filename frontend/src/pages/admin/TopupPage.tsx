// Top up saldo ADMIN (wireframe 06 dan 06b): pilih user (E7), nominal, catatan, konfirmasi, lalu Top up (E8).
//
// Perilaku Idempotency-Key mengikuti kontrak API (Bagian 6) dan pola RENCANA 11.2:
//   1. Idempotency-Key dibuat saat konfirmasi Top up ditekan (crypto.randomUUID), disimpan di state.
//   2. Gagal jaringan/timeout -> dikirim ulang otomatis maks 2x dengan key yang sama (useCreateTopup).
//   3. Key dibuang setelah sukses (201 atau 200 replay), atau saat target user, nominal, atau catatan diubah.
//   4. Tombol Top up nonaktif dan menampilkan "Memproses..." selama request berjalan.
//   5. 200 + Idempotent-Replayed: true ditampilkan sebagai top up berhasil.

import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useCreateTopup } from '../../api/queries'
import type { AdminUser, TopupResponse } from '../../api/types'
import { AdminUserPicker } from '../../components/AdminUserPicker'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { formatDateTimeWib, formatIntegerId, formatRupiah, parseAmount } from '../../utils/format'
import { newIdempotencyKey } from '../../utils/idempotency'

// Batas dari kontrak API (K5, E8)
const MIN_AMOUNT = 1_000
const MAX_AMOUNT = 10_000_000
const MAX_NOTE = 140

interface FieldErrors {
  userId?: string
  amount?: string
}

interface LocationState {
  preselectedUser?: AdminUser
}

export function TopupPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const initialUserId = searchParams.get('userId') ?? ''
  const stateUser = (location.state as LocationState | null)?.preselectedUser
  const preselected = stateUser && stateUser.role === 'USER' && stateUser.isActive ? stateUser : null

  const topup = useCreateTopup()

  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(preselected)
  const [userSearchText, setUserSearchText] = useState(
    preselected ? `${preselected.fullName} (${preselected.username})` : '',
  )
  const [amountText, setAmountText] = useState('')
  const [note, setNote] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)
  const [result, setResult] = useState<{ data: TopupResponse; replayed: boolean } | null>(null)

  // Guard sinkron anti klik ganda
  const submittingRef = useRef(false)
  const amount = parseAmount(amountText)

  function onFormChange() {
    setIdempotencyKey(null)
    if (topup.isError) topup.reset()
  }

  function handleSelectUser(user: AdminUser | null) {
    if (user?.id !== selectedUser?.id) onFormChange()
    setSelectedUser(user)
    setUserSearchText(user ? `${user.fullName} (${user.username})` : '')
    setFieldErrors((prev) => ({ ...prev, userId: undefined }))
  }

  function handleUserSearchChange(text: string) {
    setUserSearchText(text)
    setFieldErrors((prev) => ({ ...prev, userId: undefined }))
    if (selectedUser) {
      setSelectedUser(null)
      onFormChange()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: FieldErrors = {}
    if (!selectedUser) errors.userId = 'Pilih pengguna tujuan dari daftar hasil pencarian.'
    if (amount === null || amount < MIN_AMOUNT) errors.amount = `Isi nominal minimal ${formatRupiah(MIN_AMOUNT)}.`
    else if (amount > MAX_AMOUNT) errors.amount = `Nominal maksimal ${formatRupiah(MAX_AMOUNT)}.`
    setFieldErrors(errors)
    if (errors.userId || errors.amount) return
    setConfirmOpen(true)
  }

  function handleConfirmTopup() {
    if (!selectedUser || amount === null || topup.isPending || submittingRef.current) return
    submittingRef.current = true
    const key = idempotencyKey ?? newIdempotencyKey()
    setIdempotencyKey(key)
    const trimmedNote = note.trim()
    topup.mutate(
      {
        req: { userId: selectedUser.id, amount, ...(trimmedNote ? { note: trimmedNote } : {}) },
        idempotencyKey: key,
      },
      {
        onSuccess: ({ topup: data, replayed }) => {
          setIdempotencyKey(null)
          setConfirmOpen(false)
          setSelectedUser((prev) => (prev && prev.id === data.user.id ? { ...prev, balance: data.balanceAfter } : prev))
          setResult({ data, replayed })
        },
        onError: () => setConfirmOpen(false),
        onSettled: () => {
          submittingRef.current = false
        },
      },
    )
  }

  function handleTopupAgain() {
    setResult(null)
    setAmountText('')
    setNote('')
    setFieldErrors({})
    setIdempotencyKey(null)
    topup.reset()
  }

  const balanceAfter =
    selectedUser && selectedUser.balance !== null && amount !== null ? selectedUser.balance + amount : null

  return (
    <section className="grid max-w-xl gap-4">
      <div className="grid gap-1">
        <h1 className="text-title font-semibold">Top up saldo</h1>
        <p className="text-muted">Tambah saldo ke dompet pengguna aktif.</p>
      </div>

      {result ? (
        <TopupResult result={result} onTopupAgain={handleTopupAgain} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="grid gap-5 rounded-card border border-line bg-surface p-5">
          <AdminUserPicker
            search={userSearchText}
            selected={selectedUser}
            placeholder="Cari username atau nama pengguna"
            onlyActiveUsers
            rightMeta="balance"
            keepOpenOnClear
            fallbackUserId={!preselected ? initialUserId : ''}
            error={fieldErrors.userId}
            hint={
              selectedUser && selectedUser.balance !== null ? (
                <>
                  Saldo saat ini:{' '}
                  <span className="font-semibold text-ink tabular-nums">{formatRupiah(selectedUser.balance)}</span>
                </>
              ) : (
                'Hanya akun aktif dengan role USER yang dapat menerima top up.'
              )
            }
            onSearchChange={handleUserSearchChange}
            onSelect={handleSelectUser}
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
                  // Maksimal 9 digit agar pesan "Nominal maksimal" tetap muncul jika lewat Rp 10.000.000
                  setAmountText(next === null ? '' : formatIntegerId(Math.min(next, 999_999_999)))
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }))
                  onFormChange()
                }}
                aria-invalid={fieldErrors.amount ? true : undefined}
                aria-describedby="topup-amount-hint"
                className="min-w-0 flex-1 bg-transparent px-2 py-2 tabular-nums outline-none"
              />
            </div>
            <span id="topup-amount-hint" className={`text-sm ${fieldErrors.amount ? 'text-out' : 'text-muted'}`}>
              {fieldErrors.amount ?? `${formatRupiah(MIN_AMOUNT)} sampai ${formatRupiah(MAX_AMOUNT)}`}
            </span>
          </label>

          <label className="grid gap-1">
            <span className="font-semibold">Catatan (opsional)</span>
            <textarea
              name="note"
              rows={3}
              maxLength={MAX_NOTE}
              placeholder="Contoh: Setor tunai loket"
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                onFormChange()
              }}
              aria-describedby="topup-note-hint"
              className="resize-y rounded-control border border-line bg-surface px-3 py-2"
            />
            <span id="topup-note-hint" className="text-sm text-muted">
              maks. {MAX_NOTE} karakter
            </span>
          </label>

          {topup.isError && <ErrorBanner error={topup.error} />}

          <button
            type="submit"
            disabled={topup.isPending}
            className="min-h-11 rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark active:opacity-90 disabled:opacity-60"
          >
            Top up
          </button>
        </form>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi top up"
        confirmLabel="Top up"
        pending={topup.isPending}
        onConfirm={handleConfirmTopup}
        onCancel={() => setConfirmOpen(false)}
        rows={[
          { label: 'Pengguna', value: selectedUser ? `${selectedUser.fullName} (${selectedUser.username})` : '-' },
          {
            label: 'Nominal',
            value: (
              <span className="font-bold text-in tabular-nums">
                {amount !== null ? `+ ${formatRupiah(amount)}` : '-'}
              </span>
            ),
          },
          { label: 'Catatan', value: note.trim() || '-' },
          {
            label: 'Saldo setelah top up',
            value: (
              <span className="font-semibold tabular-nums">
                {balanceAfter !== null ? formatRupiah(balanceAfter) : '-'}
              </span>
            ),
          },
        ]}
      />
    </section>
  )
}

interface TopupResultProps {
  result: { data: TopupResponse; replayed: boolean }
  onTopupAgain: () => void
}

function TopupResult({ result, onTopupAgain }: TopupResultProps) {
  const { data, replayed } = result
  return (
    <div role="status" className="grid gap-4 rounded-card border border-line bg-surface p-5">
      <div className="grid gap-1">
        <h2 className="text-title font-semibold text-in">Top up berhasil</h2>
        {replayed && (
          <p className="text-sm text-muted">Top up ini sudah tercatat sebelumnya, saldo hanya bertambah sekali.</p>
        )}
      </div>

      <dl className="grid">
        {[
          { label: 'Pengguna', value: `${data.user.fullName} (${data.user.username})` },
          {
            label: 'Nominal',
            value: <span className="font-semibold text-in tabular-nums">+ {formatRupiah(data.amount)}</span>,
          },
          { label: 'Catatan', value: data.note ?? '-' },
          { label: 'Waktu', value: formatDateTimeWib(data.createdAt) },
          {
            label: 'Saldo sekarang',
            value: <span className="font-semibold tabular-nums">{formatRupiah(data.balanceAfter)}</span>,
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onTopupAgain}
          className="min-h-11 rounded-control border border-line px-4 font-semibold text-ink transition-colors hover:bg-bg active:bg-line"
        >
          Top up lagi
        </button>
        <Link
          to="/admin"
          className="flex min-h-11 items-center justify-center rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-dark active:opacity-90"
        >
          Ke Daftar pengguna
        </Link>
      </div>
    </div>
  )
}
