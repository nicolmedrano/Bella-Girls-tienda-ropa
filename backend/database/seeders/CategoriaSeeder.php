<?php

namespace Database\Seeders;

use App\Models\Categoria;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

class CategoriaSeeder extends Seeder
{
    public function run(): void
    {
        $tieneUsaTalla = Schema::hasColumn('categorias', 'usa_talla');
        $tienePrefijo = Schema::hasColumn('categorias', 'prefijo');

        $categorias = [
            [
                'nombre' => 'Blusas y poleras',
                'prefijo' => 'BLU',
                'descripcion' => 'Blusas, camisas y poleras de vestir y casuales.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Vestidos',
                'prefijo' => 'VES',
                'descripcion' => 'Vestidos de fiesta, casuales y de verano.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Pantalones y Pantalonas Sastre',
                'prefijo' => 'PAN',
                'descripcion' => 'Pantalones, pantalonas y pantalones sastre.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Faldas',
                'prefijo' => 'FAL',
                'descripcion' => 'Faldas de distintos largos y estilos.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Conjuntos deportivos',
                'prefijo' => 'CON',
                'descripcion' => 'Conjuntos y prendas deportivas.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Pijamas',
                'prefijo' => 'PIJ',
                'descripcion' => 'Pijamas y ropa de descanso.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Conjuntos Sastre',
                'prefijo' => 'CSA',
                'descripcion' => 'Conjuntos y trajes sastre de dos piezas.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Carteras',
                'prefijo' => 'CAR',
                'descripcion' => 'Carteras, bolsos y accesorios de mano.',
                'usa_talla' => false,
            ],
        ];

        foreach ($categorias as $cat) {
            $datos = [
                'descripcion' => $cat['descripcion'],
                'estado' => true,
            ];

            if ($tieneUsaTalla) {
                $datos['usa_talla'] = $cat['usa_talla'];
            }

            $existente = Categoria::where('nombre', $cat['nombre'])->first();
            if ($tienePrefijo && !$existente) {
                $prefijoLibre = Categoria::where('prefijo', $cat['prefijo'])->exists()
                    ? Categoria::sugerirPrefijoUnico($cat['nombre'])
                    : $cat['prefijo'];
                $datos['prefijo'] = $prefijoLibre;
            }

            Categoria::updateOrCreate(
                ['nombre' => $cat['nombre']],
                $datos
            );
        }
    }
}
