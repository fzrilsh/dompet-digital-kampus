# Backend Dompet Digital Kampus (Express, TypeScript, Prisma)

Direktori ini menyimpan kode backend REST API dan integration tests.

## Struktur Target

```text
backend/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts
├─ src/
│  ├─ app.ts
│  ├─ server.ts
│  ├─ config/
│  ├─ controllers/
│  │  ├─ auth.controller.ts
│  │  ├─ health.controller.ts
│  │  ├─ me/
│  │  └─ admin/
│  ├─ services/
│  ├─ middlewares/
│  ├─ validators/
│  ├─ infrastructure/
│  └─ docs/
└─ tests/
   ├─ fixtures/
   ├─ auth/
   ├─ transfers/
   └─ admin/
```

## Pembagian Area

- Ufai (P2): skeleton Express TS, auth JWT, middleware ProblemDetails, endpoint saldo/penerima/riwayat/admin, `TopupService`, dan Swagger UI.
- Fazril (P1): schema dan migration Prisma (`CHECK` dan `LOWER(username)`), serta `TransferService` (idempotency, row lock, rollback).
- Kevin (P3): seeder idempotent, suite Testcontainers, Docker, dan CI.

## Menjalankan Lokal

Prasyarat: Node.js 24 LTS dan Docker Desktop.

1. Dari root repo, nyalakan database: `docker compose up -d db`
2. Masuk ke folder backend: `cd backend`
3. Salin konfigurasi: `Copy-Item .env.example .env` (Windows) atau `cp .env.example .env`
4. Install dependency (otomatis menjalankan `prisma generate`): `npm install`
5. Terapkan migration ke database: `npx prisma migrate deploy`
6. Isi data contoh: `npx prisma db seed`
7. Jalankan server development: `npm run dev`
8. Cek `http://localhost:8080/health`, harus muncul `{"status":"ok","database":"up"}`

Seed bersifat idempotent, aman dijalankan berulang tanpa membuat data ganda. Akun demo hasil seed (hanya untuk pengujian lokal):

| Username | Password | Role |
|---|---|---|
| `admin` | `Admin123!` | ADMIN |
| `andi` | `User123!` | USER |
| `budi` | `User123!` | USER |
| `kantin` | `User123!` | USER |

| Script | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server dan restart otomatis saat file berubah |
| `npm run build` | Compile TypeScript ke `dist/` |
| `npm start` | Menjalankan hasil build |
| `npm run typecheck` | Cek tipe TypeScript tanpa build |
| `npm run lint` | Cek gaya kode dengan ESLint |
| `npm run docs:openapi` | Ekspor spesifikasi OpenAPI ke `docs/api/openapi.json` |
| `npm test` | Menjalankan integration test (butuh Docker Desktop menyala) |

## Dokumentasi API (Swagger)

Saat server berjalan, buka Swagger UI di `http://localhost:8080/api/docs`. Spec mentahnya tersedia di `http://localhost:8080/api/docs/openapi.json`.

Endpoint baru didaftarkan lewat `registry.registerPath(...)` di `src/docs/openapi.ts`. Setelah menambah atau mengubah endpoint, jalankan `npm run docs:openapi` lalu commit `docs/api/openapi.json`.

## Menjalankan Test

Prasyarat: Docker Desktop menyala.

1. Masuk ke folder backend: `cd backend`
2. Jalankan: `npm test`

Test memakai Testcontainers: setiap kali dijalankan, container `postgres:17-alpine` sementara dinyalakan, migration diterapkan, data dikosongkan sebelum setiap test, lalu container dihapus setelah selesai. Database development dan file `.env` tidak tersentuh, sehingga test bisa dijalankan tanpa `.env`.

Jika muncul error `No such image: testcontainers/ryuk`, unduh image secara manual: `docker pull testcontainers/ryuk:0.14.0` dan `docker pull postgres:17-alpine`, lalu jalankan ulang `npm test`.
