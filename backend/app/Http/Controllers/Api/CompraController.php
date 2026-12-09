<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCompraRequest;
use App\Models\Caja;
use App\Models\Compra;
use App\Models\DetalleCompra;
use App\Models\Producto;
use App\Models\ProductoVariante;
use App\Models\Proveedor;
use App\Services\ArqueoService;
use App\Services\InventarioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CompraController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Compra::with(['proveedor', 'usuario', 'detalles.variante.producto', 'movimientoCaja']);

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('numero_comprobante', 'ilike', "%{$buscar}%")
                  ->orWhere('numero_factura_proveedor', 'ilike', "%{$buscar}%")
                  ->orWhereHas('proveedor', function ($qp) use ($buscar) {
                      $qp->where('nombre_empresa', 'ilike', "%{$buscar}%");
                  });
            });
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        if ($request->filled('estado_pago')) {
            $query->where('estado_pago', $request->get('estado_pago'));
        }

        $compras = $query->orderBy('fecha_compra', 'desc')->paginate(15);

        return response()->json([
            'success' => true,
            'compras' => $compras,
        ], 200);
    }

    public function datos(ArqueoService $arqueoService): JsonResponse
    {
        $proveedores = Proveedor::where('estado', true)
            ->orderBy('nombre_empresa')
            ->get();

        $productos = Producto::with([
            'categoria',
            'variantes' => fn ($q) => $q->where('estado', true)->orderBy('talla')->orderBy('color'),
        ])
            ->where('estado', true)
            ->orderBy('nombre')
            ->get();

        return response()->json([
            'success' => true,
            'proveedores' => $proveedores,
            'productos' => $productos,
            'caja_abierta' => $this->obtenerCajaOperable($arqueoService) !== null,
        ], 200);
    }

    public function store(
        StoreCompraRequest $request,
        InventarioService $inventario,
        ArqueoService $arqueoService
    ): JsonResponse {
        $data = $request->validated();

        $resultado = DB::transaction(function () use ($data, $inventario, $arqueoService) {
            $totalCompra = 0;

            foreach ($data['items'] as $item) {
                $totalCompra += $item['cantidad'] * $item['costo_unitario'];
            }

            $numeroComprobante = $this->generarNumeroComprobante();
            $facturaProveedor = !empty($data['numero_factura_proveedor'])
                ? strtoupper(trim((string) $data['numero_factura_proveedor']))
                : null;
            $metodoPago = $data['metodo_pago'] ?? 'efectivo';
            $estadoPago = $data['estado_pago'] ?? 'pagada';
            $fechaVencimiento = !empty($data['fecha_vencimiento']) ? $data['fecha_vencimiento'] : null;

            $compra = Compra::create([
                'numero_comprobante' => $numeroComprobante,
                'numero_factura_proveedor' => $facturaProveedor,
                'id_proveedor' => $data['id_proveedor'],
                'id_usuario' => Auth::id(),
                'fecha_compra' => now(),
                'total' => $totalCompra,
                'metodo_pago' => $metodoPago,
                'estado_pago' => $estadoPago,
                'fecha_vencimiento' => $fechaVencimiento,
                'estado' => 'completada',
                'observaciones' => $data['observaciones'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $variante = $this->resolverVariante($item);
                $subtotal = $item['cantidad'] * $item['costo_unitario'];

                DetalleCompra::create([
                    'id_compra' => $compra->id_compra,
                    'id_variante' => $variante->id_variante,
                    'cantidad' => $item['cantidad'],
                    'costo_unitario' => $item['costo_unitario'],
                    'subtotal' => $subtotal,
                    'created_at' => now(),
                ]);

                $inventario->registrarMovimiento(
                    $variante,
                    'entrada_compra',
                    (int) $item['cantidad'],
                    "Compra #{$compra->numero_comprobante} (+{$item['cantidad']} u.)",
                    (int) Auth::id()
                );
            }

            $compra->load('proveedor');
            $movimiento = $this->vincularEgresoCajaSiCorresponde($compra, $arqueoService);
            $cajaActual = $this->obtenerCajaOperable($arqueoService);

            $arqueoService->registrarAuditoria(
                (int) Auth::id(),
                'registro_compra',
                "Compra {$compra->numero_comprobante} registrada ({$compra->estado_pago} · {$compra->metodo_pago}) por Bs " . number_format((float) $compra->total, 2, ',', '.'),
                $movimiento?->id_caja ?? $cajaActual?->id_caja,
                null,
                null,
                [
                    'id_compra' => $compra->id_compra,
                    'numero_comprobante' => $compra->numero_comprobante,
                    'total' => (float) $compra->total,
                    'metodo_pago' => $compra->metodo_pago,
                    'estado_pago' => $compra->estado_pago,
                    'fecha_vencimiento' => $compra->fecha_vencimiento?->format('Y-m-d'),
                    'id_movimiento_caja' => $compra->id_movimiento_caja,
                ]
            );

            return ['compra' => $compra, 'egreso_en_caja' => $movimiento !== null];
        });

        /** @var Compra $compra */
        $compra = $resultado['compra'];
        $compra->load(['proveedor', 'usuario', 'detalles.variante.producto', 'movimientoCaja']);

        $avisoCaja = $resultado['egreso_en_caja']
            ? ' Se registró el egreso en la caja abierta.'
            : '';

        return response()->json([
            'success' => true,
            'message' => "Compra {$compra->numero_comprobante} registrada e inventario actualizado.{$avisoCaja}",
            'compra' => $compra,
        ], 201);
    }

    public function show(Compra $compra): JsonResponse
    {
        $compra->load(['proveedor', 'usuario', 'detalles.variante.producto', 'movimientoCaja']);

        return response()->json([
            'success' => true,
            'compra' => $compra,
        ], 200);
    }

    public function registrarPago(
        Compra $compra,
        Request $request,
        ArqueoService $arqueoService
    ): JsonResponse {
        $datos = $request->validate([
            'metodo_pago' => 'required|in:efectivo,transferencia,qr,tarjeta',
            'estado_pago' => 'required|in:pagada,pendiente',
            'fecha_vencimiento' => 'nullable|date',
        ]);

        $resultado = DB::transaction(function () use ($compra, $datos, $arqueoService) {
            /** @var Compra $compraBloqueada */
            $compraBloqueada = Compra::with(['proveedor', 'movimientoCaja'])
                ->where('id_compra', $compra->id_compra)
                ->lockForUpdate()
                ->firstOrFail();

            if ($compraBloqueada->estado === 'anulada') {
                throw ValidationException::withMessages([
                    'estado' => 'No se puede modificar el pago de una compra anulada.',
                ]);
            }

            $antes = [
                'metodo_pago' => $compraBloqueada->metodo_pago,
                'estado_pago' => $compraBloqueada->estado_pago,
                'fecha_vencimiento' => $compraBloqueada->fecha_vencimiento?->format('Y-m-d'),
                'id_movimiento_caja' => $compraBloqueada->id_movimiento_caja,
            ];

            $compraBloqueada->update([
                'metodo_pago' => $datos['metodo_pago'],
                'estado_pago' => $datos['estado_pago'],
                'fecha_vencimiento' => $datos['fecha_vencimiento'] ?? $compraBloqueada->fecha_vencimiento,
            ]);

            $movimiento = $this->vincularEgresoCajaSiCorresponde($compraBloqueada, $arqueoService);
            $cajaActual = $this->obtenerCajaOperable($arqueoService);

            $arqueoService->registrarAuditoria(
                (int) Auth::id(),
                'pago_compra',
                "Actualización de pago en compra {$compraBloqueada->numero_comprobante}: {$antes['estado_pago']} -> {$compraBloqueada->estado_pago} ({$compraBloqueada->metodo_pago})",
                $movimiento?->id_caja ?? $cajaActual?->id_caja,
                null,
                $antes,
                [
                    'metodo_pago' => $compraBloqueada->metodo_pago,
                    'estado_pago' => $compraBloqueada->estado_pago,
                    'fecha_vencimiento' => $compraBloqueada->fecha_vencimiento?->format('Y-m-d'),
                    'id_movimiento_caja' => $compraBloqueada->id_movimiento_caja,
                ]
            );

            return ['compra' => $compraBloqueada, 'egreso_en_caja' => $movimiento !== null];
        });

        /** @var Compra $actualizada */
        $actualizada = $resultado['compra'];
        $avisoCaja = $resultado['egreso_en_caja']
            ? ' Se registró el egreso en caja.'
            : '';

        return response()->json([
            'success' => true,
            'message' => "Pago de compra {$actualizada->numero_comprobante} actualizado.{$avisoCaja}",
            'compra' => $actualizada->fresh(['proveedor', 'usuario', 'detalles.variante.producto', 'movimientoCaja']),
        ], 200);
    }

    public function anular(
        Compra $compra,
        InventarioService $inventario,
        ArqueoService $arqueoService
    ): JsonResponse {
        if ($compra->estado === 'anulada') {
            throw ValidationException::withMessages([
                'estado' => 'Esta compra ya se encuentra anulada.',
            ]);
        }

        DB::transaction(function () use ($compra, $inventario, $arqueoService) {
            /** @var Compra $compraBloqueada */
            $compraBloqueada = Compra::with(['detalles.variante.producto', 'movimientoCaja.caja'])
                ->where('id_compra', $compra->id_compra)
                ->lockForUpdate()
                ->firstOrFail();

            if ($compraBloqueada->estado === 'anulada') {
                throw ValidationException::withMessages([
                    'estado' => 'Esta compra ya se encuentra anulada.',
                ]);
            }

            foreach ($compraBloqueada->detalles as $detalle) {
                $variante = ProductoVariante::lockForUpdate()->findOrFail($detalle->id_variante);

                $inventario->registrarMovimiento(
                    $variante,
                    'anulacion',
                    -((int) $detalle->cantidad),
                    "Anulación de Compra #{$compraBloqueada->numero_comprobante}",
                    (int) Auth::id()
                );
            }

            $antes = [
                'estado' => $compraBloqueada->estado,
                'estado_pago' => $compraBloqueada->estado_pago,
                'id_movimiento_caja' => $compraBloqueada->id_movimiento_caja,
            ];

            $movimientoReversion = null;
            if ($compraBloqueada->id_movimiento_caja && $compraBloqueada->movimientoCaja) {
                $movOriginal = $compraBloqueada->movimientoCaja;
                $arqueoService->asegurarCajaEditable($movOriginal->caja);

                $movimientoReversion = $arqueoService->registrarMovimiento((int) Auth::id(), [
                    'tipo' => 'ingreso',
                    'metodo' => $movOriginal->metodo ?: 'efectivo',
                    'categoria' => 'ingreso_extra',
                    'concepto' => "Reversión egreso por anulación compra {$compraBloqueada->numero_comprobante}",
                    'monto' => (float) $movOriginal->monto,
                    'comprobante' => $compraBloqueada->numero_comprobante,
                ]);
            }

            $compraBloqueada->update(['estado' => 'anulada']);

            $cajaActual = $this->obtenerCajaOperable($arqueoService);
            $arqueoService->registrarAuditoria(
                (int) Auth::id(),
                'anulacion_compra',
                "Anulación de compra {$compraBloqueada->numero_comprobante} (stock revertido" . ($movimientoReversion ? ' y egreso revertido en caja' : '') . ').',
                $movimientoReversion?->id_caja ?? $cajaActual?->id_caja,
                null,
                $antes,
                [
                    'estado' => 'anulada',
                    'id_movimiento_reversion' => $movimientoReversion?->id_movimiento_caja,
                ]
            );
        });

        return response()->json([
            'success' => true,
            'message' => "Compra {$compra->numero_comprobante} anulada y stock ajustado.",
            'compra' => $compra->fresh(['proveedor', 'usuario', 'detalles.variante.producto', 'movimientoCaja']),
        ], 200);
    }

    /**
     * Devuelve la caja abierta operable de la jornada actual (o null si está cerrada o vencida).
     */
    private function obtenerCajaOperable(ArqueoService $arqueoService): ?Caja
    {
        $caja = $arqueoService->obtenerCajaAbierta();
        if (!$caja) {
            return null;
        }

        if ($caja->estado === 'abierta' && $caja->fecha_jornada->lt(now()->startOfDay())) {
            return null;
        }

        return $caja;
    }

    /**
     * Registra un único egreso en Arqueo cuando la compra está pagada en efectivo y hay caja abierta.
     */
    private function vincularEgresoCajaSiCorresponde(Compra $compra, ArqueoService $arqueoService)
    {
        if (
            $compra->id_movimiento_caja !== null
            || $compra->estado_pago !== 'pagada'
            || $compra->metodo_pago !== 'efectivo'
            || (float) $compra->total <= 0
        ) {
            return null;
        }

        if (!$this->obtenerCajaOperable($arqueoService)) {
            return null;
        }

        $proveedorNombre = $compra->proveedor?->nombre_empresa ?? 'Proveedor';
        $movimiento = $arqueoService->registrarMovimiento((int) Auth::id(), [
            'tipo' => 'egreso',
            'metodo' => 'efectivo',
            'categoria' => 'pago_proveedor',
            'concepto' => "Pago compra {$compra->numero_comprobante} ({$proveedorNombre})",
            'monto' => (float) $compra->total,
            'comprobante' => $compra->numero_factura_proveedor ?: $compra->numero_comprobante,
        ]);

        $compra->update(['id_movimiento_caja' => $movimiento->id_movimiento_caja]);

        return $movimiento;
    }

    /**
     * Genera el siguiente N° automático de compra con formato COM-AÑO-NNNN
     * usando bloqueo transaccional para evitar colisiones concurrentes.
     */
    private function generarNumeroComprobante(): string
    {
        $anio = (int) now()->format('Y');

        if (DB::getDriverName() === 'pgsql') {
            DB::select('SELECT pg_advisory_xact_lock(?)', [900000 + $anio]);
        }

        $existentes = Compra::where('numero_comprobante', 'like', "COM-{$anio}-%")
            ->lockForUpdate()
            ->pluck('numero_comprobante');

        $maximo = 0;
        foreach ($existentes as $num) {
            if (preg_match('/^COM-' . $anio . '-(\d+)$/', (string) $num, $m)) {
                $maximo = max($maximo, (int) $m[1]);
            }
        }

        return sprintf('COM-%d-%04d', $anio, $maximo + 1);
    }

    /**
     * Reutiliza la variante existente por id_variante o por (id_producto, talla, color),
     * o crea una nueva variante si la combinación talla/color aún no existe.
     */
    private function resolverVariante(array $item): ProductoVariante
    {
        if (!empty($item['id_variante'])) {
            return ProductoVariante::with('producto')
                ->lockForUpdate()
                ->findOrFail($item['id_variante']);
        }

        $idProducto = (int) $item['id_producto'];
        $talla = trim((string) $item['talla']);
        $color = trim((string) $item['color']);

        $existente = ProductoVariante::with('producto')
            ->where('id_producto', $idProducto)
            ->whereRaw('LOWER(TRIM(talla)) = ?', [mb_strtolower($talla)])
            ->whereRaw('LOWER(TRIM(color)) = ?', [mb_strtolower($color)])
            ->lockForUpdate()
            ->first();

        if ($existente) {
            $cambios = [];
            if (!$existente->estado) {
                $cambios['estado'] = true;
            }
            if (empty($existente->hex) && !empty($item['hex'])) {
                $cambios['hex'] = $item['hex'];
            }
            if (!empty($cambios)) {
                $existente->update($cambios);
            }

            return $existente;
        }

        $producto = Producto::findOrFail($idProducto);
        $skuBase = strtoupper($producto->codigo . '-' . Str::slug($talla) . '-' . Str::slug(substr($color, 0, 3)));
        $sku = $skuBase;
        $sufijo = 2;
        while (ProductoVariante::where('codigo_sku', $sku)->exists()) {
            $sku = $skuBase . '-' . $sufijo;
            $sufijo++;
        }

        $nueva = ProductoVariante::create([
            'id_producto' => $producto->id_producto,
            'codigo_sku' => $sku,
            'talla' => $talla,
            'color' => $color,
            'hex' => $item['hex'] ?? null,
            'stock_actual' => 0,
            'estado' => true,
        ]);

        return $nueva->load('producto');
    }
}
