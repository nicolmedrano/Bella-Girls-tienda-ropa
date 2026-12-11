<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CajaController;
use App\Http\Controllers\Api\CategoriaController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\CompraController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InventarioController;
use App\Http\Controllers\Api\MovimientoCajaController;
use App\Http\Controllers\Api\NotificacionController;
use App\Http\Controllers\Api\PagoController;
use App\Http\Controllers\Api\ProductoController;
use App\Http\Controllers\Api\ProveedorController;
use App\Http\Controllers\Api\UsuarioController;
use App\Http\Controllers\Api\VentaController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - Bella Girls (Backend REST JSON)
|--------------------------------------------------------------------------
*/

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'sistema' => 'Bella Girls API (Laravel + PostgreSQL)',
        'database' => config('database.default'),
        'timestamp' => now()->toIso8601String(),
    ], 200);
});

// Autenticación pública API
Route::post('/auth/login', [AuthController::class, 'login']);

// Rutas protegidas con token Sanctum (Administrador y Vendedor)
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Dashboard y Notificaciones
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/dashboard/resumen', [DashboardController::class, 'resumen']);
    Route::get('/dashboard/clientes', [DashboardController::class, 'clientes']);
    Route::get('/dashboard/caja-hoy', [DashboardController::class, 'cajaHoy']);
    Route::get('/dashboard/metodos-pago', [DashboardController::class, 'metodosPago']);
    Route::get('/dashboard/stock-categorias', [DashboardController::class, 'stockCategorias']);
    Route::get('/dashboard/top-prendas', [DashboardController::class, 'topPrendas']);
    Route::get('/dashboard/por-reponer', [DashboardController::class, 'porReponer']);
    Route::get('/dashboard/ingresos-compras', [DashboardController::class, 'ingresosCompras']);
    Route::get('/dashboard/ultimas-ventas', [DashboardController::class, 'ultimasVentas']);
    Route::get('/notificaciones', [NotificacionController::class, 'index']);

    // Clientes
    Route::get('/clientes', [ClienteController::class, 'index']);
    Route::post('/clientes/verificar-duplicado', [ClienteController::class, 'verificarDuplicado']);
    Route::post('/clientes', [ClienteController::class, 'store']);
    Route::get('/clientes/{cliente}', [ClienteController::class, 'show']);
    Route::put('/clientes/{cliente}', [ClienteController::class, 'update']);
    Route::patch('/clientes/{cliente}/estado', [ClienteController::class, 'toggleEstado']);
    Route::post('/clientes/{cliente}/direcciones', [ClienteController::class, 'storeDireccion']);
    Route::put('/clientes/{cliente}/direcciones/{direccion}', [ClienteController::class, 'updateDireccion']);
    Route::delete('/clientes/{cliente}/direcciones/{direccion}', [ClienteController::class, 'destroyDireccion']);
    Route::patch('/clientes/{cliente}/direcciones/{direccion}/principal', [ClienteController::class, 'setPrincipalDireccion']);

    // Productos e Inventario (consulta)
    Route::get('/productos', [ProductoController::class, 'index']);
    Route::get('/productos/siguiente-codigo', [ProductoController::class, 'siguienteCodigo']);
    Route::post('/productos', [ProductoController::class, 'store']);
    Route::get('/productos/{producto}', [ProductoController::class, 'show']);
    Route::put('/productos/{producto}', [ProductoController::class, 'update']);
    Route::get('/inventario', [InventarioController::class, 'index']);
    Route::get('/inventario/exportar-excel', [InventarioController::class, 'exportarExcel']);

    // Ventas y Nueva Venta
    Route::get('/ventas', [VentaController::class, 'index']);
    Route::get('/ventas/pos-datos', [VentaController::class, 'posDatos']);
    Route::post('/ventas', [VentaController::class, 'store']);
    Route::get('/ventas/{venta}', [VentaController::class, 'show']);
    Route::patch('/ventas/{venta}/anular', [VentaController::class, 'anular']);

    // Arqueo diario de caja, movimientos y pagos (Vendedor ve solo lo suyo, Admin ve todo)
    Route::get('/pagos', [PagoController::class, 'index']);
    Route::patch('/pagos/{pago}/verificar', [CajaController::class, 'verificarPago']);

    Route::get('/cajas/actual', [CajaController::class, 'actual']);
    Route::get('/cajas/historial', [CajaController::class, 'historial']);
    Route::get('/cajas/auditoria', [CajaController::class, 'auditoria']);
    Route::post('/cajas/abrir', [CajaController::class, 'abrir']);
    Route::get('/cajas/{caja}', [CajaController::class, 'show']);
    Route::post('/cajas/{caja}/cerrar', [CajaController::class, 'cerrar']);
    Route::get('/cajas/{caja}/pdf', [CajaController::class, 'descargarPdf']);

    Route::post('/movimientos-caja', [MovimientoCajaController::class, 'store']);

    // Módulos exclusivos de Administrador
    Route::middleware('admin')->group(function () {
        // Productos (solo Administrador puede eliminar/dar de baja) y stock mínimo en Inventario
        Route::delete('/productos/{producto}', [ProductoController::class, 'destroy']);
        Route::patch('/inventario/{producto}/stock-minimo', [InventarioController::class, 'actualizarStockMinimo']);

        // Categorías
        Route::get('/categorias', [CategoriaController::class, 'index']);
        Route::post('/categorias', [CategoriaController::class, 'store']);
        Route::put('/categorias/{categoria}', [CategoriaController::class, 'update']);
        Route::patch('/categorias/{categoria}/estado', [CategoriaController::class, 'toggleEstado']);
        Route::delete('/categorias/{categoria}', [CategoriaController::class, 'destroy']);

        // Compras
        Route::get('/compras', [CompraController::class, 'index']);
        Route::get('/compras/datos', [CompraController::class, 'datos']);
        Route::post('/compras', [CompraController::class, 'store']);
        Route::get('/compras/{compra}', [CompraController::class, 'show']);
        Route::patch('/compras/{compra}/pago', [CompraController::class, 'registrarPago']);
        Route::patch('/compras/{compra}/anular', [CompraController::class, 'anular']);

        // Proveedores
        Route::get('/proveedores', [ProveedorController::class, 'index']);
        Route::post('/proveedores', [ProveedorController::class, 'store']);
        Route::get('/proveedores/{proveedor}', [ProveedorController::class, 'show']);
        Route::put('/proveedores/{proveedor}', [ProveedorController::class, 'update']);
        Route::patch('/proveedores/{proveedor}/estado', [ProveedorController::class, 'toggleEstado']);

        // Acciones administrativas exclusivas de Caja
        Route::get('/cajas/auditoria/semanal/pdf', [CajaController::class, 'descargarAuditoriaSemanalPdf']);
        Route::get('/cajas/auditoria/semanal/excel', [CajaController::class, 'descargarAuditoriaSemanalExcel']);
        Route::post('/cajas/{caja}/forzar-cierre', [CajaController::class, 'forzarCierre']);
        Route::post('/cajas/{caja}/reabrir', [CajaController::class, 'reabrir']);

        // Usuarios
        Route::get('/usuarios', [UsuarioController::class, 'index']);
        Route::post('/usuarios', [UsuarioController::class, 'store']);
        Route::put('/usuarios/{usuario}', [UsuarioController::class, 'update']);
        Route::patch('/usuarios/{usuario}/estado', [UsuarioController::class, 'toggleEstado']);
    });
});

// Cualquier endpoint inexistente dentro de /api/* devuelve JSON 404 y pasa por LogApiRequests
Route::any('/{any}', function () {
    return response()->json([
        'success' => false,
        'message' => 'El endpoint de API solicitado no existe.',
    ], 404);
})->where('any', '.*');
