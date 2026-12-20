@echo off
setlocal
chcp 65001 >nul
title Dapur Katering - Server Lokal (PMI 1326)
cd /d "%~dp0"

set "PORT=8001"
set "URL=http://127.0.0.1:%PORT%"

set "PHP_BIN=php"
where php >nul 2>&1
if errorlevel 1 (
    if exist "C:\php\php.exe" (
        set "PHP_BIN=C:\php\php.exe"
    ) else (
        echo [GALAT] PHP tidak ditemukan di PATH maupun C:\php\php.exe.
        pause
        exit /b 1
    )
)

if not exist ".env" (
    echo [PERINGATAN] Berkas .env belum ditemukan.
    echo              Salin .env.example menjadi .env dan isi OMNIROUTE_API_KEY.
    echo.
)

"%PHP_BIN%" -r "$s=@fsockopen('127.0.0.1',3306,$e,$m,1); if(!$s){exit(1);} fclose($s);"
if errorlevel 1 (
    echo [PERINGATAN] MySQL di 127.0.0.1:3306 belum berjalan.
    echo              Nyalakan MySQL di Laragon agar login dan data berjalan normal.
    echo.
)

"%PHP_BIN%" -r "$s=@fsockopen('127.0.0.1',%PORT%,$e,$m,1); if(!$s){exit(1);} fclose($s);"
if not errorlevel 1 (
    echo [INFO] Server sudah berjalan di %URL%
    if not "%NO_BROWSER%"=="1" start "" "%URL%"
    exit /b 0
)

echo ========================================================
echo   Dapur Katering - Server Lokal PHP + MySQL (PMI 1326)
echo   Alamat : %URL%
echo   Login  : nyak / KatNyak#2026  atau  wong / KatWong#2026
echo   Tutup jendela ini atau tekan Ctrl+C untuk berhenti.
echo ========================================================
echo.

if not "%NO_BROWSER%"=="1" (
    start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Milliseconds 1000; Start-Process '%URL%'"
)

"%PHP_BIN%" -S 127.0.0.1:%PORT% router.php

if errorlevel 1 (
    echo.
    echo [GALAT] Server PHP berhenti dengan error.
    pause
)
endlocal
