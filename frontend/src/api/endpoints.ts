// Satu fungsi untuk setiap endpoint di kontrak API (E1 - E10).
// Fungsi ini hanya mengirim request dan mengembalikan data. Di halaman, pakai hook di queries.ts
// (TanStack Query) supaya loading, error, cache, dan refetch diurus otomatis.

import { http } from './client'
import type {
  AdminTransaction,
  AdminTransactionFilter,
  AdminUser,
  HealthResponse,
  LoginRequest,
  LoginResponse,
  MyTransaction,
  PagedResult,
  Recipient,
  TopupRequest,
  TopupResponse,
  TransferRequest,
  TransferResponse,
  User,
  Wallet,
} from './types'

/** Header `Idempotent-Replayed: true` artinya request ini kembar dan backend mengembalikan hasil lama. */
function isReplayed(headers: Record<string, unknown>): boolean {
  return String(headers['idempotent-replayed'] ?? '').toLowerCase() === 'true'
}

// ---------- Auth ----------

// E1
export async function login(req: LoginRequest) {
  const res = await http.post<LoginResponse>('/auth/login', req, { skipAuthRedirect: true })
  return res.data
}

// E2
export async function getMe() {
  const res = await http.get<User>('/auth/me')
  return res.data
}

// ---------- USER ----------

// E3
export async function getMyWallet() {
  const res = await http.get<Wallet>('/me/wallet')
  return res.data
}

// E4 (backend mengembalikan maksimal 10 item, search maksimal 50 karakter)
export async function searchRecipients(search: string) {
  const res = await http.get<Recipient[]>('/me/recipients', { params: { search: search.trim() } })
  return res.data
}

// E5: 201 = transfer baru, 200 + header Idempotent-Replayed = hasil dari request sebelumnya
export async function createTransfer(req: TransferRequest, idempotencyKey: string) {
  const res = await http.post<TransferResponse>('/me/transfers', req, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return { transfer: res.data, replayed: isReplayed(res.headers) }
}

// E6 (Dashboard memakai pageSize=5)
export async function getMyTransactions(page = 1, pageSize = 20) {
  const res = await http.get<PagedResult<MyTransaction>>('/me/transactions', { params: { page, pageSize } })
  return res.data
}

// ---------- ADMIN (halaman dikerjakan P5) ----------

// E7
export async function getAdminUsers(params: { search?: string; page?: number; pageSize?: number } = {}) {
  const res = await http.get<PagedResult<AdminUser>>('/admin/users', { params })
  return res.data
}

// E8: 201 = top up baru, 200 + header Idempotent-Replayed = hasil dari request sebelumnya
export async function createTopup(req: TopupRequest, idempotencyKey: string) {
  const res = await http.post<TopupResponse>('/admin/topups', req, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return { topup: res.data, replayed: isReplayed(res.headers) }
}

// E9
export async function getAdminTransactions(params: AdminTransactionFilter = {}) {
  const res = await http.get<PagedResult<AdminTransaction>>('/admin/transactions', { params })
  return res.data
}

// ---------- Publik ----------

// E10 (di luar /api, jadi baseURL dikosongkan)
export async function getHealth() {
  const res = await http.get<HealthResponse>('/health', { baseURL: '/' })
  return res.data
}
