<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Arqueo de Caja {{ $caja->codigo_arqueo ?? 'Borrador' }}</title>
    <style>
        @page { margin: 24px 28px; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 10px;
            color: #4A1F2A;
            line-height: 1.35;
        }
        .header {
            border-bottom: 2px solid #C82471;
            padding-bottom: 10px;
            margin-bottom: 12px;
        }
        .header-table { width: 100%; border-collapse: collapse; }
        .brand {
            font-size: 18px;
            font-weight: bold;
            color: #C82471;
            letter-spacing: 0.5px;
        }
        .subbrand { font-size: 10px; color: #8A606E; }
        .doc-code {
            text-align: right;
            font-size: 13px;
            font-weight: bold;
            color: #4A1F2A;
        }
        .badge {
            display: inline-block;
            padding: 2px 7px;
            border-radius: 4px;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .badge-ok { background: #E2F5E9; color: #2E7D52; }
        .badge-warn { background: #FFF1E0; color: #B87333; }
        .badge-bad { background: #FDEDEC; color: #C0392B; }
        .section-title {
            background: #FFF3EB;
            border-left: 4px solid #C82471;
            padding: 5px 8px;
            font-size: 11px;
            font-weight: bold;
            color: #4A1F2A;
            margin: 12px 0 6px 0;
        }
        table.data {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }
        table.data th {
            background: #FCE4EC;
            color: #4A1F2A;
            font-size: 9px;
            text-transform: uppercase;
            padding: 5px 6px;
            border: 1px solid #F4D3C6;
            text-align: left;
        }
        table.data td {
            padding: 4px 6px;
            border: 1px solid #F4D3C6;
            vertical-align: top;
        }
        .right { text-align: right !important; }
        .center { text-align: center !important; }
        .muted { color: #8A606E; }
        .bold { font-weight: bold; }
        .summary-box {
            border: 1px solid #F4D3C6;
            background: #FFF9F6;
            padding: 8px 10px;
            margin-top: 6px;
        }
        .two-col { width: 100%; border-collapse: collapse; }
        .two-col > tbody > tr > td { width: 50%; vertical-align: top; padding-right: 8px; }
        .two-col > tbody > tr > td:last-child { padding-right: 0; padding-left: 8px; }
        .signatures {
            width: 100%;
            margin-top: 34px;
            border-collapse: collapse;
        }
        .signatures td {
            width: 50%;
            text-align: center;
            padding: 0 24px;
        }
        .sig-line {
            border-top: 1px solid #4A1F2A;
            padding-top: 5px;
            margin-top: 28px;
            font-weight: bold;
        }
    </style>
</head>
<body>
@php
    $fmt = fn ($n) => 'Bs ' . number_format((float) $n, 2, ',', '.');
    $diferencia = (float) ($caja->diferencia ?? 0);
    $resultado = $caja->resultado ?? 'pendiente';
    $badgeClass = $resultado === 'cuadrado' ? 'badge-ok' : ($resultado === 'sobrante' ? 'badge-warn' : 'badge-bad');
    $desgloseEf = $resumen['desglose_efectivo'];
    $denominaciones = $caja->detalle_denominaciones ?? [];
@endphp

<div class="header">
    <table class="header-table">
        <tr>
            <td>
                <div class="brand">BELLA GIRLS — TIENDA DE ROPA</div>
                <div class="subbrand">Sucursal: {{ $caja->sucursal }} | Comprobante de Arqueo Diario de Caja</div>
            </td>
            <td class="doc-code">
                <div>{{ $caja->codigo_arqueo ?? ('BORRADOR #' . $caja->id_caja) }}</div>
                <div style="margin-top: 3px;">
                    <span class="badge {{ $badgeClass }}">{{ strtoupper($caja->estado) }} {{ $caja->resultado ? '· ' . strtoupper($caja->resultado) : '' }}</span>
                </div>
            </td>
        </tr>
    </table>
</div>

<table class="data">
    <tr>
        <th style="width: 18%;">Fecha Jornada</th>
        <td style="width: 32%;">{{ $caja->fecha_jornada?->format('d/m/Y') }}</td>
        <th style="width: 18%;">Responsable Apertura</th>
        <td style="width: 32%;">{{ $caja->usuarioApertura?->nombre_completo ?? '-' }}</td>
    </tr>
    <tr>
        <th>Hora Apertura</th>
        <td>{{ $caja->fecha_apertura?->format('d/m/Y H:i') }}</td>
        <th>Responsable Cierre</th>
        <td>{{ $caja->usuarioCierre?->nombre_completo ?? 'En curso' }}</td>
    </tr>
    <tr>
        <th>Hora Cierre</th>
        <td>{{ $caja->fecha_cierre?->format('d/m/Y H:i') ?? 'Pendiente' }}</td>
        <th>Fondo Inicial</th>
        <td class="bold">{{ $fmt($caja->fondo_inicial) }}</td>
    </tr>
</table>

<div class="section-title">1. Resumen por Método de Pago e Indicadores del Día</div>
<table class="two-col">
    <tr>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Método de Pago</th>
                        <th class="right">Neto del Día</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Efectivo (cobros − devoluciones)</td>
                        <td class="right bold">{{ $fmt($resumen['totales_por_metodo']['efectivo'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>QR / Banco</td>
                        <td class="right bold">{{ $fmt($resumen['totales_por_metodo']['qr'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>Tarjeta</td>
                        <td class="right bold">{{ $fmt($resumen['totales_por_metodo']['tarjeta'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>Transferencia</td>
                        <td class="right bold">{{ $fmt($resumen['totales_por_metodo']['transferencia'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td class="bold">Total Cobrado Neto</td>
                        <td class="right bold">{{ $fmt($resumen['indicadores']['total_cobrado_hoy'] ?? 0) }}</td>
                    </tr>
                </tbody>
            </table>
        </td>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Indicador</th>
                        <th class="right">Valor</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Total Vendido (ventas completadas)</td>
                        <td class="right bold">{{ $fmt($resumen['indicadores']['total_vendido'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>N.º de Ventas / Ticket Promedio</td>
                        <td class="right">{{ $resumen['indicadores']['numero_ventas'] ?? 0 }} / {{ $fmt($resumen['indicadores']['ticket_promedio'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>Descuentos Aplicados</td>
                        <td class="right">{{ $fmt($resumen['indicadores']['descuentos_aplicados'] ?? 0) }}</td>
                    </tr>
                    <tr>
                        <td>Pagos Mixtos (2 métodos)</td>
                        <td class="right">{{ $resumen['pagos_mixtos']['cantidad'] ?? 0 }} ({{ $fmt($resumen['pagos_mixtos']['total'] ?? 0) }})</td>
                    </tr>
                    <tr>
                        <td>Ventas Anuladas</td>
                        <td class="right">{{ $resumen['indicadores']['ventas_anuladas'] ?? 0 }}</td>
                    </tr>
                </tbody>
            </table>
        </td>
    </tr>
</table>

<div class="section-title">2. Cuadre de Efectivo y Desglose por Denominaciones</div>
<table class="two-col">
    <tr>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Concepto de Efectivo</th>
                        <th class="right">Importe</th>
                    </tr>
                </thead>
                <tbody>
                    <tr><td>(+) Fondo inicial</td><td class="right">{{ $fmt($desgloseEf['fondo_inicial']) }}</td></tr>
                    <tr><td>(+) Ventas en efectivo</td><td class="right">{{ $fmt($desgloseEf['ventas_efectivo']) }}</td></tr>
                    <tr><td>(+) Abonos apartados en efectivo</td><td class="right">{{ $fmt($desgloseEf['abonos_efectivo']) }}</td></tr>
                    <tr><td>(+) Ingresos adicionales de caja</td><td class="right">{{ $fmt($desgloseEf['ingresos_efectivo']) }}</td></tr>
                    <tr><td>(-) Devoluciones en efectivo</td><td class="right">{{ $fmt($desgloseEf['devoluciones_efectivo']) }}</td></tr>
                    <tr><td>(-) Egresos / retiros / gastos</td><td class="right">{{ $fmt($desgloseEf['egresos_efectivo']) }}</td></tr>
                    <tr><td class="bold">(=) Efectivo Esperado</td><td class="right bold">{{ $fmt($caja->total_efectivo_esperado ?? $desgloseEf['efectivo_esperado']) }}</td></tr>
                    <tr><td class="bold">Efectivo Contado Físico</td><td class="right bold">{{ $caja->total_efectivo_contado !== null ? $fmt($caja->total_efectivo_contado) : 'Pendiente' }}</td></tr>
                    <tr>
                        <td class="bold">Diferencia ({{ strtoupper($resultado) }})</td>
                        <td class="right bold">{{ $caja->diferencia !== null ? $fmt($diferencia) : '-' }}</td>
                    </tr>
                </tbody>
            </table>
        </td>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Denominación</th>
                        <th class="center">Cant.</th>
                        <th class="right">Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($denominacionesOrden as $clave => $valor)
                        @php $cant = (int) ($denominaciones[$clave] ?? 0); @endphp
                        <tr>
                            <td>{{ (float) $clave >= 10 ? 'Billete' : 'Moneda' }} Bs {{ number_format((float) $valor, (float) $valor < 1 ? 2 : 0, ',', '.') }}</td>
                            <td class="center">{{ $cant }}</td>
                            <td class="right">{{ $fmt($cant * $valor) }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </td>
    </tr>
</table>

<div class="section-title">3. Detalle de Transacciones / Pagos del Día</div>
<table class="data">
    <thead>
        <tr>
            <th>Hora</th>
            <th>Factura</th>
            <th>Clienta</th>
            <th>Tipo</th>
            <th>Método</th>
            <th>Referencia</th>
            <th class="right">Monto</th>
            <th class="center">Estado</th>
        </tr>
    </thead>
    <tbody>
        @forelse($pagos as $p)
            <tr>
                <td>{{ $p->fecha_pago?->format('H:i') }}</td>
                <td>#{{ $p->venta?->numero_factura ?? '-' }}</td>
                <td>{{ $p->venta?->cliente ? $p->venta->cliente->nombre_completo : 'Público General' }}</td>
                <td>{{ str_replace('_', ' ', $p->tipo_pago) }}</td>
                <td>{{ strtoupper($p->metodo) }}</td>
                <td>{{ $p->referencia ?: ($p->verificado ? '-' : 'SIN REF.') }}</td>
                <td class="right bold">{{ $fmt($p->monto) }}</td>
                <td class="center">{{ strtoupper($p->estado) }}</td>
            </tr>
        @empty
            <tr><td colspan="8" class="center muted">No hay pagos registrados en esta jornada.</td></tr>
        @endforelse
    </tbody>
</table>

<div class="section-title">4. Movimientos de Efectivo (Ingresos y Egresos)</div>
<table class="data">
    <thead>
        <tr>
            <th>Hora</th>
            <th>Tipo</th>
            <th>Categoría</th>
            <th>Concepto</th>
            <th>Usuario</th>
            <th class="right">Monto</th>
        </tr>
    </thead>
    <tbody>
        @forelse($movimientos as $m)
            <tr>
                <td>{{ $m->fecha_movimiento?->format('H:i') }}</td>
                <td>{{ strtoupper($m->tipo) }}</td>
                <td>{{ str_replace('_', ' ', $m->categoria) }}</td>
                <td>{{ $m->concepto }} {{ $m->comprobante ? "(Comp: {$m->comprobante})" : '' }}</td>
                <td>{{ $m->usuario?->nombre_completo ?? '-' }}</td>
                <td class="right bold">{{ $fmt($m->monto) }}</td>
            </tr>
        @empty
            <tr><td colspan="6" class="center muted">Sin ingresos o egresos manuales en la jornada.</td></tr>
        @endforelse
    </tbody>
</table>

<div class="section-title">5. Devoluciones, Cambios y Anulaciones</div>
<table class="data">
    <thead>
        <tr>
            <th>Tipo</th>
            <th>Factura</th>
            <th>Responsable</th>
            <th>Motivo</th>
            <th class="right">Devuelto / Dif.</th>
        </tr>
    </thead>
    <tbody>
        @forelse($devoluciones as $d)
            <tr>
                <td>{{ strtoupper($d->tipo) }}</td>
                <td>#{{ $d->ventaOriginal?->numero_factura ?? '-' }}</td>
                <td>{{ $d->usuario?->nombre_completo ?? '-' }}</td>
                <td>{{ $d->motivo }}</td>
                <td class="right">
                    @if((float) $d->monto_devuelto > 0)
                        -{{ $fmt($d->monto_devuelto) }} ({{ $d->metodo_reembolso }})
                    @elseif((float) $d->diferencia_cobrada > 0)
                        +{{ $fmt($d->diferencia_cobrada) }} ({{ $d->metodo_diferencia }})
                    @else
                        Bs 0,00
                    @endif
                </td>
            </tr>
        @empty
        @endforelse
        @forelse($anulaciones as $a)
            <tr>
                <td>ANULACIÓN</td>
                <td>#{{ $a->numero_factura }}</td>
                <td>{{ $a->usuarioAnulacion?->nombre_completo ?? $a->usuario?->nombre_completo ?? '-' }}</td>
                <td>{{ $a->motivo_anulacion ?? 'Sin motivo' }}</td>
                <td class="right">{{ $fmt($a->total) }}</td>
            </tr>
        @empty
        @endforelse
        @if($devoluciones->isEmpty() && $anulaciones->isEmpty())
            <tr><td colspan="5" class="center muted">Sin devoluciones, cambios ni anulaciones en la jornada.</td></tr>
        @endif
    </tbody>
</table>

@if($caja->observaciones || $caja->motivo_cierre_forzado || $caja->motivo_reapertura)
    <div class="summary-box">
        @if($caja->observaciones)
            <div><strong>Observaciones de cierre:</strong> {{ $caja->observaciones }}</div>
        @endif
        @if($caja->motivo_cierre_forzado)
            <div><strong>Motivo de cierre forzado:</strong> {{ $caja->motivo_cierre_forzado }}</div>
        @endif
        @if($caja->motivo_reapertura)
            <div><strong>Motivo de reapertura:</strong> {{ $caja->motivo_reapertura }}</div>
        @endif
    </div>
@endif

<table class="signatures">
    <tr>
        <td>
            <div class="sig-line">Cajero / Responsable de Turno</div>
            <div class="muted">{{ $caja->usuarioCierre?->nombre_completo ?? $caja->usuarioApertura?->nombre_completo }}</div>
        </td>
        <td>
            <div class="sig-line">Administrador / Supervisor</div>
            <div class="muted">Visto Bueno</div>
        </td>
    </tr>
</table>
</body>
</html>
