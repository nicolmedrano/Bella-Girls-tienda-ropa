<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $tieneUsaTalla = Schema::hasColumn('categorias', 'usa_talla');
        $tienePrefijo = Schema::hasColumn('categorias', 'prefijo');

        DB::transaction(function () use ($tieneUsaTalla, $tienePrefijo) {
            $ahora = now();

            $oficiales = [
                [
                    'nombre' => 'Blusas y poleras',
                    'prefijo' => 'BLU',
                    'descripcion' => 'Blusas, camisas y poleras de vestir y casuales.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Carteras',
                    'prefijo' => 'CAR',
                    'descripcion' => 'Carteras, bolsos y accesorios de mano.',
                    'usa_talla' => false,
                ],
                [
                    'nombre' => 'Conjuntos deportivos',
                    'prefijo' => 'CON',
                    'descripcion' => 'Conjuntos y prendas deportivas.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Conjuntos Sastre',
                    'prefijo' => 'CSA',
                    'descripcion' => 'Conjuntos y trajes sastre de dos piezas.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Faldas',
                    'prefijo' => 'FAL',
                    'descripcion' => 'Faldas de distintos largos y estilos.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Pantalones y Pantalonas Sastre',
                    'prefijo' => 'PAN',
                    'descripcion' => 'Pantalones, pantalonas y pantalones sastre.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Pijamas',
                    'prefijo' => 'PIJ',
                    'descripcion' => 'Pijamas y ropa de descanso.',
                    'usa_talla' => true,
                ],
                [
                    'nombre' => 'Vestidos',
                    'prefijo' => 'VES',
                    'descripcion' => 'Vestidos de fiesta, casuales y de verano.',
                    'usa_talla' => true,
                ],
            ];

            $idsOficiales = [];

            foreach ($oficiales as $cat) {
                $existente = DB::table('categorias')
                    ->whereRaw('LOWER(nombre) = ?', [mb_strtolower($cat['nombre'], 'UTF-8')])
                    ->first();

                $datos = [
                    'nombre' => $cat['nombre'],
                    'descripcion' => $cat['descripcion'],
                    'estado' => true,
                    'updated_at' => $ahora,
                ];

                if ($tieneUsaTalla) {
                    $datos['usa_talla'] = $cat['usa_talla'];
                }

                if ($existente) {
                    DB::table('categorias')
                        ->where('id_categoria', $existente->id_categoria)
                        ->update($datos);
                    $idsOficiales[$cat['nombre']] = (int) $existente->id_categoria;
                } else {
                    if ($tienePrefijo) {
                        $prefijoOcupado = DB::table('categorias')->where('prefijo', $cat['prefijo'])->exists();
                        $datos['prefijo'] = $prefijoOcupado
                            ? \App\Models\Categoria::sugerirPrefijoUnico($cat['nombre'])
                            : $cat['prefijo'];
                    }
                    $idsOficiales[$cat['nombre']] = (int) DB::table('categorias')->insertGetId(
                        array_merge($datos, ['created_at' => $ahora]),
                        'id_categoria'
                    );
                }
            }

            // Reasignar productos de categorías antiguas/duplicadas hacia las 8 oficiales
            $equivalencias = [
                'Blusas' => 'Blusas y poleras',
                'Blusas y Camisas' => 'Blusas y poleras',
                'Conjunto Deportivo' => 'Conjuntos deportivos',
                'Pantalones' => 'Pantalones y Pantalonas Sastre',
                'Chaquetas y Blazers' => 'Conjuntos Sastre',
                'Accesorios' => 'Carteras',
            ];

            foreach ($equivalencias as $vieja => $nueva) {
                $idDestino = $idsOficiales[$nueva];
                $viejasIds = DB::table('categorias')
                    ->whereRaw('LOWER(nombre) = ?', [mb_strtolower($vieja, 'UTF-8')])
                    ->whereNotIn('id_categoria', array_values($idsOficiales))
                    ->pluck('id_categoria');

                if ($viejasIds->isNotEmpty()) {
                    DB::table('productos')
                        ->whereIn('id_categoria', $viejasIds->all())
                        ->update([
                            'id_categoria' => $idDestino,
                            'updated_at' => $ahora,
                        ]);
                }
            }

            // Eliminar categorías antiguas que ya quedaron sin productos vinculados
            $sobrantes = DB::table('categorias')
                ->whereNotIn('id_categoria', array_values($idsOficiales))
                ->pluck('id_categoria');

            foreach ($sobrantes as $idSobrante) {
                $tieneProductos = DB::table('productos')->where('id_categoria', $idSobrante)->exists();
                if (!$tieneProductos) {
                    DB::table('categorias')->where('id_categoria', $idSobrante)->delete();
                }
            }

            // Restaurar los prefijos oficiales exactos si quedaron libres
            if ($tienePrefijo) {
                foreach ($oficiales as $cat) {
                    $idCat = $idsOficiales[$cat['nombre']];
                    $ocupadoPorOtra = DB::table('categorias')
                        ->where('prefijo', $cat['prefijo'])
                        ->where('id_categoria', '!=', $idCat)
                        ->exists();

                    if (!$ocupadoPorOtra) {
                        DB::table('categorias')
                            ->where('id_categoria', $idCat)
                            ->update([
                                'prefijo' => $cat['prefijo'],
                                'updated_at' => $ahora,
                            ]);
                    }
                }
            }
        });
    }

    public function down(): void
    {
        // No se revierten consolidaciones de categorías oficiales para evitar huérfanos en productos.
    }
};
