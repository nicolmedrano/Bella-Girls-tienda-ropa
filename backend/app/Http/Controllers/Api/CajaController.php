<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AbrirCajaRequest;
use App\Http\Requests\CerrarCajaRequest;
use App\Http\Requests\ForzarCierreCajaRequest;
use App\Http\Requests\ReabrirCajaRequest;
use App\Models\AuditoriaCaja;
use App\Models\Caja;
use App\Models\Devolucion;
use App\Models\MovimientoCaja;
use App\Models\Pago;
use App\Models\Usuario;
use App\Models\Venta;
use App\Services\ArqueoService;
use App\Services\InformeAuditoriaSemanalService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

class CajaController extends Controller
{
    public function actual(Request $request, ArqueoService $arqueoService): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        $sucursal = $request->get('sucursal', ArqueoService::SUCURSAL_DEFAULT);
        $caja = $arqueoService->obtenerCajaAbierta($sucursal);

        $apartadosPendientes = Venta::with(['cliente', 'usuario', 'detalles.variante.producto'])
            ->where('tipo_venta', 'apartado')
            ->where('estado', 'completada')
            ->where('estado_apartado', 'pendiente')
            ->orderByDesc('fecha_venta')
            ->get();

        if (!$caja) {
            return response()->json([
                'success' => true,
                'caja' => null,
                'otra_caja_abierta' => null,
                'caja_dia_anterior_sin_cerrar' => false,
                'resumen' => $this->resumenVacio(),
                'pagos' => [],
                'movimientos' => [],
                'devoluciones' => [],
                'apartados_pendientes' => $apartadosPendientes,
            ], 200);
        }

        $esDiaAnterior = $caja->estado === 'abierta' && $caja->fecha_jornada->lt(now()->startOfDay());

        if (!$usuario->esAdmin() && (int) $caja->id_usuario_apertura !== (int) $usuario->id_usuario) {
            return response()->json([
                'success' => true,
                'caja' => null,
                'otra_caja_abierta' => [
                    'id_caja' => $caja->id_caja,
                    'sucursal' => $caja->sucursal,
                    'responsable' => $caja->usuarioApertura?->nombre_completo,
                    'fecha_apertura' => $caja->fecha_apertura,
                    'es_dia_anterior' => $esDiaAnterior,
                ],
                'caja_dia_anterior_sin_cerrar' => $esDiaAnterior,
                'resumen' => $this->resumenVacio(),
                'pagos' => [],
                'movimientos' => [],
                'devoluciones' => [],
                'apartados_pendientes' => $apartadosPendientes,
            ], 200);
        }

        $resumen = $arqueoService->calcularResumenCaja($caja);

        $pagosQuery = Pago::with(['venta.cliente', 'venta.usuario'])
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_pago');

        if ($request->filled('metodo')) {
            $pagosQuery->where('metodo', $request->get('metodo'));
        }

        if ($request->filled('estado')) {
            $pagosQuery->where('estado', $request->get('estado'));
        }

        $pagos = $pagosQuery->get();

        $movimientos = MovimientoCaja::with('usuario')
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_movimiento')
            ->get();

        $devoluciones = Devolucion::with(['ventaOriginal', 'ventaCambio', 'usuario', 'detalles.variante.producto'])
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_devolucion')
            ->get();

        return response()->json([
            'success' => true,
            'caja' => $caja,
            'otra_caja_abierta' => null,
            'caja_dia_anterior_sin_cerrar' => $esDiaAnterior,
            'resumen' => $resumen,
            'pagos' => $pagos,
            'movimientos' => $movimientos,
            'devoluciones' => $devoluciones,
            'apartados_pendientes' => $apartadosPendientes,
        ], 200);
    }

    public function historial(Request $request): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();

        $query = Caja::with(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);

        if (!$usuario->esAdmin()) {
            $query->where('id_usuario_apertura', $usuario->id_usuario);
        } elseif ($request->filled('id_usuario')) {
            $query->where('id_usuario_apertura', $request->get('id_usuario'));
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->get('estado'));
        }

        if ($request->filled('fecha_desde')) {
            $query->whereDate('fecha_jornada', '>=', $request->get('fecha_desde'));
        }

        if ($request->filled('fecha_hasta')) {
            $query->whereDate('fecha_jornada', '<=', $request->get('fecha_hasta'));
        }

        $cajas = $query->orderByDesc('fecha_apertura')->paginate(15);

        $usuarios = $usuario->esAdmin()
            ? Usuario::orderBy('nombre')->get(['id_usuario', 'nombre', 'apellido', 'rol'])
            : [];

        return response()->json([
            'success' => true,
            'cajas' => $cajas,
            'usuarios' => $usuarios,
        ], 200);
    }

    public function show(Caja $caja, ArqueoService $arqueoService): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        if (!$usuario->esAdmin() && (int) $caja->id_usuario_apertura !== (int) $usuario->id_usuario) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permiso para ver el arqueo de otro usuario.',
            ], 403);
        }

        $caja->load(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);
        $resumen = $arqueoService->calcularResumenCaja($caja);

        return response()->json([
            'success' => true,
            'caja' => $caja,
            'resumen' => $resumen,
        ], 200);
    }

    public function abrir(AbrirCajaRequest $request, ArqueoService $arqueoService): JsonResponse
    {
        $datos = $request->validated();
        $caja = $arqueoService->abrirCaja(
            (int) Auth::id(),
            (float) $datos['fondo_inicial'],
            $datos['sucursal'] ?? ArqueoService::SUCURSAL_DEFAULT
        );

        return response()->json([
            'success' => true,
            'message' => 'Caja abierta exitosamente para la jornada de hoy.',
            'caja' => $caja,
            'resumen' => $arqueoService->calcularResumenCaja($caja),
        ], 201);
    }

    public function cerrar(Caja $caja, CerrarCajaRequest $request, ArqueoService $arqueoService): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        if (!$usuario->esAdmin() && (int) $caja->id_usuario_apertura !== (int) $usuario->id_usuario) {
            return response()->json([
                'success' => false,
                'message' => 'Solo el usuario que abrió la caja o un administrador puede cerrarla.',
            ], 403);
        }

        $cajaCerrada = $arqueoService->cerrarCaja($caja, (int) $usuario->id_usuario, $request->validated(), false);

        return response()->json([
            'success' => true,
            'message' => "Caja cerrada con código {$cajaCerrada->codigo_arqueo}.",
            'caja' => $cajaCerrada,
        ], 200);
    }

    public function forzarCierre(Caja $caja, ForzarCierreCajaRequest $request, ArqueoService $arqueoService): JsonResponse
    {
        $cajaCerrada = $arqueoService->cerrarCaja($caja, (int) Auth::id(), $request->validated(), true);

        return response()->json([
            'success' => true,
            'message' => "Cierre forzado registrado con código {$cajaCerrada->codigo_arqueo}.",
            'caja' => $cajaCerrada,
        ], 200);
    }

    public function reabrir(Caja $caja, ReabrirCajaRequest $request, ArqueoService $arqueoService): JsonResponse
    {
        /** @var Usuario $admin */
        $admin = Auth::user();
        $cajaReabierta = $arqueoService->reabrirCaja($caja, $admin, $request->validated()['motivo_reapertura']);

        return response()->json([
            'success' => true,
            'message' => "Caja {$cajaReabierta->codigo_arqueo} reabierta exitosamente.",
            'caja' => $cajaReabierta,
        ], 200);
    }

    public function descargarPdf(Caja $caja, ArqueoService $arqueoService): Response|JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        if (!$usuario->esAdmin() && (int) $caja->id_usuario_apertura !== (int) $usuario->id_usuario) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permiso para descargar el PDF de otro usuario.',
            ], 403);
        }

        $pdf = $arqueoService->construirPdf($caja);
        $codigo = $caja->codigo_arqueo ?: ('ARQ-BORRADOR-' . $caja->id_caja);

        return $pdf->download("{$codigo}.pdf");
    }

    public function auditoria(Request $request): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();

        $query = AuditoriaCaja::with(['usuario', 'caja', 'venta']);

        if (!$usuario->esAdmin()) {
            $query->where(function ($q) use ($usuario) {
                $q->where('id_usuario', $usuario->id_usuario)
                    ->orWhereHas('caja', fn ($qc) => $qc->where('id_usuario_apertura', $usuario->id_usuario));
            });
        }

        if ($request->filled('id_caja')) {
            $query->where('id_caja', $request->get('id_caja'));
        }

        if ($request->filled('accion')) {
            $query->where('accion', $request->get('accion'));
        }

        if ($request->filled('fecha_inicio') && $request->filled('fecha_fin')) {
            try {
                $inicio = Carbon::createFromFormat('Y-m-d', (string) $request->get('fecha_inicio'), 'America/La_Paz')
                    ->startOfDay()
                    ->setTimezone(config('app.timezone'));
                $fin = Carbon::createFromFormat('Y-m-d', (string) $request->get('fecha_fin'), 'America/La_Paz')
                    ->endOfDay()
                    ->setTimezone(config('app.timezone'));

                $query->whereBetween('created_at', [$inicio, $fin]);
            } catch (\Throwable $e) {
                // Si las fechas no tienen formato válido Y-m-d, ignorar el filtro de semana
            }
        }

        $auditorias = $query->orderByDesc('created_at')->paginate(20);

        return response()->json([
            'success' => true,
            'auditorias' => $auditorias,
        ], 200);
    }

    public function descargarAuditoriaSemanalPdf(
        Request $request,
        InformeAuditoriaSemanalService $informeService
    ): Response|JsonResponse {
        /** @var Usuario $admin */
        $admin = Auth::user();
        if (!$admin || !$admin->esAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Solo el rol Administrador puede generar o descargar el informe semanal.',
            ], 403);
        }

        $fecha = $request->get('fecha_inicio') ?: Carbon::now('America/La_Paz')->toDateString();
        $sucursal = $request->get('sucursal', ArqueoService::SUCURSAL_DEFAULT);
        $esPreview = $request->boolean('preview');

        $datos = $informeService->recopilarDatos((string) $fecha, $admin, (string) $sucursal);
        $contenido = $informeService->construirPdf($datos)->output();

        // Registrar después de construir el documento para que esta entrada no aparezca dentro del informe
        $informeService->registrarGeneracion($admin, $datos, $esPreview ? 'PDF (Vista previa)' : 'PDF');

        $disposicion = $esPreview ? 'inline' : 'attachment';

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposicion}; filename=\"{$datos['archivo_pdf']}\"",
        ]);
    }

    public function descargarAuditoriaSemanalExcel(
        Request $request,
        InformeAuditoriaSemanalService $informeService
    ): Response|JsonResponse {
        /** @var Usuario $admin */
        $admin = Auth::user();
        if (!$admin || !$admin->esAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Solo el rol Administrador puede generar o descargar el informe semanal.',
            ], 403);
        }

        $fecha = $request->get('fecha_inicio') ?: Carbon::now('America/La_Paz')->toDateString();
        $sucursal = $request->get('sucursal', ArqueoService::SUCURSAL_DEFAULT);

        $datos = $informeService->recopilarDatos((string) $fecha, $admin, (string) $sucursal);
        $contenido = $informeService->construirExcelXlsx($datos);

        $informeService->registrarGeneracion($admin, $datos, 'Excel (.xlsx)');

        return response($contenido, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"{$datos['archivo_excel']}\"",
        ]);
    }

    public function verificarPago(Pago $pago, Request $request, ArqueoService $arqueoService): JsonResponse
    {
        /** @var Usuario $usuario */
        $usuario = Auth::user();
        $pago->load('caja');

        if (!$usuario->esAdmin() && $pago->caja && (int) $pago->caja->id_usuario_apertura !== (int) $usuario->id_usuario) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permiso para verificar pagos de la caja de otro usuario.',
            ], 403);
        }

        $pagoActualizado = $arqueoService->verificarPago(
            $pago,
            (int) $usuario->id_usuario,
            $request->input('referencia')
        );

        return response()->json([
            'success' => true,
            'message' => 'Pago verificado correctamente.',
            'pago' => $pagoActualizado,
        ], 200);
    }

    private function resumenVacio(): array
    {
        $ceros = array_fill_keys(ArqueoService::METODOS, 0.0);

        return [
            'totales_por_metodo' => $ceros,
            'cobros_por_metodo' => $ceros,
            'devoluciones_por_metodo' => $ceros,
            'desglose_efectivo' => [
                'fondo_inicial' => 0.0,
                'ventas_efectivo' => 0.0,
                'abonos_efectivo' => 0.0,
                'ingresos_efectivo' => 0.0,
                'devoluciones_efectivo' => 0.0,
                'egresos_efectivo' => 0.0,
                'efectivo_esperado' => 0.0,
            ],
            'efectivo_esperado' => 0.0,
            'pagos_mixtos' => ['cantidad' => 0, 'total' => 0.0],
            'indicadores' => [
                'total_vendido' => 0.0,
                'total_cobrado_hoy' => 0.0,
                'numero_ventas' => 0,
                'ventas_anuladas' => 0,
                'ticket_promedio' => 0.0,
                'descuentos_aplicados' => 0.0,
                'ventas_por_vendedor' => [],
                'prendas_mas_vendidas' => [],
                'categorias_mas_vendidas' => [],
            ],
            'alertas' => [
                'pagos_pendientes_verificar' => 0,
                'ids_sin_verificar' => [],
            ],
            'conciliacion_digital' => [],
            'movimientos_count' => 0,
            'devoluciones_count' => 0,
        ];
    }
}
