<?php

namespace App\Console\Commands;

use App\Models\Producto;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class VerificarImagenesProductos extends Command
{
    protected $signature = 'imagenes:verificar';

    protected $description = 'Verifica que las imágenes registradas en productos existan en el disco público';

    public function handle(): int
    {
        $productos = Producto::orderBy('id_producto')->get(['id_producto', 'codigo', 'nombre', 'imagen']);

        $total = $productos->count();
        $conImagen = 0;
        $sinImagen = 0;
        $faltantes = [];

        foreach ($productos as $prod) {
            $relativa = Producto::normalizarRutaImagen($prod->imagen);

            if (!$relativa) {
                $sinImagen++;
                continue;
            }

            if (str_starts_with($relativa, 'http://') || str_starts_with($relativa, 'https://')) {
                $conImagen++;
                continue;
            }

            if (Storage::disk('public')->exists($relativa)) {
                $conImagen++;
            } else {
                $faltantes[] = [
                    'codigo' => $prod->codigo,
                    'nombre' => $prod->nombre,
                    'ruta' => $relativa,
                ];
            }
        }

        $this->info("=== Verificación de Imágenes de Productos ===");
        $this->line("Total de productos : {$total}");
        $this->line("Con imagen en disco: {$conImagen}");
        $this->line("Sin imagen asignada: {$sinImagen}");
        $this->line("Sin archivo (rotas): " . count($faltantes));

        if (!empty($faltantes)) {
            $this->warn("ADVERTENCIA: Hay productos cuya fotografía no existe en backend/storage/app/public:");
            foreach ($faltantes as $item) {
                $this->warn(" - [{$item['codigo']}] {$item['nombre']} -> {$item['ruta']}");
            }
        }

        return self::SUCCESS;
    }
}
