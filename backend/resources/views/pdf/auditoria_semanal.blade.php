<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Informe Semanal de Auditoría {{ $codigo_informe }}</title>
    <style>
        @page { margin: 24px 28px 42px 28px; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #4A1F2A;
            line-height: 1.35;
        }
        .header {
            border-bottom: 2px solid #C82471;
            padding-bottom: 10px;
            margin-bottom: 10px;
        }
        .header-table { width: 100%; border-collapse: collapse; }
        .logo {
            width: 44px;
            height: 44px;
            border-radius: 50%;
            object-fit: contain;
        }
        .brand {
            font-size: 16px;
            font-weight: bold;
            color: #C82471;
            letter-spacing: 0.4px;
        }
        .report-title {
            font-size: 12.5px;
            font-weight: bold;
            color: #4A1F2A;
            margin-top: 2px;
        }
        .subbrand { font-size: 9px; color: #8A606E; margin-top: 1px; }
        .doc-code {
            text-align: right;
            font-size: 13px;
            font-weight: bold;
            color: #4A1F2A;
            vertical-align: top;
        }
        .badge {
            display: inline-block;
            padding: 2px 7px;
            border-radius: 4px;
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .badge-ok { background: #E2F5E9; color: #2E7D52; }
        .badge-warn { background: #FFF1E0; color: #B87333; }
        .badge-bad { background: #FDEDEC; color: #C0392B; }
        .badge-pink { background: #FCE4EC; color: #C82471; }
        .parcial-banner {
            background: #FFF1E0;
            border: 1px solid #E6A23C;
            color: #9A5B13;
            padding: 5px 8px;
            font-size: 9px;
            font-weight: bold;
            text-align: center;
            margin-bottom: 8px;
            border-radius: 4px;
        }
        .section-title {
            background: #FFF3EB;
            border-left: 4px solid #C82471;
            padding: 5px 8px;
            font-size: 10.5px;
            font-weight: bold;
            color: #4A1F2A;
            margin: 12px 0 6px 0;
        }
        .day-title {
            background: #FCE4EC;
            color: #4A1F2A;
            font-size: 9px;
            font-weight: bold;
            padding: 4px 7px;
            border: 1px solid #F4D3C6;
            border-bottom: none;
            margin-top: 6px;
        }
        table.data {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }
        table.data th {
            background: #FCE4EC;
            color: #4A1F2A;
            font-size: 8.5px;
            text-transform: uppercase;
            padding: 4px 6px;
            border: 1px solid #F4D3C6;
            text-align: left;
        }
        table.data td {
            padding: 4px 6px;
            border: 1px solid #F4D3C6;
            vertical-align: top;
        }
        .two-col { width: 100%; border-collapse: collapse; }
        .two-col > tbody > tr > td { width: 50%; vertical-align: top; padding-right: 6px; }
        .two-col > tbody > tr > td:last-child { padding-right: 0; padding-left: 6px; }
        .right { text-align: right !important; }
        .center { text-align: center !important; }
        .bold { font-weight: bold; }
        .muted { color: #8A606E; }
        .empty-box {
            border: 1px dashed #F4D3C6;
            background: #FFF9F6;
            color: #8A606E;
            text-align: center;
            padding: 10px;
            font-size: 9px;
            margin-bottom: 8px;
        }
        .signatures {
            width: 100%;
            margin-top: 28px;
            border-collapse: collapse;
            page-break-inside: avoid;
        }
        .signatures td {
            width: 33.33%;
            text-align: center;
            padding: 0 12px;
            vertical-align: top;
        }
        .sig-line {
            border-top: 1px solid #4A1F2A;
            padding-top: 4px;
            margin-top: 32px;
            font-weight: bold;
            font-size: 9px;
        }
        .sig-meta {
            font-size: 8px;
            color: #8A606E;
            text-align: left;
            margin-top: 5px;
            line-height: 1.5;
        }
    </style>
</head>
<body>
@php
    $fmt = fn ($n) => 'Bs ' . number_format((float) $n, 2, ',', '.');
    $difAcum = (float) ($resumen['diferencia_acumulada'] ?? 0);
    $difEtiqueta = abs($difAcum) < 0.01 ? 'CUADRADO' : ($difAcum > 0 ? 'SOBRANTE' : 'FALTANTE');
    $difClase = abs($difAcum) < 0.01 ? 'badge-ok' : ($difAcum > 0 ? 'badge-warn' : 'badge-bad');
@endphp

<div class="header">
    <table class="header-table">
        <tr>
            @if(!empty($logo_base64))
                <td style="width: 54px; vertical-align: middle;">
                    <img src="{{ $logo_base64 }}" alt="Logo Bella Girls" class="logo">
                </td>
            @endif
            <td style="vertical-align: middle;">
                <div class="brand">BELLA GIRLS — TIENDA DE ROPA</div>
                <div class="report-title">Informe Semanal de Auditoría de Caja</div>
                <div class="subbrand">Sucursal: {{ $sucursal }} | Periodo: {{ $periodo_texto }} (Lunes a Domingo)</div>
            </td>
            <td class="doc-code">
                <div>{{ $codigo_informe }}</div>
                <div style="margin-top: 4px;">
                    @if($es_parcial)
                        <span class="badge badge-warn">PARCIAL: SEMANA EN CURSO</span>
                    @else
                        <span class="badge badge-ok">SEMANA CERRADA</span>
                    @endif
                </div>
            </td>
        </tr>
    </table>
</div>

@if($es_parcial)
    <div class="parcial-banner">
        PARCIAL: SEMANA EN CURSO — Este informe incluye registros hasta el momento de su generación y puede variar hasta el cierre del domingo.
    </div>
@endif

<table class="data">
    <tr>
        <th style="width: 18%;">N° de Informe</th>
        <td style="width: 32%;" class="bold">{{ $codigo_informe }}</td>
        <th style="width: 18%;">Sucursal</th>
        <td style="width: 32%;">{{ $sucursal }}</td>
    </tr>
    <tr>
        <th>Periodo Evaluado</th>
        <td>Del {{ $periodo_texto }}</td>
        <th>Generado el</th>
        <td>{{ $generado_en }} (Bolivia)</td>
    </tr>
    <tr>
        <th>Generado por</th>
        <td>{{ $generado_por }}</td>
        <th>Estado del Periodo</th>
        <td>{{ $es_parcial ? 'PARCIAL: semana en curso' : 'Periodo semanal completo' }}</td>
    </tr>
</table>

<div class="section-title">1. Resumen de la Semana</div>
<table class="two-col">
    <tr>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Control de Jornadas y Eventos</th>
                        <th class="right">Cantidad</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Jornadas abiertas / en curso</td>
                        <td class="right bold">{{ $resumen['jornadas_abiertas'] }}</td>
                    </tr>
                    <tr>
                        <td>Jornadas cerradas</td>
                        <td class="right bold">{{ $resumen['jornadas_cerradas'] }}</td>
                    </tr>
                    <tr>
                        <td>Cierres cuadrados vs con diferencia</td>
                        <td class="right bold">{{ $resumen['cierres_cuadrados'] }} cuadrados / {{ $resumen['cierres_con_diferencia'] }} con dif.</td>
                    </tr>
                    <tr>
                        <td>Cierres forzados</td>
                        <td class="right bold">{{ $resumen['cierres_forzados'] }}</td>
                    </tr>
                    <tr>
                        <td>Reaperturas de caja</td>
                        <td class="right bold">{{ $resumen['reaperturas'] }}</td>
                    </tr>
                    <tr>
                        <td>Anulaciones registradas</td>
                        <td class="right bold">{{ $resumen['anulaciones'] }}</td>
                    </tr>
                </tbody>
            </table>
        </td>
        <td>
            <table class="data">
                <thead>
                    <tr>
                        <th>Totales de Movimientos y Diferencia</th>
                        <th class="right">Importe</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Total ingresos adicionales de caja</td>
                        <td class="right bold">{{ $fmt($resumen['total_ingresos_caja']) }}</td>
                    </tr>
                    <tr>
                        <td>Total egresos de caja</td>
                        <td class="right bold">{{ $fmt($resumen['total_egresos_caja']) }}</td>
                    </tr>
                    <tr>
                        <td class="bold">Diferencia acumulada de cierres</td>
                        <td class="right bold">
                            {{ $fmt($difAcum) }}
                            <span class="badge {{ $difClase }}" style="margin-left: 4px;">{{ $difEtiqueta }}</span>
                        </td>
                    </tr>
                    <tr>
                        <td>Eventos en bitácora semanal</td>
                        <td class="right bold">{{ $total_registros }}</td>
                    </tr>
                    <tr>
                        <td>Arqueos registrados en la semana</td>
                        <td class="right bold">{{ count($arqueos) }}</td>
                    </tr>
                </tbody>
            </table>
        </td>
    </tr>
</table>

<div class="section-title">2. Incidencias Destacadas</div>
@if(count($incidencias) === 0)
    <div class="empty-box">No se registraron incidencias destacadas (cierres forzados, diferencias, reaperturas o anulaciones) en este periodo.</div>
@else
    <table class="data">
        <thead>
            <tr>
                <th style="width: 18%;">Tipo</th>
                <th style="width: 15%;">Fecha y Hora</th>
                <th style="width: 18%;">Usuario</th>
                <th>Detalle / Motivo</th>
            </tr>
        </thead>
        <tbody>
            @foreach($incidencias as $inc)
                <tr>
                    <td class="bold">{{ $inc['tipo'] }}</td>
                    <td>{{ $inc['fecha'] }}</td>
                    <td>{{ $inc['usuario'] }}</td>
                    <td>{{ $inc['detalle'] }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endif

<div class="section-title">3. Detalle Completo de Bitácora (Orden Cronológico por Día)</div>
@if(count($registros_por_dia) === 0)
    <div class="empty-box">Sin movimientos registrados en este periodo</div>
@else
    @foreach($registros_por_dia as $grupoDia)
        <div class="day-title">{{ $grupoDia['titulo'] }} ({{ count($grupoDia['items']) }} {{ count($grupoDia['items']) === 1 ? 'registro' : 'registros' }})</div>
        <table class="data">
            <thead>
                <tr>
                    <th style="width: 14%;">Fecha y Hora</th>
                    <th style="width: 17%;">Acción</th>
                    <th style="width: 18%;">Usuario</th>
                    <th>Detalle</th>
                </tr>
            </thead>
            <tbody>
                @foreach($grupoDia['items'] as $reg)
                    <tr>
                        <td>{{ $reg['fecha_hora'] }}</td>
                        <td><span class="badge badge-pink">{{ $reg['accion_label'] }}</span></td>
                        <td class="bold">{{ $reg['usuario'] }}</td>
                        <td>{{ $reg['detalle'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endforeach
@endif

<div class="section-title">4. Referencia a los Arqueos de la Semana</div>
@if(count($arqueos) === 0)
    <div class="empty-box">Sin jornadas de arqueo registradas en este periodo.</div>
@else
    <table class="data">
        <thead>
            <tr>
                <th style="width: 17%;">N° Arqueo</th>
                <th style="width: 12%;">Fecha</th>
                <th style="width: 22%;">Responsable</th>
                <th style="width: 13%;" class="center">Estado</th>
                <th style="width: 12%;" class="right">Esperado</th>
                <th style="width: 12%;" class="right">Contado</th>
                <th style="width: 12%;" class="right">Diferencia</th>
            </tr>
        </thead>
        <tbody>
            @foreach($arqueos as $arq)
                <tr>
                    <td class="bold">{{ $arq['codigo'] }}</td>
                    <td>{{ $arq['fecha_jornada'] }}</td>
                    <td>{{ $arq['responsable'] }}</td>
                    <td class="center">{{ strtoupper(str_replace('_', ' ', (string) $arq['estado'])) }}</td>
                    <td class="right">{{ $fmt($arq['esperado']) }}</td>
                    <td class="right">{{ $arq['contado'] !== null ? $fmt($arq['contado']) : 'Pendiente' }}</td>
                    <td class="right bold">{{ $arq['diferencia'] !== null ? $fmt($arq['diferencia']) : '-' }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endif

<div class="section-title">5. Firmas y Conformidad</div>
<table class="signatures">
    <tr>
        <td>
            <div class="sig-line">Elaborado por</div>
            <div class="sig-meta">
                Nombre: ____________________________<br>
                Fecha: ____ / ____ / ________
            </div>
        </td>
        <td>
            <div class="sig-line">Revisado por</div>
            <div class="sig-meta">
                Nombre: ____________________________<br>
                Fecha: ____ / ____ / ________
            </div>
        </td>
        <td>
            <div class="sig-line">Aprobado por (Administrador)</div>
            <div class="sig-meta">
                Nombre: ____________________________<br>
                Fecha: ____ / ____ / ________
            </div>
        </td>
    </tr>
</table>

</body>
</html>
