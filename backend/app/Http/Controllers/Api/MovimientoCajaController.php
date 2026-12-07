<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMovimientoCajaRequest;
use App\Services\ArqueoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class MovimientoCajaController extends Controller
{
    public function store(StoreMovimientoCajaRequest $request, ArqueoService $arqueoService): JsonResponse
    {
        $movimiento = $arqueoService->registrarMovimiento((int) Auth::id(), $request->validated());

        return response()->json([
            'success' => true,
            'message' => ucfirst($movimiento->tipo) . ' registrado correctamente en caja.',
            'movimiento' => $movimiento,
        ], 201);
    }
}
