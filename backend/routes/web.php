<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes - Backend API Solo JSON (Bella Girls)
|--------------------------------------------------------------------------
| Todas las vistas Blade fueron migradas al frontend React (Vite + Tailwind).
| Este servicio Laravel expone exclusivamente endpoints REST bajo /api/*.
*/

Route::get('/', function () {
    return response()->json([
        'success' => true,
        'sistema' => 'Bella Girls API Backend (Laravel 12 + PostgreSQL)',
        'health' => url('/api/health'),
        'frontend' => env('FRONTEND_URL', 'http://localhost:5173'),
    ], 200);
});

Route::fallback(function () {
    return response()->json([
        'success' => false,
        'message' => 'El recurso o endpoint solicitado no existe. Usa /api/* para consumir la API.',
    ], 404);
});
