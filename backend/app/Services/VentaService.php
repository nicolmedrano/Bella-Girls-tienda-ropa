<?php

namespace App\Services;

use App\Contracts\NumeradorFactura;
use App\Models\Caja;
use App\Models\DetalleVenta;
use App\Models\Pago;
use App\Models\ProductoVariante;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VentaService
{
    public function __construct(
        protected InventarioService $inventarioService,
        protected NumeradorFactura $numeradorFactura,
        protected ArqueoService $arqueoService
    ) {}

    /**
     * Registra una venta completa de forma atómica asociada a la caja abierta del día.
     * Soporta pagos simples, pagos mixtos (hasta 2 métodos) y apartados con abono parcial.
     *
     * @param array $datos Datos validados de la venta
     * @param int $idUsuario ID del usuario autenticado
     * @return Venta
     */
    public function registrar(array $datos, int $idUsuario): Venta
    {
        return DB::transaction(function () use ($datos, $idUsuario) {
            $usuario = Usuario::findOrFail($idUsuario);
            $caja = $this->arqueoService->validarCajaAbiertaParaOperar();

            $itemsConsolidados = $this->consolidarItems($datos['items']);
            $itemsValidados = $this->validarYCalcularItems($itemsConsolidados);

            $subtotalGeneral = round(
                (float) array_sum(array_column($itemsValidados, 'subtotal')),
                2,
                PHP_ROUND_HALF_UP
            );

            $descuentoCalculado = $this->calcularYValidarDescuento($datos, $subtotalGeneral, $usuario);
            $descuentoBs = $descuentoCalculado['monto_bs'];
            $totalFinal = round(max(0, $subtotalGeneral - $descuentoBs), 2, PHP_ROUND_HALF_UP);

            $tipoVenta = $datos['tipo_venta'] ?? 'contado';

            if ($tipoVenta === 'apartado' && empty($datos['id_cliente'])) {
                throw ValidationException::withMessages([
                    'id_cliente' => 'Para registrar un apartado debes seleccionar una clienta.',
                ]);
            }

            $pagosNormalizados = $this->normalizarPagos($datos, $totalFinal, $tipoVenta);
            $montoPagadoHoy = round((float) array_sum(array_column($pagosNormalizados, 'monto')), 2, PHP_ROUND_HALF_UP);
            $cobroCalculado = $this->calcularYValidarCobro($datos, $pagosNormalizados, $montoPagadoHoy);

            $idReservado = $this->reservarIdVenta();
            $numeroFactura = $this->numeradorFactura->numeroPara($idReservado);

            $venta = $this->crearVenta(
                $idReservado,
                $numeroFactura,
                $datos,
                $idUsuario,
                $caja,
                $subtotalGeneral,
                $descuentoCalculado['tipo'],
                $descuentoCalculado['valor'],
                $descuentoBs,
                $descuentoCalculado['motivo'],
                $totalFinal,
                $cobroCalculado['monto_recibido'],
                $cobroCalculado['cambio_devuelto'],
                $montoPagadoHoy,
                $tipoVenta
            );

            $this->procesarDetallesEInventario($venta, $itemsValidados, $idUsuario);

            $tipoPago = $tipoVenta === 'apartado' ? 'abono_apartado' : 'venta';
            foreach ($pagosNormalizados as $pagoItem) {
                $this->registrarPago($venta, $caja, $pagoItem, $tipoPago);
            }

            return $venta;
        });
    }

    /**
     * Registra un abono posterior a un apartado existente, asignado a la caja abierta actual.
     *
     * @throws ValidationException
     */
    public function registrarAbonoApartado(Venta $venta, array $datos, int $idUsuario): Pago
    {
        return DB::transaction(function () use ($venta, $datos, $idUsuario) {
            $caja = $this->arqueoService->validarCajaAbiertaParaOperar();

            /** @var Venta $ventaBloqueada */
            $ventaBloqueada = Venta::where('id_venta', $venta->id_venta)->lockForUpdate()->firstOrFail();

            if ($ventaBloqueada->estado === 'anulada') {
                throw ValidationException::withMessages([
                    'venta' => 'No se puede abonar a una venta anulada.',
                ]);
            }

            if ($ventaBloqueada->tipo_venta !== 'apartado') {
                throw ValidationException::withMessages([
                    'venta' => 'Esta venta no corresponde a un apartado.',
                ]);
            }

            $saldoPendiente = round((float) $ventaBloqueada->total - (float) $ventaBloqueada->monto_pagado, 2);
            if ($saldoPendiente <= 0 || $ventaBloqueada->estado_apartado === 'completado') {
                throw ValidationException::withMessages([
                    'monto' => 'Este apartado ya se encuentra pagado en su totalidad.',
                ]);
            }

            $monto = round((float) $datos['monto'], 2);
            if ($monto > $saldoPendiente) {
                throw ValidationException::withMessages([
                    'monto' => "El abono (Bs {$monto}) supera el saldo pendiente del apartado (Bs {$saldoPendiente}).",
                ]);
            }

            $pago = $this->registrarPago(
                $ventaBloqueada,
                $caja,
                [
                    'metodo' => $datos['metodo_pago'],
                    'monto' => $monto,
                    'referencia' => $datos['referencia_pago'] ?? null,
                ],
                'abono_apartado'
            );

            $nuevoPagado = round((float) $ventaBloqueada->monto_pagado + $monto, 2);
            $completado = $nuevoPagado >= round((float) $ventaBloqueada->total, 2);

            $ventaBloqueada->update([
                'monto_pagado' => $nuevoPagado,
                'estado_apartado' => $completado ? 'completado' : 'pendiente',
            ]);

            $this->arqueoService->registrarAuditoria(
                $idUsuario,
                'abono_apartado',
                "Abono a apartado #{$ventaBloqueada->numero_factura} por Bs " . number_format($monto, 2, ',', '.') . " ({$datos['metodo_pago']})",
                $caja->id_caja,
                $ventaBloqueada->id_venta,
                null,
                [
                    'id_pago' => $pago->id_pago,
                    'monto' => $monto,
                    'nuevo_pagado' => $nuevoPagado,
                    'estado_apartado' => $completado ? 'completado' : 'pendiente',
                ]
            );

            return $pago;
        });
    }

    /**
     * Anula una venta existente con motivo obligatorio y revierte el stock al inventario.
     * Bloquea la anulación si la caja a la que pertenece ya fue cerrada.
     *
     * @throws ValidationException
     */
    public function anular(Venta $venta, int $idUsuario, string $motivo = 'Anulación solicitada'): void
    {
        if ($venta->estado === 'anulada') {
            throw ValidationException::withMessages([
                'venta' => 'Esta venta ya se encuentra anulada.',
            ]);
        }

        DB::transaction(function () use ($venta, $idUsuario, $motivo) {
            /** @var Venta $ventaBloqueada */
            $ventaBloqueada = Venta::with(['detalles', 'caja'])
                ->where('id_venta', $venta->id_venta)
                ->lockForUpdate()
                ->firstOrFail();

            if ($ventaBloqueada->estado === 'anulada') {
                throw ValidationException::withMessages([
                    'venta' => 'Esta venta ya se encuentra anulada.',
                ]);
            }

            $this->arqueoService->asegurarCajaEditable($ventaBloqueada->caja);

            foreach ($ventaBloqueada->detalles as $detalle) {
                $variante = ProductoVariante::with('producto')
                    ->where('id_variante', $detalle->id_variante)
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->inventarioService->registrarMovimiento(
                    $variante,
                    'anulacion',
                    $detalle->cantidad,
                    "Anulación de venta {$ventaBloqueada->numero_factura}: {$motivo}",
                    $idUsuario
                );
            }

            $motivoLimpio = trim($motivo) !== '' ? trim($motivo) : 'Anulación solicitada';

            $ventaBloqueada->update([
                'estado' => 'anulada',
                'motivo_anulacion' => $motivoLimpio,
                'id_usuario_anulacion' => $idUsuario,
                'fecha_anulacion' => now(),
            ]);

            Pago::where('id_venta', $ventaBloqueada->id_venta)->update(['estado' => 'reembolsado']);

            $this->arqueoService->registrarAuditoria(
                $idUsuario,
                'anulacion_venta',
                "Anulación de venta #{$ventaBloqueada->numero_factura}. Motivo: {$motivoLimpio}",
                $ventaBloqueada->id_caja,
                $ventaBloqueada->id_venta,
                ['estado' => 'completada', 'total' => (float) $ventaBloqueada->total],
                ['estado' => 'anulada', 'motivo_anulacion' => $motivoLimpio]
            );
        });
    }

    /**
     * Normaliza pagos simples y mixtos y valida los montos según contado o apartado.
     *
     * @return array<int, array{metodo: string, monto: float, referencia: ?string}>
     *
     * @throws ValidationException
     */
    private function normalizarPagos(array $datos, float $totalFinal, string $tipoVenta): array
    {
        $pagos = [];

        if (!empty($datos['pagos']) && is_array($datos['pagos'])) {
            foreach ($datos['pagos'] as $p) {
                $monto = round((float) ($p['monto'] ?? 0), 2);
                if ($monto <= 0) {
                    continue;
                }
                $pagos[] = [
                    'metodo' => $p['metodo'],
                    'monto' => $monto,
                    'referencia' => isset($p['referencia']) && trim((string) $p['referencia']) !== ''
                        ? trim((string) $p['referencia'])
                        : null,
                ];
            }
        } elseif (!empty($datos['metodo_pago'])) {
            $monto = $tipoVenta === 'apartado'
                ? round((float) ($datos['abono_inicial'] ?? 0), 2)
                : $totalFinal;

            if ($monto > 0) {
                $pagos[] = [
                    'metodo' => $datos['metodo_pago'],
                    'monto' => $monto,
                    'referencia' => isset($datos['referencia_pago']) && trim((string) $datos['referencia_pago']) !== ''
                        ? trim((string) $datos['referencia_pago'])
                        : null,
                ];
            }
        }

        $sumaPagos = round(array_sum(array_column($pagos, 'monto')), 2);

        if ($tipoVenta === 'contado') {
            if (empty($pagos)) {
                throw ValidationException::withMessages([
                    'pagos' => 'Debe registrar el pago de la venta.',
                ]);
            }

            if (abs($sumaPagos - $totalFinal) >= 0.01) {
                throw ValidationException::withMessages([
                    'pagos' => "La suma de los pagos (Bs {$sumaPagos}) debe coincidir con el total de la venta (Bs {$totalFinal}).",
                ]);
            }
        } elseif ($tipoVenta === 'apartado') {
            if ($sumaPagos > $totalFinal) {
                throw ValidationException::withMessages([
                    'pagos' => "El abono inicial (Bs {$sumaPagos}) no puede superar el total de la venta (Bs {$totalFinal}).",
                ]);
            }
        }

        return $pagos;
    }

    /**
     * Consolida los items del carrito sumando las cantidades de variantes repetidas.
     *
     * @param array $items
     * @return array<int, int> Mapa asociativo [id_variante => cantidad_total]
     */
    private function consolidarItems(array $items): array
    {
        $consolidados = [];

        foreach ($items as $item) {
            $idVariante = (int) $item['id_variante'];
            $cantidad = (int) $item['cantidad'];

            if (!isset($consolidados[$idVariante])) {
                $consolidados[$idVariante] = 0;
            }

            $consolidados[$idVariante] += $cantidad;
        }

        ksort($consolidados);

        return $consolidados;
    }

    /**
     * Valida existencias y estado de los items consolidados y calcula los subtotales usando el precio de la base de datos.
     *
     * @param array<int, int> $itemsConsolidados Mapa [id_variante => cantidad]
     * @return array
     *
     * @throws ValidationException
     */
    private function validarYCalcularItems(array $itemsConsolidados): array
    {
        $itemsValidados = [];

        foreach ($itemsConsolidados as $idVariante => $cantidad) {
            $variante = ProductoVariante::with('producto')
                ->where('id_variante', $idVariante)
                ->lockForUpdate()
                ->firstOrFail();

            $this->validarEstadoVarianteYProducto($variante);
            $this->validarStock($variante, $cantidad);

            // El precio unitario proviene exclusivamente de la base de datos (producto)
            $precioUnitario = round((float) $variante->producto->precio_venta, 2, PHP_ROUND_HALF_UP);
            $subtotalLinea = round($cantidad * $precioUnitario, 2, PHP_ROUND_HALF_UP);

            $itemsValidados[] = [
                'variante' => $variante,
                'cantidad' => $cantidad,
                'precio_unitario' => $precioUnitario,
                'subtotal' => $subtotalLinea,
            ];
        }

        return $itemsValidados;
    }

    private function validarEstadoVarianteYProducto(ProductoVariante $variante): void
    {
        if (!$variante->estado) {
            throw ValidationException::withMessages([
                'items' => "La variante {$variante->descripcion_completa} se encuentra inactiva.",
            ]);
        }

        if (!$variante->producto || !$variante->producto->estado) {
            $nombre = $variante->producto ? $variante->producto->nombre : 'desconocido';
            throw ValidationException::withMessages([
                'items' => "El producto {$nombre} se encuentra inactivo.",
            ]);
        }
    }

    private function validarStock(ProductoVariante $variante, int $cantidad): void
    {
        if ($variante->stock_actual < $cantidad) {
            throw ValidationException::withMessages([
                'items' => "Stock insuficiente para {$variante->producto->nombre} (Talla: {$variante->talla}, Color: {$variante->color}). Stock actual: {$variante->stock_actual}, solicitado: {$cantidad}.",
            ]);
        }
    }

    /**
     * Calcula y valida el descuento (en Bs o %) y el límite permitido por rol.
     *
     * @return array{tipo: string, valor: float, monto_bs: float, motivo: ?string}
     * @throws ValidationException
     */
    private function calcularYValidarDescuento(array $datos, float $subtotal, Usuario $usuario): array
    {
        $tipo = ($datos['descuento_tipo'] ?? 'bs') === 'porcentaje' ? 'porcentaje' : 'bs';
        $valor = round((float) ($datos['descuento_valor'] ?? $datos['descuento'] ?? 0), 2, PHP_ROUND_HALF_UP);

        if ($valor < 0) {
            throw ValidationException::withMessages([
                'descuento' => 'El descuento no puede ser negativo.',
            ]);
        }

        if ($tipo === 'porcentaje') {
            if ($valor > 100) {
                throw ValidationException::withMessages([
                    'descuento' => 'El porcentaje de descuento debe estar entre 0 y 100.',
                ]);
            }
            $montoBs = round($subtotal * ($valor / 100), 2, PHP_ROUND_HALF_UP);
            $porcentajeEfectivo = $valor;
        } else {
            if ($valor > $subtotal) {
                throw ValidationException::withMessages([
                    'descuento' => 'El descuento no puede superar el subtotal.',
                ]);
            }
            $montoBs = $valor;
            $porcentajeEfectivo = $subtotal > 0 ? ($montoBs / $subtotal) * 100 : 0.0;
        }

        $limiteVendedor = (float) config('ventas.descuento_max_vendedor_porcentaje', 20);
        if (!$usuario->esAdmin() && $montoBs > 0 && $porcentajeEfectivo > ($limiteVendedor + 0.0001)) {
            throw ValidationException::withMessages([
                'descuento' => "Solo un Administrador puede aplicar descuentos mayores al {$limiteVendedor}%.",
            ]);
        }

        $motivo = $montoBs > 0 && !empty($datos['motivo_descuento'])
            ? trim((string) $datos['motivo_descuento'])
            : null;

        return [
            'tipo' => $tipo,
            'valor' => $valor,
            'monto_bs' => $montoBs,
            'motivo' => $motivo,
        ];
    }

    /**
     * Calcula y valida el monto recibido y el cambio a devolver según los pagos registrados.
     *
     * @param array<int, array{metodo: string, monto: float, referencia: ?string}> $pagosNormalizados
     * @return array{monto_recibido: float, cambio_devuelto: float}
     * @throws ValidationException
     */
    private function calcularYValidarCobro(array $datos, array $pagosNormalizados, float $montoPagadoHoy): array
    {
        $montoEfectivo = round((float) array_sum(array_map(
            fn (array $p) => $p['metodo'] === 'efectivo' ? $p['monto'] : 0.0,
            $pagosNormalizados
        )), 2, PHP_ROUND_HALF_UP);

        $esPagoSimpleEfectivo = empty($datos['pagos']) && ($datos['metodo_pago'] ?? '') === 'efectivo';
        $tieneRecibido = isset($datos['monto_recibido']) && $datos['monto_recibido'] !== null && $datos['monto_recibido'] !== '';

        if ($montoEfectivo > 0 && $esPagoSimpleEfectivo && !$tieneRecibido) {
            throw ValidationException::withMessages([
                'monto_recibido' => 'Debe ingresar el monto recibido en efectivo.',
            ]);
        }

        if ($montoEfectivo > 0 && $tieneRecibido) {
            $recibido = round((float) $datos['monto_recibido'], 2, PHP_ROUND_HALF_UP);
            if ($recibido < $montoEfectivo) {
                throw ValidationException::withMessages([
                    'monto_recibido' => 'El monto recibido en efectivo es menor al total a cobrar.',
                ]);
            }

            return [
                'monto_recibido' => $recibido,
                'cambio_devuelto' => round(max(0, $recibido - $montoEfectivo), 2, PHP_ROUND_HALF_UP),
            ];
        }

        return [
            'monto_recibido' => $montoPagadoHoy,
            'cambio_devuelto' => 0.00,
        ];
    }

    private function reservarIdVenta(): int
    {
        $resultado = DB::selectOne("select nextval(pg_get_serial_sequence('ventas','id_venta')) as id");

        return (int) $resultado->id;
    }

    private function crearVenta(
        int $idVenta,
        string $numeroFactura,
        array $datos,
        int $idUsuario,
        Caja $caja,
        float $subtotal,
        string $descuentoTipo,
        float $descuentoValor,
        float $descuento,
        ?string $motivoDescuento,
        float $total,
        float $montoRecibido,
        float $cambioDevuelto,
        float $montoPagado,
        string $tipoVenta
    ): Venta {
        $estadoApartado = null;
        if ($tipoVenta === 'apartado') {
            $estadoApartado = $montoPagado >= $total ? 'completado' : 'pendiente';
        }

        return Venta::forceCreate([
            'id_venta' => $idVenta,
            'numero_factura' => $numeroFactura,
            'id_cliente' => $datos['id_cliente'] ?? null,
            'id_usuario' => $idUsuario,
            'id_caja' => $caja->id_caja,
            'fecha_venta' => now(),
            'subtotal' => $subtotal,
            'descuento_tipo' => $descuentoTipo,
            'descuento_valor' => $descuentoValor,
            'descuento' => $descuento,
            'motivo_descuento' => $motivoDescuento,
            'total' => $total,
            'monto_recibido' => $montoRecibido,
            'cambio_devuelto' => $cambioDevuelto,
            'monto_pagado' => $montoPagado,
            'estado' => 'completada',
            'tipo_venta' => $tipoVenta,
            'estado_apartado' => $estadoApartado,
        ]);
    }

    private function procesarDetallesEInventario(Venta $venta, array $itemsValidados, int $idUsuario): void
    {
        foreach ($itemsValidados as $item) {
            $variante = $item['variante'];

            DetalleVenta::create([
                'id_venta' => $venta->id_venta,
                'id_variante' => $variante->id_variante,
                'cantidad' => $item['cantidad'],
                'precio_unitario' => $item['precio_unitario'],
                'subtotal' => $item['subtotal'],
                'created_at' => now(),
            ]);

            $this->inventarioService->registrarMovimiento(
                $variante,
                'salida_venta',
                -$item['cantidad'],
                "Venta {$venta->numero_factura}",
                $idUsuario
            );
        }
    }

    private function registrarPago(Venta $venta, Caja $caja, array $pagoItem, string $tipoPago): Pago
    {
        $metodo = $pagoItem['metodo'];
        $refRaw = $pagoItem['referencia'] ?? null;
        $referencia = is_scalar($refRaw) ? trim((string) $refRaw) : '';
        $referencia = $referencia !== '' ? mb_substr($referencia, 0, 100) : null;
        $verificado = !in_array($metodo, ['qr', 'transferencia'], true) || $referencia !== null;

        return Pago::create([
            'id_venta' => $venta->id_venta,
            'id_caja' => $caja->id_caja,
            'monto' => $pagoItem['monto'],
            'metodo' => $metodo,
            'referencia' => $referencia,
            'verificado' => $verificado,
            'estado' => 'completado',
            'tipo_pago' => $tipoPago,
            'fecha_pago' => now(),
        ]);
    }
}
