<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pago;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PagoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Pago::with(['venta.cliente', 'venta.usuario']);

        if ($request->filled('metodo')) {
            $query->where('metodo', $request->get('metodo'));
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        $pagos = $query->orderBy('fecha_pago', 'desc')->paginate(15);

        $totalesPorMetodo = Pago::where('estado', 'completado')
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
