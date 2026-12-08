<?php

namespace App\Services;

use App\Contracts\NumeradorFactura;
use App\Models\DetalleDevolucion;
use App\Models\DetalleVenta;
use App\Models\Devolucion;
use App\Models\Pago;
use App\Models\ProductoVariante;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DevolucionService
{
    public function __construct(
        protected ArqueoService $arqueoService,
        protected InventarioService $inventarioService,
        protected NumeradorFactura $numeradorFactura
    ) {}

    /**
     * Registra una devolución de prendas o un cambio de prendas con diferencia de precio.
     *
     * @throws ValidationException
     */
    public function registrar(array $datos, int $idUsuario): Devolucion
    {
        return DB::transaction(function () use ($datos, $idUsuario) {
            $caja = $this->arqueoService->validarCajaAbiertaParaOperar();

            /** @var Venta $ventaOriginal */
            $ventaOriginal = Venta::with(['detalles.variante.producto', 'devoluciones.detalles'])
                ->where('id_venta', $datos['id_venta_original'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($ventaOriginal->estado === 'anulada') {
                throw ValidationException::withMessages([
                    'id_venta_original' => 'No se puede devolver ni cambiar una venta que ya fue anulada.',
                ]);
            }

            // Calcular cantidades ya devueltas anteriormente por variante
            $yaDevueltas = [];
            foreach ($ventaOriginal->devoluciones as $prevDev) {
                foreach ($prevDev->detalles as $prevDet) {
                    $yaDevueltas[$prevDet->id_variante] = ($yaDevueltas[$prevDet->id_variante] ?? 0) + (int) $prevDet->cantidad;
                }
            }

            $detallesOriginales = $ventaOriginal->detalles->keyBy('id_variante');
            $itemsDevueltosValidados = [];
            $totalDevueltoPrendas = 0.0;

            foreach ($datos['items_devueltos'] as $item) {
                $idVariante = (int) $item['id_variante'];
                $cantidad = (int) $item['cantidad'];

                /** @var DetalleVenta|null $detalleOrig */
                $detalleOrig = $detallesOriginales->get($idVariante);
                if (!$detalleOrig) {
                    throw ValidationException::withMessages([
                        'items_devueltos' => 'Una de las prendas seleccionadas no pertenece a la venta original.',
                    ]);
                }

                $disponibleParaDevolver = (int) $detalleOrig->cantidad - ($yaDevueltas[$idVariante] ?? 0);
                if ($cantidad > $disponibleParaDevolver) {
                    throw ValidationException::withMessages([
                        'items_devueltos' => "La cantidad a devolver ({$cantidad}) supera la cantidad disponible ({$disponibleParaDevolver}) de la venta.",
                    ]);
                }

                $precioUnitario = (float) $detalleOrig->precio_unitario;
                $subtotal = round($precioUnitario * $cantidad, 2);
                $totalDevueltoPrendas = round($totalDevueltoPrendas + $subtotal, 2);

                $itemsDevueltosValidados[] = [
                    'id_variante' => $idVariante,
                    'cantidad' => $cantidad,
                    'precio_unitario' => $precioUnitario,
                    'subtotal' => $subtotal,
                ];
            }

            // Reingresar stock de las prendas devueltas
            foreach ($itemsDevueltosValidados as $itemDev) {
                $variante = ProductoVariante::with('producto')
                    ->where('id_variante', $itemDev['id_variante'])
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->inventarioService->registrarMovimiento(
                    $variante,
                    $datos['tipo'] === 'cambio' ? 'cambio_entrada' : 'devolucion',
                    $itemDev['cantidad'],
                    ucfirst($datos['tipo']) . " sobre venta {$ventaOriginal->numero_factura}: {$datos['motivo']}",
                    $idUsuario
                );
            }

            $tipo = $datos['tipo']; // 'devolucion' o 'cambio'
            $metodoReembolso = $datos['metodo_reembolso'] ?? 'efectivo';
            $montoDevuelto = $totalDevueltoPrendas;
            $diferenciaCobrada = 0.0;
            $metodoDiferencia = null;
            $referenciaDiferencia = null;
            $ventaCambio = null;

            // Si es cambio de prendas, procesar nuevas prendas y calcular diferencia de precio
            if ($tipo === 'cambio') {
                $itemsNuevos = $datos['items_nuevos'] ?? [];
                if (empty($itemsNuevos)) {
                    throw ValidationException::withMessages([
                        'items_nuevos' => 'Para un cambio debes seleccionar al menos una prenda nueva.',
                    ]);
                }

                $totalNuevas = 0.0;
                $nuevosValidados = [];

                foreach ($itemsNuevos as $itemNuevo) {
                    $idVarianteNueva = (int) $itemNuevo['id_variante'];
                    $cantNueva = (int) $itemNuevo['cantidad'];

                    $varianteNueva = ProductoVariante::with('producto')
                        ->where('id_variante', $idVarianteNueva)
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (!$varianteNueva->estado || !$varianteNueva->producto?->estado) {
                        throw ValidationException::withMessages([
                            'items_nuevos' => "La prenda {$varianteNueva->descripcion_completa} está inactiva.",
                        ]);
                    }

                    if ($varianteNueva->stock_actual < $cantNueva) {
                        throw ValidationException::withMessages([
                            'items_nuevos' => "Stock insuficiente para {$varianteNueva->descripcion_completa}. Disponible: {$varianteNueva->stock_actual}.",
                        ]);
                    }

                    $precioUnit = (float) $varianteNueva->producto->precio_venta;
                    $sub = round($precioUnit * $cantNueva, 2);
                    $totalNuevas = round($totalNuevas + $sub, 2);

                    $nuevosValidados[] = [
                        'variante' => $varianteNueva,
                        'cantidad' => $cantNueva,
                        'precio_unitario' => $precioUnit,
                        'subtotal' => $sub,
                    ];
                }

                $idReservado = $this->reservarIdVenta();
                $numeroFactura = $this->numeradorFactura->numeroPara($idReservado);

                $diferencia = round($totalNuevas - $totalDevueltoPrendas, 2);

                if ($diferencia > 0) {
                    // El cliente paga la diferencia
                    $diferenciaCobrada = $diferencia;
                    $montoDevuelto = 0.0;
                    $metodoDiferencia = $datos['metodo_diferencia'] ?? 'efectivo';
                    $referenciaDiferencia = isset($datos['referencia_diferencia']) && trim((string) $datos['referencia_diferencia']) !== ''
                        ? trim((string) $datos['referencia_diferencia'])
                        : null;
                } elseif ($diferencia < 0) {
                    // Se devuelve la diferencia al cliente
                    $diferenciaCobrada = 0.0;
                    $montoDevuelto = abs($diferencia);
                } else {
                    $diferenciaCobrada = 0.0;
                    $montoDevuelto = 0.0;
                }

                $ventaCambio = Venta::forceCreate([
                    'id_venta' => $idReservado,
                    'numero_factura' => $numeroFactura,
                    'id_cliente' => $ventaOriginal->id_cliente,
                    'id_usuario' => $idUsuario,
                    'id_caja' => $caja->id_caja,
                    'fecha_venta' => now(),
                    'subtotal' => $totalNuevas,
                    'descuento' => 0.00,
                    'total' => $totalNuevas,
                    'monto_pagado' => $diferenciaCobrada > 0 ? $diferenciaCobrada : 0.00,
                    'estado' => 'completada',
                    'tipo_venta' => 'cambio',
                ]);

                foreach ($nuevosValidados as $itemN) {
                    DetalleVenta::create([
                        'id_venta' => $ventaCambio->id_venta,
                        'id_variante' => $itemN['variante']->id_variante,
                        'cantidad' => $itemN['cantidad'],
                        'precio_unitario' => $itemN['precio_unitario'],
                        'subtotal' => $itemN['subtotal'],
                        'created_at' => now(),
                    ]);

                    $this->inventarioService->registrarMovimiento(
                        $itemN['variante'],
                        'cambio_salida',
                        -$itemN['cantidad'],
                        "Cambio por venta {$ventaOriginal->numero_factura} -> {$ventaCambio->numero_factura}",
                        $idUsuario
                    );
                }

                if ($diferenciaCobrada > 0) {
                    $verificado = !in_array($metodoDiferencia, ['qr', 'transferencia'], true) || !empty($referenciaDiferencia);
                    Pago::create([
                        'id_venta' => $ventaCambio->id_venta,
                        'id_caja' => $caja->id_caja,
                        'monto' => $diferenciaCobrada,
                        'metodo' => $metodoDiferencia,
                        'referencia' => $referenciaDiferencia,
                        'verificado' => $verificado,
                        'estado' => 'completado',
                        'tipo_pago' => 'cambio_diferencia',
                        'fecha_pago' => now(),
                    ]);
                }
            }

            $devolucion = Devolucion::create([
                'id_caja' => $caja->id_caja,
                'id_venta_original' => $ventaOriginal->id_venta,
                'id_venta_cambio' => $ventaCambio?->id_venta,
                'id_usuario' => $idUsuario,
                'tipo' => $tipo,
                'metodo_reembolso' => $metodoReembolso,
                'monto_devuelto' => $montoDevuelto,
                'diferencia_cobrada' => $diferenciaCobrada,
                'metodo_diferencia' => $metodoDiferencia,
                'referencia_diferencia' => $referenciaDiferencia,
                'motivo' => trim($datos['motivo']),
                'fecha_devolucion' => now(),
            ]);

            foreach ($itemsDevueltosValidados as $itemDev) {
                DetalleDevolucion::create([
                    'id_devolucion' => $devolucion->id_devolucion,
                    'id_variante' => $itemDev['id_variante'],
                    'cantidad' => $itemDev['cantidad'],
                    'precio_unitario' => $itemDev['precio_unitario'],
                    'subtotal' => $itemDev['subtotal'],
                    'created_at' => now(),
                ]);
            }

            $this->arqueoService->registrarAuditoria(
                $idUsuario,
                $tipo,
                ucfirst($tipo) . " sobre venta #{$ventaOriginal->numero_factura}. Devuelto: Bs " . number_format($montoDevuelto, 2, ',', '.') . " ({$metodoReembolso}), Diferencia cobrada: Bs " . number_format($diferenciaCobrada, 2, ',', '.') . ". Motivo: " . trim($datos['motivo']),
                $caja->id_caja,
                $ventaOriginal->id_venta,
                null,
                [
                    'id_devolucion' => $devolucion->id_devolucion,
                    'tipo' => $tipo,
                    'monto_devuelto' => $montoDevuelto,
                    'diferencia_cobrada' => $diferenciaCobrada,
                ]
            );

            return $devolucion->fresh(['ventaOriginal', 'ventaCambio', 'usuario', 'detalles.variante.producto']);
        });
    }

    private function reservarIdVenta(): int
    {
        $resultado = DB::selectOne("select nextval(pg_get_serial_sequence('ventas','id_venta')) as id");

        return (int) $resultado->id;
    }
}
