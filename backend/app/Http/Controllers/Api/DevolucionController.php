<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDevolucionRequest;
use App\Models\Devolucion;
use App\Models\Usuario;
use App\Services\DevolucionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class DevolucionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();

        $query = Devolucion::with(['ventaOriginal.cliente', 'ventaCambio', 'usuario', 'detalles.variante.producto']);

        if (!$usuario->esAdmin()) {
            $query->whereHas('caja', fn ($q) => $q->where('id_usuario_apertura', $usuario->id_usuario));
        }

        if ($request->filled('id_caja')) {
            $query->where('id_caja', $request->get('id_caja'));
        }

        $devoluciones = $query->orderByDesc('fecha_devolucion')->paginate(15);

        return response()->json([
            'success' => true,
            'devoluciones' => $devoluciones,
        ], 200);
    }

    public function store(StoreDevolucionRequest $request, DevolucionService $devolucionService): JsonResponse
    {
        $devolucion = $devolucionService->registrar($request->validated(), (int) Auth::id());

        $etiqueta = $devolucion->tipo === 'cambio' ? 'Cambio de prenda' : 'Devolución';

        return response()->json([
            'success' => true,
            'message' => "{$etiqueta} registrado exitosamente en la jornada de caja.",
            'devolucion' => $devolucion,
        ], 201);
    }
}
