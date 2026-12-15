# Frontend Dompet Digital Kampus (React, TypeScript, Vite)

Status:

- S-04 (#45): kerangka awal (selesai)
- FE-01 (#20): login, auth context, route guard, menu per role, tampilan error (kode selesai, belum diuji bersama backend)
- FE-02 (#21): Dashboard dan Kirim Saldo (kode selesai, belum diuji bersama backend)
- FE-03 (#22): Riwayat dan semua halaman Admin (selesai)

Frontend tidak memakai data tiruan (mock). Kode memanggil endpoint sesuai kontrak API lewat `/api`. Backend belum disambungkan ke frontend ini; penyambungan dan pengujiannya dikerjakan di INT-01.

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Axios, ESLint, Prettier.

## Cara Menjalankan

Butuh Node.js 24 LTS (minimal 22.12) dan npm.

```bash
cd frontend
npm install
npm run dev
```

Buka http://localhost:5173

Request `/api/*` dan `/health` diteruskan Vite ke backend Express (`VITE_BACKEND_URL`, default `http://localhost:8080`). Untuk mengubahnya, salin `.env.example` menjadi `.env`.

Status penyambungan: backend belum disambungkan (INT-01). Cara menjalankan backend ada di `backend/README.md`. Saldo, cari penerima, dan riwayat (E3, E4, E6) baru tersedia di backend setelah PR BE-04 (#54) merge.

Akun seed dari backend (dipakai saat INT-01):

| Username | Password    | Role  | Setelah login |
| -------- | ----------- | ----- | ------------- |
| `admin`  | `Admin123!` | ADMIN | `/admin`      |
| `andi`   | `User123!`  | USER  | `/app`        |
| `budi`   | `User123!`  | USER  | `/app`        |
| `kantin` | `User123!`  | USER  | `/app`        |

## Script

| Perintah               | Fungsi                                    |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Jalankan development server               |
| `npm run build`        | Cek tipe lalu build production ke `dist/` |
| `npm run typecheck`    | Cek tipe TypeScript saja                  |
| `npm run lint`         | Cek kode dengan ESLint                    |
| `npm run format`       | Rapikan format kode dengan Prettier       |
| `npm run format:check` | Cek format tanpa mengubah file            |

## Struktur Folder

```text
frontend/
├─ index.html            # file HTML utama, tempat aplikasi React dipasang
├─ package.json          # daftar library dan perintah npm
├─ vite.config.ts        # pengaturan Vite (plugin React, Tailwind, proxy /api ke backend)
├─ eslint.config.js      # aturan ESLint (cek kode)
├─ .prettierrc.json      # aturan Prettier (format kode)
├─ .env.example          # contoh pengaturan alamat backend
└─ src/
   ├─ main.tsx           # titik awal: pasang TanStack Query + React Router
   ├─ App.tsx            # membungkus routes.tsx
   ├─ routes.tsx         # daftar semua halaman (alamat -> komponen)
   ├─ styles.css         # Tailwind: @import + token warna/ukuran (@theme)
   ├─ api/               # semua yang berhubungan dengan backend
   │  ├─ types.ts        # tipe request/response sesuai kontrak API
   │  ├─ client.ts       # Axios (baseURL /api, token, error -> ApiError)
   │  ├─ errors.ts       # parseApiError()
   │  ├─ endpoints.ts    # satu fungsi per endpoint E1-E10
   │  ├─ queries.ts      # hook TanStack Query
   │  └─ queryClient.ts  # aturan default retry/cache
   ├─ auth/
   │  ├─ AuthContext.tsx # AuthProvider + useAuth(): login (E1), cek sesi saat refresh (E2), logout, 401 -> /login, 403 -> /403
   │  ├─ RequireAuth.tsx # belum login -> /login
   │  ├─ RequireRole.tsx # role tidak cocok -> /403
   │  └─ tokenStorage.ts # simpan token di localStorage (dipakai client.ts)
   ├─ components/
   │  ├─ Layout.tsx          # Layout (header: nama, role, Keluar + menu) dan PublicLayout (403, 404)
   │  ├─ Navbar.tsx          # menu sesuai role
   │  ├─ ErrorBanner.tsx     # kotak error dari parseApiError()
   │  ├─ MoneyText.tsx       # nominal dengan tanda +/- dan warna
   │  ├─ ConfirmDialog.tsx   # kotak konfirmasi Kirim saldo dan Top up (wireframe 03b, 06b)
   │  ├─ Pagination.tsx      # navigasi halaman untuk tabel PagedResult (E6, E7, E9)
   │  └─ AdminUserPicker.tsx # pencarian pengguna server-side (E7) untuk Top up dan Semua transaksi
   ├─ utils/
   │  ├─ format.ts       # formatRupiah(), formatIntegerId(), parseAmount(), formatDateTimeWib(), transactionTypeLabel()
   │  └─ idempotency.ts  # newIdempotencyKey() untuk Kirim saldo dan Top up
   └─ pages/
      ├─ LoginPage.tsx, ForbiddenPage.tsx, NotFoundPage.tsx
      ├─ user/           # DashboardPage, TransferPage, HistoryPage
      └─ admin/          # UsersPage, TopupPage, AdminTransactionsPage
```

## Daftar Halaman

Halaman `/app/*` hanya untuk USER dan `/admin/*` hanya untuk ADMIN. Belum login diarahkan ke `/login`, role lain ke `/403`. Respons 401 dari backend menghapus token dan kembali ke `/login` dengan pesan "Sesi berakhir, silakan login lagi".

| Alamat                | Halaman         | Layout       | Dikerjakan di |
| --------------------- | --------------- | ------------ | ------------- |
| `/`                   | (sesuai role)   | -            | FE-01 (#20)   |
| `/login`              | Login           | -            | FE-01 (#20)   |
| `/app`                | Dashboard       | Layout       | FE-02 (#21)   |
| `/app/transfer`       | Kirim saldo     | Layout       | FE-02 (#21)   |
| `/app/history`        | Riwayat         | Layout       | FE-03 (#22)   |
| `/admin`              | Daftar pengguna | Layout       | FE-03 (#22)   |
| `/admin/topup`        | Top up          | Layout       | FE-03 (#22)   |
| `/admin/transactions` | Semua transaksi | Layout       | FE-03 (#22)   |
| `/403`                | 403             | PublicLayout | FE-01 (#20)   |
| alamat lain           | 404             | PublicLayout | -             |

## Styling

Tailwind CSS v4 lewat plugin `@tailwindcss/vite`. Warna dan ukuran ada di blok `@theme` di `src/styles.css`. Pakai nama token (`bg-primary`, `text-muted`, `border-line`, ...), bukan warna bawaan Tailwind.
