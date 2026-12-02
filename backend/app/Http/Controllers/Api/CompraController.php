<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCompraRequest;
use App\Models\Compra;
use App\Models\DetalleCompra;
use App\Models\Producto;
use App\Models\ProductoVariante;
use App\Models\Proveedor;
use App\Services\InventarioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CompraController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Compra::with(['proveedor', 'usuario', 'detalles.variante.producto']);

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('numero_comprobante', 'ilike', "%{$buscar}%")
                  ->orWhereHas('proveedor', function ($qp) use ($buscar) {
                      $qp->where('nombre_empresa', 'ilike', "%{$buscar}%");
                  });
            });
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        $compras = $query->orderBy('fecha_compra', 'desc')->paginate(15);

        return response()->json([
            'success' => true,
            'compras' => $compras,
        ], 200);
    }

    public function datos(): JsonResponse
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
        ], 200);
    }

    public function store(StoreCompraRequest $request, InventarioService $inventario): JsonResponse
    {
        $data = $request->validated();

        $compra = DB::transaction(function () use ($data, $inventario) {
            $totalCompra = 0;

            foreach ($data['items'] as $item) {
                $totalCompra += $item['cantidad'] * $item['costo_unitario'];
            }

            $compra = Compra::create([
                'numero_comprobante' => strtoupper(trim($data['numero_comprobante'])),
                'id_proveedor' => $data['id_proveedor'],
                'id_usuario' => Auth::id(),
                'fecha_compra' => now(),
                'total' => $totalCompra,
                'estado' => 'completada',
                'observaciones' => $data['observaciones'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $variante = ProductoVariante::lockForUpdate()->findOrFail($item['id_variante']);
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

            return $compra;
        });

        $compra->load(['proveedor', 'usuario', 'detalles.variante.producto']);

        return response()->json([
            'success' => true,
            'message' => "Compra #{$compra->numero_comprobante} registrada e inventario actualizado.",
            'compra' => $compra,
        ], 201);
    }

    public function show(Compra $compra): JsonResponse
    {
        $compra->load(['proveedor', 'usuario', 'detalles.variante.producto']);

        return response()->json([
            'success' => true,
            'compra' => $compra,
        ], 200);
    }

    public function anular(Compra $compra, InventarioService $inventario): JsonResponse
    {
        if ($compra->estado === 'anulada') {
            throw ValidationException::withMessages([
                'estado' => 'Esta compra ya se encuentra anulada.',
            ]);
        }

        DB::transaction(function () use ($compra, $inventario) {
            $compra->load('detalles.variante.producto');

            foreach ($compra->detalles as $detalle) {
                $variante = ProductoVariante::lockForUpdate()->findOrFail($detalle->id_variante);

                $inventario->registrarMovimiento(
                    $variante,
                    'anulacion',
                    -((int) $detalle->cantidad),
                    "Anulación de Compra #{$compra->numero_comprobante}",
                    (int) Auth::id()
                );
            }

            $compra->update(['estado' => 'anulada']);
        });

        return response()->json([
            'success' => true,
            'message' => "Compra #{$compra->numero_comprobante} anulada y stock ajustado.",
            'compra' => $compra->fresh(['proveedor', 'usuario', 'detalles.variante.producto']),
        ], 200);
    }
}
