// Searchable user picker server-side lewat E7 (`GET /api/admin/users?search=&page=1&pageSize=10`).
// Dipakai bersama oleh halaman Semua transaksi (filter opsional semua role) dan Top up (wajib USER aktif).

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAdminUsers } from '../api/queries'
import type { AdminUser } from '../api/types'
import { formatRupiah } from '../utils/format'

const PICKER_PAGE_SIZE = 10
const MAX_SEARCH = 50

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

function isEligibleTopupUser(user: AdminUser | undefined): user is AdminUser {
  return Boolean(user && user.role === 'USER' && user.isActive)
}

export interface AdminUserPickerProps {
  search: string
  selected: AdminUser | null
  onSearchChange: (value: string) => void
  onSelect: (user: AdminUser | null) => void
  placeholder?: string
  labelSize?: 'sm' | 'base'
  /** Hanya tampilkan akun aktif ber-role USER (BR-02, BR-05). */
  onlyActiveUsers?: boolean
  /** Tampilkan opsi "Semua pengguna" di baris pertama. */
  allowAllOption?: boolean
  /** Info tambahan di kanan tiap item daftar hasil. */
  rightMeta?: 'role' | 'balance'
  /** Biarkan dropdown tetap terbuka setelah klik tombol hapus (×). */
  keepOpenOnClear?: boolean
  /** Fallback UUID dari ?userId= jika halaman dibuka langsung tanpa router state. */
  fallbackUserId?: string
  error?: string
  hint?: ReactNode
}

export function AdminUserPicker({
  search,
  selected,
  onSearchChange,
  onSelect,
  placeholder = 'Cari username atau nama pengguna',
  labelSize = 'base',
  onlyActiveUsers = false,
  allowAllOption = false,
  rightMeta = 'role',
  keepOpenOnClear = false,
  fallbackUserId = '',
  error,
  hint,
}: AdminUserPickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const appliedFallbackRef = useRef(false)
  const inputId = useId()
  const listId = useId()
  const hintId = useId()

  // Saat user sudah terpilih, tidak perlu query ulang sampai admin mengetik lagi
  const debouncedSearch = useDebouncedValue(selected ? '' : search.trim(), 250)
  const users = useAdminUsers({
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    page: 1,
    pageSize: PICKER_PAGE_SIZE,
  })

  const rawItems = users.data?.items ?? []
  const items = onlyActiveUsers ? rawItems.filter(isEligibleTopupUser) : rawItems

  useEffect(() => {
    if (!fallbackUserId || appliedFallbackRef.current || selected || !users.data) return
    const match = users.data.items.find((u) => u.id === fallbackUserId && (!onlyActiveUsers || isEligibleTopupUser(u)))
    appliedFallbackRef.current = true
    if (match) onSelect(match)
  }, [fallbackUserId, onlyActiveUsers, selected, users.data, onSelect])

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

  const hasHintArea = Boolean(error || hint)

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
      <label htmlFor={inputId} className={labelSize === 'sm' ? 'text-sm font-semibold' : 'font-semibold'}>
        Pengguna
      </label>

      <div className="flex min-h-11 w-full min-w-0 items-center rounded-control border border-line bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
        <input
          id={inputId}
          type="text"
          name="userSearch"
          autoComplete="off"
          autoCapitalize="none"
          maxLength={MAX_SEARCH}
          placeholder={placeholder}
          value={search}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onSearchChange(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false)
          }}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasHintArea ? hintId : undefined}
          className="min-w-0 flex-1 bg-transparent py-2 pr-2 pl-3 text-ink outline-none placeholder:text-muted"
        />
        {search || selected ? (
          <button
            type="button"
            onClick={() => {
              onSelect(null)
              setOpen(keepOpenOnClear)
            }}
            aria-label="Hapus pilihan pengguna"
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
        ) : (
          <span className="pointer-events-none grid size-11 shrink-0 place-items-center text-muted" aria-hidden="true">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}
      </div>

      {open && (
        <div
          id={listId}
          role="group"
          aria-label="Hasil pencarian pengguna"
          className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-control border border-line bg-surface"
        >
          {(users.isPending || (users.isError && users.isFetching)) && (
            <p className="px-3 py-3 text-sm text-muted">Mencari pengguna...</p>
          )}

          {users.isError && !users.isFetching && (
            <div role="alert" className="grid gap-1 px-3 py-2 text-sm text-out">
              <span>Gagal memuat daftar pengguna.</span>
              <div>
                <button
                  type="button"
                  onClick={() => users.refetch()}
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 hover:text-ink"
                >
                  Coba lagi
                </button>
              </div>
            </div>
          )}

          {users.data && items.length === 0 && (
            <p className="px-3 py-3 text-sm text-muted">
              {onlyActiveUsers
                ? 'Tidak ada pengguna aktif yang cocok. Coba kata lain.'
                : 'Tidak ada pengguna yang cocok.'}
            </p>
          )}

          {users.data && items.length > 0 && (
            <ul className="max-h-60 overflow-y-auto">
              {allowAllOption && (
                <li className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(null)
                      setOpen(false)
                    }}
                    className={`flex min-h-11 w-full items-center px-3 py-2 text-left text-sm transition-colors hover:bg-bg active:bg-line ${
                      !selected ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'
                    }`}
                  >
                    Semua pengguna
                  </button>
                </li>
              )}

              {items.map((item) => {
                const isSelected = selected?.id === item.id
                return (
                  <li key={item.id} className="border-b border-line last:border-b-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item)
                        setOpen(false)
                      }}
                      className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-bg active:bg-line ${
                        isSelected ? 'bg-primary-soft text-primary' : ''
                      }`}
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-semibold">{item.username}</span>
                        <span className="text-muted"> · {item.fullName}</span>
                      </span>
                      {rightMeta === 'balance' ? (
                        item.balance !== null && (
                          <span className="shrink-0 text-muted tabular-nums">{formatRupiah(item.balance)}</span>
                        )
                      ) : (
                        <span className="shrink-0 text-sm text-muted">{item.role}</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {hasHintArea && (
        <span id={hintId} className={`text-sm ${error ? 'text-out' : 'text-muted'}`}>
          {error ?? hint}
        </span>
      )}
    </div>
  )
}
