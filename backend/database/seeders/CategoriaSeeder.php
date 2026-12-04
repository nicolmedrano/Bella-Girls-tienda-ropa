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

        $categorias = [
            [
                'nombre' => 'Blusas y poleras',
                'descripcion' => 'Blusas, camisas y poleras de vestir y casuales.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Vestidos',
                'descripcion' => 'Vestidos de fiesta, casuales y de verano.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Pantalones y Pantalonas Sastre',
                'descripcion' => 'Pantalones, pantalonas y pantalones sastre.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Faldas',
                'descripcion' => 'Faldas de distintos largos y estilos.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Conjuntos deportivos',
                'descripcion' => 'Conjuntos y prendas deportivas.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Pijamas',
                'descripcion' => 'Pijamas y ropa de descanso.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Conjuntos Sastre',
                'descripcion' => 'Conjuntos y trajes sastre de dos piezas.',
                'usa_talla' => true,
            ],
            [
                'nombre' => 'Carteras',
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

            Categoria::updateOrCreate(
                ['nombre' => $cat['nombre']],
                $datos
            );
        }
    }
}
