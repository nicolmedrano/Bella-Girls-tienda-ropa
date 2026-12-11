<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use App\Models\Producto;
use App\Models\ProductoVariante;
use App\Services\InventarioExcelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class InventarioController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $resumen = $this->calcularResumenGlobal();

        $query = Producto::with([
            'categoria',
            'variantes' => fn ($q) => $q->where('estado', true)->orderBy('talla')->orderBy('color'),
        ])
            ->where('productos.estado', true)
            ->withSum(['variantes as stock_total_calc' => fn ($q) => $q->where('estado', true)], 'stock_actual');

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('productos.nombre', 'ilike', "%{$buscar}%")
                    ->orWhere('productos.codigo', 'ilike', "%{$buscar}%");
            });
        }

        if ($request->filled('categoria')) {
            $query->where('productos.id_categoria', (int) $request->get('categoria'));
        }

        $tallaFiltro = $request->filled('talla') ? trim((string) $request->get('talla')) : null;
        $colorFiltro = $request->filled('color') ? trim((string) $request->get('color')) : null;
        $estadoStockFiltro = $request->filled('estado_stock') ? trim((string) $request->get('estado_stock')) : null;

        $subStock = '(SELECT COALESCE(SUM(vp.stock_actual), 0) FROM variantes_producto vp WHERE vp.id_producto = productos.id_producto AND vp.estado = true)';

        if ($tallaFiltro || $colorFiltro || $estadoStockFiltro) {
            $query->whereHas('variantes', function ($q) use ($tallaFiltro, $colorFiltro, $estadoStockFiltro) {
                $q->where('variantes_producto.estado', true);
                if ($tallaFiltro) {
                    $q->where('variantes_producto.talla', $tallaFiltro);
                }
                if ($colorFiltro) {
                    $q->where('variantes_producto.color', $colorFiltro);
                }
                if ($estadoStockFiltro === 'critico') {
                    $q->whereColumn('variantes_producto.stock_actual', '<=', 'productos.stock_minimo');
                } elseif ($estadoStockFiltro === 'agotado') {
                    $q->where('variantes_producto.stock_actual', '<=', 0);
                } elseif ($estadoStockFiltro === 'stock_bajo') {
                    $q->where('variantes_producto.stock_actual', '>', 0)
                        ->whereColumn('variantes_producto.stock_actual', '<=', 'productos.stock_minimo');
                } elseif ($estadoStockFiltro === 'normal') {
                    $q->whereColumn('variantes_producto.stock_actual', '>', 'productos.stock_minimo');
                }
            });
        }

        $orden = $request->get('orden', 'nombre_asc');
        switch ($orden) {
            case 'nombre_desc':
                $query->orderByDesc('productos.nombre');
                break;
            case 'stock_asc':
                $query->orderByRaw("{$subStock} ASC, productos.nombre ASC");
                break;
            case 'stock_desc':
                $query->orderByRaw("{$subStock} DESC, productos.nombre ASC");
                break;
            case 'margen_desc':
                $query->orderByRaw('(CASE WHEN productos.precio_venta > 0 THEN ((productos.precio_venta - productos.costo_compra) / productos.precio_venta) * 100 ELSE 0 END) DESC, productos.nombre ASC');
                break;
            case 'margen_asc':
                $query->orderByRaw('(CASE WHEN productos.precio_venta > 0 THEN ((productos.precio_venta - productos.costo_compra) / productos.precio_venta) * 100 ELSE 0 END) ASC, productos.nombre ASC');
                break;
            case 'nombre_asc':
            default:
                $query->orderBy('productos.nombre');
                break;
        }

        $productos = $query->paginate(15);

        $categorias = Categoria::where('estado', true)
            ->orderBy('nombre')
            ->get(['id_categoria', 'nombre']);

        $variantesActivas = ProductoVariante::whereHas('producto', fn ($q) => $q->where('estado', true))
            ->where('estado', true);

        $tallas = (clone $variantesActivas)
            ->select('talla')
            ->distinct()
            ->orderBy('talla')
            ->pluck('talla');

        $colores = (clone $variantesActivas)
            ->select('color')
            ->distinct()
            ->orderBy('color')
            ->pluck('color');

        return response()->json([
            'success' => true,
            'resumen' => $resumen,
            'productos' => $productos,
            'filtros' => [
                'categorias' => $categorias,
                'tallas' => $tallas,
                'colores' => $colores,
            ],
        ], 200);
    }

    public function exportarExcel(Request $request, InventarioExcelService $excelService): Response|JsonResponse
    {
        $query = ProductoVariante::with(['producto.categoria'])
            ->join('productos', 'productos.id_producto', '=', 'variantes_producto.id_producto')
            ->where('productos.estado', true)
            ->where('variantes_producto.estado', true)
            ->select('variantes_producto.*');

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('productos.nombre', 'ilike', "%{$buscar}%")
                    ->orWhere('productos.codigo', 'ilike', "%{$buscar}%")
                    ->orWhere('variantes_producto.codigo_sku', 'ilike', "%{$buscar}%");
            });
        }

        if ($request->filled('categoria')) {
            $query->where('productos.id_categoria', (int) $request->get('categoria'));
        }

        if ($request->filled('talla')) {
            $query->where('variantes_producto.talla', trim((string) $request->get('talla')));
        }

        if ($request->filled('color')) {
            $query->where('variantes_producto.color', trim((string) $request->get('color')));
        }

        if ($request->filled('estado_stock')) {
            $estadoStock = $request->get('estado_stock');
            if ($estadoStock === 'critico') {
                $query->whereColumn('variantes_producto.stock_actual', '<=', 'productos.stock_minimo');
            } elseif ($estadoStock === 'agotado') {
                $query->where('variantes_producto.stock_actual', '<=', 0);
            } elseif ($estadoStock === 'stock_bajo') {
                $query->where('variantes_producto.stock_actual', '>', 0)
                    ->whereColumn('variantes_producto.stock_actual', '<=', 'productos.stock_minimo');
            } elseif ($estadoStock === 'normal') {
                $query->whereColumn('variantes_producto.stock_actual', '>', 'productos.stock_minimo');
            }
        }

        $variantes = $query->get();

        // Último proveedor por variante según compras válidas registradas
        $idsVariantes = $variantes->pluck('id_variante')->all();
        $proveedoresPorVariante = [];
        if (!empty($idsVariantes)) {
            $filasProv = DB::table('detalle_compras as dc')
                ->join('compras as c', 'c.id_compra', '=', 'dc.id_compra')
                ->join('proveedores as prov', 'prov.id_proveedor', '=', 'c.id_proveedor')
                ->whereIn('dc.id_variante', $idsVariantes)
                ->where('c.estado', '!=', 'anulada')
                ->orderByDesc('c.fecha_compra')
                ->orderByDesc('dc.id_detalle_compra')
                ->get(['dc.id_variante', 'prov.nombre_empresa']);

            foreach ($filasProv as $fp) {
                if (!isset($proveedoresPorVariante[$fp->id_variante])) {
                    $proveedoresPorVariante[$fp->id_variante] = $fp->nombre_empresa;
                }
            }
        }

        $stockCompleto = [];
        $porReponer = [];

        foreach ($variantes as $v) {
            $producto = $v->producto;
            if (!$producto) {
                continue;
            }

            $stockActual = (int) $v->stock_actual;
            $stockMinimo = (int) $producto->stock_minimo;
            $faltante = max(0, $stockMinimo - $stockActual);
            $costoUnitario = round((float) $producto->costo_compra, 2);
            $costoEstimado = round($faltante * $costoUnitario, 2);

            if ($stockActual <= 0) {
                $estadoKey = 'agotado';
                $estadoLabel = 'Agotado';
                $prioridad = 0;
            } elseif ($stockActual <= $stockMinimo) {
                $estadoKey = 'stock_bajo';
                $estadoLabel = 'Stock bajo';
                $prioridad = 1;
            } else {
                $estadoKey = 'normal';
                $estadoLabel = 'Normal';
                $prioridad = 2;
            }

            $colorNombre = trim((string) preg_replace('/\s*\(?\s*#[0-9A-Fa-f]{6}\s*\)?\s*$/u', '', (string) $v->color));

            $fila = [
                'codigo' => (string) ($v->codigo_sku ?: $producto->codigo),
                'prenda' => (string) $producto->nombre,
                'categoria' => (string) ($producto->categoria?->nombre ?? 'Sin categoría'),
                'talla' => (string) $v->talla,
                'color' => $colorNombre !== '' ? $colorNombre : (string) $v->color,
                'stock_actual' => $stockActual,
                'stock_minimo' => $stockMinimo,
                'faltante' => $faltante,
                'estado_key' => $estadoKey,
                'estado_label' => $estadoLabel,
                'prioridad' => $prioridad,
                'costo_unitario' => $costoUnitario,
                'costo_estimado' => $costoEstimado,
                'proveedor' => (string) ($proveedoresPorVariante[$v->id_variante] ?? '-'),
            ];

            $stockCompleto[] = $fila;
            if (in_array($estadoKey, ['agotado', 'stock_bajo'], true)) {
                $porReponer[] = $fila;
            }
        }

        if (empty($porReponer)) {
            return response()->json([
                'success' => false,
                'message' => 'No hay prendas por reponer.',
            ], 422);
        }

        usort($porReponer, static function (array $a, array $b): int {
            return [$a['prioridad'], mb_strtolower($a['categoria']), mb_strtolower($a['prenda']), $a['talla'], $a['color']]
                <=> [$b['prioridad'], mb_strtolower($b['categoria']), mb_strtolower($b['prenda']), $b['talla'], $b['color']];
        });

        usort($stockCompleto, static function (array $a, array $b): int {
            return [mb_strtolower($a['categoria']), mb_strtolower($a['prenda']), $a['talla'], $a['color']]
                <=> [mb_strtolower($b['categoria']), mb_strtolower($b['prenda']), $b['talla'], $b['color']];
        });

        $archivo = $excelService->generar($porReponer, $stockCompleto);

        return response($archivo['content'], 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="' . $archivo['filename'] . '"',
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
        ]);
    }

    public function actualizarStockMinimo(Request $request, Producto $producto): JsonResponse
    {
        $datos = $request->validate([
            'stock_minimo' => 'required|integer|min:0|max:9999',
        ], [
            'stock_minimo.required' => 'El stock mínimo es obligatorio.',
            'stock_minimo.integer' => 'El stock mínimo debe ser un número entero.',
            'stock_minimo.min' => 'El stock mínimo no puede ser negativo.',
        ]);

        $producto->update([
            'stock_minimo' => (int) $datos['stock_minimo'],
        ]);

        return response()->json([
            'success' => true,
            'message' => "Stock mínimo de '{$producto->nombre}' actualizado a {$producto->stock_minimo} u.",
            'producto' => $producto->fresh(['categoria', 'variantes' => fn ($q) => $q->where('estado', true)]),
        ], 200);
    }

    private function calcularResumenGlobal(): array
    {
        $productos = Producto::with(['variantes' => fn ($q) => $q->where('estado', true)])
            ->where('estado', true)
            ->get(['id_producto', 'costo_compra', 'precio_venta', 'stock_minimo']);

        $totalUnidades = 0;
        $valorCosto = 0.0;
        $valorVenta = 0.0;

        foreach ($productos as $p) {
            $stock = (int) $p->variantes->sum('stock_actual');
            $totalUnidades += $stock;
            $valorCosto += $stock * (float) $p->costo_compra;
            $valorVenta += $stock * (float) $p->precio_venta;
        }

        $critico = ProductoVariante::resumenCritico();
        $stockBajo = $critico['stock_bajo'];
        $agotadas = $critico['agotadas'];

        $valorCosto = round($valorCosto, 2);
        $valorVenta = round($valorVenta, 2);
        $gananciaPotencial = round($valorVenta - $valorCosto, 2);
        $margenPromedio = $valorVenta > 0 ? round(($gananciaPotencial / $valorVenta) * 100, 1) : 0.0;

        return [
            'total_productos' => $productos->count(),
            'total_unidades' => $totalUnidades,
            'valor_costo' => $valorCosto,
            'valor_venta' => $valorVenta,
            'ganancia_potencial' => $gananciaPotencial,
            'margen_promedio' => $margenPromedio,
            'stock_bajo' => $stockBajo,
            'agotadas' => $agotadas,
            'alertas_total' => $critico['total'],
        ];
    }
}
