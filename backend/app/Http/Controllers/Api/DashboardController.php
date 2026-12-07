<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Venta;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $periodo = (string) $request->query('periodo', 'mes');

        return response()->json([
            'success' => true,
            'resumen' => $this->obtenerResumen($periodo),
            'clientes' => $this->obtenerClientes($periodo),
            'stock_categorias' => $this->obtenerStockCategorias(),
            'top_prendas' => $this->obtenerTopPrendas($periodo),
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

    private function resolverPeriodo(string $periodo): array
    {
        Carbon::setLocale('es');
        $ahora = Carbon::now();

        switch ($periodo) {
            case 'hoy':
                return [
                    'clave' => 'hoy',
                    'etiqueta' => 'Hoy',
                    'inicio' => $ahora->copy()->startOfDay(),
                    'fin' => $ahora->copy()->endOfDay(),
                    'prevInicio' => $ahora->copy()->subDay()->startOfDay(),
                    'prevFin' => $ahora->copy()->subDay()->endOfDay(),
                ];

            case '7d':
                return [
                    'clave' => '7d',
                    'etiqueta' => 'Últimos 7 días',
                    'inicio' => $ahora->copy()->subDays(6)->startOfDay(),
                    'fin' => $ahora->copy()->endOfDay(),
                    'prevInicio' => $ahora->copy()->subDays(13)->startOfDay(),
                    'prevFin' => $ahora->copy()->subDays(7)->endOfDay(),
                ];

            case '6m':
                $inicio6m = $ahora->copy()->subMonthsNoOverflow(5)->startOfMonth()->startOfDay();
                return [
                    'clave' => '6m',
                    'etiqueta' => 'Últimos 6 meses',
                    'inicio' => $inicio6m,
                    'fin' => $ahora->copy()->endOfDay(),
                    'prevInicio' => $inicio6m->copy()->subMonthsNoOverflow(6)->startOfMonth()->startOfDay(),
                    'prevFin' => $inicio6m->copy()->subSecond(),
                ];

            case 'mes':
            default:
                return [
                    'clave' => 'mes',
                    'etiqueta' => 'Este mes',
                    'inicio' => $ahora->copy()->startOfMonth()->startOfDay(),
                    'fin' => $ahora->copy()->endOfDay(),
                    'prevInicio' => $ahora->copy()->subMonthNoOverflow()->startOfMonth()->startOfDay(),
                    'prevFin' => $ahora->copy()->subMonthNoOverflow()->endOfMonth()->endOfDay(),
                ];
        }
    }

    private function calcularVariacion(float|int $actual, float|int $anterior): ?float
    {
        if ($anterior <= 0) {
            return null;
        }

        return round((($actual - $anterior) / $anterior) * 100, 1);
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

        $prendasEnStock = (int) DB::table('variantes_producto')
            ->join('productos', 'variantes_producto.id_producto', '=', 'productos.id_producto')
            ->where('productos.estado', true)
            ->where('variantes_producto.estado', true)
            ->sum('variantes_producto.stock_actual');

        $subStockPorProducto = DB::table('productos')
            ->leftJoin('variantes_producto', function ($join) {
                $join->on('productos.id_producto', '=', 'variantes_producto.id_producto')
                    ->where('variantes_producto.estado', true);
            })
            ->where('productos.estado', true)
            ->groupBy('productos.id_producto')
            ->selectRaw('productos.id_producto, COALESCE(SUM(variantes_producto.stock_actual), 0) as stock_total');

        $conteoCritico = DB::query()
            ->fromSub($subStockPorProducto, 'ps')
            ->selectRaw('
                COALESCE(SUM(CASE WHEN stock_total = 0 THEN 1 ELSE 0 END), 0) as agotadas,
                COALESCE(SUM(CASE WHEN stock_total > 0 AND stock_total <= 5 THEN 1 ELSE 0 END), 0) as stock_bajo,
                COALESCE(SUM(CASE WHEN stock_total <= 5 THEN 1 ELSE 0 END), 0) as total_critico
            ')
            ->first();

        return [
            'periodo' => [
                'clave' => $rango['clave'],
                'etiqueta' => $rango['etiqueta'],
                'desde' => $rango['inicio']->toDateString(),
                'hasta' => $rango['fin']->toDateString(),
            ],
            'ventas' => [
                'total' => $totalVentas,
                'variacion' => $this->calcularVariacion($totalVentas, $totalVentasPrev),
            ],
            'pedidos' => [
                'total' => $pedidos,
                'variacion' => $this->calcularVariacion($pedidos, $pedidosPrev),
            ],
            'stock' => [
                'unidades_totales' => $prendasEnStock,
                'variacion' => null,
            ],
            'stock_critico' => [
                'total' => (int) ($conteoCritico->total_critico ?? 0),
                'agotadas' => (int) ($conteoCritico->agotadas ?? 0),
                'stock_bajo' => (int) ($conteoCritico->stock_bajo ?? 0),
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

        $conComprasPeriodo = (int) DB::table('ventas')
            ->where('estado', 'completada')
            ->whereNotNull('id_cliente')
            ->whereBetween('fecha_venta', [$rango['inicio'], $rango['fin']])
            ->distinct()
            ->count('id_cliente');

        return [
            'periodo' => $rango['clave'],
            'total' => $totalClientes,
            'nuevos' => $nuevosPeriodo,
            'con_compras' => $conComprasPeriodo,
            'variacion_nuevos' => $this->calcularVariacion($nuevosPeriodo, $nuevosAnterior),
        ];
    }

    private function obtenerStockCategorias(): array
    {
        $rows = DB::table('categorias')
            ->join('productos', 'categorias.id_categoria', '=', 'productos.id_categoria')
            ->join('variantes_producto', 'productos.id_producto', '=', 'variantes_producto.id_producto')
            ->where('categorias.estado', true)
            ->where('productos.estado', true)
            ->where('variantes_producto.estado', true)
            ->groupBy('categorias.id_categoria', 'categorias.nombre')
            ->select('categorias.nombre', DB::raw('SUM(variantes_producto.stock_actual) as total_stock'))
            ->havingRaw('SUM(variantes_producto.stock_actual) > 0')
            ->orderByDesc('total_stock')
            ->orderBy('categorias.nombre')
            ->get();

        $maxCategorias = 5;
        $categorias = [];
        $otrasUnidades = 0;
        $totalUnidades = 0;

        foreach ($rows as $idx => $row) {
            $unidades = (int) $row->total_stock;
            $totalUnidades += $unidades;

            if ($idx < $maxCategorias || $rows->count() <= $maxCategorias) {
                $categorias[] = [
                    'nombre' => $row->nombre,
                    'unidades' => $unidades,
                ];
            } else {
                $otrasUnidades += $unidades;
            }
        }

        if ($otrasUnidades > 0) {
            $categorias[] = [
                'nombre' => 'Otras',
                'unidades' => $otrasUnidades,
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

    private function obtenerIngresosCompras(): array
    {
        Carbon::setLocale('es');
        $ahora = Carbon::now();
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
