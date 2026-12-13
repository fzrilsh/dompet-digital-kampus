# Dompet Digital Kampus

Aplikasi web dompet digital kampus untuk seleksi IT Division BINUS University (Tema B: skenario klik dua kali). Dibangun memakai Express, TypeScript, Prisma, PostgreSQL 17, dan React dengan TypeScript agar setiap transaksi tetap konsisten tanpa saldo terpotong ganda atau bernilai negatif.

[![PR Governance](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/pr-governance.yml/badge.svg)](https://github.com/fzrilsh/dompet-digital-kampus/actions/workflows/pr-governance.yml)
[![Open Issues](https://img.shields.io/github/issues/fzrilsh/dompet-digital-kampus?style=flat-square&color=1d76db)](https://github.com/fzrilsh/dompet-digital-kampus/issues)
[![Last Commit](https://img.shields.io/github/last-commit/fzrilsh/dompet-digital-kampus?style=flat-square&color=0e8a16)](https://github.com/fzrilsh/dompet-digital-kampus/commits/main)
[![Project Board](https://img.shields.io/badge/Project_Board-GitHub_Projects-24292f?style=flat-square&logo=github)](https://github.com/users/fzrilsh/projects/8)

![Node.js 24 LTS](https://img.shields.io/badge/Node.js-24_LTS-339933?style=flat-square&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST_API-000000?style=flat-square&logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![React + Vite](https://img.shields.io/badge/React-Vite-61DAFB?style=flat-square&logo=react&logoColor=black)

---

## Daftar Isi

- [Ringkasan](#ringkasan)
- [Jaminan Transaksi](#jaminan-transaksi)
- [Arsitektur](#arsitektur)
- [Tech Stack](#tech-stack)
- [Kontrak API](#kontrak-api)
- [Struktur Monorepo](#struktur-monorepo)
- [Status Pengembangan dan Persiapan Lokal](#status-pengembangan-dan-persiapan-lokal)
- [Menjalankan dengan Docker Compose](#menjalankan-dengan-docker-compose)
- [Aturan Kolaborasi](#aturan-kolaborasi)
- [Tim dan Pembagian Peran](#tim-dan-pembagian-peran)

---

## Ringkasan

Dompet Digital Kampus memisahkan fitur berdasarkan dua role akun:

- **ADMIN:** mengisi saldo pengguna (top up), melihat daftar pengguna beserta saldonya, dan memantau semua transaksi dengan filter. Admin tidak memiliki dompet dan tidak bisa melakukan transfer.
- **USER:** melihat saldo sendiri, mencari penerima aktif, mengirim saldo ke akun lain (misalnya akun kantin), dan meninjau riwayat transaksi masuk maupun keluar.

## Jaminan Transaksi

Seluruh aturan integritas uang ditegakkan langsung di PostgreSQL dan diuji memakai PostgreSQL asli melalui Testcontainers:

| Skenario Kasus Khusus | Mekanisme Pengaman |
|---|---|
| Pembayaran terkirim dua kali (berurutan atau bersamaan) | Header `Idempotency-Key` (UUID) dipasangkan dengan constraint `UNIQUE (initiated_by_user_id, idempotency_key)` yang disisipkan sebelum memotong saldo. Request kembar mengembalikan respons transaksi awal (`200 OK` + header `Idempotent-Replayed: true`) beserta `senderBalanceAfter` yang tersimpan. |
| Saldo tidak boleh minus | Kedua dompet dikunci berurutan berdasarkan ID (`SELECT ... FOR UPDATE`), saldo pengirim dipotong secara atomic (`UPDATE ... WHERE balance >= amount`), dan tabel `wallets` dijaga oleh `CHECK (balance >= 0)`. |
| Transfer gagal di tengah proses | Seluruh langkah insert transaksi, debit pengirim, dan kredit penerima berjalan dalam satu transaksi database ACID sehingga error memicu rollback otomatis. Skenario ini diuji memakai fault injection (`Transfer.AfterDebit`). |

## Arsitektur

```mermaid
flowchart LR
    U[Browser<br/>React SPA] -->|HTTP JSON<br/>Authorization: Bearer JWT| N[Nginx<br/>static SPA + proxy /api & /health]
    N -->|/api/* & /health| A[Express + TypeScript API<br/>stateless]
    A -->|Prisma ORM & SQL| P[(PostgreSQL 17<br/>sumber kebenaran)]
    A -.->|opsional: cache respons idempotency| R[(Redis 7)]
```

Frontend dan backend dibangun sebagai aplikasi terpisah dan berkomunikasi lewat REST API JSON berformat `camelCase`. Saat dijalankan penuh dengan Docker nanti, Nginx melayani file statis React sekaligus meneruskan `/api/*` dan `/health` ke container backend pada satu origin.

## Tech Stack

| Lapisan | Teknologi | Peran |
|---|---|---|
| Backend Runtime & Framework | Node.js 24 LTS, Express 5, TypeScript | REST API stateless dengan pemisahan layer routes, controllers, services, dan middlewares (Express 5 meneruskan error async secara otomatis) |
| ORM & Migration | Prisma ORM 7.x (dikunci) | Skema deklaratif, raw SQL migration (`CHECK` dan `LOWER(username)` unique index), serta `$transaction` + query locking |
| Validasi & Error Format | Zod, ProblemDetails (RFC 9457) | Validasi payload input dan respons error terstandar dengan kode error eksplisit |
| Database | PostgreSQL 17 (Docker) | Penyimpanan ACID, row-level locking, dan constraint integritas saldo |
| Autentikasi | JWT (`jsonwebtoken`), `bcryptjs` | Autentikasi stateless berbasis Bearer token dan pembatasan akses per role |
| Frontend | React, TypeScript, Vite, TanStack Query, Axios | Aplikasi SPA terpisah dengan manajemen retry `Idempotency-Key` dan parsing ProblemDetails |
| Pengujian | Vitest, Supertest, Testcontainers | Integration test endpoint dan uji concurrency langsung terhadap container PostgreSQL 17 |
| CI & Kolaborasi | GitHub Actions, GitHub Rulesets, CODEOWNERS | Pemeriksaan format judul PR, review wajib Code Owner, dan otomatisasi build serta test |

## Kontrak API

Dokumentasi spesifikasi OpenAPI akan diekspor ke `docs/api/openapi.json` dan disajikan lewat Swagger UI. Seluruh respons error memakai format `application/problem+json` dengan field `code`.

| Prefix | Akses | Cakupan Endpoint |
|---|---|---|
| `/api/auth/*` | Publik (`login`) dan akun login (`me`) | Login JWT (`POST /api/auth/login`) dan profil sesi aktif (`GET /api/auth/me`) |
| `/api/me/*` | Khusus role `USER` | Saldo sendiri, pencarian calon penerima, transfer saldo (`Idempotency-Key`), dan riwayat transaksi pribadi |
| `/api/admin/*` | Khusus role `ADMIN` | Daftar pengguna beserta saldo, top up saldo (`Idempotency-Key`), dan semua transaksi dengan filter |
| `/health` | Publik | Pemeriksaan status API dan koneksi PostgreSQL |

## Struktur Monorepo

```text
dompet-digital-kampus/
├─ backend/      # REST API Express TS, Prisma schema/migrations/seed, dan suite Vitest
├─ frontend/     # Aplikasi React TS Vite dan konfigurasi Nginx
├─ docs/         # ADR, spesifikasi OpenAPI (openapi.json), diagram, dan ARSITEKTUR.pdf
├─ scripts/      # Skrip demo double-pay dan pembuat ZIP pengumpulan
└─ .github/      # CODEOWNERS, template PR/issue, dan workflow GitHub Actions
```

## Status Pengembangan dan Persiapan Lokal

Repository saat ini berada pada fase **M0 (Setup Repo dan Fondasi)**. Pengaturan aturan `main`, `CODEOWNERS`, template PR/issue, workflow `PR Title Check`, dan board rencana kerja sudah aktif (`#1`). Task untuk skeleton backend (`S-03`), skeleton frontend (`S-04`), konfigurasi Docker PostgreSQL dan `.env.example` (`S-05`), serta CI build dan test (`S-06`) sedang disiapkan oleh masing-masing PIC.

Prasyarat yang disepakati tim untuk pengembangan lokal:

- Node.js 24 LTS dan npm
- Git
- Docker Desktop (untuk PostgreSQL 17 lokal dan pengujian Testcontainers setelah konfigurasi Docker masuk)

Pantau progres pengerjaan dan jadwal tiap task melalui:

- [Board Rencana Kerja (GitHub Projects)](https://github.com/users/fzrilsh/projects/8)
- [Daftar Milestones dan Backlog](https://github.com/fzrilsh/dompet-digital-kampus/milestones)

## Menjalankan dengan Docker Compose

Prasyarat: Docker Desktop menyala.

1. Di root repo, salin konfigurasi: `Copy-Item .env.example .env` (Windows) atau `cp .env.example .env`, lalu ganti `POSTGRES_PASSWORD`, password di dalam `DATABASE_URL`, dan `JWT_SECRET`.
2. Jalankan: `docker compose up --build`
3. Buka `http://localhost:3000`. Backend diakses lewat Nginx di alamat yang sama (`/api` dan `/health`).
4. Saat container `api` pertama kali menyala, migration dan seed dijalankan otomatis (`MIGRATE_ON_STARTUP`, `SEED_ON_STARTUP`), sehingga akun demo di `backend/README.md` langsung bisa dipakai.
5. Hentikan dengan `docker compose down`. Data database tetap tersimpan di volume `pgdata`; `docker compose down -v` akan menghapusnya.

Jika build gagal saat mengunduh image (misalnya error `no such host`), unduh manual terlebih dahulu: `docker pull node:24-alpine`, `docker pull nginx:stable-alpine`, dan `docker pull postgres:17-alpine`, lalu jalankan ulang `docker compose up --build`.

## Aturan Kolaborasi

- Branch `main` dilindungi ruleset: push langsung dan force push diblokir.
- Setiap perubahan masuk melalui Pull Request dengan minimal satu approval dan persetujuan Code Owner area terkait.
- Repository memakai Squash and Merge dengan judul PR mengikuti format Conventional Commits (`PR Title Check`).
- File `.env` dan kredensial asli tidak pernah di-commit; GitHub Secret Scanning dan Push Protection aktif.

Baca aturan lengkapnya di [CONTRIBUTING.md](CONTRIBUTING.md) dan kebijakan penanganan celah atau rahasia di [SECURITY.md](SECURITY.md).

## Tim dan Pembagian Peran

| Kode | Nama | GitHub | Peran | Fokus Utama | Backup |
|---|---|---|---|---|---|
| P1 | Fazril | [@fzrilsh](https://github.com/fzrilsh) | Tech Lead dan Backend Core | Setup repo, ERD dan kontrak API, migration dan constraint Prisma, `TransferService` (kasus khusus), test kasus khusus, review PR `special-case`, dokumen kasus khusus dan alasan tech stack | Ufai |
| P2 | Ufai | [@Ufaii01](https://github.com/Ufaii01) | Backend | Skeleton backend, auth JWT dan role, ProblemDetails, endpoint top up, saldo, penerima, riwayat, dan admin, Swagger | Fazril |
| P3 | Kevin | [@kevinvalentinoyi](https://github.com/kevinvalentinoyi) | QA dan DevOps | Docker dan `.env.example`, pipeline CI, seed data, infrastruktur test Testcontainers, test kasus khusus dan fungsional, README final, uji ZIP | Ufai |
| P4 | Nathan | [@thanthun](https://github.com/thanthun) | Frontend Lead | Skeleton frontend, login, route guard dan pesan error, Dashboard dan Kirim Saldo, integrasi FE-BE, video demo | Theo |
| P5 | Theo | [@sponjb0b](https://github.com/sponjb0b) | Frontend dan Dokumentasi | Halaman Riwayat dan Admin, diagram arsitektur dan flow diagram, dokumen arsitektur PDF, pengelolaan GitHub Projects board | Nathan |
