<?php
declare(strict_types=1);

require_once __DIR__ . '/http.php';
require_once __DIR__ . '/controllers/auth_controller.php';
require_once __DIR__ . '/controllers/menu_controller.php';
require_once __DIR__ . '/controllers/pesanan_controller.php';
require_once __DIR__ . '/controllers/ai_controller.php';

function dispatch_api(): never
{
    $method  = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

    $apiPos = strpos($uriPath, '/api');
    $path   = $apiPos !== false ? substr($uriPath, $apiPos) : $uriPath;
    $path   = rtrim($path, '/') ?: '/';

    try {
        // 1. Autentikasi 4 petugas katering
        if ($path === '/api/auth/login' && $method === 'POST') {
            handle_auth_login();
        }
        if ($path === '/api/auth/logout' && $method === 'POST') {
            handle_auth_logout();
        }
        if ($path === '/api/auth/me' && $method === 'GET') {
            handle_auth_me();
        }

        // 2. Manajemen menu (nonaktif tanpa hapus)
        if ($path === '/api/menu' && $method === 'GET') {
            handle_menu_list();
        }
        if ($path === '/api/menu' && $method === 'POST') {
            handle_menu_create();
        }
        if (preg_match('#^/api/menu/(\d+)/aktif$#', $path, $m) && $method === 'PATCH') {
            handle_menu_toggle_aktif((int) $m[1]);
        }
        if (preg_match('#^/api/menu/(\d+)$#', $path) && $method === 'DELETE') {
            handle_menu_delete_forbidden();
        }

        // 3. Daftar kerja dapur, pesanan, & riwayat pemesan
        if ($path === '/api/dapur' && $method === 'GET') {
            handle_dapur_list();
        }
        if ($path === '/api/pesanan' && $method === 'POST') {
            handle_pesanan_create();
        }
        if (preg_match('#^/api/pesanan/(\d+)/status$#', $path, $m) && $method === 'PATCH') {
            handle_pesanan_update_status((int) $m[1]);
        }
        if (preg_match('#^/api/pesanan/(\d+)$#', $path) && $method === 'DELETE') {
            handle_pesanan_delete_forbidden();
        }
        if ($path === '/api/riwayat' && $method === 'GET') {
            handle_riwayat_pemesan();
        }

        // 4. Rekomendasi menu AI OmniRoute (aktif & bebas alergen)
        if ($path === '/api/ai/rekomendasi-menu' && $method === 'POST') {
            handle_ai_rekomendasi_menu();
        }

        json_response(404, [
            'status' => 'error',
            'error'  => "Endpoint {$method} {$path} tidak ditemukan.",
        ]);
    } catch (PDOException $e) {
        json_response(500, [
            'status' => 'error',
            'error'  => 'Terjadi kesalahan basis data. Pastikan MySQL berjalan dan skema sudah diimpor.',
        ]);
    } catch (Throwable $e) {
        json_response(500, [
            'status' => 'error',
            'error'  => 'Terjadi kesalahan internal server.',
        ]);
    }
}
