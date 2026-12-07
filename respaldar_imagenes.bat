@echo off
title Bella Girls - Respaldo de Imagenes
echo =================================================================
echo   RESPALDO DE IMAGENES DE PRODUCTOS (Bella Girls)
echo =================================================================
echo.

set "ORIGEN=%~dp0backend\storage\app\public"
set "DESTINO_DIR=%~dp0respaldos_imagenes"

if not exist "%ORIGEN%" (
    echo [ERROR] No se encontro la carpeta %ORIGEN%.
    pause
    exit /b 1
)

if not exist "%DESTINO_DIR%" mkdir "%DESTINO_DIR%"

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HHmmss"') do set "FECHA=%%i"
set "ARCHIVO_ZIP=%DESTINO_DIR%\imagenes_bella_girls_%FECHA%.zip"

echo Comprimiendo %ORIGEN% en %ARCHIVO_ZIP% ...
powershell -NoProfile -Command "Compress-Archive -Path '%ORIGEN%\*' -DestinationPath '%ARCHIVO_ZIP%' -Force"

if errorlevel 1 (
    echo [ERROR] No se pudo generar el respaldo comprimido.
    pause
    exit /b 1
)

echo.
echo [OK] Respaldo creado exitosamente:
echo      %ARCHIVO_ZIP%
echo.
pause
