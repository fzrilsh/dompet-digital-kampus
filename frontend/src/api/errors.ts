// Mengubah error apa pun (ApiError, NetworkError, atau error tak dikenal) menjadi bentuk yang siap ditampilkan.

import { ApiError, NetworkError } from './client'

export interface ParsedApiError {
  /** Pesan utama untuk user (`detail` dari ProblemDetails backend) */
  message: string
  /** Kode error dari kontrak API, contoh INSUFFICIENT_BALANCE */
  code: string
  /** Pesan validasi per field (biasanya dari 400) */
  fieldErrors: string[]
}

export function parseApiError(error: unknown): ParsedApiError {
  if (error instanceof ApiError) {
    return {
      message: error.problem.detail,
      code: error.problem.code,
      fieldErrors: Object.values(error.problem.errors ?? {}).flat(),
    }
  }
  if (error instanceof NetworkError) return { message: error.message, code: 'NETWORK_ERROR', fieldErrors: [] }
  return { message: 'Terjadi kesalahan. Silakan coba lagi.', code: 'UNKNOWN', fieldErrors: [] }
}
