# Dompet Digital Kampus

Aplikasi web dompet digital kampus untuk seleksi IT Division BINUS University (Tema B: skenario klik dua kali). Dibangun memakai Express, TypeScript, Prisma, PostgreSQL 17, dan React dengan TypeScript agar setiap transaksi tetap konsisten tanpa saldo terpotong ganda atau bernilai negatif.

[![CI](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/ci.yml/badge.svg)](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/ci.yml)
[![PR Governance](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/pr-governance.yml/badge.svg)](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/pr-governance.yml)
[![Open Issues](https://img.shields.io/github/issues/fzrilsh/dompet-digital-kampus?style=flat-square&color=1d76db)](https://github.com/fzrilsh/dompet-digital-kampus/issues)
[![Last Commit](https://img.shields.io/github/last-commit/fzrilsh/dompet-digital-kampus?style=flat-square&color=0e8a16)](https://github.com/fzrilsh/dompet-digital-kampus/commits/main)
[![Project Board](https://img.shields.io/badge/Project_Board-GitHub_Projects-24292f?style=flat-square&logo=github)](https://github.com/users/fzrilsh/projects/8)

![Node.js 24 LTS](https://img.shields.io/badge/Node.js-24_LTS-339933?style=flat-square&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-FE_5.9_%7C_BE_6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST_API-000000?style=flat-square&logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis 7](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)
![React + Vite](https://img.shields.io/badge/React-Vite-61DAFB?style=flat-square&logo=react&logoColor=black)

---

## Daftar Isi

- [Tim](#tim)
- [Fitur](#fitur)
- [Penanganan Kasus Khusus](#penanganan-kasus-khusus)
- [Arsitektur](#arsitektur)
- [Prasyarat dan Versi](#prasyarat-dan-versi)
- [Menjalankan dengan Docker Compose](#menjalankan-dengan-docker-compose)
- [Akun Demo](#akun-demo)
- [Menjalankan Tanpa Docker Penuh](#menjalankan-tanpa-docker-penuh)
- [Menjalankan Test](#menjalankan-test)
- [Demo Manual Kasus Khusus](#demo-manual-kasus-khusus)
- [Fitur Bonus](#fitur-bonus)
- [Dokumentasi API](#dokumentasi-api)
- [Dokumen dan Tautan](#dokumen-dan-tautan)
- [Struktur Repository](#struktur-repository)
- [Aturan Kolaborasi dan Keamanan](#aturan-kolaborasi-dan-keamanan)
- [Kendala Umum](#kendala-umum)

---

## Tim

Tema: **B - Dompet Digital Kampus**

| Kode | Nama | NIM | GitHub | Peran | Fokus Utama |
|---|---|---|---|---|---|
| P1 | Fazril Syaveral Hillaby | 2902659922 | [@fzrilsh](https://github.com/fzrilsh) | Tech Lead dan Backend Core | Setup repo, ERD dan kontrak API, migration dan constraint Prisma, `TransferService` (kasus khusus), test kasus khusus, bonus rate limiting dan Redis |
| P2 | Ufairah Zalfa | 2902640595 | [@Ufaii01](https://github.com/Ufaii01) | Backend | Skeleton backend, auth JWT dan role, ProblemDetails, endpoint top up, saldo, penerima, riwayat, dan admin, Swagger |
| P3 | Kevin Valentino Advent Yi | 2902626306 | [@kevinvalentinoyi](https://github.com/kevinvalentinoyi) | QA dan DevOps | Docker, CI, seed data, infrastruktur test Testcontainers, test fungsional, skrip demo, README, uji ZIP |
| P4 | Nathan Fredyshia | 2902638546 | [@thanthun](https://github.com/thanthun) | Frontend Lead | Skeleton frontend, login, route guard dan pesan error, Dashboard dan Kirim Saldo, integrasi FE-BE, video demo |
| P5 | Theodorus Tjandraatmadja | 2902614325 | [@sponjb0b](https://github.com/sponjb0b) | Frontend dan Dokumentasi | Halaman Riwayat dan Admin, diagram arsitektur dan flow diagram, dokumen arsitektur PDF, GitHub Projects board |

## Fitur

Fitur dipisahkan berdasarkan dua role akun:

- **ADMIN:** mengisi saldo pengguna (top up), melihat daftar pengguna beserta saldonya, dan memantau semua transaksi dengan filter. Admin tidak memiliki dompet dan tidak bisa melakukan transfer.
- **USER:** melihat saldo sendiri, mencari penerima aktif, mengirim saldo ke akun lain (misalnya akun kantin), dan meninjau riwayat transaksi masuk maupun keluar.

## Penanganan Kasus Khusus

Seluruh aturan integritas uang ditegakkan langsung di PostgreSQL dan dibuktikan dengan integration test terhadap PostgreSQL asli melalui Testcontainers:

| Kasus Khusus | Mekanisme Pengaman | Bukti Test |
|---|---|---|
| Request pembayaran yang sama terkirim dua kali (berurutan atau bersamaan) | Header `Idempotency-Key` (UUID) disimpan paling awal di dalam transaksi database dan dijaga constraint `UNIQUE (initiated_by_user_id, idempotency_key)`. Request kembar mengembalikan hasil transaksi awal (`200 OK` + header `Idempotent-Replayed: true`) tanpa memotong saldo lagi. Key sama dengan isi berbeda ditolak `422 IDEMPOTENCY_KEY_REUSED`. | T-01, T-02, T-03 |
| Saldo tidak boleh minus | Sebelum saldo diubah, dompet pengirim dan penerima dikunci sekaligus dengan urutan ID yang selalu sama (`SELECT ... ORDER BY id FOR NO KEY UPDATE`), sehingga transfer bersamaan mengantre dan transfer berlawanan arah tidak saling menunggu (deadlock). Saldo pengirim dipotong secara atomik hanya jika cukup (`UPDATE ... WHERE balance >= amount`), dan tabel `wallets` dijaga `CHECK (balance >= 0)`. | T-04, T-05, T-07, T-15 |
| Transfer gagal di tengah jalan (uang tidak boleh hilang) | Pencatatan transaksi, debit pengirim, dan kredit penerima berjalan dalam satu transaksi database, sehingga error di titik mana pun memicu rollback penuh dan saldo pengirim kembali utuh. Diuji dengan simulasi kegagalan tepat setelah saldo pengirim dipotong (`Transfer.AfterDebit`). | T-06 |

## Arsitektur

```mermaid
flowchart LR
    U[Browser<br/>React SPA] -->|HTTP JSON<br/>Authorization: Bearer JWT| N[Nginx<br/>static SPA + proxy /api & /health]
    N -->|/api/* & /health| A[Express + TypeScript API<br/>stateless]
    A -->|Prisma ORM & SQL| P[(PostgreSQL 17<br/>sumber kebenaran)]
    A -.->|opsional: cache respons idempotency| R[(Redis 7)]
```

Frontend dan backend adalah dua aplikasi terpisah yang berkomunikasi lewat REST API JSON. Di Docker Compose, container `web` (Nginx) menyajikan hasil build React sekaligus meneruskan `/api/*` dan `/health` ke container `api`, sehingga browser hanya mengakses satu alamat (`http://localhost:3000`). Rate limiting berjalan sebagai middleware di dalam container `api`, sedangkan container `redis` hanya menyimpan cache respons idempotency. PostgreSQL tetap menjadi satu-satunya sumber kebenaran: jika Redis mati, aplikasi tetap berjalan benar karena semua data dibaca dari PostgreSQL. Container `api` dan `redis` tidak dibuka ke luar, sedangkan `db` hanya dibuka di `127.0.0.1:5432` untuk keperluan pengembangan lokal.

Diagram lengkap, ERD, dan flow diagram ada di folder [`docs/diagrams`](docs/diagrams). Alasan pemilihan tech stack dan database ada di [`docs/adr`](docs/adr).

## Prasyarat dan Versi

| Kebutuhan | Versi | Dipakai untuk |
|---|---|---|
| Docker Desktop (dengan Docker Compose v2) | Versi terbaru | Menjalankan aplikasi lengkap dan menjalankan test |
| Node.js dan npm | Node.js 24 LTS | Menjalankan test dan pengembangan lokal (tidak diperlukan jika hanya menjalankan aplikasi lewat Docker) |
| Git | Versi terbaru | Clone repository (tidak diperlukan jika memakai file ZIP) |

Versi utama yang dipakai di dalam project:

| Bagian | Teknologi |
|---|---|
| Backend | Node.js 24, Express 5, TypeScript 6.0, Prisma 7, Zod 4, JWT (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, `ioredis` |
| Database | PostgreSQL 17 (image `postgres:17-alpine`) |
| Cache | Redis 7 (image `redis:7-alpine`) |
| Frontend | React 19, Vite 8, TypeScript 5.9, Tailwind CSS 4, React Router, TanStack Query, Axios |
| Web server | Nginx (image `nginx:stable-alpine`) |
| Test | Vitest 5, Supertest, Testcontainers (`@testcontainers/postgresql`) |

## Menjalankan dengan Docker Compose

Semua perintah dijalankan dari **folder root** repository (folder yang berisi `docker-compose.yml`), bukan dari folder `backend` atau `frontend`.

1. Siapkan file `.env` di folder root.
   - Jika memakai **file ZIP pengumpulan**, file `.env` sudah disertakan. Lewati langkah ini.
   - Jika **clone dari GitHub**, salin contohnya: `Copy-Item .env.example .env` (Windows PowerShell) atau `cp .env.example .env` (macOS/Linux). Lalu ganti `POSTGRES_PASSWORD` dan password di dalam `DATABASE_URL` dengan nilai yang sama, serta isi `JWT_SECRET` dengan string acak minimal 32 karakter (misalnya hasil `openssl rand -hex 32`).
2. Pastikan Docker Desktop menyala.
3. Jalankan:
   ```bash
   docker compose up --build
   ```
4. Tunggu sampai log container `api` menampilkan server berjalan. Saat pertama kali menyala, migration dan seed dijalankan otomatis.
5. Buka aplikasi:

| Alamat | Isi |
|---|---|
| `http://localhost:3000` | Aplikasi web (login dengan [akun demo](#akun-demo)) |
| `http://localhost:3000/api/docs` | Swagger UI (dokumentasi API interaktif) |
| `http://localhost:3000/health` | Status API dan koneksi database |

Menghentikan aplikasi:

- `Ctrl+C`, lalu `docker compose down`. Data database tetap tersimpan di volume `pgdata`.
- `docker compose down -v` menghapus volume, sehingga database kembali ke data seed awal saat dijalankan ulang.

## Akun Demo

Dibuat otomatis oleh seed (hanya untuk pengujian lokal):

| Username | Password | Role | Setelah login | Saldo awal |
|---|---|---|---|---|
| `admin` | `Admin123!` | ADMIN | `/admin` | Tidak punya dompet |
| `andi` | `User123!` | USER | `/app` | Rp460.000 |
| `budi` | `User123!` | USER | `/app` | Rp313.000 |
| `kantin` | `User123!` | USER | `/app` | Rp27.000 |

Saldo awal berasal dari contoh transaksi seed: top up `andi` Rp500.000 dan `budi` Rp300.000, lalu transfer `andi` ke `kantin` Rp15.000, `budi` ke `kantin` Rp12.000, dan `andi` ke `budi` Rp25.000. Seed bersifat idempotent, sehingga aman dijalankan berulang tanpa membuat data ganda.

## Menjalankan Tanpa Docker Penuh

Untuk pengembangan, database tetap memakai Docker, sedangkan backend dan frontend dijalankan langsung dengan Node.js.

1. Dari folder root, siapkan `.env` root (lihat langkah 1 di atas), lalu nyalakan database saja:
   ```bash
   docker compose up -d db
   ```
2. Jalankan backend (terminal pertama):
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma migrate deploy
   npx prisma db seed
   npm run dev
   ```
   Password di `DATABASE_URL` pada `backend/.env` harus sama dengan `POSTGRES_PASSWORD` di `.env` root. Bedanya, host di `backend/.env` adalah `localhost`, sedangkan di `.env` root adalah `db` (nama service di Docker Compose). Backend berjalan di `http://localhost:8080`. Pada mode ini `REDIS_URL` di `backend/.env` dibiarkan kosong, sehingga cache Redis tidak dipakai dan replay idempotency langsung dibaca dari PostgreSQL.
3. Jalankan frontend (terminal kedua):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:5173`. Vite meneruskan `/api` dan `/health` ke backend di `http://localhost:8080`.

Penjelasan lebih detail ada di [`backend/README.md`](backend/README.md) dan [`frontend/README.md`](frontend/README.md).

## Menjalankan Test

Prasyarat: Docker Desktop menyala dan Node.js 24 LTS terpasang. File `.env` tidak diperlukan.

```bash
cd backend
npm install
npm test
```

Test memakai Testcontainers: setiap kali dijalankan, container `postgres:17-alpine` sementara dinyalakan, migration diterapkan, data dikosongkan sebelum setiap test, lalu container dihapus setelah selesai. Database aplikasi tidak tersentuh.

| File | Cakupan |
|---|---|
| `tests/transfers/special-cases.test.ts` | Kasus khusus: T-01 dan T-02 (bayar dua kali, berurutan dan bersamaan), T-03 (key sama isi beda), T-04 dan T-05 (saldo tidak cukup dan rebutan saldo), T-06 (gagal di tengah dan rollback), T-07 (invarian total uang), T-15 (bebas deadlock), T-16 (tanpa `Idempotency-Key`) |
| `tests/auth/access.test.ts` | T-08 (USER ke endpoint admin ditolak 403), T-09 (tanpa token ditolak 401), T-17 (password salah ditolak 401) |
| `tests/transfers/validation.test.ts` | T-10 (nominal tidak valid), T-11 (transfer ke diri sendiri), T-12 (penerima tidak ditemukan) |
| `tests/transfers/history.test.ts` | T-14 (riwayat hanya berisi transaksi milik sendiri) |
| `tests/admin/topup.test.ts` | T-13 (top up dan top up dobel dengan key sama) |
| `tests/middlewares/rate-limit.test.ts` | Bonus rate limiting: login, transfer, dan top up yang melebihi batas ditolak `429 RATE_LIMITED`, serta batas transfer dihitung per user |
| `tests/transfers/idempotency-cache.test.ts` | Bonus cache Redis: replay dari cache, key sama isi beda tetap ditolak 422, cache tidak terisi saat transaksi rollback, dan aplikasi tetap benar saat Redis tidak bisa dihubungi |
| `tests/smoke/` | Health check dan helper test |

Test cache Redis memakai cache tiruan dan alamat Redis yang sengaja tidak bisa dihubungi, sehingga `npm test` tidak membutuhkan container Redis.

Perintah pemeriksaan lain di folder `backend`: `npm run typecheck` dan `npm run lint`. Seluruh pemeriksaan ini (beserta build frontend dan build image Docker) juga dijalankan otomatis oleh GitHub Actions pada setiap pull request.

## Demo Manual Kasus Khusus

Selain test otomatis, folder `scripts/` berisi skrip untuk memperlihatkan kasus bayar dua kali pada aplikasi yang sedang berjalan. Skrip login sebagai `andi`, lalu mengirim **dua request transfer bersamaan** ke `kantin` dengan `Idempotency-Key` yang sama.

Jalankan dari folder root setelah aplikasi menyala lewat Docker Compose:

```bash
powershell -ExecutionPolicy Bypass -File scripts\double-pay.ps1
```

atau di Git Bash, macOS, atau Linux:

```bash
bash scripts/double-pay.sh
```

Hasil yang diharapkan: satu request mendapat `HTTP 201`, satu lagi `HTTP 200` dengan `Idempotent-Replayed: True`, keduanya memiliki `transactionId` yang sama, dan saldo `andi` hanya berkurang satu kali.

Rate limiting membatasi transfer maksimal 5 request per 10 detik per user. Setiap kali dijalankan, skrip mengirim 2 request transfer, sehingga menjalankan skrip lebih dari dua kali dalam 10 detik akan menghasilkan `429 RATE_LIMITED`. Tunggu sekitar 10 detik di antara percobaan.

Simulasi kegagalan di tengah transfer hanya aktif di luar mode production. Container `api` berjalan dengan `NODE_ENV=production`, sehingga simulasi ini tidak tersedia di Docker. Untuk mencobanya, jalankan backend secara lokal (lihat [Menjalankan Tanpa Docker Penuh](#menjalankan-tanpa-docker-penuh)) dengan `FAULT_INJECTION_ENABLED=true` di `backend/.env`, lalu kirim transfer dengan header `X-Simulate-Failure: after-debit`. Backend akan membalas `500`, dan saldo pengirim maupun penerima tidak berubah. Pembuktian otomatisnya ada di test T-06.

## Fitur Bonus

| Bonus di soal | Implementasi |
|---|---|
| Docker | Seluruh aplikasi (`web`, `api`, `db`, `redis`) berjalan dengan satu perintah `docker compose up --build` |
| CI | GitHub Actions menjalankan typecheck, lint, build, dan integration test backend, build frontend, serta build image Docker pada setiap pull request |
| Rate limiting | Middleware `express-rate-limit` di backend. Login dibatasi per IP, transfer dan top up dibatasi per user. Request yang melebihi batas ditolak `429 RATE_LIMITED` dalam format ProblemDetails beserta header `RateLimit-*` dan `Retry-After` |
| Redis cache | Pola cache-aside untuk replay idempotency transfer dan top up. Request kembar yang hasilnya sudah tersimpan dijawab dari Redis tanpa membuka transaksi PostgreSQL. Cache hanya diisi setelah transaksi berhasil di-commit, data kedaluwarsa setelah 24 jam, dan jika Redis tidak bisa dihubungi aplikasi otomatis kembali membaca PostgreSQL |

Pengaturan bonus lewat environment variable (nilai bawaan sudah diisi di `docker-compose.yml`):

| Variabel | Bawaan | Fungsi |
|---|---|---|
| `RATE_LIMIT_ENABLED` | `true` | Menyalakan atau mematikan rate limiting |
| `RATE_LIMIT_WINDOW_SECONDS` | `10` | Panjang jendela waktu hitungan |
| `RATE_LIMIT_LOGIN_PER_WINDOW` | `10` | Batas login per IP |
| `RATE_LIMIT_TRANSFER_PER_WINDOW` | `5` | Batas transfer per user |
| `RATE_LIMIT_TOPUP_PER_WINDOW` | `10` | Batas top up per admin |
| `REDIS_URL` | `redis://redis:6379` | Alamat Redis. Kosong berarti cache tidak dipakai |
| `IDEMPOTENCY_CACHE_TTL_SECONDS` | `86400` | Lama data replay disimpan di Redis |

Hitungan rate limiting disimpan di memori proses backend, sehingga akan kembali nol saat container `api` di-restart dan tidak dibagi antar beberapa instance backend.

## Dokumentasi API

- **Swagger UI:** `http://localhost:3000/api/docs` (Docker Compose) atau `http://localhost:8080/api/docs` (backend lokal)
- **Spesifikasi OpenAPI:** [`docs/api/openapi.json`](docs/api/openapi.json)
- **Kontrak API lengkap:** [`docs/api/api-contract.md`](docs/api/api-contract.md)

| Kode | Method | Endpoint | Akses | Fungsi |
|---|---|---|---|---|
| E1 | POST | `/api/auth/login` | Publik | Login dan terbitkan JWT |
| E2 | GET | `/api/auth/me` | Login | Profil akun yang sedang login |
| E3 | GET | `/api/me/wallet` | USER | Saldo dompet sendiri |
| E4 | GET | `/api/me/recipients` | USER | Daftar calon penerima transfer |
| E5 | POST | `/api/me/transfers` | USER | Kirim saldo (wajib `Idempotency-Key`) |
| E6 | GET | `/api/me/transactions` | USER | Riwayat transaksi sendiri |
| E7 | GET | `/api/admin/users` | ADMIN | Daftar pengguna dan saldonya |
| E8 | POST | `/api/admin/topups` | ADMIN | Top up saldo pengguna (wajib `Idempotency-Key`) |
| E9 | GET | `/api/admin/transactions` | ADMIN | Semua transaksi dengan filter |
| E10 | GET | `/health` | Publik | Status API dan koneksi PostgreSQL |

Semua error memakai format `application/problem+json` (ProblemDetails) dengan field `code` yang eksplisit, misalnya `VALIDATION_ERROR`, `INSUFFICIENT_BALANCE`, `IDEMPOTENCY_KEY_REUSED`, atau `RATE_LIMITED`.

## Dokumen dan Tautan

| Dokumen | Tautan |
|---|---|
| Repository | https://github.com/fzrilsh/dompet-digital-kampus |
| Rencana kerja (GitHub Projects) | https://github.com/users/fzrilsh/projects/8 |
| Dokumen arsitektur (PDF) | [`docs/ARSITEKTUR.pdf`](docs/ARSITEKTUR.pdf) |
| Video demo | https://s.id/Video_ITAT_Kelompok-7 |
| Slide presentasi | https://s.id/PPT_ITAT_Kelompok-7 |

## Struktur Repository

```text
dompet-digital-kampus/
  backend/              REST API Express TS, Prisma schema, migration, seed, dan integration test
  frontend/             Aplikasi React TS Vite dan konfigurasi Nginx
  docs/                 ADR, kontrak API, spesifikasi OpenAPI, dan diagram
  scripts/              Skrip demo double-pay (PowerShell dan Bash)
  .github/              CODEOWNERS, template PR dan issue, workflow GitHub Actions
  docker-compose.yml    Menjalankan db, redis, api, dan web sekaligus
  .env.example          Contoh konfigurasi untuk Docker Compose
```

## Aturan Kolaborasi dan Keamanan

- Branch `main` dilindungi: push langsung dan force push diblokir.
- Setiap perubahan masuk melalui Pull Request dengan minimal satu approval dan persetujuan Code Owner area terkait.
- Repository memakai Squash and Merge dengan judul PR mengikuti format Conventional Commits.
- File `.env` dan kredensial asli tidak pernah di-commit. Konfigurasi asli dikirim lewat file ZIP pengumpulan, sesuai aturan soal.

Aturan lengkap ada di [CONTRIBUTING.md](CONTRIBUTING.md) dan [SECURITY.md](SECURITY.md).

## Kendala Umum

| Masalah | Solusi |
|---|---|
| `docker compose` gagal dengan pesan variabel wajib belum diisi | Pastikan file `.env` ada di folder root dan perintah dijalankan dari folder root |
| Container `api` gagal dengan `Can't reach database server at localhost:5432` | Perintah dijalankan dari folder `backend`. Pindah ke folder root, lalu jalankan ulang |
| Build gagal dengan `no such host` saat mengunduh image | Masalah jaringan ke Docker Hub. Coba lagi, atau unduh manual: `docker pull node:24-alpine`, `docker pull nginx:stable-alpine`, `docker pull postgres:17-alpine`, `docker pull redis:7-alpine` |
| `npm test` gagal dengan `No such image: testcontainers/ryuk` | Unduh manual: `docker pull testcontainers/ryuk:0.14.0` dan `docker pull postgres:17-alpine` |
| Port `3000` atau `5432` sudah dipakai | Hentikan aplikasi lain yang memakai port tersebut, lalu jalankan ulang |
| Muncul `429 RATE_LIMITED` saat mencoba berulang kali | Batas rate limiting tercapai. Tunggu sekitar 10 detik, lalu coba lagi |
