# Daftar Kebutuhan Aplikasi — Sistem Manajemen Menu, Pesanan & Dapur Katering

**Mata Kuliah:** Pemrograman API (PMI 1326) — Ujian Akhir Praktikum  
**NPM:** `25781024`  
**Studi Kasus:** Studi Kasus 5 — Katering (`25781024` → digit terakhir `4 mod 5 = 4` → `kasus5.mp3`)

---

## 1. Latar Belakang Masalah
Sebelumnya pesanan katering dicatat terpisah-pisah di papan tulis (pernah dipakai menutup panci), buku catatan, dan chat sehingga sering terlewat atau mendadak baru diketahui dapur. Pengiriman juga pernah salah rumah karena alamat antar tidak tercatat rapi. Tim katering membutuhkan satu aplikasi terpusat untuk mengelola menu, pesanan, jadwal kerja dapur, riwayat pemesan, serta rekomendasi menu aman alergi.

---

## 2. Pengguna Sistem (Keputusan Akhir)
- **Pengguna yang diizinkan:** Hanya **4 petugas katering** yang masuk menggunakan nama pengguna dan kata sandi (bukan `rendang` atau `semur`).
- **Bukan pengguna:** **Pelanggan tidak ikut memakai/login** ke aplikasi ini.

---

## 3. Kebutuhan Fungsional (Keputusan Akhir)

| Kode | Kebutuhan | Rincian & Aturan Bisnis Final |
|---|---|---|
| **KF-01** | **Autentikasi Petugas Katering** | Login wajib memakai `username` dan `password` ter-hash bcrypt, plus `logout`. Seluruh data dan API operasional dilindungi sesi server. |
| **KF-02** | **Manajemen Menu & Alergen** | Menyimpan `nama_menu`, `kategori` (`nasi_kotak`, `prasmanan`, atau `kue`), `harga_per_porsi`, daftar bahan pemicu alergi (`alergen`: mis. kacang, udang, telur, susu), dan status `aktif`. |
| **KF-03** | **Nonaktifkan Menu tanpa Hapus** | Menu yang sudah tidak dijual **tidak boleh dihapus** karena pesanan lama masih merujuk menu tersebut. Menu cukup **dinonaktifkan (`aktif = 0`)**: tidak bisa dipesan untuk pesanan baru dan tidak boleh disarankan AI, namun catatan pesanan lama tetap terbaca utuh. |
| **KF-04** | **Pencatatan Pesanan** | Mencatat `nama_pemesan`, `no_hp`, `tanggal_acara`, pilihan menu aktif (`menu_id`), `jumlah_porsi`, `alamat_antar` (wajib jelas agar tidak salah rumah), `catatan_acara`, dan `total_harga` otomatis. Status awal: `baru`. |
| **KF-05** | **Daftar Kerja Dapur** | Menampilkan pesanan aktif dapur berstatus `baru` dan `dimasak` saja. **Aturan urutan final:** diurutkan menurut **`tanggal_acara` paling dekat** (bukan urutan pesanan masuk agar acara bulan depan tidak dimasak duluan). Status `dikirim` dan `batal` otomatis tidak tampil di daftar kerja dapur. |
| **KF-06** | **Perubahan Status Pesanan** | Petugas dapat mengubah status pesanan: `baru`, `dimasak`, `dikirim`, atau `batal`. Catatan pesanan tidak dihapus agar riwayat tetap terjaga. |
| **KF-07** | **Riwayat Pemesan via Nomor HP** | Petugas dapat mencari riwayat pemesan berdasarkan **nomor HP** (dan nama) untuk melihat menu apa yang pernah dipesan (termasuk yang menunya kini nonaktif), tanggal acara, alamat, dan statusnya (`dikirim` / `batal` / aktif). |
| **KF-08** | **Rekomendasi Menu AI Aman Alergi (OmniRoute)** | Membaca cerita acara pelanggan (mis. arisan 20 orang, alergi udang) lalu memanggil OmniRoute (`https://omni.ib-center.com/v1/chat/completions`) di sisi server untuk menyarankan menu. **Aturan keras:** hanya menyarankan menu **aktif**, **menu yang mengandung alergen yang disebut dilarang muncul** (difilter ganda di server sebelum & sesudah AI), petugas tetap bebas mengubah pilihan menu, dan petugas tetap wajib memeriksa ulang alergen sebelum menyimpan. |
| **KF-09** | **Fallback Manual saat AI Gagal** | Jika layanan AI gagal, lambat (timeout), atau kuota penuh, tampilkan pesan jelas dan pencatatan pesanan tetap berlanjut dengan pemilihan menu aktif secara manual. |

---

## 4. Kebutuhan Non-Fungsional

| Kode | Aspek | Kriteria Implementasi |
|---|---|---|
| **KNF-01** | **Keamanan API Key** | API key OmniRoute disimpan hanya di `.env` lokal (masuk `.gitignore`), dipanggil 100% di sisi server PHP, tidak pernah dikirim ke browser atau di-commit ke Git. |
| **KNF-02** | **Keamanan Login & Sesi** | Password petugas di-hash bcrypt (`password_hash`/`password_verify`), tidak memakai sandi lemah (`rendang`/`semur`), sesi memakai cookie `HttpOnly` + `SameSite=Lax` + `session_regenerate_id(true)`. |
| **KNF-03** | **Keamanan Data & Validasi** | Kueri MySQL menggunakan PDO *prepared statements*, validasi input ketat (enum, tanggal, nomor HP, status `aktif` menu), serta penolakan eksplisit `HTTP 405` untuk `DELETE /api/menu/{id}` dan `DELETE /api/pesanan/{id}`. |
| **KNF-04** | **Keselamatan Alergi Ganda** | Penyaringan menu aktif dan penghindaran alergen dilakukan secara deterministik di kode server PHP sebelum dan sesudah pemanggilan AI agar tidak bergantung sepenuhnya pada kepatuhan prompt LLM. |

---

## 5. Fitur di Luar Cakupan (Ditolak pada Keputusan Akhir)

| Ide yang Sempat Disebut | Keputusan Akhir | Alasan dari Rekaman |
|---|---|---|
| **Auto-posting foto masakan ke Instagram** | **Ditolak (Tidak dibuat)** | Pemilik menolak karena tidak dibutuhkan ("fotomu peteng kabeh, gak usah"). |
| **Perhitungan gaji karyawan** | **Ditolak (Tidak dibuat)** | Pemilik menghitung gaji sendiri dan menegaskan tidak usah masuk ke aplikasi. |
| **Hapus fisik (`DELETE`) data menu** | **Ditolak (Diganti nonaktif)** | Menghapus menu akan membuat catatan pesanan lama menjadi kosong/membingungkan; diganti status nonaktif. |
| **Urutan kerja dapur berdasarkan pesanan masuk (FIFO)** | **Ditolak (Diganti tanggal acara terdekat)** | Pesanan masuk duluan bisa saja acaranya bulan depan sehingga akan basi bila dimasak lebih dulu. |
| **Akun/login untuk pelanggan** | **Ditolak (Tidak dibuat)** | Aplikasi hanya digunakan oleh 4 petugas internal katering. |
