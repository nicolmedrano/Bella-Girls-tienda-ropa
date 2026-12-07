<?php

namespace App\Services;

use App\Contracts\NumeradorFactura;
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
        protected NumeradorFactura $numeradorFactura
    ) {}

    /**
     * Registra una venta completa de forma atómica.
     *
     * @param array $datos Datos validados de la venta
     * @param int $idUsuario ID del usuario autenticado
     * @return Venta
     */
    public function registrar(array $datos, int $idUsuario): Venta
    {
        return DB::transaction(function () use ($datos, $idUsuario) {
            $usuario = Usuario::findOrFail($idUsuario);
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

            $cobroCalculado = $this->calcularYValidarCobro($datos, $totalFinal);

            $idReservado = $this->reservarIdVenta();
            $numeroFactura = $this->numeradorFactura->numeroPara($idReservado);

            $venta = $this->crearVenta(
                $idReservado,
                $numeroFactura,
                $datos,
                $idUsuario,
                $subtotalGeneral,
                $descuentoCalculado['tipo'],
                $descuentoCalculado['valor'],
                $descuentoBs,
                $descuentoCalculado['motivo'],
                $totalFinal,
                $cobroCalculado['monto_recibido'],
                $cobroCalculado['cambio_devuelto']
            );

            $this->procesarDetallesEInventario($venta, $itemsValidados, $idUsuario);

            $this->registrarPago($venta, $totalFinal, $datos);

            return $venta;
        });
    }

    /**
     * Anula una venta existente y revierte el stock al inventario.
     *
     * @param Venta $venta
     * @param int $idUsuario ID del usuario que anula la venta
     * @return void
     *
     * @throws ValidationException Si la venta ya está anulada
     */
    public function anular(Venta $venta, int $idUsuario): void
    {
        if ($venta->estado === 'anulada') {
            throw ValidationException::withMessages([
                'venta' => 'Esta venta ya se encuentra anulada.',
            ]);
        }

        DB::transaction(function () use ($venta, $idUsuario) {
            $venta->load('detalles');

            foreach ($venta->detalles as $detalle) {
                $variante = ProductoVariante::with('producto')
                    ->where('id_variante', $detalle->id_variante)
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->inventarioService->registrarMovimiento(
                    $variante,
                    'anulacion',
                    $detalle->cantidad,
                    "Anulación de venta {$venta->numero_factura}",
                    $idUsuario
                );
            }

            $venta->update(['estado' => 'anulada']);

            Pago::where('id_venta', $venta->id_venta)->update(['estado' => 'reembolsado']);
        });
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

    /**
     * Valida que la variante y su producto padre se encuentren activos.
     *
     * @param ProductoVariante $variante
     * @return void
     *
     * @throws ValidationException
     */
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

    /**
     * Valida que la variante cuente con stock suficiente para la cantidad solicitada.
     *
     * @param ProductoVariante $variante
     * @param int $cantidad
     * @return void
     *
     * @throws ValidationException
     */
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
     * Calcula y valida el monto recibido y el cambio a devolver según método de pago.
     *
     * @return array{monto_recibido: float, cambio_devuelto: float}
     * @throws ValidationException
     */
    private function calcularYValidarCobro(array $datos, float $total): array
    {
        if (($datos['metodo_pago'] ?? '') === 'efectivo') {
            if (!isset($datos['monto_recibido']) || $datos['monto_recibido'] === null || $datos['monto_recibido'] === '') {
                throw ValidationException::withMessages([
                    'monto_recibido' => 'Debe ingresar el monto recibido en efectivo.',
                ]);
            }

            $recibido = round((float) $datos['monto_recibido'], 2, PHP_ROUND_HALF_UP);
            if ($recibido < $total) {
                throw ValidationException::withMessages([
                    'monto_recibido' => 'El monto recibido en efectivo es menor al total a cobrar.',
                ]);
            }

            return [
                'monto_recibido' => $recibido,
                'cambio_devuelto' => round(max(0, $recibido - $total), 2, PHP_ROUND_HALF_UP),
            ];
        }

        return [
            'monto_recibido' => $total,
            'cambio_devuelto' => 0.00,
        ];
    }

    /**
     * Reserva el siguiente ID de la secuencia PostgreSQL para la tabla ventas.
     *
     * @return int
     */
    private function reservarIdVenta(): int
    {
        $resultado = DB::selectOne("select nextval(pg_get_serial_sequence('ventas','id_venta')) as id");

        return (int) $resultado->id;
    }

    /**
     * Crea el registro principal de la venta asignando explícitamente el id_venta reservado.
     */
    private function crearVenta(
        int $idVenta,
        string $numeroFactura,
        array $datos,
        int $idUsuario,
        float $subtotal,
        string $descuentoTipo,
        float $descuentoValor,
        float $descuento,
        ?string $motivoDescuento,
        float $total,
        float $montoRecibido,
        float $cambioDevuelto
    ): Venta {
        return Venta::forceCreate([
            'id_venta' => $idVenta,
            'numero_factura' => $numeroFactura,
            'id_cliente' => $datos['id_cliente'] ?? null,
            'id_usuario' => $idUsuario,
            'fecha_venta' => now(),
            'subtotal' => $subtotal,
            'descuento_tipo' => $descuentoTipo,
            'descuento_valor' => $descuentoValor,
            'descuento' => $descuento,
            'motivo_descuento' => $motivoDescuento,
            'total' => $total,
            'monto_recibido' => $montoRecibido,
            'cambio_devuelto' => $cambioDevuelto,
            'estado' => 'completada',
        ]);
    }

    /**
     * Registra los detalles de la venta y descuenta el stock mediante InventarioService.
     */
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

    /**
     * Registra el pago asociado a la venta.
     */
    private function registrarPago(Venta $venta, float $monto, array $datos): Pago
    {
        $ref = isset($datos['referencia_pago']) && is_scalar($datos['referencia_pago'])
            ? trim((string) $datos['referencia_pago'])
            : '';

        return Pago::create([
            'id_venta' => $venta->id_venta,
            'monto' => $monto,
            'metodo' => $datos['metodo_pago'],
            'referencia' => $ref !== '' ? mb_substr($ref, 0, 100) : null,
            'estado' => 'completado',
            'fecha_pago' => now(),
        ]);
    }
}
