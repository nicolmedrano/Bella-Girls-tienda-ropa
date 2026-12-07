<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Compra;
use App\Models\ProductoVariante;
use App\Models\Venta;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificacionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $usuario = $request->user();
        $esAdmin = $usuario && $usuario->esAdmin();
        $ahora = Carbon::now();

        $notificaciones = [];

        // 1. Alertas de stock agotado o bajo en variantes activas de prendas activas
        $variantesCriticas = ProductoVariante::with(['producto.categoria'])
            ->where('estado', true)
            ->whereHas('producto', fn ($q) => $q->where('estado', true))
            ->orderBy('stock_actual', 'asc')
            ->get()
            ->filter(function (ProductoVariante $v) {
                $umbral = max(5, (int) ($v->producto->stock_minimo ?? 5));
                return $v->stock_actual <= $umbral;
            })
            ->take(20);

        $conteoAgotados = 0;
        $conteoStockBajo = 0;

        foreach ($variantesCriticas as $v) {
            $esAgotado = $v->stock_actual <= 0;
            if ($esAgotado) {
                $conteoAgotados++;
            } else {
                $conteoStockBajo++;
            }

            $nombreProducto = $v->producto?->nombre ?? 'Prenda';
            $notificaciones[] = [
                'id' => ($esAgotado ? 'agotado-' : 'stock-') . $v->id_variante,
                'categoria' => 'stock',
                'tipo' => $esAgotado ? 'stock_agotado' : 'stock_bajo',
                'nivel' => $esAgotado ? 'danger' : 'warning',
                'titulo' => $esAgotado ? 'Stock agotado' : 'Stock bajo en inventario',
                'mensaje' => "{$nombreProducto} ({$v->talla} · {$v->color}) tiene {$v->stock_actual} u. disponibles.",
                'ruta' => "/productos/{$v->id_producto}",
                'accion_texto' => 'Ver prenda',
                'fecha' => ($v->updated_at ?? $ahora)->toIso8601String(),
                'prioridad' => $esAgotado ? 1 : 2,
            ];
        }

        // 2. Ventas recientes (últimas 10)
        $ventasRecientes = Venta::with(['cliente', 'usuario'])
            ->orderByDesc('fecha_venta')
            ->take(10)
            ->get();

        $ventasHoy = Venta::where('estado', 'completada')
            ->whereDate('fecha_venta', $ahora->toDateString())
            ->count();

        foreach ($ventasRecientes as $venta) {
            $anulada = $venta->estado === 'anulada';
            $clienta = $venta->cliente
                ? trim("{$venta->cliente->nombre} {$venta->cliente->apellido}")
                : 'Público General';
            $monto = number_format((float) $venta->total, 2, '.', ',');

            $notificaciones[] = [
                'id' => "venta-{$venta->id_venta}-{$venta->estado}",
                'categoria' => 'ventas',
                'tipo' => $anulada ? 'venta_anulada' : 'venta_completada',
                'nivel' => $anulada ? 'danger' : 'success',
                'titulo' => $anulada
                    ? "Venta #{$venta->numero_factura} anulada"
                    : "Venta #{$venta->numero_factura} registrada",
                'mensaje' => "{$clienta} · Bs {$monto}",
                'ruta' => '/ventas',
                'accion_texto' => 'Ver historial',
                'fecha' => ($venta->fecha_venta ?? $venta->created_at ?? $ahora)->toIso8601String(),
                'prioridad' => 3,
            ];
        }

        // 3. Cumpleaños de clientas (hoy y próximos 7 días)
        $clientasConCumple = Cliente::where('estado', true)
            ->whereNotNull('fecha_nacimiento')
            ->get(['id_cliente', 'nombre', 'apellido', 'telefono', 'fecha_nacimiento']);

        $conteoCumples = 0;
        foreach ($clientasConCumple as $cli) {
            $cumpleEsteAnio = Carbon::parse($cli->fecha_nacimiento)->year($ahora->year)->startOfDay();
            if ($cumpleEsteAnio->lt($ahora->copy()->startOfDay())) {
                $cumpleEsteAnio->addYear();
            }

            $diasRestantes = $ahora->copy()->startOfDay()->diffInDays($cumpleEsteAnio, false);
            if ($diasRestantes >= 0 && $diasRestantes <= 7) {
                $conteoCumples++;
                $nombreCli = trim("{$cli->nombre} {$cli->apellido}");
                $cuando = $diasRestantes === 0
                    ? '¡Es hoy!'
                    : ($diasRestantes === 1 ? 'Mañana' : "En {$diasRestantes} días ({$cumpleEsteAnio->format('d/m')})");

                $notificaciones[] = [
                    'id' => "cumple-{$cli->id_cliente}-{$cumpleEsteAnio->format('Ymd')}",
                    'categoria' => 'clientes',
                    'tipo' => 'cumpleanos',
                    'nivel' => 'primary',
                    'titulo' => "Cumpleaños de {$nombreCli}",
                    'mensaje' => "{$cuando} · Ideal para enviar saludo o descuento especial.",
                    'ruta' => "/clientes/{$cli->id_cliente}",
                    'accion_texto' => 'Ver clienta',
                    'fecha' => $ahora->copy()->startOfDay()->toIso8601String(),
                    'prioridad' => $diasRestantes === 0 ? 1 : 4,
                ];
            }
        }

        // 4. Compras recientes (solo Administrador)
        $conteoCompras = 0;
        if ($esAdmin) {
            $comprasRecientes = Compra::with('proveedor')
                ->orderByDesc('fecha_compra')
                ->take(6)
                ->get();

            $conteoCompras = $comprasRecientes->count();
            foreach ($comprasRecientes as $compra) {
                $anulada = $compra->estado === 'anulada';
                $prov = $compra->proveedor?->nombre_empresa ?? 'Proveedor';
                $monto = number_format((float) $compra->total, 2, '.', ',');

                $notificaciones[] = [
                    'id' => "compra-{$compra->id_compra}-{$compra->estado}",
                    'categoria' => 'compras',
                    'tipo' => 'compra',
                    'nivel' => $anulada ? 'danger' : 'info',
                    'titulo' => $anulada
                        ? "Compra #{$compra->numero_comprobante} anulada"
                        : "Ingreso de compra #{$compra->numero_comprobante}",
                    'mensaje' => "{$prov} · Bs {$monto}",
                    'ruta' => '/compras',
                    'accion_texto' => 'Ver compras',
                    'fecha' => ($compra->fecha_compra ?? $compra->created_at ?? $ahora)->toIso8601String(),
                    'prioridad' => 4,
                ];
            }
        }

        // Ordenar por prioridad y luego por fecha más reciente
        usort($notificaciones, function (array $a, array $b) {
            if ($a['prioridad'] !== $b['prioridad']) {
                return $a['prioridad'] <=> $b['prioridad'];
            }
            return strcmp($b['fecha'], $a['fecha']);
        });

        return response()->json([
            'success' => true,
            'notificaciones' => $notificaciones,
            'resumen' => [
                'total' => count($notificaciones),
                'agotados' => $conteoAgotados,
                'stockBajo' => $conteoStockBajo,
                'ventasHoy' => $ventasHoy,
                'cumpleanos' => $conteoCumples,
                'compras' => $conteoCompras,
            ],
        ], 200);
    }
}
