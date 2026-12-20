<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';

const ALLOWED_KATEGORI = ['nasi_kotak', 'prasmanan', 'kue'];

function handle_menu_list(): never
{
    require_petugas();
    $pdo = get_pdo();

    $where  = [];
    $params = [];

    if (isset($_GET['aktif']) && $_GET['aktif'] !== '') {
        $where[]         = 'm.aktif = :aktif';
        $params['aktif'] = ((string) $_GET['aktif'] === '1' || (string) $_GET['aktif'] === 'true') ? 1 : 0;
    }

    $kat = strtolower(clean_str($_GET['kategori'] ?? ''));
    if ($kat !== '' && in_array($kat, ALLOWED_KATEGORI, true)) {
        $where[]            = 'm.kategori = :kategori';
        $params['kategori'] = $kat;
    }

    $sql = 'SELECT m.id, m.nama_menu, m.kategori, m.harga_per_porsi, m.alergen, m.aktif, m.created_at, COUNT(p.id) AS total_dipesan FROM menu m LEFT JOIN pesanan p ON p.menu_id = m.id';
    if (!empty($where)) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' GROUP BY m.id ORDER BY m.aktif DESC, m.kategori ASC, m.nama_menu ASC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    foreach ($rows as &$r) {
        $r['id']              = (int) $r['id'];
        $r['harga_per_porsi'] = (int) $r['harga_per_porsi'];
        $r['aktif']           = (int) $r['aktif'];
        $r['total_dipesan']   = (int) $r['total_dipesan'];
        $r['alergen_list']    = parse_alergen_list((string) $r['alergen']);
    }
    unset($r);

    json_response(200, [
        'status' => 'ok',
        'total'  => count($rows),
        'data'   => $rows,
    ]);
}

function handle_menu_create(): never
{
    require_petugas();
    $body = read_json_body();

    $namaMenu = clean_str($body['nama_menu'] ?? '');
    $kategori = strtolower(clean_str($body['kategori'] ?? ''));
    $harga    = isset($body['harga_per_porsi']) ? (int) $body['harga_per_porsi'] : 0;
    $alergen  = normalize_alergen_csv($body['alergen'] ?? '');

    $errors = [];
    if ($namaMenu === '' || mb_strlen($namaMenu) > 120) {
        $errors['nama_menu'] = 'Nama menu wajib diisi (maksimal 120 karakter).';
    }
    if (!in_array($kategori, ALLOWED_KATEGORI, true)) {
        $errors['kategori'] = 'Kategori wajib dipilih: nasi_kotak, prasmanan, atau kue.';
    }
    if ($harga < 1000 || $harga > 50000000) {
        $errors['harga_per_porsi'] = 'Harga per porsi wajib berupa angka positif (minimal Rp1.000).';
    }
    if (mb_strlen($alergen) > 255) {
        $errors['alergen'] = 'Daftar alergen terlalu panjang.';
    }

    if (!empty($errors)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Data menu belum valid. Periksa kolom yang ditandai.',
            'fields' => $errors,
        ]);
    }

    $pdo  = get_pdo();
    $stmt = $pdo->prepare(
        'INSERT INTO menu (nama_menu, kategori, harga_per_porsi, alergen, aktif) VALUES (:nama_menu, :kategori, :harga_per_porsi, :alergen, 1)'
    );
    $stmt->execute([
        'nama_menu'       => $namaMenu,
        'kategori'        => $kategori,
        'harga_per_porsi' => $harga,
        'alergen'         => $alergen,
    ]);

    $id  = (int) $pdo->lastInsertId();
    $get = $pdo->prepare('SELECT id, nama_menu, kategori, harga_per_porsi, alergen, aktif, created_at FROM menu WHERE id = :id');
    $get->execute(['id' => $id]);
    $row = $get->fetch();
    $row['id']              = (int) $row['id'];
    $row['harga_per_porsi'] = (int) $row['harga_per_porsi'];
    $row['aktif']           = (int) $row['aktif'];
    $row['alergen_list']    = parse_alergen_list((string) $row['alergen']);

    json_response(201, [
        'status'  => 'ok',
        'message' => 'Menu baru berhasil ditambahkan.',
        'data'    => $row,
    ]);
}

function handle_menu_toggle_aktif(int $id): never
{
    require_petugas();
    $body = read_json_body();

    if (!array_key_exists('aktif', $body)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Field aktif (true/false atau 1/0) wajib diisi.',
        ]);
    }
    $aktif = filter_var($body['aktif'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($aktif === null) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Nilai aktif harus berupa boolean (true/false atau 1/0).',
        ]);
    }

    $pdo = get_pdo();
    $cek = $pdo->prepare('SELECT id FROM menu WHERE id = :id LIMIT 1');
    $cek->execute(['id' => $id]);
    if (!$cek->fetch()) {
        json_response(404, ['status' => 'error', 'error' => 'Menu tidak ditemukan.']);
    }

    $upd = $pdo->prepare('UPDATE menu SET aktif = :aktif WHERE id = :id');
    $upd->execute(['aktif' => $aktif ? 1 : 0, 'id' => $id]);

    $get = $pdo->prepare('SELECT id, nama_menu, kategori, harga_per_porsi, alergen, aktif, created_at FROM menu WHERE id = :id');
    $get->execute(['id' => $id]);
    $row = $get->fetch();
    $row['id']              = (int) $row['id'];
    $row['harga_per_porsi'] = (int) $row['harga_per_porsi'];
    $row['aktif']           = (int) $row['aktif'];
    $row['alergen_list']    = parse_alergen_list((string) $row['alergen']);

    json_response(200, [
        'status'  => 'ok',
        'message' => $aktif ? 'Menu diaktifkan kembali.' : 'Menu dinonaktifkan (tidak bisa dipesan baru, pesanan lama tetap terbaca).',
        'data'    => $row,
    ]);
}

function handle_menu_delete_forbidden(): never
{
    require_petugas();
    json_response(405, [
        'status' => 'error',
        'error'  => 'Menu tidak boleh dihapus agar catatan pesanan lama tetap terbaca. Nonaktifkan menu melalui PATCH /api/menu/{id}/aktif.',
    ]);
}
