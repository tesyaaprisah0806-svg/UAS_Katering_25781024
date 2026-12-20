# Sistem Manajemen Menu, Pesanan & Dapur Katering

Aplikasi web **PHP 8 + MySQL 8** dengan REST API dan integrasi AI **OmniRoute** untuk **Ujian Akhir Praktikum Pemrograman API (PMI 1326)**.

- **NPM:** `25781024`
- **Studi Kasus:** Studi Kasus 5 — Katering (`25781024` → digit terakhir `4 mod 5 = 4`)
- **Dokumen Kebutuhan:** [docs/DAFTAR_KEBUTUHAN.md](docs/DAFTAR_KEBUTUHAN.md)
- **Dokumentasi Endpoint API:** [docs/DAFTAR_ENDPOINT.md](docs/DAFTAR_ENDPOINT.md)
- **Berkas SQL:** [database/katering_dapur.sql](database/katering_dapur.sql)

---

## Fitur Utama (Sesuai Keputusan Akhir)
1. **Login Khusus 4 Petugas Katering:** Sesi PHP aman (`HttpOnly`, `SameSite=Lax`, password bcrypt bukan `rendang`/`semur`). Pelanggan tidak login.
2. **Manajemen Menu & Alergen tanpa Hapus:** Kategori `nasi_kotak`, `prasmanan`, `kue`, harga per porsi, serta catatan alergen (`kacang`, `udang`, `telur`, `susu`, dll.). Menu berhenti dijual dinonaktifkan (`aktif = 0`), tidak dihapus agar riwayat pesanan lama tetap terbaca.
3. **Daftar Kerja Dapur Urut Tanggal Acara:** Menampilkan pesanan `baru` dan `dimasak`, diurutkan dari `tanggal_acara` paling dekat. Pesanan `dikirim` dan `batal` hilang dari dapur tetapi tetap tersimpan di riwayat.
4. **Riwayat Pemesan via Nomor HP:** Cari berdasarkan nomor HP untuk melihat seluruh pesanan terdahulu (menu, tanggal acara, alamat antar, status jadi/batal).
5. **Rekomendasi Menu AI OmniRoute (Aman Alergi):** Hanya menyarankan menu aktif dan menyaring keluar menu yang mengandung alergen secara ganda di sisi server; petugas bebas mengubah pilihan, wajib memeriksa ulang alergen, dan tetap bisa memilih menu manual bila AI gagal.

---

## Cara Menjalankan Secara Lokal
1. Pastikan **MySQL** berjalan (mis. Laragon), lalu impor skema:
   ```powershell
   Get-Content -Raw database/katering_dapur.sql | mysql -u root
   ```
2. Salin `.env.example` menjadi `.env` lalu isi `OMNIROUTE_API_KEY`:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Jalankan server lokal dengan klik ganda `start.bat` atau lewat terminal:
   ```powershell
   php -S 127.0.0.1:8001 router.php
   ```
4. Buka `http://127.0.0.1:8001`.

---

## Akun Demo Petugas (4 Petugas)
- Pemilik: `nyak` / `KatNyak#2026`
- Admin: `wong` / `KatWong#2026`
- Dapur: `budi` / `KatBudi#2026`
- Pengantar: `siti` / `KatSiti#2026`

## Pengujian Otomatis
```powershell
php tests/api_test.php http://127.0.0.1:8001
```
