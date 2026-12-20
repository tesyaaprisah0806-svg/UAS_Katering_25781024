<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/api/services/omniroute.php';
require_once dirname(__DIR__) . '/api/db.php';

$passed = 0;
$failed = 0;

function assert_true(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

function http_req(string $method, string $url, ?array $json = null, string $cookieFile = ''): array
{
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
    ];
    if ($json !== null) {
        $headers[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($json, JSON_UNESCAPED_UNICODE);
    }
    if ($cookieFile !== '') {
        $opts[CURLOPT_COOKIEJAR]  = $cookieFile;
        $opts[CURLOPT_COOKIEFILE] = $cookieFile;
    }
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $raw  = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'code' => $code,
        'raw'  => is_string($raw) ? $raw : '',
        'json' => is_string($raw) ? json_decode($raw, true) : null,
    ];
}

echo "=== 1. Unit Test Filter Alergen, Menu Aktif & Fallback OmniRoute ===\n";

$sampleMenus = [
    ['id' => 1, 'nama_menu' => 'Ayam Bakar', 'kategori' => 'nasi_kotak', 'harga_per_porsi' => 28000, 'alergen' => '', 'aktif' => 1],
    ['id' => 2, 'nama_menu' => 'Udang Balado', 'kategori' => 'nasi_kotak', 'harga_per_porsi' => 34000, 'alergen' => 'udang,telur', 'aktif' => 1],
    ['id' => 3, 'nama_menu' => 'Gado-Gado', 'kategori' => 'prasmanan', 'harga_per_porsi' => 42000, 'alergen' => 'kacang,telur', 'aktif' => 1],
    ['id' => 4, 'nama_menu' => 'Gulai Kakap Lama', 'kategori' => 'nasi_kotak', 'harga_per_porsi' => 38000, 'alergen' => 'ikan', 'aktif' => 0],
];

$al = extract_allergens_from_text('Acara arisan ibu-ibu 20 orang, ada yang alergi udang dan kacang.');
assert_true(in_array('udang', $al, true) && in_array('kacang', $al, true), 'Ekstraksi alergen mendeteksi udang dan kacang');

$safe = filter_safe_active_menus($sampleMenus, $al);
assert_true(count($safe) === 1 && $safe[0]['id'] === 1, 'Filter menyisakan HANYA menu aktif bebas udang & kacang (menu nonaktif & beralergen dibuang)');

// Simulasi AI "nakal" yang nekat mengembalikan menu nonaktif (4) dan menu alergi udang (2) + menu aman (1)
$mockGuard = omniroute_recommend_menus('Arisan 20 orang alergi udang dan kacang', $sampleMenus, [], function () {
    return [
        'ok' => true,
        'http_code' => 200,
        'body' => json_encode([
            'model' => 'bansos.v1.prodi.mi',
            'choices' => [[
                'message' => ['content' => '{"rekomendasi":[{"menu_id":2,"alasan":"Enak"},{"menu_id":4,"alasan":"Lama"},{"menu_id":1,"alasan":"Aman untuk arisan."}],"catatan_ringkas":"Aman bebas udang."}'],
            ]],
        ]),
        'curl_errno' => 0,
        'curl_error' => '',
    ];
});
assert_true(
    $mockGuard['ok'] === true && count($mockGuard['data']['rekomendasi']) === 1 && $mockGuard['data']['rekomendasi'][0]['menu_id'] === 1,
    'Double-guard server menolak menu nonaktif dan menu beralergen meski AI mencoba menyarankannya'
);

$mockTimeout = omniroute_recommend_menus('Arisan 20 orang', $sampleMenus, [], function () {
    return ['ok' => false, 'http_code' => 0, 'body' => '', 'curl_errno' => 28, 'curl_error' => 'Timeout'];
});
assert_true($mockTimeout['ok'] === false && $mockTimeout['http_status'] === 504, 'Fallback timeout AI mengembalikan 504 dan pesan pilih manual');

$baseUrl = $argv[1] ?? '';
if ($baseUrl !== '') {
    echo "\n=== 2. Integration Test HTTP API ({$baseUrl}) ===\n";
    $cookie = tempnam(sys_get_temp_dir(), 'kat_test_');

    // A. Proteksi akses tanpa login
    assert_true(http_req('GET', "{$baseUrl}/api/dapur")['code'] === 401, 'GET /api/dapur tanpa login ditolak 401');
    assert_true(http_req('GET', "{$baseUrl}/api/menu")['code'] === 401, 'GET /api/menu tanpa login ditolak 401');
    assert_true(http_req('POST', "{$baseUrl}/api/ai/rekomendasi-menu", ['cerita_acara' => 'Arisan 20 orang'])['code'] === 401, 'POST /api/ai/rekomendasi-menu tanpa login ditolak 401');

    // B. Login gagal dengan sandi 'rendang' / 'semur' & login sukses
    assert_true(http_req('POST', "{$baseUrl}/api/auth/login", ['username' => 'nyak', 'password' => 'rendang'], $cookie)['code'] === 401, 'Password lemah "rendang" ditolak 401');
    assert_true(http_req('POST', "{$baseUrl}/api/auth/login", ['username' => 'nyak', 'password' => 'semur'], $cookie)['code'] === 401, 'Password lemah "semur" ditolak 401');

    $login = http_req('POST', "{$baseUrl}/api/auth/login", ['username' => 'nyak', 'password' => 'KatNyak#2026'], $cookie);
    assert_true($login['code'] === 200 && ($login['json']['data']['petugas']['username'] ?? '') === 'nyak', 'Login petugas nyak berhasil (200)');

    // C. Urutan daftar kerja dapur: tanggal_acara paling dekat di atas (bukan urutan masuk!)
    $dapur = http_req('GET', "{$baseUrl}/api/dapur", null, $cookie);
    $dList = $dapur['json']['data'] ?? [];
    assert_true(
        $dapur['code'] === 200 && count($dList) >= 3 &&
        $dList[0]['tanggal_acara'] < $dList[1]['tanggal_acara'] &&
        $dList[1]['tanggal_acara'] < $dList[2]['tanggal_acara'],
        'Daftar kerja dapur urut tanggal_acara terdekat terlebih dahulu (bukan urutan pesan masuk)'
    );

    // D. Menu: tambah menu, larangan DELETE (405), nonaktifkan menu, tolak pesanan memakai menu nonaktif
    $newMenu = http_req('POST', "{$baseUrl}/api/menu", [
        'nama_menu'       => 'Nasi Kotak Ikan Pesmol Uji',
        'kategori'        => 'nasi_kotak',
        'harga_per_porsi' => 32000,
        'alergen'         => 'ikan, kacang',
    ], $cookie);
    $menuId = (int) ($newMenu['json']['data']['id'] ?? 0);
    assert_true($newMenu['code'] === 201 && $menuId > 0, 'POST /api/menu berhasil menambah menu baru (201)');

    assert_true(http_req('DELETE', "{$baseUrl}/api/menu/{$menuId}", null, $cookie)['code'] === 405, 'DELETE /api/menu/{id} ditolak 405 (harus nonaktif)');

    // Buat pesanan saat menu aktif, lalu nonaktifkan menu -> cek riwayat tetap terbaca & pesanan baru ditolak
    $newOrder = http_req('POST', "{$baseUrl}/api/pesanan", [
        'menu_id'       => $menuId,
        'nama_pemesan'  => 'Pemesan Uji',
        'no_hp'         => '089988776655',
        'tanggal_acara' => date('Y-m-d', strtotime('+5 days')),
        'jumlah_porsi'  => 20,
        'alamat_antar'  => 'Jl. Raden Intan No. 99, Bandar Lampung',
        'catatan_acara' => 'Uji otomatis',
    ], $cookie);
    $orderId = (int) ($newOrder['json']['data']['id'] ?? 0);
    assert_true($newOrder['code'] === 201 && ($newOrder['json']['data']['total_harga'] ?? 0) === 640000, 'POST /api/pesanan berhasil & total_harga tepat (201)');

    assert_true(http_req('PATCH', "{$baseUrl}/api/menu/{$menuId}/aktif", ['aktif' => false], $cookie)['code'] === 200, 'PATCH /api/menu/{id}/aktif nonaktifkan menu berhasil');

    $orderInactive = http_req('POST', "{$baseUrl}/api/pesanan", [
        'menu_id'       => $menuId,
        'nama_pemesan'  => 'Pemesan Uji 2',
        'no_hp'         => '089988776655',
        'tanggal_acara' => date('Y-m-d', strtotime('+6 days')),
        'jumlah_porsi'  => 10,
        'alamat_antar'  => 'Jl. Kartini No. 12, Bandar Lampung',
    ], $cookie);
    assert_true($orderInactive['code'] === 400, 'POST /api/pesanan dengan menu nonaktif ditolak 400');

    // E. Ubah status -> dikirim; pastikan hilang dari dapur tapi tetap terbaca di riwayat pemesan (meski menu nonaktif!)
    assert_true(http_req('DELETE', "{$baseUrl}/api/pesanan/{$orderId}", null, $cookie)['code'] === 405, 'DELETE /api/pesanan/{id} ditolak 405');
    assert_true(http_req('PATCH', "{$baseUrl}/api/pesanan/{$orderId}/status", ['status' => 'dikirim'], $cookie)['code'] === 200, 'PATCH status pesanan menjadi dikirim berhasil');

    $dapurAfter = http_req('GET', "{$baseUrl}/api/dapur", null, $cookie);
    $activeIds  = array_map(fn($x) => $x['id'], $dapurAfter['json']['data'] ?? []);
    assert_true(!in_array($orderId, $activeIds, true), 'Pesanan berstatus dikirim hilang dari daftar kerja dapur');

    $riwayat = http_req('GET', "{$baseUrl}/api/riwayat?q=089988776655", null, $cookie);
    $rRows   = $riwayat['json']['data'] ?? [];
    assert_true(
        $riwayat['code'] === 200 && count($rRows) >= 1 && $rRows[0]['nama_menu'] === 'Nasi Kotak Ikan Pesmol Uji' && $rRows[0]['menu_aktif'] === 0,
        'Riwayat pemesan via no_hp tetap membaca nama menu walau menu sudah nonaktif'
    );

    // F. Logout & proteksi kembali aktif
    assert_true(http_req('POST', "{$baseUrl}/api/auth/logout", null, $cookie)['code'] === 200, 'Logout berhasil');
    assert_true(http_req('GET', "{$baseUrl}/api/auth/me", null, $cookie)['code'] === 401, 'GET /api/auth/me sesudah logout kembali 401');

    // Bersihkan data uji
    $pdo = get_pdo();
    $pdo->prepare('DELETE FROM pesanan WHERE id = :id')->execute(['id' => $orderId]);
    $pdo->prepare('DELETE FROM menu WHERE id = :id')->execute(['id' => $menuId]);
    @unlink($cookie);
}

echo "\nRingkasan: {$passed} lulus, {$failed} gagal.\n";
exit($failed > 0 ? 1 : 0);
