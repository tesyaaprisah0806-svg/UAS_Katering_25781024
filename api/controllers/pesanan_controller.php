<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';

const ALLOWED_STATUS_PESANAN = ['baru', 'dimasak', 'dikirim', 'batal'];

function handle_dapur_list(): never
{
    require_petugas();
    $pdo = get_pdo();

    // KEPUTUSAN AKHIR:
    // 1. Hanya tampilkan pesanan aktif dapur: 'baru' dan 'dimasak' ('dikirim' dan 'batal' tidak tampil lagi).
    // 2. Diurutkan berdasarkan tanggal_acara paling dekat (ASC), bukan waktu pesan masuk!
    $sql = <<<'SQL'
        SELECT
            p.id,
            p.menu_id,
            p.nama_pemesan,
            p.no_hp,
            p.tanggal_acara,
            p.jumlah_porsi,
            p.harga_satuan,
            p.total_harga,
            p.alamat_antar,
            p.catatan_acara,
            p.status,
            p.created_at,
            p.updated_at,
            m.nama_menu,
            m.kategori,
            m.alergen,
            m.aktif AS menu_aktif,
            pt.nama_lengkap AS petugas_nama
        FROM pesanan p
        INNER JOIN menu m ON m.id = p.menu_id
        INNER JOIN petugas pt ON pt.id = p.petugas_id
        WHERE p.status IN ('baru', 'dimasak')
        ORDER BY p.tanggal_acara ASC, p.created_at ASC, p.id ASC
    SQL;

    $rows = $pdo->query($sql)->fetchAll();

    $ringkasan = [
        'total_aktif' => count($rows),
        'baru'        => 0,
        'dimasak'     => 0,
        'total_porsi' => 0,
    ];

    foreach ($rows as $idx => &$r) {
        $r['id']           = (int) $r['id'];
        $r['menu_id']      = (int) $r['menu_id'];
        $r['jumlah_porsi'] = (int) $r['jumlah_porsi'];
        $r['harga_satuan'] = (int) $r['harga_satuan'];
        $r['total_harga']  = (int) $r['total_harga'];
        $r['menu_aktif']   = (int) $r['menu_aktif'];
        $r['alergen_list'] = parse_alergen_list((string) $r['alergen']);
        $r['urutan_kerja'] = $idx + 1;

        $ringkasan['total_porsi'] += $r['jumlah_porsi'];
        if ($r['status'] === 'baru') {
            $ringkasan['baru']++;
        } elseif ($r['status'] === 'dimasak') {
            $ringkasan['dimasak']++;
        }
    }
    unset($r);

    json_response(200, [
        'status'    => 'ok',
        'ringkasan' => $ringkasan,
        'data'      => $rows,
    ]);
}

function handle_pesanan_create(): never
{
    $petugas = require_petugas();
    $body    = read_json_body();

    $menuId       = isset($body['menu_id']) ? (int) $body['menu_id'] : 0;
    $namaPemesan  = clean_str($body['nama_pemesan'] ?? '');
    $noHp         = normalize_phone(clean_str($body['no_hp'] ?? ''));
    $tanggalAcara = clean_str($body['tanggal_acara'] ?? '');
    $jumlahPorsi  = isset($body['jumlah_porsi']) ? (int) $body['jumlah_porsi'] : 0;
    $alamatAntar  = clean_str($body['alamat_antar'] ?? '');
    $catatanAcara = clean_str($body['catatan_acara'] ?? '');

    $errors = [];
    if ($menuId <= 0) {
        $errors['menu_id'] = 'Menu wajib dipilih.';
    }
    if ($namaPemesan === '' || mb_strlen($namaPemesan) > 100) {
        $errors['nama_pemesan'] = 'Nama pemesan wajib diisi (maksimal 100 karakter).';
    }
    $digitCount = strlen(preg_replace('/[^0-9]/', '', $noHp) ?? '');
    if ($noHp === '' || $digitCount < 8 || $digitCount > 16) {
        $errors['no_hp'] = 'Nomor HP pemesan wajib diisi (8–16 digit).';
    }
    $dt = DateTimeImmutable::createFromFormat('Y-m-d', $tanggalAcara);
    if (!$dt || $dt->format('Y-m-d') !== $tanggalAcara) {
        $errors['tanggal_acara'] = 'Tanggal acara wajib valid dengan format YYYY-MM-DD.';
    }
    if ($jumlahPorsi < 1 || $jumlahPorsi > 10000) {
        $errors['jumlah_porsi'] = 'Jumlah porsi wajib minimal 1.';
    }
    if ($alamatAntar === '' || mb_strlen($alamatAntar) < 5) {
        $errors['alamat_antar'] = 'Alamat antar wajib diisi dengan jelas agar pengiriman tidak salah rumah.';
    }
    if (mb_strlen($catatanAcara) > 500) {
        $errors['catatan_acara'] = 'Catatan acara maksimal 500 karakter.';
    }

    if (!empty($errors)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Data pesanan belum lengkap. Periksa kolom yang ditandai.',
            'fields' => $errors,
        ]);
    }

    $pdo  = get_pdo();
    $mSt  = $pdo->prepare('SELECT id, nama_menu, kategori, harga_per_porsi, alergen, aktif FROM menu WHERE id = :id LIMIT 1');
    $mSt->execute(['id' => $menuId]);
    $menu = $mSt->fetch();

    if (!$menu) {
        json_response(404, ['status' => 'error', 'error' => 'Menu tidak ditemukan.']);
    }
    if ((int) $menu['aktif'] !== 1) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Menu yang dipilih sudah nonaktif dan tidak dapat dipesan lagi. Pilih menu yang masih aktif.',
            'fields' => ['menu_id' => 'Menu ini sudah dinonaktifkan.'],
        ]);
    }

    $hargaSatuan = (int) $menu['harga_per_porsi'];
    $totalHarga  = $hargaSatuan * $jumlahPorsi;

    $stmt = $pdo->prepare(
        <<<'SQL'
        INSERT INTO pesanan
            (menu_id, petugas_id, nama_pemesan, no_hp, tanggal_acara, jumlah_porsi, harga_satuan, total_harga, alamat_antar, catatan_acara, status)
        VALUES
            (:menu_id, :petugas_id, :nama_pemesan, :no_hp, :tanggal_acara, :jumlah_porsi, :harga_satuan, :total_harga, :alamat_antar, :catatan_acara, 'baru')
        SQL
    );
    $stmt->execute([
        'menu_id'       => $menuId,
        'petugas_id'    => $petugas['id'],
        'nama_pemesan'  => $namaPemesan,
        'no_hp'         => $noHp,
        'tanggal_acara' => $tanggalAcara,
        'jumlah_porsi'  => $jumlahPorsi,
        'harga_satuan'  => $hargaSatuan,
        'total_harga'   => $totalHarga,
        'alamat_antar'  => $alamatAntar,
        'catatan_acara' => $catatanAcara,
    ]);

    $id  = (int) $pdo->lastInsertId();
    $get = $pdo->prepare(
        <<<'SQL'
        SELECT p.*, m.nama_menu, m.kategori, m.alergen, m.aktif AS menu_aktif, pt.nama_lengkap AS petugas_nama
        FROM pesanan p
        INNER JOIN menu m ON m.id = p.menu_id
        INNER JOIN petugas pt ON pt.id = p.petugas_id
        WHERE p.id = :id
        SQL
    );
    $get->execute(['id' => $id]);
    $row = $get->fetch();
    $row['id']           = (int) $row['id'];
    $row['menu_id']      = (int) $row['menu_id'];
    $row['jumlah_porsi'] = (int) $row['jumlah_porsi'];
    $row['harga_satuan'] = (int) $row['harga_satuan'];
    $row['total_harga']  = (int) $row['total_harga'];
    $row['menu_aktif']   = (int) $row['menu_aktif'];
    $row['alergen_list'] = parse_alergen_list((string) $row['alergen']);

    json_response(201, [
        'status'  => 'ok',
        'message' => 'Pesanan berhasil dicatat ke daftar kerja dapur.',
        'data'    => $row,
    ]);
}

function handle_pesanan_update_status(int $id): never
{
    require_petugas();
    $body   = read_json_body();
    $status = strtolower(clean_str($body['status'] ?? ''));

    if (!in_array($status, ALLOWED_STATUS_PESANAN, true)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Status pesanan tidak valid. Gunakan: baru, dimasak, dikirim, atau batal.',
            'fields' => ['status' => 'Pilih salah satu: baru, dimasak, dikirim, batal.'],
        ]);
    }

    $pdo = get_pdo();
    $cek = $pdo->prepare('SELECT id FROM pesanan WHERE id = :id LIMIT 1');
    $cek->execute(['id' => $id]);
    if (!$cek->fetch()) {
        json_response(404, ['status' => 'error', 'error' => 'Pesanan tidak ditemukan.']);
    }

    $upd = $pdo->prepare('UPDATE pesanan SET status = :status WHERE id = :id');
    $upd->execute(['status' => $status, 'id' => $id]);

    $get = $pdo->prepare(
        'SELECT p.id, p.menu_id, p.nama_pemesan, p.no_hp, p.tanggal_acara, p.jumlah_porsi, p.status, m.nama_menu FROM pesanan p INNER JOIN menu m ON m.id = p.menu_id WHERE p.id = :id'
    );
    $get->execute(['id' => $id]);
    $row = $get->fetch();
    $row['id']           = (int) $row['id'];
    $row['menu_id']      = (int) $row['menu_id'];
    $row['jumlah_porsi'] = (int) $row['jumlah_porsi'];

    json_response(200, [
        'status'  => 'ok',
        'message' => "Status pesanan diperbarui menjadi {$status}.",
        'data'    => $row,
    ]);
}

function handle_riwayat_pemesan(): never
{
    require_petugas();
    $q   = clean_str($_GET['q'] ?? '');
    $pdo = get_pdo();

    $sql = <<<'SQL'
        SELECT
            p.id,
            p.menu_id,
            p.nama_pemesan,
            p.no_hp,
            p.tanggal_acara,
            p.jumlah_porsi,
            p.harga_satuan,
            p.total_harga,
            p.alamat_antar,
            p.catatan_acara,
            p.status,
            p.created_at,
            m.nama_menu,
            m.kategori,
            m.alergen,
            m.aktif AS menu_aktif,
            pt.nama_lengkap AS petugas_nama
        FROM pesanan p
        INNER JOIN menu m ON m.id = p.menu_id
        INNER JOIN petugas pt ON pt.id = p.petugas_id
    SQL;

    $params = [];
    if ($q !== '') {
        $qDigits = preg_replace('/[^0-9]/', '', $q) ?? '';
        $conds   = ['p.no_hp LIKE :q_hp', 'p.nama_pemesan LIKE :q_nama'];
        $params['q_hp']   = '%' . $q . '%';
        $params['q_nama'] = '%' . $q . '%';
        if ($qDigits !== '' && $qDigits !== $q) {
            $conds[]            = "REPLACE(REPLACE(p.no_hp, '-', ''), ' ', '') LIKE :q_digits";
            $params['q_digits'] = '%' . $qDigits . '%';
        }
        $sql .= ' WHERE (' . implode(' OR ', $conds) . ')';
    }

    $sql .= ' ORDER BY p.tanggal_acara DESC, p.id DESC LIMIT 100';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    foreach ($rows as &$r) {
        $r['id']           = (int) $r['id'];
        $r['menu_id']      = (int) $r['menu_id'];
        $r['jumlah_porsi'] = (int) $r['jumlah_porsi'];
        $r['harga_satuan'] = (int) $r['harga_satuan'];
        $r['total_harga']  = (int) $r['total_harga'];
        $r['menu_aktif']   = (int) $r['menu_aktif'];
        $r['alergen_list'] = parse_alergen_list((string) $r['alergen']);
    }
    unset($r);

    json_response(200, [
        'status' => 'ok',
        'query'  => $q,
        'total'  => count($rows),
        'data'   => $rows,
    ]);
}

function handle_pesanan_delete_forbidden(): never
{
    require_petugas();
    json_response(405, [
        'status' => 'error',
        'error'  => 'Catatan pesanan tidak dapat dihapus demi riwayat pemesan. Tandai status batal melalui PATCH /api/pesanan/{id}/status.',
    ]);
}
