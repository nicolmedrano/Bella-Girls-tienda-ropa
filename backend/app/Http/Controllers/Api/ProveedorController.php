<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProveedorRequest;
use App\Models\Proveedor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProveedorController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Proveedor::withCount('compras');

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre_empresa', 'ilike', "%{$buscar}%")
                  ->orWhere('que_provee', 'ilike', "%{$buscar}%")
                  ->orWhere('contacto', 'ilike', "%{$buscar}%")
                  ->orWhere('telefono', 'ilike', "%{$buscar}%")
                  ->orWhere('email', 'ilike', "%{$buscar}%")
                  ->orWhere('ciudad', 'ilike', "%{$buscar}%")
                  ->orWhere('pais', 'ilike', "%{$buscar}%");
            });
        }

        $proveedores = $query->orderBy('nombre_empresa')->paginate(15);

        return response()->json([
            'success' => true,
            'proveedores' => $proveedores,
        ], 200);
    }

    public function store(StoreProveedorRequest $request): JsonResponse
    {
        $proveedor = Proveedor::create($request->validated())->fresh();

        return response()->json([
            'success' => true,
            'message' => "Proveedor '{$proveedor->nombre_empresa}' registrado.",
            'proveedor' => $proveedor,
        ], 201);
    }

    public function show(Proveedor $proveedor): JsonResponse
    {
        $proveedor->load(['compras' => function ($q) {
            $q->orderBy('fecha_compra', 'desc')->with('detalles.variante.producto');
        }]);

        return response()->json([
            'success' => true,
            'proveedor' => $proveedor,
        ], 200);
    }

    public function update(StoreProveedorRequest $request, Proveedor $proveedor): JsonResponse
    {
        $proveedor->update($request->validated());

        return response()->json([
            'success' => true,
            'message' => "Proveedor '{$proveedor->nombre_empresa}' actualizado.",
            'proveedor' => $proveedor->fresh(),
        ], 200);
    }

    public function toggleEstado(Proveedor $proveedor): JsonResponse
    {
        $proveedor->update(['estado' => !$proveedor->estado]);
        $estadoTexto = $proveedor->estado ? 'activado' : 'desactivado';

        return response()->json([
            'success' => true,
            'message' => "Proveedor '{$proveedor->nombre_empresa}' {$estadoTexto}.",
            'proveedor' => $proveedor->fresh(),
        ], 200);
    }
}
