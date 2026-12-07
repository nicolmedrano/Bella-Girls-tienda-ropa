@echo off
title Bella Girls - Servidor Completo (Laravel + React + Cloudflare Tunnel)
echo =========================================================================
echo   INICIANDO SERVIDOR PUBLICO BELLA GIRLS (https://bellagirls.shop)
echo =========================================================================
echo.

:: Verificar archivo local de token (no se sube a Git)
if not exist "%~dp0.cloudflare_tunnel_token" (
    echo [ERROR] No se encontro el archivo .cloudflare_tunnel_token en la raiz.
    pause
    exit /b 1
)

for /f "usebackq delims=" %%t in ("%~dp0.cloudflare_tunnel_token") do set CF_TOKEN=%%t

:: Verificar que el enlace backend\public\storage exista y apunte al destino correcto
set "STORAGE_LINK=%~dp0backend\public\storage"
set "STORAGE_TARGET=%~dp0backend\storage\app\public"
set "LINK_OK=0"

if exist "%STORAGE_LINK%\." (
    powershell -NoProfile -Command "$item = Get-Item -LiteralPath '%STORAGE_LINK%' -Force -ErrorAction SilentlyContinue; $expected = (Resolve-Path -LiteralPath '%STORAGE_TARGET%').Path.TrimEnd('\'); if ($item -and $item.LinkType -and ($item.Target | ForEach-Object { $_.TrimEnd('\') }) -contains $expected) { exit 0 } else { exit 1 }" >nul 2>&1
    if not errorlevel 1 set "LINK_OK=1"
)

if "%LINK_OK%"=="0" (
    echo [AVISO] El enlace backend\public\storage no existe o apunta a otra ruta. Recreando enlace...
    if exist "%STORAGE_LINK%" rmdir "%STORAGE_LINK%" >nul 2>&1
    pushd "%~dp0backend"
    php artisan storage:link
    popd
) else (
    echo [OK] Enlace de storage verificado.
)

:: Verificar imagenes registradas en productos (solo advertencias, no detiene el inicio)
pushd "%~dp0backend"
php artisan imagenes:verificar
popd
echo.

:: Liberar puertos 8000 y 5173 si estuvieran ocupados
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

:: 1. Backend Laravel (puerto 8000 con logs HTTP)
start "Bella Girls - Backend API (8000)" cmd /k "cd /d "%~dp0backend" && php artisan serve"

:: 2. Frontend React + Vite (puerto 5173 con proxy a :8000)
start "Bella Girls - Frontend React (5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

:: 3. Tunel de Cloudflare
start "Bella Girls - Cloudflare Tunnel" cmd /k ""C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --no-autoupdate run --token %CF_TOKEN%"

timeout /t 3 /nobreak >nul
start "" "https://bellagirls.shop"
