<?php
declare(strict_types=1);

require_once __DIR__ . '/../env.php';
require_once __DIR__ . '/../http.php';

const KNOWN_ALLERGEN_SYNONYMS = [
    'kacang'  => ['kacang', 'peanut', 'almond', 'mede', 'kenari'],
    'udang'   => ['udang', 'shrimp', 'ebi', 'prawn', 'seafood'],
    'telur'   => ['telur', 'telor', 'egg'],
    'susu'    => ['susu', 'dairy', 'keju', 'krim', 'mentega', 'milk', 'laktosa'],
    'ikan'    => ['ikan', 'fish', 'kakap', 'tuna', 'tongkol', 'seafood'],
    'kedelai' => ['kedelai', 'tahu', 'tempe', 'kecap', 'soy'],
    'gluten'  => ['gluten', 'gandum', 'terigu'],
];

const OMNIROUTE_MENU_SYSTEM_PROMPT = <<<'PROMPT'
Anda adalah asisten rekomendasi menu untuk petugas katering.
Anda akan menerima cerita acara pelanggan dan daftar menu AKTIF yang SUDAH difilter aman dari alergen.

ATURAN KERAS:
1. Pilih HANYA dari daftar menu yang diberikan (wajib memakai id yang persis ada pada daftar).
2. DILARANG mengarang menu baru di luar daftar.
3. DILARANG menyarankan menu yang mengandung alergen yang disebut pelanggan.
4. Berikan maksimal 3 rekomendasi menu paling cocok dengan acara dan jumlah orang, disertai alasan singkat 1 kalimat per menu dalam Bahasa Indonesia.
5. Balas HANYA dengan objek JSON valid tanpa teks pengantar dan tanpa markdown, persis format:
{"rekomendasi":[{"menu_id":1,"alasan":"..."}],"catatan_ringkas":"..."}
PROMPT;

function extract_allergens_from_text(string $cerita, array $explicitAllergens = []): array
{
    $found = [];
    foreach ($explicitAllergens as $a) {
        $norm = strtolower(trim((string) $a));
        if ($norm !== '' && !in_array($norm, $found, true)) {
            $found[] = $norm;
        }
    }

    $lower = strtolower($cerita);
    foreach (KNOWN_ALLERGEN_SYNONYMS as $canonical => $keywords) {
        foreach ($keywords as $kw) {
            if (preg_match('/\b' . preg_quote($kw, '/') . '\b/u', $lower)) {
                if (!in_array($canonical, $found, true)) {
                    $found[] = $canonical;
                }
            }
        }
    }

    return $found;
}

function filter_safe_active_menus(array $allMenus, array $avoidAllergens): array
{
    $avoidLower = array_map(fn($x) => strtolower(trim((string) $x)), $avoidAllergens);
    $safe = [];
    foreach ($allMenus as $menu) {
        if (empty($menu['aktif']) || (int) $menu['aktif'] !== 1) {
            continue;
        }
        $menuAllergens = parse_alergen_list((string) ($menu['alergen'] ?? ''));
        $conflict = false;
        foreach ($menuAllergens as $ma) {
            foreach ($avoidLower as $av) {
                if ($av !== '' && ($ma === $av || str_contains($ma, $av) || str_contains($av, $ma))) {
                    $conflict = true;
                    break 2;
                }
            }
        }
        if (!$conflict) {
            $safe[] = $menu;
        }
    }
    return $safe;
}

function parse_omniroute_menu_json(string $rawContent, array $safeMenusById): ?array
{
    $cleaned = trim($rawContent);
    if ($cleaned === '') {
        return null;
    }
    if (preg_match('/```(?:json)?\s*(\{.*?\})\s*```/is', $cleaned, $m)) {
        $cleaned = $m[1];
    } elseif (!str_starts_with($cleaned, '{')) {
        $start = strpos($cleaned, '{');
        $end   = strrpos($cleaned, '}');
        if ($start !== false && $end !== false && $end > $start) {
            $cleaned = substr($cleaned, $start, $end - $start + 1);
        }
    }

    $decoded = json_decode($cleaned, true);
    if (!is_array($decoded) || !isset($decoded['rekomendasi']) || !is_array($decoded['rekomendasi'])) {
        return null;
    }

    // Validasi ketat server-side: hanya izinkan menu_id yang benar-benar ada di $safeMenusById (aktif & bebas alergen)
    $verified = [];
    $seenIds  = [];
    foreach ($decoded['rekomendasi'] as $item) {
        if (!is_array($item)) {
            continue;
        }
        $mid = isset($item['menu_id']) ? (int) $item['menu_id'] : 0;
        if ($mid <= 0 || !isset($safeMenusById[$mid]) || isset($seenIds[$mid])) {
            continue;
        }
        $seenIds[$mid] = true;
        $menu   = $safeMenusById[$mid];
        $alasan = isset($item['alasan']) && is_string($item['alasan']) ? trim($item['alasan']) : 'Sesuai dengan kebutuhan acara.';
        $verified[] = [
            'menu_id'         => $mid,
            'nama_menu'       => $menu['nama_menu'],
            'kategori'        => $menu['kategori'],
            'harga_per_porsi' => (int) $menu['harga_per_porsi'],
            'alergen'         => $menu['alergen'],
            'alasan'          => mb_substr($alasan, 0, 260),
        ];
        if (count($verified) >= 3) {
            break;
        }
    }

    if (empty($verified)) {
        return null;
    }

    $catatan = isset($decoded['catatan_ringkas']) && is_string($decoded['catatan_ringkas'])
        ? trim($decoded['catatan_ringkas'])
        : '';

    return [
        'rekomendasi'     => $verified,
        'catatan_ringkas' => mb_substr($catatan, 0, 320),
    ];
}

function resolve_ca_bundle_path(): ?string
{
    $candidates = [
        env_get('OMNIROUTE_CA_BUNDLE', '') ?: '',
        (string) ini_get('curl.cainfo'),
        (string) ini_get('openssl.cafile'),
        'C:/laragon/etc/ssl/cacert.pem',
        'C:/xampp/apache/bin/curl-ca-bundle.crt',
        'C:/php/extras/ssl/cacert.pem',
    ];
    foreach ($candidates as $path) {
        $trimmed = trim($path);
        if ($trimmed !== '' && is_file($trimmed) && is_readable($trimmed)) {
            return $trimmed;
        }
    }
    return null;
}

function default_omniroute_http_post(string $url, string $apiKey, array $payload, int $timeout): array
{
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'http_code' => 0, 'body' => '', 'curl_errno' => -1, 'curl_error' => 'cURL tidak aktif.'];
    }

    $ch = curl_init($url);
    $opts = [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => min(12, $timeout),
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ];

    $caPath = resolve_ca_bundle_path();
    if ($caPath !== null) {
        $opts[CURLOPT_CAINFO] = $caPath;
    } elseif (defined('CURLSSLOPT_NATIVE_CA')) {
        $opts[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    }

    curl_setopt_array($ch, $opts);
    $body      = curl_exec($ch);
    $curlErrno = curl_errno($ch);
    $curlError = curl_error($ch);
    $httpCode  = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'ok'         => ($curlErrno === 0 && $body !== false),
        'http_code'  => $httpCode,
        'body'       => is_string($body) ? $body : '',
        'curl_errno' => $curlErrno,
        'curl_error' => $curlError,
    ];
}

function omniroute_recommend_menus(
    string $ceritaAcara,
    array $allMenus,
    array $explicitAllergens = [],
    ?callable $httpClient = null
): array {
    load_env(dirname(__DIR__, 2) . '/.env');

    $avoidAllergens = extract_allergens_from_text($ceritaAcara, $explicitAllergens);
    $safeMenus      = filter_safe_active_menus($allMenus, $avoidAllergens);

    if (empty($safeMenus)) {
        return [
            'ok'          => false,
            'http_status' => 422,
            'error'       => 'Tidak ada menu aktif yang bebas dari alergen tersebut (' . implode(', ', $avoidAllergens) . '). Silakan periksa daftar menu aktif secara manual.',
        ];
    }

    $url     = env_get('OMNIROUTE_URL', 'https://omni.ib-center.com/v1/chat/completions') ?: 'https://omni.ib-center.com/v1/chat/completions';
    $model   = env_get('OMNIROUTE_MODEL', 'bansos.v1.prodi.mi') ?: 'bansos.v1.prodi.mi';
    $apiKey  = trim((string) env_get('OMNIROUTE_API_KEY', ''));
    $timeout = max(5, min(45, (int) (env_get('OMNIROUTE_TIMEOUT', '30') ?: 30)));

    if ($apiKey === '' || $apiKey === 'ISI_API_KEY_OMNIROUTE_DI_SINI') {
        return [
            'ok'          => false,
            'http_status' => 503,
            'error'       => 'Layanan AI belum dikonfigurasi di server. Silakan pilih menu aktif secara manual.',
        ];
    }

    $safeById  = [];
    $menuLines = [];
    foreach ($safeMenus as $m) {
        $id = (int) $m['id'];
        $safeById[$id] = $m;
        $alergiTxt = trim((string) $m['alergen']) !== '' ? $m['alergen'] : 'tidak ada alergen tercatat';
        $menuLines[] = "- ID {$id}: {$m['nama_menu']} | kategori: {$m['kategori']} | harga: Rp{$m['harga_per_porsi']}/porsi | alergen: {$alergiTxt}";
    }

    $userPrompt = "Cerita acara pelanggan:\n{$ceritaAcara}\n\n"
        . 'Alergen yang WAJIB dihindari: ' . (empty($avoidAllergens) ? 'tidak disebutkan' : implode(', ', $avoidAllergens)) . "\n\n"
        . "Daftar menu AKTIF yang aman dipilih:\n" . implode("\n", $menuLines);

    $payload = [
        'model'       => $model,
        'messages'    => [
            ['role' => 'system', 'content' => OMNIROUTE_MENU_SYSTEM_PROMPT],
            ['role' => 'user', 'content' => $userPrompt],
        ],
        'temperature' => 0.2,
        'max_tokens'  => 800,
        'stream'      => false,
    ];

    $client = $httpClient ?? 'default_omniroute_http_post';
    $res    = $client($url, $apiKey, $payload, $timeout);

    if (empty($res['ok'])) {
        $isTimeout = ((int) ($res['curl_errno'] ?? 0) === 28);
        return [
            'ok'          => false,
            'http_status' => $isTimeout ? 504 : 503,
            'error'       => $isTimeout
                ? 'Layanan AI terlalu lambat merespons (timeout). Pesanan tetap dapat dicatat dengan memilih menu aktif secara manual.'
                : 'Layanan AI gagal dihubungi. Pesanan tetap dapat dicatat dengan memilih menu aktif secara manual.',
        ];
    }

    $httpCode = (int) ($res['http_code'] ?? 0);
    if ($httpCode === 429) {
        return [
            'ok'          => false,
            'http_status' => 503,
            'error'       => 'Kuota permintaan AI sedang penuh (HTTP 429). Silakan pilih menu aktif secara manual.',
        ];
    }
    if ($httpCode < 200 || $httpCode >= 300) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => "Layanan AI mengalami gangguan (HTTP {$httpCode}). Silakan pilih menu aktif secara manual.",
        ];
    }

    $data    = json_decode((string) ($res['body'] ?? ''), true);
    $content = $data['choices'][0]['message']['content'] ?? null;
    if (!is_string($content)) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => 'Respons AI tidak dapat dibaca. Silakan pilih menu aktif secara manual.',
        ];
    }

    $parsed = parse_omniroute_menu_json($content, $safeById);
    if ($parsed === null) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => 'Saran AI tidak sesuai daftar menu aman yang aktif. Silakan pilih menu secara manual.',
        ];
    }

    return [
        'ok'          => true,
        'http_status' => 200,
        'data'        => [
            'alergen_terdeteksi' => $avoidAllergens,
            'rekomendasi'        => $parsed['rekomendasi'],
            'catatan_ringkas'    => $parsed['catatan_ringkas'],
            'model'              => (string) ($data['model'] ?? $model),
            'peringatan_petugas' => 'Saran AI hanya referensi. Petugas wajib memeriksa ulang kecocokan menu dan bahan alergen sebelum menyimpan pesanan.',
        ],
    ];
}
