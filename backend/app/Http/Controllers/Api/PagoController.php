<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pago;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class PagoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        $query = Pago::with(['venta.cliente', 'venta.usuario', 'caja']);

        if (!$usuario->esAdmin()) {
            $query->whereHas('caja', fn ($q) => $q->where('id_usuario_apertura', $usuario->id_usuario));
        }

        if ($request->filled('id_caja')) {
            $query->where('id_caja', $request->get('id_caja'));
        }

        if ($request->filled('metodo')) {
            $query->where('metodo', $request->get('metodo'));
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        $pagos = $query->orderByDesc('fecha_pago')->paginate(15);

        $totalesQuery = Pago::where('estado', 'completado');
        if (!$usuario->esAdmin()) {
            $totalesQuery->whereHas('caja', fn ($q) => $q->where('id_usuario_apertura', $usuario->id_usuario));
        }
        if ($request->filled('id_caja')) {
            $totalesQuery->where('id_caja', $request->get('id_caja'));
        }

        $totalesPorMetodo = $totalesQuery
            ->selectRaw('metodo, SUM(monto) as total')
            ->groupBy('metodo')
            ->pluck('total', 'metodo');

        return response()->json([
            'success' => true,
            'pagos' => $pagos,
            'totalesPorMetodo' => $totalesPorMetodo,
        ], 200);
    }
}
