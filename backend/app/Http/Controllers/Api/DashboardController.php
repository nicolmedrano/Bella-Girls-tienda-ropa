<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Caja;
use App\Models\Cliente;
use App\Models\ProductoVariante;
use App\Models\Venta;
use App\Services\ArqueoService;
use Carbon\Carbon;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request, ArqueoService $arqueoService): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            'resumen' => $this->obtenerResumen($periodo),
            'clientes' => $this->obtenerClientes($periodo),
            'caja_hoy' => $this->obtenerCajaHoy($arqueoService),
            'metodos_pago' => $this->obtenerMetodosPago($periodo),
            'stock_categorias' => $this->obtenerStockCategorias(),
            'top_prendas' => $this->obtenerTopPrendas($periodo),
            'por_reponer' => $this->obtenerPorReponer(),
            'ingresos_compras' => $this->obtenerIngresosCompras(),
            'ultimas_ventas' => $this->obtenerUltimasVentas(),
        ], 200);
    }

    public function resumen(Request $request): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            ...$this->obtenerResumen($periodo),
        ], 200);
    }

    public function clientes(Request $request): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            ...$this->obtenerClientes($periodo),
        ], 200);
    }

    public function cajaHoy(ArqueoService $arqueoService): JsonResponse
    {
        return response()->json([
            'success' => true,
            ...$this->obtenerCajaHoy($arqueoService),
        ], 200);
    }

    public function metodosPago(Request $request): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            ...$this->obtenerMetodosPago($periodo),
        ], 200);
    }

    public function stockCategorias(): JsonResponse
    {
        return response()->json([
            'success' => true,
            ...$this->obtenerStockCategorias(),
        ], 200);
    }

    public function topPrendas(Request $request): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            ...$this->obtenerTopPrendas($periodo),
        ], 200);
    }

    public function porReponer(): JsonResponse
    {
        return response()->json([
            'success' => true,
            ...$this->obtenerPorReponer(),
        ], 200);
    }

    public function ingresosCompras(): JsonResponse
    {
        return response()->json([
            'success' => true,
            ...$this->obtenerIngresosCompras(),
        ], 200);
    }

    public function ultimasVentas(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'ventas' => $this->obtenerUltimasVentas(),
        ], 200);
    }

    /**
     * Resuelve el rango actual y su periodo equivalente exacto anterior.
     */
    private function resolverPeriodo(string $periodo): array
    {
        Carbon::setLocale('es');
        $ahora = Carbon::now('America/La_Paz');

        switch ($periodo) {
            case 'hoy':
                $clave = 'hoy';
                $etiqueta = 'Hoy';
                $inicio = $ahora->copy()->startOfDay();
                $fin = $ahora->copy()->endOfDay();
                $prevInicio = $ahora->copy()->subDay()->startOfDay();
                $prevFin = $ahora->copy()->subDay()->endOfDay();
                break;

            case '7d':
                $clave = '7d';
                $etiqueta = 'Últimos 7 días';
                $inicio = $ahora->copy()->subDays(6)->startOfDay();
                $fin = $ahora->copy()->endOfDay();
                $prevInicio = $ahora->copy()->subDays(13)->startOfDay();
                $prevFin = $ahora->copy()->subDays(7)->endOfDay();
                break;

            case '6m':
                $clave = '6m';
                $etiqueta = 'Últimos 6 meses';
                $inicio = $ahora->copy()->subMonthsNoOverflow(5)->startOfMonth()->startOfDay();
                $fin = $ahora->copy()->endOfDay();
                $prevInicio = $inicio->copy()->subMonthsNoOverflow(6)->startOfMonth()->startOfDay();
                $prevFin = $inicio->copy()->subSecond();
                break;

            case 'mes':
            default:
                $clave = 'mes';
                $etiqueta = 'Este mes';
                $inicio = $ahora->copy()->startOfMonth()->startOfDay();
                $fin = $ahora->copy()->endOfDay();

                // Compara mismos días transcurridos: ej. 1-10 dic vs 1-10 nov
                $mesAnterior = $ahora->copy()->subMonthsNoOverflow(1);
                $prevInicio = $mesAnterior->copy()->startOfMonth()->startOfDay();
                $diaFinAnterior = min((int) $ahora->day, (int) $mesAnterior->daysInMonth);
                $prevFin = $mesAnterior->copy()->day($diaFinAnterior)->endOfDay();
                break;
        }

        return [
            'clave' => $clave,
            'etiqueta' => $etiqueta,
            'inicio' => $inicio,
            'fin' => $fin,
            'prevInicio' => $prevInicio,
            'prevFin' => $prevFin,
        ];
    }

    /**
     * Consulta base compartida para stock activo (variantes activas de productos activos).
     */
    private function baseStockActivoQuery(): QueryBuilder
    {
        return DB::table('variantes_producto')
            ->join('productos', 'variantes_producto.id_producto', '=', 'productos.id_producto')
            ->where('productos.estado', true)
            ->where('variantes_producto.estado', true);
    }

    /**
     * Calcula variación honesta:
     * - Si el periodo anterior es <= 0: sin_datos (evita divisiones entre 0)
     * - Si el porcentaje supera ±500 %: devuelve diferencia absoluta (+Bs X o +X)
     * - Si está dentro de ±500 %: devuelve porcentaje
     */
    private function calcularVariacion(float|int $actual, float|int $anterior, bool $esMoneda = false): array
    {
        $dif = round((float) $actual - (float) $anterior, 2);

        if ($anterior <= 0) {
            return [
                'tipo' => 'sin_datos',
                'porcentaje' => null,
                'diferencia' => $dif,
                'es_moneda' => $esMoneda,
            ];
        }

        $porcentaje = round((($actual - $anterior) / $anterior) * 100, 1);

        if (abs($porcentaje) >= 500) {
            return [
                'tipo' => 'absoluto',
                'porcentaje' => null,
                'diferencia' => $dif,
                'es_moneda' => $esMoneda,
            ];
        }

        return [
            'tipo' => 'porcentaje',
            'porcentaje' => $porcentaje,
            'diferencia' => $dif,
            'es_moneda' => $esMoneda,
        ];
    }

    private function obtenerResumen(string $periodo): array
    {
        $rango = $this->resolverPeriodo($periodo);

        $ventasActual = DB::table('ventas')
            ->where('estado', 'completada')
            ->whereBetween('fecha_venta', [$rango['inicio'], $rango['fin']])
            ->selectRaw('COUNT(*) as pedidos, COALESCE(SUM(total), 0) as total')
            ->first();

        $ventasAnterior = DB::table('ventas')
            ->where('estado', 'completada')
            ->whereBetween('fecha_venta', [$rango['prevInicio'], $rango['prevFin']])
            ->selectRaw('COUNT(*) as pedidos, COALESCE(SUM(total), 0) as total')
            ->first();

        $totalVentas = (float) ($ventasActual->total ?? 0);
        $totalVentasPrev = (float) ($ventasAnterior->total ?? 0);

        $pedidos = (int) ($ventasActual->pedidos ?? 0);
        $pedidosPrev = (int) ($ventasAnterior->pedidos ?? 0);

        $prendasEnStock = (int) $this->baseStockActivoQuery()
            ->sum('variantes_producto.stock_actual');

        // Misma regla única de Inventario y Excel "Por reponer": ProductoVariante::resumenCritico()
        $conteoCritico = ProductoVariante::resumenCritico();

        return [
            'periodo' => [
                'clave' => $rango['clave'],
                'etiqueta' => $rango['etiqueta'],
                'desde' => $rango['inicio']->toDateString(),
                'hasta' => $rango['fin']->toDateString(),
                'prev_desde' => $rango['prevInicio']->toDateString(),
                'prev_hasta' => $rango['prevFin']->toDateString(),
            ],
            'ventas' => [
                'total' => $totalVentas,
                'variacion' => $this->calcularVariacion($totalVentas, $totalVentasPrev, true),
            ],
            'pedidos' => [
                'total' => $pedidos,
                'variacion' => $this->calcularVariacion($pedidos, $pedidosPrev, false),
            ],
            'stock' => [
                'unidades_totales' => $prendasEnStock,
                'variacion' => null,
            ],
            'stock_critico' => [
                'total' => $conteoCritico['total'],
                'agotadas' => $conteoCritico['agotadas'],
                'stock_bajo' => $conteoCritico['stock_bajo'],
                'criterio' => 'variantes_con_stock_menor_o_igual_al_minimo',
                'variacion' => null,
            ],
        ];
    }

    private function obtenerClientes(string $periodo): array
    {
        $rango = $this->resolverPeriodo($periodo);

        $totalClientes = Cliente::where('estado', true)->count();

        $nuevosPeriodo = Cliente::where('estado', true)
            ->whereBetween('created_at', [$rango['inicio'], $rango['fin']])
            ->count();

        $nuevosAnterior = Cliente::where('estado', true)
            ->whereBetween('created_at', [$rango['prevInicio'], $rango['prevFin']])
            ->count();

        $resumenVentasClientes = DB::table('ventas')
            ->where('estado', 'completada')
            ->whereBetween('fecha_venta', [$rango['inicio'], $rango['fin']])
            ->selectRaw('
                COUNT(DISTINCT CASE WHEN id_cliente IS NOT NULL THEN id_cliente END) as clientas_con_compras,
                COUNT(CASE WHEN id_cliente IS NULL THEN 1 END) as ventas_publico_general
            ')
            ->first();

        return [
            'periodo' => $rango['clave'],
            'total' => $totalClientes,
            'nuevos' => $nuevosPeriodo,
            'con_compras' => (int) ($resumenVentasClientes->clientas_con_compras ?? 0),
            'ventas_publico_general' => (int) ($resumenVentasClientes->ventas_publico_general ?? 0),
            'variacion_nuevos' => $this->calcularVariacion($nuevosPeriodo, $nuevosAnterior, false),
        ];
    }

    private function obtenerCajaHoy(ArqueoService $arqueoService): array
    {
        $hoyFecha = Carbon::now('America/La_Paz')->toDateString();
        $caja = $arqueoService->obtenerCajaAbierta();

        if ($caja) {
            $resumen = $arqueoService->calcularResumenCaja($caja);

            return [
                'abierta' => true,
                'estado' => $caja->estado,
                'fecha_jornada' => $caja->fecha_jornada?->toDateString() ?? $hoyFecha,
                'fecha_apertura' => $caja->fecha_apertura?->toIso8601String(),
                'responsable' => $caja->usuarioApertura?->nombre_completo,
                'fondo_inicial' => round((float) $caja->fondo_inicial, 2),
                'efectivo' => round((float) ($resumen['totales_por_metodo']['efectivo'] ?? 0), 2),
                'qr' => round((float) ($resumen['totales_por_metodo']['qr'] ?? 0), 2),
                'numero_ventas' => (int) ($resumen['indicadores']['numero_ventas'] ?? 0),
            ];
        }

        // Si ya se abrió y cerró una caja hoy, mostrar su resumen cerrado del día
        $cajaHoyCerrada = Caja::with('usuarioApertura')
            ->whereDate('fecha_jornada', $hoyFecha)
            ->orderByDesc('fecha_apertura')
            ->first();

        if ($cajaHoyCerrada) {
            $resumen = $arqueoService->calcularResumenCaja($cajaHoyCerrada);

            return [
                'abierta' => false,
                'estado' => 'cerrada',
                'codigo_arqueo' => $cajaHoyCerrada->codigo_arqueo,
                'fecha_jornada' => $cajaHoyCerrada->fecha_jornada?->toDateString() ?? $hoyFecha,
                'fecha_apertura' => $cajaHoyCerrada->fecha_apertura?->toIso8601String(),
                'responsable' => $cajaHoyCerrada->usuarioApertura?->nombre_completo,
                'fondo_inicial' => round((float) $cajaHoyCerrada->fondo_inicial, 2),
                'efectivo' => round((float) ($resumen['totales_por_metodo']['efectivo'] ?? 0), 2),
                'qr' => round((float) ($resumen['totales_por_metodo']['qr'] ?? 0), 2),
                'numero_ventas' => (int) ($resumen['indicadores']['numero_ventas'] ?? 0),
            ];
        }

        return [
            'abierta' => false,
            'estado' => 'cerrada',
            'fecha_jornada' => $hoyFecha,
            'fecha_apertura' => null,
            'responsable' => null,
            'fondo_inicial' => 0.0,
            'efectivo' => 0.0,
            'qr' => 0.0,
            'numero_ventas' => 0,
        ];
    }

    private function obtenerMetodosPago(string $periodo): array
    {
        $rango = $this->resolverPeriodo($periodo);

        $rows = DB::table('pagos')
            ->join('ventas', 'pagos.id_venta', '=', 'ventas.id_venta')
            ->where('ventas.estado', 'completada')
            ->where('pagos.estado', 'completado')
            ->whereIn('pagos.metodo', ['efectivo', 'qr'])
            ->whereBetween('ventas.fecha_venta', [$rango['inicio'], $rango['fin']])
            ->groupBy('pagos.metodo')
            ->selectRaw('pagos.metodo, COUNT(*) as cantidad, COALESCE(SUM(pagos.monto), 0) as total')
            ->get()
            ->keyBy('metodo');

        $montoEfectivo = round((float) ($rows->get('efectivo')->total ?? 0), 2);
        $cantEfectivo = (int) ($rows->get('efectivo')->cantidad ?? 0);
        $montoQr = round((float) ($rows->get('qr')->total ?? 0), 2);
        $cantQr = (int) ($rows->get('qr')->cantidad ?? 0);

        $totalPeriodo = round($montoEfectivo + $montoQr, 2);

        $metodos = [
            [
                'metodo' => 'efectivo',
                'label' => 'Efectivo',
                'monto' => $montoEfectivo,
                'cantidad' => $cantEfectivo,
                'porcentaje' => $totalPeriodo > 0 ? round(($montoEfectivo / $totalPeriodo) * 100, 1) : 0.0,
            ],
            [
                'metodo' => 'qr',
                'label' => 'QR / Banco',
                'monto' => $montoQr,
                'cantidad' => $cantQr,
                'porcentaje' => $totalPeriodo > 0 ? round(($montoQr / $totalPeriodo) * 100, 1) : 0.0,
            ],
        ];

        return [
            'periodo' => $rango['clave'],
            'total' => $totalPeriodo,
            'metodos' => $metodos,
        ];
    }

    private function obtenerStockCategorias(): array
    {
        $rows = $this->baseStockActivoQuery()
            ->leftJoin('categorias', 'productos.id_categoria', '=', 'categorias.id_categoria')
            ->groupBy('categorias.id_categoria', 'categorias.nombre')
            ->selectRaw("categorias.id_categoria, COALESCE(categorias.nombre, 'Sin categoría') as nombre, SUM(variantes_producto.stock_actual) as total_stock")
            ->havingRaw('SUM(variantes_producto.stock_actual) > 0')
            ->orderByDesc('total_stock')
            ->orderBy('nombre')
            ->get();

        $totalUnidades = (int) $rows->sum('total_stock');
        $categorias = [];
        $otrasDetalle = [];
        $otrasUnidades = 0;

        foreach ($rows as $row) {
            $unidades = (int) $row->total_stock;
            $porcentaje = $totalUnidades > 0 ? round(($unidades / $totalUnidades) * 100, 1) : 0.0;

            if ($porcentaje < 5.0) {
                $otrasUnidades += $unidades;
                $otrasDetalle[] = [
                    'id_categoria' => $row->id_categoria ? (int) $row->id_categoria : null,
                    'nombre' => $row->nombre,
                    'unidades' => $unidades,
                    'porcentaje' => $porcentaje,
                ];
            } else {
                $categorias[] = [
                    'id_categoria' => $row->id_categoria ? (int) $row->id_categoria : null,
                    'nombre' => $row->nombre,
                    'unidades' => $unidades,
                    'porcentaje' => $porcentaje,
                ];
            }
        }

        if ($otrasUnidades > 0) {
            $categorias[] = [
                'id_categoria' => count($otrasDetalle) === 1 ? $otrasDetalle[0]['id_categoria'] : null,
                'nombre' => 'Otras',
                'unidades' => $otrasUnidades,
                'porcentaje' => $totalUnidades > 0 ? round(($otrasUnidades / $totalUnidades) * 100, 1) : 0.0,
                'incluye' => $otrasDetalle,
            ];
        }

        return [
            'total_unidades' => $totalUnidades,
            'categorias' => $categorias,
        ];
    }

    private function obtenerTopPrendas(string $periodo): array
    {
        $rango = $this->resolverPeriodo($periodo);

        $rows = DB::table('detalle_ventas')
            ->join('ventas', 'detalle_ventas.id_venta', '=', 'ventas.id_venta')
            ->join('variantes_producto', 'detalle_ventas.id_variante', '=', 'variantes_producto.id_variante')
            ->join('productos', 'variantes_producto.id_producto', '=', 'productos.id_producto')
            ->where('ventas.estado', 'completada')
            ->whereBetween('ventas.fecha_venta', [$rango['inicio'], $rango['fin']])
            ->groupBy('productos.id_producto', 'productos.nombre')
            ->select('productos.id_producto', 'productos.nombre', DB::raw('SUM(detalle_ventas.cantidad) as total_vendido'))
            ->orderByDesc('total_vendido')
            ->orderBy('productos.nombre')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'id_producto' => (int) $row->id_producto,
                'nombre' => $row->nombre,
                'cantidad' => (int) $row->total_vendido,
            ])
            ->values()
            ->all();

        return [
            'periodo' => $rango['clave'],
            'prendas' => $rows,
        ];
    }

    private function obtenerPorReponer(): array
    {
        $variantes = ProductoVariante::criticas()
            ->join('productos as p', 'p.id_producto', '=', 'variantes_producto.id_producto')
            ->with(['producto.categoria'])
            ->select('variantes_producto.*')
            ->orderByRaw('CASE WHEN variantes_producto.stock_actual <= 0 THEN 0 ELSE 1 END ASC')
            ->orderBy('variantes_producto.stock_actual', 'asc')
            ->orderByRaw('(p.stock_minimo - variantes_producto.stock_actual) DESC')
            ->orderBy('p.nombre', 'asc')
            ->limit(5)
            ->get()
            ->map(function (ProductoVariante $v) {
                $stock = (int) $v->stock_actual;
                $minimo = (int) ($v->producto?->stock_minimo ?? 3);

                return [
                    'id_variante' => $v->id_variante,
                    'id_producto' => $v->id_producto,
                    'codigo_sku' => $v->codigo_sku ?: $v->producto?->codigo,
                    'prenda' => $v->producto?->nombre ?? 'Prenda',
                    'categoria' => $v->producto?->categoria?->nombre ?? 'Sin categoría',
                    'talla' => $v->talla,
                    'color' => $v->color,
                    'stock_actual' => $stock,
                    'stock_minimo' => $minimo,
                    'estado' => $stock <= 0 ? 'agotado' : 'stock_bajo',
                ];
            })
            ->values()
            ->all();

        return [
            'resumen' => ProductoVariante::resumenCritico(),
            'variantes' => $variantes,
        ];
    }

    private function obtenerIngresosCompras(): array
    {
        Carbon::setLocale('es');
        $ahora = Carbon::now('America/La_Paz');
        $inicio = $ahora->copy()->subMonthsNoOverflow(5)->startOfMonth()->startOfDay();
        $fin = $ahora->copy()->endOfDay();

        $driver = DB::getDriverName();
        $exprVenta = $driver === 'sqlite'
            ? "strftime('%Y-%m', fecha_venta)"
            : ($driver === 'pgsql' ? "TO_CHAR(fecha_venta, 'YYYY-MM')" : "DATE_FORMAT(fecha_venta, '%Y-%m')");
        $exprCompra = $driver === 'sqlite'
            ? "strftime('%Y-%m', fecha_compra)"
            : ($driver === 'pgsql' ? "TO_CHAR(fecha_compra, 'YYYY-MM')" : "DATE_FORMAT(fecha_compra, '%Y-%m')");

        $ventasPorMes = DB::table('ventas')
            ->where('estado', 'completada')
            ->whereBetween('fecha_venta', [$inicio, $fin])
            ->selectRaw("{$exprVenta} as mes_key, COALESCE(SUM(total), 0) as total")
            ->groupBy('mes_key')
            ->pluck('total', 'mes_key');

        $comprasPorMes = DB::table('compras')
            ->where('estado', 'completada')
            ->whereBetween('fecha_compra', [$inicio, $fin])
            ->selectRaw("{$exprCompra} as mes_key, COALESCE(SUM(total), 0) as total")
            ->groupBy('mes_key')
            ->pluck('total', 'mes_key');

        $labels = [];
        $mesesCompletos = [];
        $ingresos = [];
        $compras = [];

        $maxIndice = null;
        $maxValor = 0.0;

        for ($i = 5; $i >= 0; $i--) {
            $fechaMes = $ahora->copy()->subMonthsNoOverflow($i);
            $key = $fechaMes->format('Y-m');
            $ingresoMes = round((float) ($ventasPorMes[$key] ?? 0), 2);
            $compraMes = round((float) ($comprasPorMes[$key] ?? 0), 2);

            $idx = 5 - $i;
            $labels[] = ucfirst(rtrim($fechaMes->translatedFormat('M'), '.'));
            $mesesCompletos[] = ucfirst($fechaMes->translatedFormat('F Y'));
            $ingresos[] = $ingresoMes;
            $compras[] = $compraMes;

            if ($ingresoMes > $maxValor) {
                $maxValor = $ingresoMes;
                $maxIndice = $idx;
            }
        }

        $tieneCompras = array_sum($compras) > 0;
        $tieneIngresos = array_sum($ingresos) > 0;

        return [
            'labels' => $labels,
            'meses_completos' => $mesesCompletos,
            'ingresos' => $ingresos,
            'compras' => $compras,
            'tiene_compras' => $tieneCompras,
            'tiene_ingresos' => $tieneIngresos,
            'mes_mayor_ingreso' => $maxIndice !== null ? [
                'indice' => $maxIndice,
                'label' => $labels[$maxIndice],
                'mes_completo' => $mesesCompletos[$maxIndice],
                'monto' => $ingresos[$maxIndice],
            ] : null,
        ];
    }

    private function obtenerUltimasVentas(): array
    {
        return Venta::with([
            'cliente:id_cliente,nombre,apellido',
            'pagos:id_pago,id_venta,metodo,estado',
        ])
            ->where('estado', 'completada')
            ->orderByDesc('fecha_venta')
            ->orderByDesc('id_venta')
            ->limit(5)
            ->get()
            ->map(function (Venta $v) {
                $metodo = $v->pagos->firstWhere('estado', 'completado')?->metodo
                    ?? $v->pagos->first()?->metodo
                    ?? 'efectivo';

                return [
                    'id_venta' => $v->id_venta,
                    'numero_factura' => $v->numero_factura,
                    'fecha_venta' => $v->fecha_venta?->toIso8601String(),
                    'cliente' => $v->cliente
                        ? trim("{$v->cliente->nombre} {$v->cliente->apellido}")
                        : 'Público General',
                    'total' => (float) $v->total,
                    'metodo_pago' => $metodo,
                ];
            })
            ->values()
            ->all();
    }
}
