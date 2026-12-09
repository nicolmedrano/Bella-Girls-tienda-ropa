<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use App\Models\Producto;
use App\Models\ProductoVariante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

        if ($tallaFiltro || $colorFiltro) {
            $query->whereHas('variantes', function ($q) use ($tallaFiltro, $colorFiltro) {
                $q->where('estado', true);
                if ($tallaFiltro) {
                    $q->where('talla', $tallaFiltro);
                }
                if ($colorFiltro) {
                    $q->where('color', $colorFiltro);
                }
            });
        }

        $subStock = '(SELECT COALESCE(SUM(vp.stock_actual), 0) FROM variantes_producto vp WHERE vp.id_producto = productos.id_producto AND vp.estado = true)';

        if ($request->filled('estado_stock')) {
            $estadoStock = $request->get('estado_stock');
            if ($estadoStock === 'agotado') {
                $query->whereRaw("{$subStock} <= 0");
            } elseif ($estadoStock === 'stock_bajo') {
                $query->whereRaw("{$subStock} > 0 AND {$subStock} <= productos.stock_minimo");
            } elseif ($estadoStock === 'normal') {
                $query->whereRaw("{$subStock} > productos.stock_minimo");
            }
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
        $stockBajo = 0;
        $agotadas = 0;

        foreach ($productos as $p) {
            $stock = (int) $p->variantes->sum('stock_actual');
            $totalUnidades += $stock;
            $valorCosto += $stock * (float) $p->costo_compra;
            $valorVenta += $stock * (float) $p->precio_venta;

            if ($stock <= 0) {
                $agotadas++;
            } elseif ($stock <= (int) $p->stock_minimo) {
                $stockBajo++;
            }
        }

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
            'alertas_total' => $stockBajo + $agotadas,
        ];
    }
}
