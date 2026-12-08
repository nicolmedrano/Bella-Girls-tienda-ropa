<?php

namespace App\Services;

use App\Models\AuditoriaCaja;
use App\Models\Caja;
use App\Models\DetalleVenta;
use App\Models\Devolucion;
use App\Models\MovimientoCaja;
use App\Models\Pago;
use App\Models\Usuario;
use App\Models\Venta;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ArqueoService
{
    public const SUCURSAL_DEFAULT = 'Casa Matriz';

    public const METODOS = ['efectivo', 'qr', 'tarjeta', 'transferencia'];

    public const DENOMINACIONES = [
        '200' => 200.00,
        '100' => 100.00,
        '50' => 50.00,
        '20' => 20.00,
        '10' => 10.00,
        '5' => 5.00,
        '2' => 2.00,
        '1' => 1.00,
        '0.50' => 0.50,
        '0.20' => 0.20,
        '0.10' => 0.10,
    ];

    /**
     * Obtiene la caja actualmente abierta (o reabierta) para la sucursal.
     */
    public function obtenerCajaAbierta(string $sucursal = self::SUCURSAL_DEFAULT): ?Caja
    {
        return Caja::with(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura'])
            ->where('sucursal', $sucursal)
            ->whereIn('estado', ['abierta', 'reabierta'])
            ->orderByDesc('fecha_apertura')
            ->first();
    }

    /**
     * Valida que exista una caja abierta de la jornada actual para registrar operaciones.
     *
     * @throws ValidationException
     */
    public function validarCajaAbiertaParaOperar(string $sucursal = self::SUCURSAL_DEFAULT): Caja
    {
        $caja = $this->obtenerCajaAbierta($sucursal);

        if (!$caja) {
            throw ValidationException::withMessages([
                'caja' => 'No existe una caja abierta para la jornada de hoy. Debes abrir caja antes de registrar ventas o movimientos.',
            ]);
        }

        $hoy = now()->startOfDay();
        if ($caja->estado === 'abierta' && $caja->fecha_jornada->lt($hoy)) {
            $fechaAnterior = $caja->fecha_jornada->format('d/m/Y');
            throw ValidationException::withMessages([
                'caja_anterior' => "Quedó una caja abierta de un día anterior ({$fechaAnterior}) sin cerrar. El administrador debe forzar el cierre antes de operar hoy.",
            ]);
        }

        return $caja;
    }

    /**
     * Impide editar ventas o pagos pertenecientes a una caja ya cerrada.
     *
     * @throws ValidationException
     */
    public function asegurarCajaEditable(?Caja $caja): void
    {
        if ($caja && $caja->estaCerrada()) {
            $codigo = $caja->codigo_arqueo ?: ('#' . $caja->id_caja);
            throw ValidationException::withMessages([
                'caja' => "La jornada de caja {$codigo} está cerrada e inmutable. Un administrador debe reabrirla indicando el motivo para modificar sus operaciones.",
            ]);
        }
    }

    /**
     * Abre una nueva jornada diaria de caja dentro de una transacción.
     *
     * @throws ValidationException
     */
    public function abrirCaja(int $idUsuario, float $fondoInicial, string $sucursal = self::SUCURSAL_DEFAULT): Caja
    {
        return DB::transaction(function () use ($idUsuario, $fondoInicial, $sucursal) {
            $cajaExistente = Caja::where('sucursal', $sucursal)
                ->whereIn('estado', ['abierta', 'reabierta'])
                ->lockForUpdate()
                ->first();

            if ($cajaExistente) {
                $hoy = now()->startOfDay();
                if ($cajaExistente->fecha_jornada->lt($hoy)) {
                    $fechaAnt = $cajaExistente->fecha_jornada->format('d/m/Y');
                    throw ValidationException::withMessages([
                        'caja_anterior' => "No se puede abrir caja: quedó una caja abierta del {$fechaAnt} sin cerrar. Un administrador debe forzar el cierre primero.",
                    ]);
                }

                throw ValidationException::withMessages([
                    'caja' => "Ya existe una caja abierta en {$sucursal}. Solo puede haber una caja abierta por sucursal.",
                ]);
            }

            $caja = Caja::create([
                'sucursal' => $sucursal,
                'id_usuario_apertura' => $idUsuario,
                'fecha_jornada' => now()->toDateString(),
                'fecha_apertura' => now(),
                'fondo_inicial' => round($fondoInicial, 2),
                'estado' => 'abierta',
            ]);

            $this->registrarAuditoria(
                $idUsuario,
                'apertura',
                "Apertura de caja en {$sucursal} con fondo inicial de " . $this->formatearMoneda($fondoInicial),
                $caja->id_caja,
                null,
                null,
                [
                    'sucursal' => $sucursal,
                    'fondo_inicial' => (float) $caja->fondo_inicial,
                    'fecha_jornada' => $caja->fecha_jornada->toDateString(),
                ]
            );

            return $caja->fresh(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);
        });
    }

    /**
     * Calcula todos los totales en vivo e indicadores de una caja diaria.
     */
    public function calcularResumenCaja(Caja $caja): array
    {
        $pagosActivos = Pago::with(['venta.cliente', 'venta.usuario'])
            ->where('id_caja', $caja->id_caja)
            ->where('estado', 'completado')
            ->orderByDesc('fecha_pago')
            ->get();

        $movimientos = MovimientoCaja::with('usuario')
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_movimiento')
            ->get();

        $devoluciones = Devolucion::with(['ventaOriginal', 'ventaCambio', 'usuario', 'detalles.variante.producto'])
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_devolucion')
            ->get();

        $ventasJornada = Venta::with(['usuario', 'pagos'])
            ->where('id_caja', $caja->id_caja)
            ->get();

        $ventasCompletadas = $ventasJornada->where('estado', 'completada');
        $ventasAnuladas = $ventasJornada->where('estado', 'anulada');

        // Cobros brutos por método (ventas al contado + abonos de apartados + diferencia de cambios)
        $cobrosPorMetodo = array_fill_keys(self::METODOS, 0.0);
        $ventasEfectivo = 0.0;
        $abonosEfectivo = 0.0;

        foreach ($pagosActivos as $pago) {
            $metodo = $pago->metodo;
            $monto = (float) $pago->monto;

            if (isset($cobrosPorMetodo[$metodo])) {
                $cobrosPorMetodo[$metodo] += $monto;
            }

            if ($metodo === 'efectivo') {
                if ($pago->tipo_pago === 'abono_apartado') {
                    $abonosEfectivo += $monto;
                } else {
                    $ventasEfectivo += $monto;
                }
            }
        }

        // Devoluciones por método de reembolso
        $devolucionesPorMetodo = array_fill_keys(self::METODOS, 0.0);
        foreach ($devoluciones as $dev) {
            $m = $dev->metodo_reembolso;
            if (isset($devolucionesPorMetodo[$m])) {
                $devolucionesPorMetodo[$m] += (float) $dev->monto_devuelto;
            }
        }

        // Ingresos y egresos de caja
        $ingresosPorMetodo = array_fill_keys(self::METODOS, 0.0);
        $egresosPorMetodo = array_fill_keys(self::METODOS, 0.0);
        foreach ($movimientos as $mov) {
            $m = $mov->metodo;
            if ($mov->tipo === 'ingreso' && isset($ingresosPorMetodo[$m])) {
                $ingresosPorMetodo[$m] += (float) $mov->monto;
            } elseif ($mov->tipo === 'egreso' && isset($egresosPorMetodo[$m])) {
                $egresosPorMetodo[$m] += (float) $mov->monto;
            }
        }

        // Totales netos por método para las tarjetas (arrancan en 0.00 al abrir)
        $totalesPorMetodo = [];
        foreach (self::METODOS as $metodo) {
            $totalesPorMetodo[$metodo] = round($cobrosPorMetodo[$metodo] - $devolucionesPorMetodo[$metodo], 2);
        }

        $fondoInicial = (float) $caja->fondo_inicial;
        $ingresosEfectivo = round($ingresosPorMetodo['efectivo'], 2);
        $egresosEfectivo = round($egresosPorMetodo['efectivo'], 2);
        $devolucionesEfectivo = round($devolucionesPorMetodo['efectivo'], 2);

        // Fórmula oficial del cierre:
        // Efectivo esperado = fondo inicial + ventas en efectivo + abonos en efectivo + ingresos − devoluciones en efectivo − egresos
        $efectivoEsperado = round(
            $fondoInicial
            + $ventasEfectivo
            + $abonosEfectivo
            + $ingresosEfectivo
            - $devolucionesEfectivo
            - $egresosEfectivo,
            2
        );

        // Ventas con pago mixto (2+ métodos de pago completados)
        $ventasMixtas = $ventasCompletadas->filter(function (Venta $v) {
            $metodosUnicos = $v->pagos->where('estado', 'completado')->pluck('metodo')->unique();
            return $metodosUnicos->count() >= 2;
        });

        $totalPagosMixtos = round(
            $ventasMixtas->sum(fn (Venta $v) => (float) $v->pagos->where('estado', 'completado')->sum('monto')),
            2
        );

        // Indicadores del día
        $numeroVentas = $ventasCompletadas->count();
        $totalVendido = round((float) $ventasCompletadas->sum('total'), 2);
        $totalCobradoHoy = round(array_sum($totalesPorMetodo), 2);
        $ticketPromedio = $numeroVentas > 0 ? round($totalVendido / $numeroVentas, 2) : 0.00;
        $descuentosAplicados = round((float) $ventasCompletadas->sum('descuento'), 2);

        $ventasPorVendedor = $ventasCompletadas
            ->groupBy('id_usuario')
            ->map(function ($grupo) {
                $vendedor = $grupo->first()->usuario;
                return [
                    'id_usuario' => $vendedor?->id_usuario,
                    'vendedor' => $vendedor?->nombre_completo ?? 'Usuario',
                    'cantidad' => $grupo->count(),
                    'total' => round((float) $grupo->sum('total'), 2),
                ];
            })
            ->values()
            ->all();

        $idsVentasValidas = $ventasCompletadas->pluck('id_venta')->all();
        $prendasTop = [];
        $categoriasTop = [];

        if (!empty($idsVentasValidas)) {
            $detalles = DetalleVenta::with(['variante.producto.categoria'])
                ->whereIn('id_venta', $idsVentasValidas)
                ->get();

            $prendasMap = [];
            $categoriasMap = [];

            foreach ($detalles as $det) {
                $producto = $det->variante?->producto;
                if (!$producto) {
                    continue;
                }

                $pKey = $producto->id_producto;
                if (!isset($prendasMap[$pKey])) {
                    $prendasMap[$pKey] = [
                        'id_producto' => $pKey,
                        'nombre' => $producto->nombre,
                        'cantidad' => 0,
                        'total' => 0.0,
                    ];
                }
                $prendasMap[$pKey]['cantidad'] += (int) $det->cantidad;
                $prendasMap[$pKey]['total'] = round($prendasMap[$pKey]['total'] + (float) $det->subtotal, 2);

                $cat = $producto->categoria;
                $cKey = $cat?->id_categoria ?? 0;
                $cNom = $cat?->nombre ?? 'Sin categoría';
                if (!isset($categoriasMap[$cKey])) {
                    $categoriasMap[$cKey] = [
                        'id_categoria' => $cKey,
                        'nombre' => $cNom,
                        'cantidad' => 0,
                        'total' => 0.0,
                    ];
                }
                $categoriasMap[$cKey]['cantidad'] += (int) $det->cantidad;
                $categoriasMap[$cKey]['total'] = round($categoriasMap[$cKey]['total'] + (float) $det->subtotal, 2);
            }

            usort($prendasMap, fn ($a, $b) => $b['cantidad'] <=> $a['cantidad']);
            usort($categoriasMap, fn ($a, $b) => $b['cantidad'] <=> $a['cantidad']);
            $prendasTop = array_slice($prendasMap, 0, 5);
            $categoriasTop = array_slice($categoriasMap, 0, 5);
        }

        // Pagos pendientes de verificar (QR / transferencia sin referencia o marcados no verificados)
        $pagosSinVerificar = $pagosActivos
            ->filter(function (Pago $p) {
                if (!in_array($p->metodo, ['qr', 'transferencia'], true)) {
                    return false;
                }
                return !$p->verificado || empty(trim((string) $p->referencia));
            })
            ->values();

        // Conciliación digital
        $conciliacionDigital = [];
        foreach (['qr', 'tarjeta', 'transferencia'] as $metodoDigital) {
            $items = $pagosActivos->where('metodo', $metodoDigital)->values();
            $conciliacionDigital[$metodoDigital] = [
                'metodo' => $metodoDigital,
                'cantidad' => $items->count(),
                'total_sistema' => round((float) $items->sum('monto') - $devolucionesPorMetodo[$metodoDigital], 2),
                'con_referencia' => $items->filter(fn (Pago $p) => !empty(trim((string) $p->referencia)))->count(),
                'sin_referencia' => $items->filter(fn (Pago $p) => empty(trim((string) $p->referencia)))->count(),
                'verificados' => $items->where('verificado', true)->count(),
            ];
        }

        return [
            'totales_por_metodo' => $totalesPorMetodo,
            'cobros_por_metodo' => array_map(fn ($v) => round($v, 2), $cobrosPorMetodo),
            'devoluciones_por_metodo' => array_map(fn ($v) => round($v, 2), $devolucionesPorMetodo),
            'desglose_efectivo' => [
                'fondo_inicial' => round($fondoInicial, 2),
                'ventas_efectivo' => round($ventasEfectivo, 2),
                'abonos_efectivo' => round($abonosEfectivo, 2),
                'ingresos_efectivo' => $ingresosEfectivo,
                'devoluciones_efectivo' => $devolucionesEfectivo,
                'egresos_efectivo' => $egresosEfectivo,
                'efectivo_esperado' => $efectivoEsperado,
            ],
            'efectivo_esperado' => $efectivoEsperado,
            'pagos_mixtos' => [
                'cantidad' => $ventasMixtas->count(),
                'total' => $totalPagosMixtos,
            ],
            'indicadores' => [
                'total_vendido' => $totalVendido,
                'total_cobrado_hoy' => $totalCobradoHoy,
                'numero_ventas' => $numeroVentas,
                'ventas_anuladas' => $ventasAnuladas->count(),
                'ticket_promedio' => $ticketPromedio,
                'descuentos_aplicados' => $descuentosAplicados,
                'ventas_por_vendedor' => $ventasPorVendedor,
                'prendas_mas_vendidas' => $prendasTop,
                'categorias_mas_vendidas' => $categoriasTop,
            ],
            'alertas' => [
                'pagos_pendientes_verificar' => $pagosSinVerificar->count(),
                'ids_sin_verificar' => $pagosSinVerificar->pluck('id_pago')->all(),
            ],
            'conciliacion_digital' => $conciliacionDigital,
            'movimientos_count' => $movimientos->count(),
            'devoluciones_count' => $devoluciones->count(),
        ];
    }

    /**
     * Calcula el monto total a partir del conteo de billetes y monedas.
     */
    public function calcularTotalDenominaciones(array $denominaciones): float
    {
        $total = 0.0;
        foreach (self::DENOMINACIONES as $clave => $valorUnitario) {
            $cantidad = max(0, (int) ($denominaciones[$clave] ?? 0));
            $total += $cantidad * $valorUnitario;
        }

        return round($total, 2);
    }

    /**
     * Cierra la caja realizando el arqueo (normal, ciego o cierre forzado).
     *
     * @throws ValidationException
     */
    public function cerrarCaja(Caja $caja, int $idUsuario, array $datos, bool $forzado = false): Caja
    {
        return DB::transaction(function () use ($caja, $idUsuario, $datos, $forzado) {
            /** @var Caja $cajaBloqueada */
            $cajaBloqueada = Caja::where('id_caja', $caja->id_caja)->lockForUpdate()->firstOrFail();

            if (!$cajaBloqueada->estaAbierta()) {
                throw ValidationException::withMessages([
                    'caja' => 'Esta jornada de caja ya fue cerrada previamente.',
                ]);
            }

            $resumen = $this->calcularResumenCaja($cajaBloqueada);
            $esperado = (float) $resumen['efectivo_esperado'];

            $denominacionesInput = $datos['denominaciones'] ?? null;
            $denominacionesLimpias = null;

            if (is_array($denominacionesInput)) {
                $denominacionesLimpias = [];
                foreach (self::DENOMINACIONES as $clave => $valor) {
                    $denominacionesLimpias[$clave] = max(0, (int) ($denominacionesInput[$clave] ?? 0));
                }
                $contado = $this->calcularTotalDenominaciones($denominacionesLimpias);
            } elseif (isset($datos['total_efectivo_contado'])) {
                $contado = round((float) $datos['total_efectivo_contado'], 2);
            } elseif ($forzado) {
                $contado = $esperado;
            } else {
                throw ValidationException::withMessages([
                    'denominaciones' => 'Debes ingresar el conteo físico de efectivo o el desglose por denominaciones.',
                ]);
            }

            $diferencia = round($contado - $esperado, 2);
            $observaciones = trim((string) ($datos['observaciones'] ?? ''));

            if (!$forzado && abs($diferencia) >= 0.01 && $observaciones === '') {
                $etiqueta = $diferencia > 0 ? 'SOBRANTE' : 'FALTANTE';
                throw ValidationException::withMessages([
                    'observaciones' => "Existe un {$etiqueta} de " . $this->formatearMoneda(abs($diferencia)) . '. La observación es obligatoria cuando la diferencia es distinta de cero.',
                ]);
            }

            $resultado = abs($diferencia) < 0.01
                ? 'cuadrado'
                : ($diferencia > 0 ? 'sobrante' : 'faltante');

            $codigoArqueo = $cajaBloqueada->codigo_arqueo ?: $this->generarCodigoArqueo();

            $datosAntes = [
                'estado' => $cajaBloqueada->estado,
                'fondo_inicial' => (float) $cajaBloqueada->fondo_inicial,
            ];

            $cajaBloqueada->update([
                'codigo_arqueo' => $codigoArqueo,
                'id_usuario_cierre' => $idUsuario,
                'fecha_cierre' => now(),
                'total_efectivo_esperado' => $esperado,
                'total_efectivo_contado' => $contado,
                'diferencia' => $diferencia,
                'resultado' => $resultado,
                'arqueo_ciego' => (bool) ($datos['arqueo_ciego'] ?? false),
                'detalle_denominaciones' => $denominacionesLimpias,
                'conciliacion_digital' => $datos['conciliacion_digital'] ?? $resumen['conciliacion_digital'],
                'observaciones' => $observaciones !== '' ? $observaciones : null,
                'motivo_cierre_forzado' => $forzado ? trim((string) ($datos['motivo_cierre_forzado'] ?? '')) : $cajaBloqueada->motivo_cierre_forzado,
                'estado' => $forzado ? 'forzada_cierre' : 'cerrada',
            ]);

            $accion = $forzado ? 'cierre_forzado' : 'cierre';
            $detalleTexto = $forzado
                ? "Cierre forzado de caja {$codigoArqueo}. Motivo: {$cajaBloqueada->motivo_cierre_forzado}"
                : "Cierre de caja {$codigoArqueo} ({$resultado}). Esperado: {$this->formatearMoneda($esperado)}, Contado: {$this->formatearMoneda($contado)}, Diferencia: {$this->formatearMoneda($diferencia)}";

            $this->registrarAuditoria(
                $idUsuario,
                $accion,
                $detalleTexto,
                $cajaBloqueada->id_caja,
                null,
                $datosAntes,
                [
                    'codigo_arqueo' => $codigoArqueo,
                    'estado' => $cajaBloqueada->estado,
                    'efectivo_esperado' => $esperado,
                    'efectivo_contado' => $contado,
                    'diferencia' => $diferencia,
                    'resultado' => $resultado,
                ]
            );

            $cajaActualizada = $cajaBloqueada->fresh(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);

            // Generar automáticamente el PDF del arqueo al cerrar
            $this->guardarPdfArqueo($cajaActualizada);

            return $cajaActualizada;
        });
    }

    /**
     * Reabre una caja cerrada (solo Administrador, con motivo obligatorio y auditoría).
     *
     * @throws ValidationException
     */
    public function reabrirCaja(Caja $caja, Usuario $admin, string $motivo): Caja
    {
        if (!$admin->esAdmin()) {
            throw ValidationException::withMessages([
                'usuario' => 'Solo un administrador puede reabrir una caja cerrada.',
            ]);
        }

        return DB::transaction(function () use ($caja, $admin, $motivo) {
            /** @var Caja $cajaBloqueada */
            $cajaBloqueada = Caja::where('id_caja', $caja->id_caja)->lockForUpdate()->firstOrFail();

            if (!$cajaBloqueada->estaCerrada()) {
                throw ValidationException::withMessages([
                    'caja' => 'Solo se pueden reabrir cajas que estén cerradas.',
                ]);
            }

            $otraAbierta = Caja::where('sucursal', $cajaBloqueada->sucursal)
                ->where('id_caja', '!=', $cajaBloqueada->id_caja)
                ->whereIn('estado', ['abierta', 'reabierta'])
                ->lockForUpdate()
                ->first();

            if ($otraAbierta) {
                throw ValidationException::withMessages([
                    'caja' => 'Ya existe otra caja abierta en la sucursal. Ciérrala antes de reabrir una jornada anterior.',
                ]);
            }

            $datosAntes = [
                'estado' => $cajaBloqueada->estado,
                'fecha_cierre' => $cajaBloqueada->fecha_cierre?->toIso8601String(),
                'diferencia' => $cajaBloqueada->diferencia,
            ];

            $cajaBloqueada->update([
                'estado' => 'reabierta',
                'id_usuario_reapertura' => $admin->id_usuario,
                'fecha_reapertura' => now(),
                'motivo_reapertura' => trim($motivo),
            ]);

            $this->registrarAuditoria(
                $admin->id_usuario,
                'reapertura',
                "Reapertura de caja {$cajaBloqueada->codigo_arqueo}. Motivo: " . trim($motivo),
                $cajaBloqueada->id_caja,
                null,
                $datosAntes,
                [
                    'estado' => 'reabierta',
                    'motivo_reapertura' => trim($motivo),
                ]
            );

            return $cajaBloqueada->fresh(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);
        });
    }

    /**
     * Registra un ingreso o egreso de efectivo en la caja abierta.
     *
     * @throws ValidationException
     */
    public function registrarMovimiento(int $idUsuario, array $datos): MovimientoCaja
    {
        return DB::transaction(function () use ($idUsuario, $datos) {
            $caja = $this->validarCajaAbiertaParaOperar($datos['sucursal'] ?? self::SUCURSAL_DEFAULT);

            $movimiento = MovimientoCaja::create([
                'id_caja' => $caja->id_caja,
                'id_usuario' => $idUsuario,
                'tipo' => $datos['tipo'],
                'metodo' => $datos['metodo'] ?? 'efectivo',
                'categoria' => $datos['categoria'],
                'concepto' => trim($datos['concepto']),
                'monto' => round((float) $datos['monto'], 2),
                'comprobante' => isset($datos['comprobante']) && trim((string) $datos['comprobante']) !== ''
                    ? trim((string) $datos['comprobante'])
                    : null,
                'fecha_movimiento' => now(),
            ]);

            $this->registrarAuditoria(
                $idUsuario,
                'movimiento_caja',
                ucfirst($movimiento->tipo) . " de caja ({$movimiento->categoria}): {$movimiento->concepto} por " . $this->formatearMoneda((float) $movimiento->monto),
                $caja->id_caja,
                null,
                null,
                [
                    'id_movimiento_caja' => $movimiento->id_movimiento_caja,
                    'tipo' => $movimiento->tipo,
                    'monto' => (float) $movimiento->monto,
                ]
            );

            return $movimiento->load('usuario');
        });
    }

    /**
     * Marca un pago QR/transferencia como verificado manualmente (opcionalmente actualizando su referencia).
     *
     * @throws ValidationException
     */
    public function verificarPago(Pago $pago, int $idUsuario, ?string $referencia = null): Pago
    {
        return DB::transaction(function () use ($pago, $idUsuario, $referencia) {
            $pago->load('caja');
            $this->asegurarCajaEditable($pago->caja);

            $antes = [
                'verificado' => (bool) $pago->verificado,
                'referencia' => $pago->referencia,
            ];

            $nuevaRef = $referencia !== null && trim($referencia) !== ''
                ? trim($referencia)
                : $pago->referencia;

            $pago->update([
                'referencia' => $nuevaRef,
                'verificado' => true,
            ]);

            $this->registrarAuditoria(
                $idUsuario,
                'verificacion_pago',
                "Verificación de pago #{$pago->id_pago} ({$pago->metodo}) por " . $this->formatearMoneda((float) $pago->monto),
                $pago->id_caja,
                $pago->id_venta,
                $antes,
                [
                    'verificado' => true,
                    'referencia' => $nuevaRef,
                ]
            );

            return $pago->fresh(['venta.cliente', 'venta.usuario']);
        });
    }

    /**
     * Construye la instancia PDF de dompdf para una caja.
     */
    public function construirPdf(Caja $caja)
    {
        $caja->load(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura']);

        $resumen = $this->calcularResumenCaja($caja);

        $pagos = Pago::with(['venta.cliente', 'venta.usuario'])
            ->where('id_caja', $caja->id_caja)
            ->orderBy('fecha_pago')
            ->get();

        $movimientos = MovimientoCaja::with('usuario')
            ->where('id_caja', $caja->id_caja)
            ->orderBy('fecha_movimiento')
            ->get();

        $devoluciones = Devolucion::with(['ventaOriginal', 'ventaCambio', 'usuario', 'detalles.variante.producto'])
            ->where('id_caja', $caja->id_caja)
            ->orderBy('fecha_devolucion')
            ->get();

        $anulaciones = Venta::with(['cliente', 'usuario', 'usuarioAnulacion'])
            ->where('id_caja', $caja->id_caja)
            ->where('estado', 'anulada')
            ->orderBy('fecha_anulacion')
            ->get();

        return Pdf::loadView('pdf.arqueo_caja', [
            'caja' => $caja,
            'resumen' => $resumen,
            'pagos' => $pagos,
            'movimientos' => $movimientos,
            'devoluciones' => $devoluciones,
            'anulaciones' => $anulaciones,
            'denominacionesOrden' => self::DENOMINACIONES,
        ])->setPaper('letter', 'portrait');
    }

    /**
     * Genera y almacena el PDF del arqueo en storage/app/arqueos/.
     */
    public function guardarPdfArqueo(Caja $caja): string
    {
        $pdf = $this->construirPdf($caja);
        $codigo = $caja->codigo_arqueo ?: ('ARQ-' . $caja->id_caja);
        $rutaRelativa = "arqueos/{$codigo}.pdf";

        Storage::disk('local')->put($rutaRelativa, $pdf->output());

        return $rutaRelativa;
    }

    /**
     * Registra un evento en la bitácora de auditoría de caja.
     */
    public function registrarAuditoria(
        int $idUsuario,
        string $accion,
        string $detalle,
        ?int $idCaja = null,
        ?int $idVenta = null,
        ?array $datosAntes = null,
        ?array $datosDespues = null
    ): AuditoriaCaja {
        return AuditoriaCaja::create([
            'id_caja' => $idCaja,
            'id_venta' => $idVenta,
            'id_usuario' => $idUsuario,
            'accion' => $accion,
            'detalle' => $detalle,
            'datos_antes' => $datosAntes,
            'datos_despues' => $datosDespues,
            'created_at' => now(),
        ]);
    }

    /**
     * Genera el correlativo ARQ-AAAA-0001 de forma segura dentro de la transacción.
     */
    private function generarCodigoArqueo(): string
    {
        $anio = now()->format('Y');
        $prefijo = "ARQ-{$anio}-";

        $ultimoCodigo = Caja::where('codigo_arqueo', 'like', "{$prefijo}%")
            ->lockForUpdate()
            ->orderByDesc('codigo_arqueo')
            ->value('codigo_arqueo');

        $siguiente = 1;
        if ($ultimoCodigo) {
            $parteNum = (int) substr($ultimoCodigo, strlen($prefijo));
            $siguiente = $parteNum + 1;
        }

        return sprintf('%s%04d', $prefijo, $siguiente);
    }

    private function formatearMoneda(float $monto): string
    {
        return 'Bs ' . number_format($monto, 2, ',', '.');
    }
}
