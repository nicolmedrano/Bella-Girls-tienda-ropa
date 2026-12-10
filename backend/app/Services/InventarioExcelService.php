<?php

namespace App\Services;

use Carbon\Carbon;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Cell\NumericCell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Border;
use OpenSpout\Common\Entity\Style\BorderName;
use OpenSpout\Common\Entity\Style\BorderPart;
use OpenSpout\Common\Entity\Style\BorderStyle;
use OpenSpout\Common\Entity\Style\BorderWidth;
use OpenSpout\Common\Entity\Style\CellAlignment;
use OpenSpout\Common\Entity\Style\CellVerticalAlignment;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\AutoFilter;
use OpenSpout\Writer\Common\Entity\Sheet;
use OpenSpout\Writer\XLSX\Entity\SheetView;
use OpenSpout\Writer\XLSX\Options;
use OpenSpout\Writer\XLSX\Writer;
use RuntimeException;

class InventarioExcelService
{
    private const ENCABEZADOS = [
        'Código',
        'Prenda',
        'Categoría',
        'Talla',
        'Color',
        'Stock actual',
        'Stock mínimo',
        'Faltante para el mínimo',
        'Estado',
        'Costo unitario (Bs)',
        'Costo estimado de reposición (Bs)',
        'Proveedor',
    ];

    /**
     * Construye el archivo binario .xlsx con las hojas "Por reponer" y "Stock completo".
     *
     * @param array<int, array<string, mixed>> $porReponer
     * @param array<int, array<string, mixed>> $stockCompleto
     */
    public function generar(array $porReponer, array $stockCompleto): array
    {
        $ahoraBo = Carbon::now('America/La_Paz');
        $fechaTexto = $ahoraBo->format('d/m/Y');
        $nombreArchivo = 'inventario_faltantes_' . $ahoraBo->format('Y-m-d') . '.xlsx';

        $tmpPath = tempnam(sys_get_temp_dir(), 'inv_xlsx_');
        if ($tmpPath === false) {
            throw new RuntimeException('No se pudo crear el archivo temporal para el Excel de inventario.');
        }

        $xlsxPath = $tmpPath . '.xlsx';
        @rename($tmpPath, $xlsxPath);

        $options = new Options(
            FALLBACK_STYLE: new Style(
                fontSize: 10,
                fontName: 'Calibri',
            )
        );

        // Fila 1 de encabezado institucional combinada en ambas hojas
        $options->mergeCells(0, 1, 8, 1, 0);
        $options->mergeCells(9, 1, 11, 1, 0);
        $options->mergeCells(0, 1, 8, 1, 1);
        $options->mergeCells(9, 1, 11, 1, 1);

        $writer = new Writer($options);
        $writer->openToFile($xlsxPath);

        // Hoja 1: Por reponer
        $hoja1 = $writer->getCurrentSheet();
        $this->escribirHoja($writer, $hoja1, 'Por reponer', $porReponer, $fechaTexto, false);

        // Hoja 2: Stock completo
        $hoja2 = $writer->addNewSheetAndMakeItCurrent();
        $this->escribirHoja($writer, $hoja2, 'Stock completo', $stockCompleto, $fechaTexto, true);

        $writer->close();

        $contenido = (string) file_get_contents($xlsxPath);
        @unlink($xlsxPath);

        return [
            'filename' => $nombreArchivo,
            'content' => $contenido,
        ];
    }

    /**
     * @param array<int, array<string, mixed>> $filas
     */
    private function escribirHoja(
        Writer $writer,
        Sheet $sheet,
        string $nombreHoja,
        array $filas,
        string $fechaTexto,
        bool $incluirValorCostoStock
    ): void {
        $sheet->setName($nombreHoja);
        $sheet->setSheetView((new SheetView())->withFreezeRow(3));

        $bordeFino = new Border(
            new BorderPart(BorderName::TOP, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
            new BorderPart(BorderName::BOTTOM, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
            new BorderPart(BorderName::LEFT, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
            new BorderPart(BorderName::RIGHT, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
        );

        $bordeTotal = new Border(
            new BorderPart(BorderName::TOP, 'C82471', BorderWidth::MEDIUM, BorderStyle::SOLID),
            new BorderPart(BorderName::BOTTOM, 'C82471', BorderWidth::MEDIUM, BorderStyle::SOLID),
            new BorderPart(BorderName::LEFT, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
            new BorderPart(BorderName::RIGHT, 'E5D0D8', BorderWidth::THIN, BorderStyle::SOLID),
        );

        $estiloBannerIzq = new Style(
            fontBold: true,
            fontSize: 12,
            fontColor: '4A1F2A',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::LEFT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            backgroundColor: 'FFF1F5',
        );

        $estiloBannerDer = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '9B1B56',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::RIGHT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            backgroundColor: 'FFF1F5',
        );

        $estiloHeader = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '4A1F2A',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::CENTER,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            shouldWrapText: true,
            border: $bordeFino,
            backgroundColor: 'FCE4EC',
        );

        $estiloTexto = new Style(
            fontSize: 10,
            fontColor: '2B1820',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::LEFT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
        );

        $estiloCentro = new Style(
            fontSize: 10,
            fontColor: '2B1820',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::CENTER,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
        );

        $estiloEntero = new Style(
            fontSize: 10,
            fontColor: '2B1820',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::RIGHT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
            format: '#,##0',
        );

        $estiloMoneda = new Style(
            fontSize: 10,
            fontColor: '2B1820',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::RIGHT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
            format: '#,##0.00',
        );

        $estiloAgotado = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '991B1B',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::CENTER,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
            backgroundColor: 'FEE2E2',
        );

        $estiloStockBajo = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '9A3412',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::CENTER,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
            backgroundColor: 'FFEDD5',
        );

        $estiloNormal = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '166534',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::CENTER,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeFino,
            backgroundColor: 'DCFCE7',
        );

        $estiloTotalTexto = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '4A1F2A',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::LEFT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeTotal,
            backgroundColor: 'FCE4EC',
        );

        $estiloTotalEntero = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '4A1F2A',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::RIGHT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeTotal,
            backgroundColor: 'FCE4EC',
            format: '#,##0',
        );

        $estiloTotalMoneda = new Style(
            fontBold: true,
            fontSize: 10,
            fontColor: '9B1B56',
            fontName: 'Calibri',
            cellAlignment: CellAlignment::RIGHT,
            cellVerticalAlignment: CellVerticalAlignment::CENTER,
            border: $bordeTotal,
            backgroundColor: 'FCE4EC',
            format: '#,##0.00',
        );

        // Fila 1: Banner con Bella Girls · Inventario y fecha
        $bannerCeldas = [];
        for ($i = 0; $i < 12; $i++) {
            if ($i === 0) {
                $bannerCeldas[] = new StringCell('Bella Girls · Inventario', $estiloBannerIzq);
            } elseif ($i === 9) {
                $bannerCeldas[] = new StringCell("Fecha de descarga: {$fechaTexto}", $estiloBannerDer);
            } else {
                $bannerCeldas[] = new StringCell('', $i < 9 ? $estiloBannerIzq : $estiloBannerDer);
            }
        }
        $writer->addRow(new Row($bannerCeldas));

        // Fila 2: Encabezados de columnas
        $headerCeldas = array_map(
            fn (string $titulo) => new StringCell($titulo, $estiloHeader),
            self::ENCABEZADOS
        );
        $writer->addRow(new Row($headerCeldas));

        // Inicializar anchos máximos con el largo de los encabezados
        $anchosMax = array_map(fn (string $t) => mb_strlen($t) + 4, self::ENCABEZADOS);

        $totalStockActual = 0;
        $totalFaltante = 0;
        $totalCostoReposicion = 0.0;
        $totalValorCostoStock = 0.0;

        foreach ($filas as $item) {
            $codigo = (string) $item['codigo'];
            $prenda = (string) $item['prenda'];
            $categoria = (string) $item['categoria'];
            $talla = (string) $item['talla'];
            $color = (string) $item['color'];
            $stockActual = (int) $item['stock_actual'];
            $stockMinimo = (int) $item['stock_minimo'];
            $faltante = (int) $item['faltante'];
            $estadoLabel = (string) $item['estado_label'];
            $costoUnitario = round((float) $item['costo_unitario'], 2);
            $costoEstimado = round((float) $item['costo_estimado'], 2);
            $proveedor = (string) $item['proveedor'];

            $totalStockActual += $stockActual;
            $totalFaltante += $faltante;
            $totalCostoReposicion = round($totalCostoReposicion + $costoEstimado, 2);
            $totalValorCostoStock = round($totalValorCostoStock + ($stockActual * $costoUnitario), 2);

            $estiloEstado = match ($item['estado_key']) {
                'agotado' => $estiloAgotado,
                'stock_bajo' => $estiloStockBajo,
                default => $estiloNormal,
            };

            $celdas = [
                new StringCell($codigo, $estiloTexto),
                new StringCell($prenda, $estiloTexto),
                new StringCell($categoria, $estiloTexto),
                new StringCell($talla, $estiloCentro),
                new StringCell($color, $estiloTexto),
                new NumericCell($stockActual, $estiloEntero),
                new NumericCell($stockMinimo, $estiloEntero),
                new NumericCell($faltante, $estiloEntero),
                new StringCell($estadoLabel, $estiloEstado),
                new NumericCell($costoUnitario, $estiloMoneda),
                new NumericCell($costoEstimado, $estiloMoneda),
                new StringCell($proveedor, $estiloTexto),
            ];
            $writer->addRow(new Row($celdas));

            $longitudes = [
                mb_strlen($codigo),
                mb_strlen($prenda),
                mb_strlen($categoria),
                mb_strlen($talla),
                mb_strlen($color),
                mb_strlen(number_format($stockActual, 0, ',', '.')),
                mb_strlen(number_format($stockMinimo, 0, ',', '.')),
                mb_strlen(number_format($faltante, 0, ',', '.')),
                mb_strlen($estadoLabel),
                mb_strlen(number_format($costoUnitario, 2, ',', '.')),
                mb_strlen(number_format($costoEstimado, 2, ',', '.')),
                mb_strlen($proveedor),
            ];
            foreach ($longitudes as $idx => $len) {
                if ($len + 4 > $anchosMax[$idx]) {
                    $anchosMax[$idx] = $len + 4;
                }
            }
        }

        // Filtro automático sobre encabezado (fila 2) hasta la última fila de datos
        $ultimaFilaDatos = max(2, 2 + count($filas));
        $sheet->setAutoFilter(new AutoFilter(0, 2, 11, $ultimaFilaDatos));

        // Fila de totales
        $totalCeldas = [
            new StringCell('TOTALES', $estiloTotalTexto),
            new StringCell('', $estiloTotalTexto),
            new StringCell('', $estiloTotalTexto),
            new StringCell('', $estiloTotalTexto),
            new StringCell(count($filas) . ' variantes', $estiloTotalTexto),
            $incluirValorCostoStock
                ? new NumericCell($totalStockActual, $estiloTotalEntero)
                : new StringCell('', $estiloTotalTexto),
            new StringCell('', $estiloTotalTexto),
            new NumericCell($totalFaltante, $estiloTotalEntero),
            new StringCell('', $estiloTotalTexto),
            new StringCell('', $estiloTotalTexto),
            new NumericCell($totalCostoReposicion, $estiloTotalMoneda),
            new StringCell('', $estiloTotalTexto),
        ];
        $writer->addRow(new Row($totalCeldas));

        if ($incluirValorCostoStock) {
            $valorCeldas = [
                new StringCell('VALOR TOTAL DEL STOCK A COSTO (Bs)', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new NumericCell($totalStockActual, $estiloTotalEntero),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new StringCell('', $estiloTotalTexto),
                new NumericCell($totalValorCostoStock, $estiloTotalMoneda),
                new StringCell('', $estiloTotalTexto),
            ];
            $writer->addRow(new Row($valorCeldas));

            $lenTotalStock = mb_strlen(number_format($totalStockActual, 0, ',', '.')) + 4;
            $lenTotalCosto = mb_strlen(number_format($totalValorCostoStock, 2, ',', '.')) + 4;
            $anchosMax[5] = max($anchosMax[5], $lenTotalStock);
            $anchosMax[10] = max($anchosMax[10], $lenTotalCosto);
        }

        $anchosMax[7] = max($anchosMax[7], mb_strlen(number_format($totalFaltante, 0, ',', '.')) + 4);
        $anchosMax[10] = max($anchosMax[10], mb_strlen(number_format($totalCostoReposicion, 2, ',', '.')) + 4);

        foreach ($anchosMax as $colIdx => $ancho) {
            $sheet->setColumnWidth((float) min(52, max(11, $ancho)), $colIdx + 1);
        }
    }
}
