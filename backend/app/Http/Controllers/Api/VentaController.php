<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnularVentaRequest;
use App\Http\Requests\StoreAbonoApartadoRequest;
use App\Http\Requests\StoreVentaRequest;
use App\Models\Cliente;
use App\Models\Producto;
use App\Models\Venta;
use App\Services\ArqueoService;
use App\Services\VentaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class VentaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Venta::with([
            'cliente',
            'usuario',
            'usuarioAnulacion',
            'detalles.variante.producto',
            'pagos',
            'caja',
            'devoluciones.detalles',
        ]);

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('numero_factura', 'ilike', "%{$buscar}%")
                    ->orWhereHas('cliente', function ($qc) use ($buscar) {
                        $qc->where('nombre', 'ilike', "%{$buscar}%")
                            ->orWhere('apellido', 'ilike', "%{$buscar}%")
                            ->orWhere('telefono', 'ilike', "%{$buscar}%");
                    });
            });
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        if ($request->filled('tipo_venta')) {
            $query->where('tipo_venta', $request->get('tipo_venta'));
        }

        if ($request->filled('fecha_desde')) {
            $query->whereDate('fecha_venta', '>=', $request->get('fecha_desde'));
        }

        if ($request->filled('fecha_hasta')) {
            $query->whereDate('fecha_venta', '<=', $request->get('fecha_hasta'));
        }

        $ventas = $query->orderByDesc('fecha_venta')->paginate(15);

        return response()->json([
            'success' => true,
            'ventas' => $ventas,
        ], 200);
    }

    public function posDatos(ArqueoService $arqueoService): JsonResponse
    {
        $clientes = Cliente::where('estado', true)
            ->orderBy('nombre')
            ->get(['id_cliente', 'nombre', 'apellido', 'telefono', 'ci_nit', 'tipo_cliente']);

        $clientes->each(fn (Cliente $c) => $c->append(['nombre_completo', 'whatsapp_numero']));

        $productos = Producto::with([
            'categoria',
            'variantes' => fn ($q) => $q->where('estado', true)->orderBy('talla')->orderBy('color'),
        ])
            ->where('estado', true)
            ->orderBy('nombre')
            ->get();

        $cajaAbierta = $arqueoService->obtenerCajaAbierta();
        $cajaAnteriorPendiente = $cajaAbierta
            && $cajaAbierta->estado === 'abierta'
            && $cajaAbierta->fecha_jornada->lt(now()->startOfDay());

        return response()->json([
            'success' => true,
            'clientes' => $clientes,
            'productos' => $productos,
            'config_cobro' => [
                'metodos_pago' => config('ventas.metodos_pago', ['efectivo', 'qr', 'tarjeta', 'transferencia']),
                'descuento_max_vendedor_porcentaje' => (float) config('ventas.descuento_max_vendedor_porcentaje', 20),
            ],
            'caja_abierta' => $cajaAbierta,
            'caja_anterior_sin_cerrar' => $cajaAnteriorPendiente,
        ], 200);
    }

    public function store(StoreVentaRequest $request, VentaService $ventaService): JsonResponse
    {
        $venta = $ventaService->registrar($request->validated(), (int) Auth::id());
        $venta->load(['cliente', 'usuario', 'detalles.variante.producto', 'pagos', 'caja']);
        $venta->cliente?->append('whatsapp_numero');

        return response()->json([
            'success' => true,
            'message' => "Venta #{$venta->numero_factura} registrada exitosamente.",
            'venta' => $venta,
        ], 201);
    }

    public function show(Venta $venta): JsonResponse
    {
        $venta->load([
            'cliente',
            'usuario',
            'usuarioAnulacion',
            'detalles.variante.producto',
            'pagos',
            'caja',
            'devoluciones.detalles.variante.producto',
        ]);

        return response()->json([
            'success' => true,
            'venta' => $venta,
        ], 200);
    }

    public function anular(Venta $venta, AnularVentaRequest $request, VentaService $ventaService): JsonResponse
    {
        $ventaService->anular($venta, (int) Auth::id(), $request->validated()['motivo_anulacion']);

        return response()->json([
            'success' => true,
            'message' => "Venta #{$venta->numero_factura} anulada y stock restaurado.",
            'venta' => $venta->fresh(['cliente', 'usuario', 'usuarioAnulacion', 'detalles.variante.producto', 'pagos']),
        ], 200);
    }

    public function abonar(Venta $venta, StoreAbonoApartadoRequest $request, VentaService $ventaService): JsonResponse
    {
        $pago = $ventaService->registrarAbonoApartado($venta, $request->validated(), (int) Auth::id());

        return response()->json([
            'success' => true,
            'message' => "Abono de Bs " . number_format((float) $pago->monto, 2, ',', '.') . " registrado al apartado #{$venta->numero_factura}.",
            'pago' => $pago,
            'venta' => $venta->fresh(['cliente', 'usuario', 'detalles.variante.producto', 'pagos']),
        ], 201);
    }
}
