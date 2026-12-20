# Daftar Endpoint API — Sistem Manajemen Katering

**Base URL Lokal:** `http://127.0.0.1:8001` (via `php -S 127.0.0.1:8001 router.php` atau `start.bat`)  
**Format Data:** `application/json; charset=utf-8`  
**Autentikasi:** Sesi cookie PHP (`HttpOnly`, `SameSite=Lax`). Seluruh endpoint selain login/logout mengembalikan `401 Unauthorized` jika belum login.

---

## Ringkasan Endpoint (11 Endpoint + 2 Penolakan Audit)

| No | Metode | Alamat | Auth | Fungsi |
|---|---|---|---|---|
| 1 | `POST` | `/api/auth/login` | Publik | Login petugas katering dan membuat sesi |
| 2 | `POST` | `/api/auth/logout` | Sesi | Keluar dan menghapus sesi petugas |
| 3 | `GET` | `/api/auth/me` | Sesi | Profil petugas yang sedang login |
| 4 | `GET` | `/api/menu` | Sesi | Daftar menu (opsional `?aktif=1` & `?kategori=nasi_kotak\|prasmanan\|kue`) |
| 5 | `POST` | `/api/menu` | Sesi | Tambah menu baru beserta harga dan daftar alergen |
| 6 | `PATCH` | `/api/menu/{id}/aktif` | Sesi | Aktifkan atau nonaktifkan menu (tanpa menghapus) |
| 7 | `GET` | `/api/dapur` | Sesi | Daftar kerja dapur aktif (`baru`, `dimasak`) urut `tanggal_acara` paling dekat |
| 8 | `POST` | `/api/pesanan` | Sesi | Catat pesanan baru (wajib menu `aktif = 1`) |
| 9 | `PATCH` | `/api/pesanan/{id}/status` | Sesi | Ubah status pesanan (`baru`, `dimasak`, `dikirim`, `batal`) |
| 10 | `GET` | `/api/riwayat?q=...` | Sesi | Cari riwayat pemesan via nomor HP / nama (tetap tampilkan menu nonaktif, dikirim & batal) |
| 11 | `POST` | `/api/ai/rekomendasi-menu` | Sesi | Saran menu aktif & bebas alergen via OmniRoute server-side |
| — | `DELETE` | `/api/menu/{id}` | Sesi | **Ditolak (`405`)** — menu tidak boleh dihapus, gunakan nonaktif |
| — | `DELETE` | `/api/pesanan/{id}` | Sesi | **Ditolak (`405`)** — pesanan tidak boleh dihapus, gunakan status `batal` |

---

## Rincian Request & Response

### 1. `POST /api/auth/login`
**Permintaan:**
```json
{
  "username": "nyak",
  "password": "KatNyak#2026"
}
```
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Login berhasil.",
  "data": {
    "petugas": {
      "id": 1,
      "username": "nyak",
      "nama_lengkap": "Nyak Rohaya",
      "peran": "pemilik"
    }
  }
}
```

### 2. `POST /api/auth/logout`
**Jawaban (`200 OK`):**
```json
{ "status": "ok", "message": "Logout berhasil." }
```

### 3. `GET /api/auth/me`
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "data": {
    "petugas": {
      "id": 1,
      "username": "nyak",
      "nama_lengkap": "Nyak Rohaya",
      "peran": "pemilik"
    }
  }
}
```

### 4. `GET /api/menu?aktif=1`
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "total": 6,
  "data": [
    {
      "id": 1,
      "nama_menu": "Nasi Kotak Ayam Bakar Madu",
      "kategori": "nasi_kotak",
      "harga_per_porsi": 28000,
      "alergen": "",
      "alergen_list": [],
      "aktif": 1,
      "total_dipesan": 1
    }
  ]
}
```

### 5. `POST /api/menu`
**Permintaan:**
```json
{
  "nama_menu": "Nasi Kotak Ayam Kremes",
  "kategori": "nasi_kotak",
  "harga_per_porsi": 30000,
  "alergen": "telur"
}
```
**Jawaban (`201 Created`):**
```json
{
  "status": "ok",
  "message": "Menu baru berhasil ditambahkan.",
  "data": {
    "id": 8,
    "nama_menu": "Nasi Kotak Ayam Kremes",
    "kategori": "nasi_kotak",
    "harga_per_porsi": 30000,
    "alergen": "telur",
    "alergen_list": ["telur"],
    "aktif": 1
  }
}
```

### 6. `PATCH /api/menu/{id}/aktif`
**Permintaan:**
```json
{ "aktif": false }
```
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Menu dinonaktifkan (tidak bisa dipesan baru, pesanan lama tetap terbaca).",
  "data": {
    "id": 8,
    "nama_menu": "Nasi Kotak Ayam Kremes",
    "aktif": 0
  }
}
```

### 7. `GET /api/dapur`
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "ringkasan": {
    "total_aktif": 3,
    "baru": 2,
    "dimasak": 1,
    "total_porsi": 220
  },
  "data": [
    {
      "id": 5,
      "urutan_kerja": 1,
      "menu_id": 1,
      "nama_menu": "Nasi Kotak Ayam Bakar Madu",
      "kategori": "nasi_kotak",
      "nama_pemesan": "Mbak Larasati",
      "no_hp": "085277009988",
      "tanggal_acara": "2026-12-21",
      "jumlah_porsi": 100,
      "total_harga": 2800000,
      "alamat_antar": "Kantor Dinas Pendidikan, Jl. Cut Meutia No. 22",
      "status": "dimasak"
    }
  ]
}
```

### 8. `POST /api/pesanan`
**Permintaan:**
```json
{
  "menu_id": 1,
  "nama_pemesan": "Ibu Sari",
  "no_hp": "081270005566",
  "tanggal_acara": "2026-12-24",
  "jumlah_porsi": 20,
  "alamat_antar": "Jl. ZA Pagar Alam No. 45, Bandar Lampung",
  "catatan_acara": "Arisan ibu-ibu, bebas udang"
}
```
**Jawaban (`201 Created`):**
```json
{
  "status": "ok",
  "message": "Pesanan berhasil dicatat ke daftar kerja dapur.",
  "data": {
    "id": 6,
    "menu_id": 1,
    "nama_menu": "Nasi Kotak Ayam Bakar Madu",
    "jumlah_porsi": 20,
    "harga_satuan": 28000,
    "total_harga": 560000,
    "status": "baru"
  }
}
```

### 9. `PATCH /api/pesanan/{id}/status`
**Permintaan:**
```json
{ "status": "dikirim" }
```
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Status pesanan diperbarui menjadi dikirim.",
  "data": {
    "id": 6,
    "status": "dikirim"
  }
}
```

### 10. `GET /api/riwayat?q=081270001111`
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "query": "081270001111",
  "total": 3,
  "data": [
    {
      "id": 1,
      "nama_menu": "Nasi Kotak Gulai Kepala Kakap (Menu Lama)",
      "menu_aktif": 0,
      "nama_pemesan": "Ibu Ratna Dewi",
      "no_hp": "081270001111",
      "tanggal_acara": "2026-11-30",
      "jumlah_porsi": 30,
      "status": "dikirim"
    }
  ]
}
```

### 11. `POST /api/ai/rekomendasi-menu`
**Permintaan:**
```json
{
  "cerita_acara": "Acara arisan ibu-ibu 20 orang, ada yang alergi udang, enaknya menu apa?",
  "alergen_dihindari": "udang"
}
```
**Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "data": {
    "alergen_terdeteksi": ["udang"],
    "rekomendasi": [
      {
        "menu_id": 1,
        "nama_menu": "Nasi Kotak Ayam Bakar Madu",
        "kategori": "nasi_kotak",
        "harga_per_porsi": 28000,
        "alergen": "",
        "alasan": "Praktis untuk 20 peserta arisan dan aman dari alergen udang."
      }
    ],
    "catatan_ringkas": "Seluruh saran berasal dari menu aktif bebas udang.",
    "model": "gemini-3.6-flash",
    "peringatan_petugas": "Saran AI hanya referensi. Petugas wajib memeriksa ulang kecocokan menu dan bahan alergen sebelum menyimpan pesanan."
  }
}
```
**Jawaban Fallback saat AI Gagal/Timeout (`503`/`504`):**
```json
{
  "status": "error",
  "fallback_manual": true,
  "error": "Layanan AI terlalu lambat merespons (timeout). Pesanan tetap dapat dicatat dengan memilih menu aktif secara manual."
}
```
