<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Reemplaza las categorías de prueba anteriores por las 8 categorías reales
     * de Bella Girls, reasignando los productos existentes sin perder datos.
     */
    public function up(): void
    {
        $tieneUsaTalla = Schema::hasColumn('categorias', 'usa_talla');
        $tienePrefijo = Schema::hasColumn('categorias', 'prefijo');

        DB::transaction(function () use ($tieneUsaTalla, $tienePrefijo) {
            $ahora = now();

            // 1. Definición oficial de las 8 categorías de la tienda física
            $categoriasOficiales = [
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

            $idsNuevas = [];

            foreach ($categoriasOficiales as $cat) {
                $existente = DB::table('categorias')
                    ->where('nombre', $cat['nombre'])
                    ->first();

                $datos = [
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
                    $idsNuevas[$cat['nombre']] = (int) $existente->id_categoria;
                } else {
                    if ($tienePrefijo) {
                        $prefijoExiste = DB::table('categorias')
                            ->where('prefijo', $cat['prefijo'])
                            ->exists();
                        $datos['prefijo'] = $prefijoExiste
                            ? \App\Models\Categoria::sugerirPrefijoUnico($cat['nombre'])
                            : $cat['prefijo'];
                    }

                    $idsNuevas[$cat['nombre']] = (int) DB::table('categorias')->insertGetId(
                        array_merge($datos, [
                            'nombre' => $cat['nombre'],
                            'created_at' => $ahora,
                        ]),
                        'id_categoria'
                    );
                }
            }

            // 2. Equivalencia de productos existentes hacia las categorías nuevas
            $equivalencias = [
                [
                    'categoria_vieja' => 'Blusas y Camisas',
                    'codigos' => ['BLU-001', 'BLU-006'],
                    'categoria_nueva' => 'Blusas y poleras',
                    'desactivar' => false,
                ],
                [
                    'categoria_vieja' => 'Vestidos',
                    'codigos' => ['VES-003'],
                    'categoria_nueva' => 'Vestidos',
                    'desactivar' => false,
                ],
                [
                    'categoria_vieja' => 'Faldas',
                    'codigos' => ['FAL-005'],
                    'categoria_nueva' => 'Faldas',
                    'desactivar' => false,
                ],
                [
                    'categoria_vieja' => 'Pantalones',
                    'codigos' => ['PAN-002'],
                    'categoria_nueva' => 'Pantalones y Pantalonas Sastre',
                    'desactivar' => false,
                ],
                [
                    'categoria_vieja' => 'Chaquetas y Blazers',
                    'codigos' => ['CHQ-004'],
                    'categoria_nueva' => 'Conjuntos Sastre',
                    'desactivar' => false,
                ],
                [
                    'categoria_vieja' => 'Accesorios',
                    'codigos' => ['ACC-007'],
                    'categoria_nueva' => 'Carteras',
                    'desactivar' => true,
                ],
            ];

            foreach ($equivalencias as $eq) {
                $idDestino = $idsNuevas[$eq['categoria_nueva']];

                $idVieja = DB::table('categorias')
                    ->where('nombre', $eq['categoria_vieja'])
                    ->whereNotIn('id_categoria', array_values($idsNuevas))
                    ->value('id_categoria');

                $query = DB::table('productos')->where(function ($q) use ($idVieja, $eq) {
                    if ($idVieja) {
                        $q->where('id_categoria', $idVieja)
                          ->orWhereIn('codigo', $eq['codigos']);
                    } else {
                        $q->whereIn('codigo', $eq['codigos']);
                    }
                });

                $cambios = [
                    'id_categoria' => $idDestino,
                    'updated_at' => $ahora,
                ];

                if ($eq['desactivar']) {
                    $cambios['estado'] = false;
                }

                $query->update($cambios);
            }

            // Verificar si algún producto quedó fuera de las 8 categorías oficiales
            $productosSinEncajar = DB::table('productos')
                ->whereNotIn('id_categoria', array_values($idsNuevas))
                ->get(['id_producto', 'codigo', 'nombre', 'id_categoria']);

            foreach ($productosSinEncajar as $prod) {
                Log::warning("Migración categorías: el producto [{$prod->codigo}] '{$prod->nombre}' (ID {$prod->id_producto}) no encajó en las equivalencias y permaneció en id_categoria={$prod->id_categoria}.");
            }

            // 3. Eliminar categorías viejas que ya no tengan productos vinculados
            $categoriasViejas = DB::table('categorias')
                ->whereNotIn('id_categoria', array_values($idsNuevas))
                ->get(['id_categoria', 'nombre']);

            foreach ($categoriasViejas as $catVieja) {
                $cantidadProductos = DB::table('productos')
                    ->where('id_categoria', $catVieja->id_categoria)
                    ->count();

                if ($cantidadProductos === 0) {
                    DB::table('categorias')
                        ->where('id_categoria', $catVieja->id_categoria)
                        ->delete();
                } else {
                    Log::warning("Migración categorías: no se eliminó la categoría '{$catVieja->nombre}' (ID {$catVieja->id_categoria}) porque aún tiene {$cantidadProductos} producto(s) vinculado(s).");
                }
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Este reemplazo de categorías y reasignación de productos no es reversible
        // automáticamente sin perder el mapeo histórico exacto. Para volver al estado
        // anterior se debe restaurar el respaldo de la base de datos.
    }
};
