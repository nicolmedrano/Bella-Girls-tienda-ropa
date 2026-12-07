@echo off
title Bella Girls - Backend API & Frontend React
echo =================================================================
echo   INICIANDO BELLA GIRLS - SISTEMA MODULAR (LARAVEL + REACT)
echo =================================================================
echo.

:: Liberar puertos 8000 y 5173 si estuvieran ocupados
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    echo [INFO] Cerrando proceso previo en puerto 8000 (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    echo [INFO] Cerrando proceso previo en puerto 5173 (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

:: Iniciar Backend Laravel en ventana separada
start "Bella Girls - Backend API (8000)" cmd /k "cd /d "%~dp0backend" && php artisan serve"

:: Iniciar Frontend React + Vite en ventana separada
start "Bella Girls - Frontend React (5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

:: Abrir enlace en el navegador
timeout /t 2 /nobreak >nul
start "" "http://localhost:5173/login"
