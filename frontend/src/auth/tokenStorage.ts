// Simpan token di localStorage supaya tetap login setelah refresh halaman.

const TOKEN_KEY = 'ddk.accessToken'
const EXPIRES_KEY = 'ddk.expiresAt'

export const tokenStorage = {
  getToken(): string | null {
    const token = localStorage.getItem(TOKEN_KEY)
    const expiresAt = localStorage.getItem(EXPIRES_KEY)
    if (!token) return null
    // Token sudah kedaluwarsa? Anggap tidak ada.
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      tokenStorage.clear()
      return null
    }
    return token
  },

  save(token: string, expiresAt: string) {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(EXPIRES_KEY, expiresAt)
  },

  clear() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(EXPIRES_KEY)
  },
}
