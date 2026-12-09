<?php

namespace App\Services;

use App\Models\AuditoriaCaja;
use App\Models\Caja;
use App\Models\Usuario;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use RuntimeException;
use ZipArchive;

class InformeAuditoriaSemanalService
{
    private const DIAS_ES = [
        0 => 'Domingo',
        1 => 'Lunes',
        2 => 'Martes',
        3 => 'Miércoles',
        4 => 'Jueves',
        5 => 'Viernes',
        6 => 'Sábado',
    ];

    public function __construct(
        protected ArqueoService $arqueoService
    ) {}

    /**
     * Resuelve el rango lunes..domingo y el código determinístico AUD-AÑO-SNN en zona America/La_Paz.
     */
    public function resolverPeriodo(string $fechaReferencia): array
    {
        $ref = Carbon::createFromFormat('Y-m-d', $fechaReferencia, 'America/La_Paz')->startOfDay();
        $lunes = $ref->copy()->startOfWeek(Carbon::MONDAY);
        $domingo = $lunes->copy()->addDays(6)->endOfDay();

        $codigoInforme = sprintf('AUD-%s-S%s', $lunes->format('o'), $lunes->format('W'));
        $hoyBolivia = Carbon::now('America/La_Paz')->startOfDay();
        $esParcial = $hoyBolivia->lte($domingo);

        return [
            'lunes' => $lunes,
            'domingo' => $domingo,
            'fecha_inicio' => $lunes->toDateString(),
            'fecha_fin' => $domingo->toDateString(),
            'codigo_informe' => $codigoInforme,
            'es_parcial' => $esParcial,
            'periodo_texto' => $lunes->format('d/m/Y') . ' al ' . $domingo->format('d/m/Y'),
            'archivo_pdf' => sprintf('%s_%s_al_%s.pdf', $codigoInforme, $lunes->toDateString(), $domingo->toDateString()),
            'archivo_excel' => sprintf('%s_%s_al_%s.xlsx', $codigoInforme, $lunes->toDateString(), $domingo->toDateString()),
        ];
    }

    /**
     * Recopila de forma de solo lectura los datos de auditoría y arqueos de la semana.
     */
    public function recopilarDatos(
        string $fechaReferencia,
        Usuario $generadoPor,
        string $sucursal = ArqueoService::SUCURSAL_DEFAULT
    ): array {
        $periodo = $this->resolverPeriodo($fechaReferencia);
        /** @var Carbon $lunes */
        $lunes = $periodo['lunes'];
        /** @var Carbon $domingo */
        $domingo = $periodo['domingo'];

        $inicioAppTz = $lunes->copy()->setTimezone(config('app.timezone'));
        $finAppTz = $domingo->copy()->setTimezone(config('app.timezone'));

        $auditorias = AuditoriaCaja::with(['usuario', 'caja', 'venta'])
            ->whereBetween('created_at', [$inicioAppTz, $finAppTz])
            ->orderBy('created_at')
            ->orderBy('id_auditoria')
            ->get();

        $cajas = Caja::with(['usuarioApertura', 'usuarioCierre', 'usuarioReapertura'])
            ->where('sucursal', $sucursal)
            ->whereBetween('fecha_jornada', [$lunes->toDateString(), $domingo->toDateString()])
            ->orderBy('fecha_jornada')
            ->orderBy('fecha_apertura')
            ->get();

        $jornadasAbiertas = 0;
        $jornadasCerradas = 0;
        $cierresCuadrados = 0;
        $cierresConDiferencia = 0;
        $cierresForzados = 0;
        $totalIngresosCaja = 0.0;
        $totalEgresosCaja = 0.0;
        $diferenciaAcumulada = 0.0;

        $arqueos = [];
        $incidencias = [];

        foreach ($cajas as $caja) {
            $resumenCaja = $this->arqueoService->calcularResumenCaja($caja);
            $desglose = $resumenCaja['desglose_efectivo'] ?? [];
            $totalIngresosCaja = round($totalIngresosCaja + (float) ($desglose['ingresos_efectivo'] ?? 0), 2);
            $totalEgresosCaja = round($totalEgresosCaja + (float) ($desglose['egresos_efectivo'] ?? 0), 2);

            $cerrada = $caja->estaCerrada();
            if ($cerrada) {
                $jornadasCerradas++;
                $dif = (float) ($caja->diferencia ?? 0);
                $diferenciaAcumulada = round($diferenciaAcumulada + $dif, 2);

                if ($caja->estado === 'forzada_cierre') {
                    $cierresForzados++;
                }

                if ($caja->resultado === 'cuadrado' && abs($dif) < 0.01) {
                    $cierresCuadrados++;
                } else {
                    $cierresConDiferencia++;
                    $incidencias[] = [
                        'timestamp' => ($caja->fecha_cierre ?? $caja->fecha_apertura)?->getTimestamp() ?? 0,
                        'tipo' => $caja->estado === 'forzada_cierre' ? 'Cierre forzado / Diferencia' : 'Cierre con diferencia',
                        'fecha' => ($caja->fecha_cierre ?? $caja->fecha_apertura)?->copy()->setTimezone('America/La_Paz')->format('d/m/Y H:i') ?? '-',
                        'usuario' => $caja->usuarioCierre?->nombre_completo ?? '-',
                        'detalle' => sprintf(
                            '%s (%s): Esperado Bs %s, Contado Bs %s, Diferencia Bs %s.%s',
                            $caja->codigo_arqueo ?: ('Caja #' . $caja->id_caja),
                            strtoupper((string) $caja->resultado),
                            number_format((float) ($caja->total_efectivo_esperado ?? 0), 2, ',', '.'),
                            number_format((float) ($caja->total_efectivo_contado ?? 0), 2, ',', '.'),
                            number_format($dif, 2, ',', '.'),
                            $caja->observaciones ? (' Obs: ' . $caja->observaciones) : ''
                        ),
                    ];
                }

                if ($caja->estado === 'forzada_cierre') {
                    $incidencias[] = [
                        'timestamp' => ($caja->fecha_cierre ?? $caja->fecha_apertura)?->getTimestamp() ?? 0,
                        'tipo' => 'Cierre forzado',
                        'fecha' => ($caja->fecha_cierre ?? $caja->fecha_apertura)?->copy()->setTimezone('America/La_Paz')->format('d/m/Y H:i') ?? '-',
                        'usuario' => $caja->usuarioCierre?->nombre_completo ?? '-',
                        'detalle' => sprintf(
                            '%s — Motivo: %s',
                            $caja->codigo_arqueo ?: ('Caja #' . $caja->id_caja),
                            $caja->motivo_cierre_forzado ?: 'No especificado'
                        ),
                    ];
                }
            } else {
                $jornadasAbiertas++;
            }

            $arqueos[] = [
                'id_caja' => $caja->id_caja,
                'codigo' => $caja->codigo_arqueo ?: ('EN CURSO #' . $caja->id_caja),
                'fecha_jornada' => $caja->fecha_jornada?->format('d/m/Y') ?? '-',
                'responsable' => $caja->usuarioApertura?->nombre_completo ?? '-',
                'estado' => $caja->estado,
                'resultado' => $caja->resultado,
                'esperado' => (float) ($caja->total_efectivo_esperado ?? ($resumenCaja['efectivo_esperado'] ?? 0)),
                'contado' => $caja->total_efectivo_contado !== null ? (float) $caja->total_efectivo_contado : null,
                'diferencia' => $caja->diferencia !== null ? (float) $caja->diferencia : null,
            ];
        }

        $reaperturas = 0;
        $anulaciones = 0;
        $registrosPorDia = [];

        foreach ($auditorias as $aud) {
            $fechaBo = $aud->created_at
                ? $aud->created_at->copy()->setTimezone('America/La_Paz')
                : Carbon::now('America/La_Paz');

            if ($aud->accion === 'reapertura') {
                $reaperturas++;
                $incidencias[] = [
                    'timestamp' => $fechaBo->getTimestamp(),
                    'tipo' => 'Reapertura de caja',
                    'fecha' => $fechaBo->format('d/m/Y H:i'),
                    'usuario' => $aud->usuario?->nombre_completo ?? '-',
                    'detalle' => $aud->detalle,
                ];
            } elseif (in_array($aud->accion, ['anulacion_venta', 'anulacion_compra'], true)) {
                $anulaciones++;
                $incidencias[] = [
                    'timestamp' => $fechaBo->getTimestamp(),
                    'tipo' => $aud->accion === 'anulacion_venta' ? 'Anulación de venta' : 'Anulación de compra',
                    'fecha' => $fechaBo->format('d/m/Y H:i'),
                    'usuario' => $aud->usuario?->nombre_completo ?? '-',
                    'detalle' => $aud->detalle,
                ];
            }

            $diaKey = $fechaBo->format('Y-m-d');
            if (!isset($registrosPorDia[$diaKey])) {
                $nombreDia = self::DIAS_ES[(int) $fechaBo->dayOfWeek] ?? '';
                $registrosPorDia[$diaKey] = [
                    'fecha_iso' => $diaKey,
                    'titulo' => "{$nombreDia} {$fechaBo->format('d/m/Y')}",
                    'items' => [],
                ];
            }

            $registrosPorDia[$diaKey]['items'][] = [
                'id_auditoria' => $aud->id_auditoria,
                'fecha_hora' => $fechaBo->format('d/m/Y H:i'),
                'hora' => $fechaBo->format('H:i'),
                'accion' => $aud->accion,
                'accion_label' => ucfirst(str_replace('_', ' ', (string) $aud->accion)),
                'usuario' => $aud->usuario?->nombre_completo ?? '-',
                'detalle' => $aud->detalle,
            ];
        }

        usort($incidencias, fn (array $a, array $b) => $a['timestamp'] <=> $b['timestamp']);

        $logoPath = public_path('images/logo-bella-girls.png');
        $logoBase64 = is_file($logoPath)
            ? 'data:image/png;base64,' . base64_encode((string) file_get_contents($logoPath))
            : null;

        return [
            'codigo_informe' => $periodo['codigo_informe'],
            'es_parcial' => $periodo['es_parcial'],
            'fecha_inicio' => $periodo['fecha_inicio'],
            'fecha_fin' => $periodo['fecha_fin'],
            'periodo_texto' => $periodo['periodo_texto'],
            'archivo_pdf' => $periodo['archivo_pdf'],
            'archivo_excel' => $periodo['archivo_excel'],
            'sucursal' => $sucursal,
            'generado_en' => Carbon::now('America/La_Paz')->format('d/m/Y H:i:s'),
            'generado_por' => $generadoPor->nombre_completo ?: $generadoPor->usuario,
            'logo_base64' => $logoBase64,
            'resumen' => [
                'jornadas_abiertas' => $jornadasAbiertas,
                'jornadas_cerradas' => $jornadasCerradas,
                'cierres_cuadrados' => $cierresCuadrados,
                'cierres_con_diferencia' => $cierresConDiferencia,
                'cierres_forzados' => $cierresForzados,
                'reaperturas' => $reaperturas,
                'anulaciones' => $anulaciones,
                'total_ingresos_caja' => $totalIngresosCaja,
                'total_egresos_caja' => $totalEgresosCaja,
                'diferencia_acumulada' => $diferenciaAcumulada,
            ],
            'incidencias' => $incidencias,
            'registros_por_dia' => array_values($registrosPorDia),
            'total_registros' => $auditorias->count(),
            'arqueos' => $arqueos,
            'auditorias_raw' => $auditorias,
        ];
    }

    /**
     * Construye el PDF tamaño carta con numeración "Página X de Y" y N° de informe en todas las hojas.
     */
    public function construirPdf(array $datos)
    {
        $pdf = Pdf::loadView('pdf.auditoria_semanal', $datos)->setPaper('letter', 'portrait');
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $pieIzq = $datos['codigo_informe'] . ($datos['es_parcial'] ? ' · PARCIAL: SEMANA EN CURSO' : '');
        $pieDer = 'Página {PAGE_NUM} de {PAGE_COUNT}';

        // Tamaño carta vertical: 612pt x 792pt
        $canvas->page_text(28, 764, $pieIzq, null, 8, [0.54, 0.37, 0.43]);
        $canvas->page_text(508, 764, $pieDer, null, 8, [0.54, 0.37, 0.43]);

        return $pdf;
    }

    /**
     * Genera un libro Excel (.xlsx) nativo con el detalle completo (una fila por registro).
     */
    public function construirExcelXlsx(array $datos): string
    {
        $filas = [
            ['N° Informe', 'Periodo', 'Día', 'Fecha y Hora', 'Acción', 'Usuario', 'N° Arqueo / Caja', 'Detalle'],
        ];

        $auditorias = $datos['auditorias_raw'] ?? collect();
        if ($auditorias->isEmpty()) {
            $filas[] = [
                $datos['codigo_informe'],
                $datos['periodo_texto'],
                '-',
                '-',
                '-',
                '-',
                '-',
                'Sin movimientos registrados en este periodo',
            ];
        } else {
            foreach ($auditorias as $aud) {
                $fechaBo = $aud->created_at
                    ? $aud->created_at->copy()->setTimezone('America/La_Paz')
                    : Carbon::now('America/La_Paz');
                $diaNombre = self::DIAS_ES[(int) $fechaBo->dayOfWeek] ?? '';
                $arqueoRef = $aud->caja?->codigo_arqueo ?: ($aud->id_caja ? ('Caja #' . $aud->id_caja) : '-');

                $filas[] = [
                    $datos['codigo_informe'],
                    $datos['periodo_texto'],
                    $diaNombre,
                    $fechaBo->format('d/m/Y H:i'),
                    ucfirst(str_replace('_', ' ', (string) $aud->accion)),
                    $aud->usuario?->nombre_completo ?? '-',
                    $arqueoRef,
                    (string) $aud->detalle,
                ];
            }
        }

        return $this->empacarXlsx($filas, 'Auditoria Semanal');
    }

    /**
     * Registra en auditoria_caja la generación del informe (siempre después de recopilar sus datos).
     */
    public function registrarGeneracion(Usuario $admin, array $datos, string $formato): void
    {
        $cajaAbierta = $this->arqueoService->obtenerCajaAbierta($datos['sucursal'] ?? ArqueoService::SUCURSAL_DEFAULT);
        $usuarioNombre = $admin->nombre_completo ?: $admin->usuario;

        $this->arqueoService->registrarAuditoria(
            (int) $admin->id_usuario,
            'informe_generado',
            "Informe semanal {$datos['codigo_informe']} ({$datos['periodo_texto']}) generado en {$formato} por {$usuarioNombre}.",
            $cajaAbierta?->id_caja,
            null,
            null,
            [
                'codigo_informe' => $datos['codigo_informe'],
                'formato' => $formato,
                'fecha_inicio' => $datos['fecha_inicio'],
                'fecha_fin' => $datos['fecha_fin'],
                'es_parcial' => (bool) $datos['es_parcial'],
            ]
        );
    }

    /**
     * Construye el archivo binario .xlsx usando ZipArchive sin dependencias externas.
     *
     * @param array<int, array<int, string>> $filas
     */
    private function empacarXlsx(array $filas, string $nombreHoja): string
    {
        $tmpPath = tempnam(sys_get_temp_dir(), 'aud_xlsx_');
        if ($tmpPath === false) {
            throw new RuntimeException('No se pudo crear el archivo temporal para Excel.');
        }

        $zip = new ZipArchive();
        if ($zip->open($tmpPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tmpPath);
            throw new RuntimeException('No se pudo inicializar el archivo .xlsx.');
        }

        $xmlEsc = static fn (string $v): string => htmlspecialchars($v, ENT_XML1 | ENT_QUOTES, 'UTF-8');

        $rowsXml = '';
        foreach ($filas as $rIdx => $celdas) {
            $rowNum = $rIdx + 1;
            $style = $rowNum === 1 ? ' s="1"' : '';
            $rowsXml .= "<row r=\"{$rowNum}\">";
            foreach ($celdas as $cIdx => $valor) {
                $colLetter = $this->columnaExcel($cIdx);
                $texto = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string) $valor) ?? '';
                $rowsXml .= "<c r=\"{$colLetter}{$rowNum}\" t=\"inlineStr\"{$style}><is><t xml:space=\"preserve\">" . $xmlEsc($texto) . '</t></is></c>';
            }
            $rowsXml .= '</row>';
        }

        $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<cols>'
            . '<col min="1" max="1" width="16" customWidth="1"/>'
            . '<col min="2" max="2" width="24" customWidth="1"/>'
            . '<col min="3" max="3" width="13" customWidth="1"/>'
            . '<col min="4" max="4" width="18" customWidth="1"/>'
            . '<col min="5" max="5" width="20" customWidth="1"/>'
            . '<col min="6" max="6" width="22" customWidth="1"/>'
            . '<col min="7" max="7" width="18" customWidth="1"/>'
            . '<col min="8" max="8" width="60" customWidth="1"/>'
            . '</cols>'
            . '<sheetData>' . $rowsXml . '</sheetData>'
            . '</worksheet>';

        $stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="2">'
            . '<font><sz val="10"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="10"/><color rgb="FF4A1F2A"/><name val="Calibri"/></font>'
            . '</fonts>'
            . '<fills count="3">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFFCE4EC"/><bgColor indexed="64"/></patternFill></fill>'
            . '</fills>'
            . '<borders count="2">'
            . '<border/>'
            . '<border><left style="thin"><color rgb="FFF4D3C6"/></left><right style="thin"><color rgb="FFF4D3C6"/></right><top style="thin"><color rgb="FFF4D3C6"/></top><bottom style="thin"><color rgb="FFF4D3C6"/></bottom></border>'
            . '</borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="2">'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            . '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>'
            . '</cellXfs>'
            . '</styleSheet>';

        $workbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<sheets><sheet name="' . $xmlEsc($nombreHoja) . '" sheetId="1" r:id="rId1"/></sheets>'
            . '</workbook>';

        $contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . '</Types>';

        $relsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>';

        $wbRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            . '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            . '</Relationships>';

        $zip->addFromString('[Content_Types].xml', $contentTypesXml);
        $zip->addFromString('_rels/.rels', $relsXml);
        $zip->addFromString('xl/workbook.xml', $workbookXml);
        $zip->addFromString('xl/_rels/workbook.xml.rels', $wbRelsXml);
        $zip->addFromString('xl/styles.xml', $stylesXml);
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
        $zip->close();

        $binario = (string) file_get_contents($tmpPath);
        @unlink($tmpPath);

        return $binario;
    }

    private function columnaExcel(int $index): string
    {
        $letra = '';
        $n = $index + 1;
        while ($n > 0) {
            $rem = ($n - 1) % 26;
            $letra = chr(65 + $rem) . $letra;
            $n = intdiv($n - 1, 26);
        }

        return $letra;
    }
}
