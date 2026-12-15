# DESIGN.md: Dompet Digital Kampus (frontend)

Arah desain frontend. Dipakai bersama aturan anti-slop (https://github.com/miqdadbadjuber/anti-slop) sebagai saringan.
Dokumen ini hanya mengatur tampilan. Stack, kontrak API, dan logika di `api/` serta `auth/` tidak berubah.

## Design Read

Membaca ini sebagai: aplikasi dompet kampus (web app setelah login) untuk mahasiswa, kantin, dan admin loket,
dengan bahasa visual tenang dan jelas seperti aplikasi keuangan, dial ENERGY 1 / RHYTHM 1 / MOTION 1.

Dial: ENERGY 1 / RHYTHM 1 / MOTION 1

Alasan: ini aplikasi uang. Yang penting adalah angka saldo terbaca jelas, status transaksi tidak ambigu,
dan tombol Bayar tidak bisa disalahpahami. Penilai juga harus bisa memakai semua fitur dengan cepat.

## Tugas tiap layar (satu fokus per layar)

| Layar            | Tugas utama                               | Fokus visual                                      |
| ---------------- | ----------------------------------------- | ------------------------------------------------- |
| Login            | Masuk dengan username dan password        | Form satu kolom                                   |
| Dashboard (USER) | Tahu saldo sekarang, lalu kirim saldo     | Angka saldo besar                                 |
| Kirim saldo      | Pilih penerima, isi nominal, bayar sekali | Ringkasan penerima + nominal di atas tombol Bayar |
| Riwayat (P5)     | Cek uang masuk dan keluar                 | Kolom jumlah dengan tanda + / -                   |
| Admin (P5)       | Cek pengguna, top up, pantau transaksi    | Tabel                                             |

Tidak ada kartu statistik, grafik, atau feed aktivitas. Kontrak API tidak menyediakan datanya.

## Warna (2 inti + 1 aksen, hanya tema terang)

| Token       | Nilai     | Dipakai untuk                                        |
| ----------- | --------- | ---------------------------------------------------- |
| `--ink`     | `#16211c` | Teks utama                                           |
| `--muted`   | `#55625b` | Teks kedua (kontras di atas `--bg` minimal 4.5:1)    |
| `--bg`      | `#f4f5f2` | Latar halaman                                        |
| `--surface` | `#ffffff` | Kartu dan form                                       |
| `--line`    | `#dfe3dd` | Garis pemisah                                        |
| `--primary` | `#1d5c45` | Warna inti: tombol utama, menu aktif, link           |
| `--accent`  | `#e9b949` | Aksen: hanya garis fokus keyboard (outline saat Tab) |
| `--in`      | `#1d7a4c` | Jumlah uang masuk (+)                                |
| `--out`     | `#b4372d` | Jumlah uang keluar (-) dan error                     |

Alasan hijau tua: warna uang dan dompet, dan bukan biru default. Hijau dan merah untuk masuk dan keluar selalu
disertai tanda + / - dan label teks, jadi tidak hanya mengandalkan warna.

Tema gelap: tidak dibuat dulu. Alasan: aplikasi dipakai siang hari di loket dan kantin, dan tema kedua
menambah pekerjaan dan risiko kontras rusak. Bisa ditambah nanti kalau tim minta.

## Tipografi

- Font: system font stack (`system-ui, "Segoe UI", Roboto, sans-serif`).
  Alasan: aplikasi dinilai dari ZIP dan dijalankan lokal tanpa internet (ADR-001), jadi tidak ada Google Fonts.
- Angka uang pakai `font-variant-numeric: tabular-nums` supaya digit sejajar di tabel.
- Empat ukuran: 14px (label kecil), 16px (isi), 22px (judul halaman), 40px (angka saldo).
- Tidak ada huruf kapital semua dengan spasi lebar, tidak ada font monospace untuk gaya.

## Motif identitas

Angka Rupiah adalah "tokoh utama". Saldo tampil besar dan tebal sebagai fokus layar, dan setiap jumlah
transaksi selalu diawali tanda + atau - dengan warna masuk/keluar. Pola ini diulang di Dashboard, Kirim saldo,
Riwayat, dan halaman admin.

## Bentuk

- Radius: 6px untuk input dan tombol, 10px untuk kartu. Tidak ada bentuk pil kecuali label role (USER/ADMIN).
- Bayangan: tidak ada, kecuali kartu saldo (satu bayangan tipis, karena itu fokus layar).
- Tanpa gradient, glow, glassmorphism, pola grid di latar, emoji, atau ikon dekorasi.
- Ikon hanya kalau punya fungsi. Saat ini cuma satu: ikon mata di sebelah saldo untuk sembunyikan/tampilkan saldo (SVG inline, dengan label untuk pembaca layar).
- UI library: Tailwind CSS v4 (sudah diputuskan). Tanpa library ikon dan tanpa library UI lain (shadcn/Mantine tidak dipakai).

## Navigasi (shell)

- Desktop (lebar 900px ke atas): menu samping, menu aktif ditandai warna + tebal huruf + garis kiri (menandai state aktif).
- HP (di bawah 900px): menu tetap berupa baris tab yang bisa digeser. Tidak ada panel atau tombol "Menu" khusus HP karena tidak diminta RENCANA. Target sentuh minimal 44px.
- Hanya menu yang benar-benar ada. Halaman P5 yang belum jadi tetap muncul, dengan label jelas bahwa sedang dikerjakan.

## Gerak

Hanya efek hover dan focus (MOTION 1). Tidak ada animasi berulang. Menghormati `prefers-reduced-motion`.

## Status UI

- Loading: sebutkan apa yang dimuat ("Memuat saldo...").
- Kosong: sebutkan sebabnya dan langkah berikutnya ("Belum ada transaksi. Minta admin top up atau terima transfer dari teman.").
- Error: tampilkan `detail` dari ProblemDetails backend + tombol "Coba lagi" kalau masuk akal.

## Teks

Bahasa Indonesia santai-sopan, sapaan "kamu". Tanpa tanda pisah panjang, tanpa kata promosi.
Tombol memakai kata kerja yang jelas: "Masuk", "Bayar", "Coba lagi", "Keluar".
