import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Error 4xx dari backend (401, 403, 404, validasi) tidak akan berubah kalau diulang, jadi jangan retry.
      // Gagal jaringan atau 5xx boleh dicoba ulang 1 kali.
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status < 500) return false
        return failureCount < 1
      },
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
    mutations: {
      // Mutation tidak di-retry kecuali diatur sendiri (lihat useCreateTransfer).
      retry: false,
    },
  },
})
