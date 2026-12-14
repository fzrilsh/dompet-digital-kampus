// Hook TanStack Query untuk setiap endpoint.
// Pakai ini di halaman, bukan useEffect + useState manual:
//
//   const wallet = useMyWallet()
//   if (wallet.isPending) return <Loading />
//   if (wallet.isError) return <ErrorBanner error={wallet.error} onRetry={() => wallet.refetch()} />
//   return <p>{formatRupiah(wallet.data.balance)}</p>
//
// Setelah transfer/top up sukses, data saldo dan riwayat di-refresh otomatis (invalidateQueries).

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { NetworkError } from './client'
import * as api from './endpoints'
import type { AdminTransactionFilter, TopupRequest, TransferRequest } from './types'

/** Semua key query di satu tempat supaya mudah di-invalidate. */
export const queryKeys = {
  me: ['auth', 'me'] as const,
  wallet: ['me', 'wallet'] as const,
  recipients: (search: string) => ['me', 'recipients', search] as const,
  myTransactionsAll: ['me', 'transactions'] as const,
  myTransactions: (page: number, pageSize: number) => ['me', 'transactions', { page, pageSize }] as const,
  adminUsersAll: ['admin', 'users'] as const,
  adminUsers: (params: { search?: string; page?: number; pageSize?: number }) => ['admin', 'users', params] as const,
  adminTransactionsAll: ['admin', 'transactions'] as const,
  adminTransactions: (params: AdminTransactionFilter) => ['admin', 'transactions', params] as const,
}

/**
 * Aturan retry untuk request yang mengubah saldo (E5, E8):
 * kirim ulang hanya kalau gagal jaringan, maksimal 2 kali, dengan Idempotency-Key YANG SAMA.
 * Error dari backend (400/404/422) tidak di-retry.
 */
export const MONEY_MUTATION_MAX_RETRIES = 2
const moneyMutationRetry = {
  retry: (failureCount: number, error: Error) =>
    error instanceof NetworkError && failureCount < MONEY_MUTATION_MAX_RETRIES,
  retryDelay: (attempt: number) => 1000 * (attempt + 1),
}

// ---------- USER ----------

export function useMyWallet() {
  return useQuery({ queryKey: queryKeys.wallet, queryFn: api.getMyWallet })
}

export function useRecipients(search: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.recipients(search.trim()),
    queryFn: () => api.searchRecipients(search),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useMyTransactions(page = 1, pageSize = 20) {
  return useQuery({
    queryKey: queryKeys.myTransactions(page, pageSize),
    queryFn: () => api.getMyTransactions(page, pageSize),
    placeholderData: keepPreviousData,
  })
}

export function useCreateTransfer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ req, idempotencyKey }: { req: TransferRequest; idempotencyKey: string }) =>
      api.createTransfer(req, idempotencyKey),
    ...moneyMutationRetry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wallet })
      queryClient.invalidateQueries({ queryKey: queryKeys.myTransactionsAll })
    },
  })
}

// ---------- ADMIN ----------

export function useAdminUsers(params: { search?: string; page?: number; pageSize?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.adminUsers(params),
    queryFn: () => api.getAdminUsers(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateTopup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ req, idempotencyKey }: { req: TopupRequest; idempotencyKey: string }) =>
      api.createTopup(req, idempotencyKey),
    ...moneyMutationRetry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsersAll })
      queryClient.invalidateQueries({ queryKey: queryKeys.adminTransactionsAll })
    },
  })
}

export function useAdminTransactions(params: AdminTransactionFilter = {}) {
  return useQuery({
    queryKey: queryKeys.adminTransactions(params),
    queryFn: () => api.getAdminTransactions(params),
    placeholderData: keepPreviousData,
  })
}
