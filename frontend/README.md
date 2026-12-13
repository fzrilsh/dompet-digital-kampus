# Frontend Dompet Digital Kampus (React, TypeScript, Vite)

Kerangka awal (S-04). Semua halaman masih kosong. Isinya dikerjakan di issue berikutnya:

- FE-01 (#20): halaman login, auth context, route guard, menu per role, tampilan error
- FE-02 (#21): Dashboard dan Kirim Saldo
- FE-03 (#22): Riwayat dan semua halaman Admin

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
   │  └─ tokenStorage.ts # simpan token di localStorage (dipakai client.ts)
   ├─ components/
   │  ├─ PublicLayout.tsx    # header + link ke semua halaman (dipakai Login dan 404)
   │  ├─ AppLayout.tsx       # header + menu samping (dipakai halaman USER dan ADMIN)
   │  └─ PlaceholderPage.tsx # isi sementara "halaman ini masih kosong"
   └─ pages/
      ├─ LoginPage.tsx, ForbiddenPage.tsx, NotFoundPage.tsx
      ├─ user/           # DashboardPage, TransferPage, HistoryPage
      └─ admin/          # UsersPage, TopupPage, AdminTransactionsPage
```

## Daftar Halaman

Semua halaman masih kosong dan belum dijaga login. Buka `/login` lalu pakai link di header untuk melihat semuanya.

| Alamat                | Halaman         | Layout       | Dikerjakan di |
| --------------------- | --------------- | ------------ | ------------- |
| `/`                   | (ke `/login`)   | -            | FE-01 (#20)   |
| `/login`              | Login           | PublicLayout | FE-01 (#20)   |
| `/app`                | Dashboard       | AppLayout    | FE-02 (#21)   |
| `/app/transfer`       | Kirim saldo     | AppLayout    | FE-02 (#21)   |
| `/app/history`        | Riwayat         | AppLayout    | FE-03 (#22)   |
| `/admin`              | Daftar pengguna | AppLayout    | FE-03 (#22)   |
| `/admin/topup`        | Top up          | AppLayout    | FE-03 (#22)   |
| `/admin/transactions` | Semua transaksi | AppLayout    | FE-03 (#22)   |
| `/403`                | 403             | PublicLayout | FE-01 (#20)   |
| alamat lain           | 404             | PublicLayout | -             |

## Styling

Tailwind CSS v4 lewat plugin `@tailwindcss/vite`. Warna dan ukuran ada di blok `@theme` di `src/styles.css`. Pakai nama token (`bg-primary`, `text-muted`, `border-line`, ...), bukan warna bawaan Tailwind.
