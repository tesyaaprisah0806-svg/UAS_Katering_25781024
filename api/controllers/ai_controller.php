<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';
require_once __DIR__ . '/../services/omniroute.php';

function handle_ai_rekomendasi_menu(): never
{
    require_petugas();
    $body = read_json_body();

    $cerita = clean_str($body['cerita_acara'] ?? '');
    $alergenInput = $body['alergen_dihindari'] ?? [];
    if (is_string($alergenInput)) {
        $explicitAllergens = parse_alergen_list($alergenInput);
    } elseif (is_array($alergenInput)) {
        $explicitAllergens = array_values(array_filter(array_map(
            fn($x) => is_string($x) ? strtolower(trim($x)) : '',
            $alergenInput
        ), fn($x) => $x !== ''));
    } else {
        $explicitAllergens = [];
    }

    if ($cerita === '' || mb_strlen($cerita) < 5) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Tulis cerita atau kebutuhan acara minimal 5 karakter.',
            'fields' => ['cerita_acara' => 'Isi deskripsi acara, jumlah orang, dan pantangan alergi bila ada.'],
        ]);
    }
    if (mb_strlen($cerita) > 2000) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Deskripsi acara maksimal 2000 karakter.',
        ]);
    }

    $pdo   = get_pdo();
    $menus = $pdo->query('SELECT id, nama_menu, kategori, harga_per_porsi, alergen, aktif FROM menu ORDER BY id ASC')->fetchAll();

    $result = omniroute_recommend_menus($cerita, $menus, $explicitAllergens);

    if (empty($result['ok'])) {
        json_response((int) ($result['http_status'] ?? 503), [
            'status'          => 'error',
            'fallback_manual' => true,
            'error'           => (string) ($result['error'] ?? 'Layanan AI gagal. Pilih menu aktif secara manual.'),
        ]);
    }

    json_response(200, [
        'status' => 'ok',
        'data'   => $result['data'],
    ]);
}
