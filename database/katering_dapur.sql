-- ============================================================================
-- Basis Data: Sistem Manajemen Menu, Pesanan & Dapur Katering
-- Studi Kasus 5 (NPM 25781024) - UAP Pemrograman API (PMI 1326)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `katering_dapur`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `katering_dapur`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `pesanan`;
DROP TABLE IF EXISTS `menu`;
DROP TABLE IF EXISTS `petugas`;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- Tabel 1: petugas (khusus 4 petugas katering, pelanggan tidak login)
-- Password bcrypt aman, dilarang 'rendang' atau 'semur'
-- ----------------------------------------------------------------------------
CREATE TABLE `petugas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `nama_lengkap` VARCHAR(100) NOT NULL,
  `peran` ENUM('pemilik', 'admin', 'dapur', 'pengantar') NOT NULL DEFAULT 'dapur',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_petugas_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Tabel 2: menu (tidak boleh dihapus; menu berhenti dijual diset aktif = 0
-- agar catatan pesanan lama tetap terbaca utuh)
-- ----------------------------------------------------------------------------
CREATE TABLE `menu` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_menu` VARCHAR(120) NOT NULL,
  `kategori` ENUM('nasi_kotak', 'prasmanan', 'kue') NOT NULL,
  `harga_per_porsi` INT UNSIGNED NOT NULL,
  `alergen` VARCHAR(255) NOT NULL DEFAULT '',
  `aktif` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_menu_aktif_kategori` (`aktif`, `kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Tabel 3: pesanan (daftar kerja dapur urut tanggal_acara paling dekat;
-- status dikirim & batal hilang dari dapur namun tetap di riwayat pemesan)
-- ----------------------------------------------------------------------------
CREATE TABLE `pesanan` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `menu_id` INT UNSIGNED NOT NULL,
  `petugas_id` INT UNSIGNED NOT NULL,
  `nama_pemesan` VARCHAR(100) NOT NULL,
  `no_hp` VARCHAR(25) NOT NULL,
  `tanggal_acara` DATE NOT NULL,
  `jumlah_porsi` INT UNSIGNED NOT NULL,
  `harga_satuan` INT UNSIGNED NOT NULL,
  `total_harga` INT UNSIGNED NOT NULL,
  `alamat_antar` TEXT NOT NULL,
  `catatan_acara` VARCHAR(500) NOT NULL DEFAULT '',
  `status` ENUM('baru', 'dimasak', 'dikirim', 'batal') NOT NULL DEFAULT 'baru',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pesanan_dapur` (`status`, `tanggal_acara`, `created_at`),
  KEY `idx_pesanan_hp` (`no_hp`, `tanggal_acara`),
  CONSTRAINT `fk_pesanan_menu`
    FOREIGN KEY (`menu_id`) REFERENCES `menu` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_pesanan_petugas`
    FOREIGN KEY (`petugas_id`) REFERENCES `petugas` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Seed 4 Petugas Katering (akun demo: nyak/KatNyak#2026, wong/KatWong#2026,
-- budi/KatBudi#2026, siti/KatSiti#2026)
-- ----------------------------------------------------------------------------
INSERT INTO `petugas` (`username`, `password_hash`, `nama_lengkap`, `peran`) VALUES
  ('nyak', '$2y$12$Q5zSVEFtn2MAOIDqAN3fn.m4OYaazExuxif83JB4y7ZweWrhpmUoO', 'Nyak Rohaya', 'pemilik'),
  ('wong', '$2y$12$78ZNn5MOpWPTbxTdM7UGy.o5ApS8K70KtXU/QW.zNKoOFrur7Cg7W', 'Bang Wong', 'admin'),
  ('budi', '$2y$12$DbNSU/5ILAYJ5ky5AdPvaOfsGKJfg1WULmiViF474KdQG2ogbKcsS', 'Budi Santoso', 'dapur'),
  ('siti', '$2y$12$23t5QeoHr1tahbEYxGRmP.GgzNU0HhfxXomYw4nopnqY5/2zbstTG', 'Siti Rahma', 'pengantar');

-- ----------------------------------------------------------------------------
-- Seed Menu Katering (mencakup alergen kacang, udang, telur, susu, bebas alergen,
-- dan 1 menu nonaktif untuk membuktikan riwayat pesanan lama tetap terbaca)
-- ----------------------------------------------------------------------------
INSERT INTO `menu` (`nama_menu`, `kategori`, `harga_per_porsi`, `alergen`, `aktif`) VALUES
  ('Nasi Kotak Ayam Bakar Madu', 'nasi_kotak', 28000, '', 1),
  ('Nasi Kotak Rendang Daging & Sambal Ijo', 'nasi_kotak', 35000, '', 1),
  ('Nasi Kotak Udang Balado & Telur Dadar', 'nasi_kotak', 34000, 'udang,telur', 1),
  ('Prasmanan Nusantara Ayam Kecap & Capcay', 'prasmanan', 45000, '', 1),
  ('Prasmanan Gado-Gado & Sate Ayam Kacang', 'prasmanan', 42000, 'kacang,telur', 1),
  ('Paket Kue Tampah Tradisional & Sus Krim', 'kue', 18000, 'telur,susu', 1),
  ('Nasi Kotak Gulai Kepala Kakap (Menu Lama)', 'nasi_kotak', 38000, 'ikan', 0);

-- ----------------------------------------------------------------------------
-- Seed Pesanan Contoh:
-- 1. Pesanan lama (dikirim & batal) termasuk yg memakai menu nonaktif (id=7)
-- 2. Pesanan aktif dapur: yang masuk lebih dulu acaranya 25 hari lagi,
--    yang masuk belakangan acaranya besok -> dapur wajib taruh besok di #1
-- ----------------------------------------------------------------------------
INSERT INTO `pesanan`
  (`menu_id`, `petugas_id`, `nama_pemesan`, `no_hp`, `tanggal_acara`, `jumlah_porsi`, `harga_satuan`, `total_harga`, `alamat_antar`, `catatan_acara`, `status`, `created_at`)
VALUES
  -- Riwayat lama (tidak tampil di daftar kerja dapur, tampil di riwayat pemesan 081270001111)
  (7, 2, 'Ibu Ratna Dewi', '081270001111', DATE_SUB(CURDATE(), INTERVAL 20 DAY), 30, 38000, 1140000,
   'Jl. Teuku Umar No. 18, Kedaton, Bandar Lampung', 'Pengajian rutin keluarga', 'dikirim',
   DATE_SUB(NOW(), INTERVAL 25 DAY)),
  (3, 2, 'Ibu Ratna Dewi', '081270001111', DATE_SUB(CURDATE(), INTERVAL 7 DAY), 25, 34000, 850000,
   'Jl. Teuku Umar No. 18, Kedaton, Bandar Lampung', 'Batal karena tamu ada yang alergi udang', 'batal',
   DATE_SUB(NOW(), INTERVAL 10 DAY)),

  -- Antrean dapur aktif:
  -- Masuk PALING DULU (-3 hari), tapi acara 25 HARI LAGI (harus di urutan paling bawah!)
  (4, 2, 'Pak Hendra Wijaya', '081366002233', DATE_ADD(CURDATE(), INTERVAL 25 DAY), 80, 45000, 3600000,
   'Gedung Serbaguna Sukarame, Jl. Endro Suratmin No. 5', 'Tasyakuran khitanan, bebas seafood', 'baru',
   DATE_SUB(NOW(), INTERVAL 3 DAY)),
  -- Masuk KEDUA (-1 hari), acara 3 HARI LAGI
  (6, 2, 'Ibu Ratna Dewi', '081270001111', DATE_ADD(CURDATE(), INTERVAL 3 DAY), 40, 18000, 720000,
   'Jl. Teuku Umar No. 18, Kedaton, Bandar Lampung', 'Arisan RT pagi pukul 09.00', 'baru',
   DATE_SUB(NOW(), INTERVAL 1 DAY)),
  -- Masuk PALING AKHIR (-2 jam), tapi acara BESOK (+1 hari -> wajib urutan #1 dapur!)
  (1, 2, 'Mbak Larasati', '085277009988', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 100, 28000, 2800000,
   'Kantor Dinas Pendidikan, Jl. Cut Meutia No. 22', 'Rapat koordinasi, minta antar jam 11.00', 'dimasak',
   DATE_SUB(NOW(), INTERVAL 2 HOUR));
