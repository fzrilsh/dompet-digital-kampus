// Axios client: satu-satunya tempat yang mengirim request HTTP ke backend.
// Semua halaman memakai fungsi di endpoints.ts (biasanya lewat hook TanStack Query di queries.ts).
//
// Yang diurus di sini:
//   - baseURL /api (VITE_API_BASE_URL)
//   - header Authorization: Bearer <token>
//   - mengubah error Axios menjadi ApiError (ada ProblemDetails) atau NetworkError (tidak sampai ke server)
//   - 401 di endpoint mana pun (kecuali login) -> panggil handler "sesi berakhir"
//   - 403 di endpoint mana pun -> panggil handler "dilarang" (arahkan ke /403)
 
import axios, { AxiosError } from 'axios'
import { tokenStorage } from '../auth/tokenStorage'
import type { ProblemDetails } from './types'
 
/** Error dari backend (status 4xx/5xx). `problem.detail` adalah pesan untuk user. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetails
 
  constructor(problem: ProblemDetails) {
    super(problem.detail)
    this.name = 'ApiError'
    this.status = problem.status
    this.problem = problem
  }
}
 
/** Request tidak sampai ke backend (offline, server mati, timeout, atau proxy membalas 502/503/504). */
export class NetworkError extends Error {
  constructor() {
    super('Tidak dapat terhubung ke server. Periksa koneksi internet kamu.')
    this.name = 'NetworkError'
  }
}
 
// Dipanggil saat backend membalas 401. AuthProvider yang mengisi fungsi ini
// (hapus token lalu arahkan ke /login dengan pesan "Sesi berakhir").
let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}
 
// Dipanggil saat backend membalas 403 (role tidak boleh memakai endpoint itu).
let onForbidden: () => void = () => {}
export function setForbiddenHandler(handler: () => void) {
  onForbidden = handler
}
 
// Config tambahan per request. Contoh: { skipAuthRedirect: true } untuk login,
// karena 401 di sana artinya password salah, bukan sesi habis.
declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuthRedirect?: boolean
  }
}
 
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15_000,
  headers: { Accept: 'application/json' },
  // Buang query kosong supaya tidak terkirim ?search=&userId=
  paramsSerializer: { serialize: serializeParams },
})
 
http.interceptors.request.use((config) => {
  const token = tokenStorage.getToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})
 
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)
 
    // Tidak ada response = gagal di level jaringan (server mati, offline, timeout)
    if (!error.response) return Promise.reject(new NetworkError())
 
    // 502/503/504 tanpa ProblemDetails = jawaban proxy (Nginx di Docker, atau proxy Vite) karena backend
    // mati/tidak bisa dihubungi. Bagi user ini sama dengan gagal jaringan, bukan error dari backend.
    if (isGatewayError(error)) return Promise.reject(new NetworkError())
 
    if (error.response.status === 401 && !error.config?.skipAuthRedirect) {
      onUnauthorized()
    }
    if (error.response.status === 403) onForbidden()
    return Promise.reject(new ApiError(toProblem(error)))
  },
)
 
/** Status 502/503/504 TANPA body ProblemDetails (kalau backend sendiri yang membalas, body-nya ProblemDetails). */
function isGatewayError(error: AxiosError): boolean {
  const status = error.response?.status
  if (status !== 502 && status !== 503 && status !== 504) return false
  const body = error.response?.data as Partial<ProblemDetails> | undefined
  return !(body && typeof body === 'object' && typeof body.detail === 'string')
}
 
function toProblem(error: AxiosError): ProblemDetails {
  const status = error.response?.status ?? 0
  const body = error.response?.data as Partial<ProblemDetails> | undefined
 
  if (body && typeof body === 'object' && typeof body.detail === 'string') {
    return {
      type: body.type ?? 'about:blank',
      title: body.title ?? 'Error',
      status: body.status ?? status,
      detail: body.detail,
      code: body.code ?? 'UNKNOWN',
      errors: body.errors,
    }
  }
 
  // Body bukan ProblemDetails (misalnya error dari proxy atau server mati)
  return {
    type: 'about:blank',
    title: error.response?.statusText || 'Error',
    status,
    detail: `Terjadi kesalahan pada server (HTTP ${status}).`,
    code: 'UNKNOWN',
  }
}
 
function serializeParams(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  return search.toString()
}
 
