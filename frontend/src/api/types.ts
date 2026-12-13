// Tipe data sesuai docs/api/api-contract.md (JSON camelCase).
// - Uang selalu integer rupiah (number, tanpa desimal).
// - ID selalu UUID v4 (string).
// - Waktu selalu ISO-8601 UTC (string), contoh "2026-12-10T03:15:00Z". Tampilkan dalam WIB.
//
// Nanti tipe ini bisa diganti hasil generate `openapi-typescript` dari docs/api/openapi.json
// (src/api/types.gen.ts) setelah backend mempublikasikan spec-nya (BE-05).

export type Role = 'USER' | 'ADMIN'
export type TransactionType = 'TRANSFER' | 'TOPUP'
export type Direction = 'IN' | 'OUT'

/** Data akun yang sedang login (E1 `user`, E2). */
export interface User {
  id: string
  username: string
  fullName: string
  role: Role
}

/** Ringkasan user yang muncul sebagai penerima, lawan transaksi, pengirim, dst. */
export interface UserSummary {
  id: string
  username: string
  fullName: string
}

// ---------- E1 POST /api/auth/login ----------
export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  expiresAt: string
  user: User
}

// ---------- E3 GET /api/me/wallet ----------
export interface Wallet {
  walletId: string
  balance: number
  updatedAt: string
}

// ---------- E4 GET /api/me/recipients?search= ----------
export type Recipient = UserSummary

// ---------- E5 POST /api/me/transfers ----------
export interface TransferRequest {
  recipientUserId: string
  /** 1 sampai 5.000.000 */
  amount: number
  /** Maksimal 140 karakter */
  note?: string
}

export interface TransferResponse {
  transactionId: string
  type: 'TRANSFER'
  amount: number
  note: string | null
  recipient: UserSummary
  senderBalanceAfter: number
  createdAt: string
}

// ---------- E6 GET /api/me/transactions ----------
export interface MyTransaction {
  transactionId: string
  type: TransactionType
  /** OUT = dompet sendiri sebagai pengirim, IN = dompet sendiri sebagai penerima */
  direction: Direction
  amount: number
  /** Lawan transaksi, null untuk TOPUP */
  counterparty: UserSummary | null
  note: string | null
  createdAt: string
}

// ---------- E7 GET /api/admin/users ----------
export interface AdminUser {
  id: string
  username: string
  fullName: string
  role: Role
  isActive: boolean
  /** null untuk akun ADMIN (admin tidak punya dompet) */
  balance: number | null
}

// ---------- E8 POST /api/admin/topups ----------
export interface TopupRequest {
  userId: string
  /** 1.000 sampai 10.000.000 */
  amount: number
  /** Maksimal 140 karakter */
  note?: string
}

export interface TopupResponse {
  transactionId: string
  type: 'TOPUP'
  amount: number
  note: string | null
  user: UserSummary
  balanceAfter: number
  createdAt: string
}

// ---------- E9 GET /api/admin/transactions ----------
export interface AdminTransactionFilter {
  type?: TransactionType
  userId?: string
  /** YYYY-MM-DD, WIB inklusif */
  from?: string
  /** YYYY-MM-DD, WIB inklusif */
  to?: string
  page?: number
  pageSize?: number
}

export interface AdminTransaction {
  transactionId: string
  type: TransactionType
  amount: number
  /** null untuk TOPUP */
  sender: UserSummary | null
  receiver: UserSummary
  initiatedBy: { id: string; username: string }
  note: string | null
  createdAt: string
}

// ---------- E10 GET /health ----------
export interface HealthResponse {
  status: 'ok' | 'error'
  database: 'up' | 'down'
}

// ---------- Umum ----------

/** Bentuk respons paging standar */
export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

/** Kode error dari kontrak API (Bagian 7) */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'IDEMPOTENCY_KEY_MISSING'
  | 'SELF_TRANSFER'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'RECIPIENT_NOT_FOUND'
  | 'USER_NOT_FOUND'
  | 'INSUFFICIENT_BALANCE'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'

/** Bentuk error standar dari backend (ProblemDetails, RFC 9457) */
export interface ProblemDetails {
  type: string
  title: string
  status: number
  detail: string
  /** Biasanya salah satu ErrorCode, 'UNKNOWN' kalau body error bukan ProblemDetails */
  code: ErrorCode | 'UNKNOWN'
  /** Hanya ada pada VALIDATION_ERROR, contoh: { amount: ["Nominal minimal ..."] } */
  errors?: Record<string, string[]>
}
