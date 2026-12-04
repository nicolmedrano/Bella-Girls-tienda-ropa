<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('categorias', 'prefijo')) {
            Schema::table('categorias', function (Blueprint $table) {
                $table->string('prefijo', 3)->nullable()->after('nombre');
            });
        }

        // Prefijos obligatorios iniciales por nombre normalizado (minúsculas y sin tildes)
        $mapaInicial = [
            'accesorios' => 'ACC',
            'faldas' => 'FAL',
            'pantalones' => 'PAN',
            'pantalones y pantalonas sastre' => 'PAN',
            'vestidos' => 'VES',
            'blusas' => 'BLU',
            'blusas y camisas' => 'BLU',
            'blusas y poleras' => 'BLU',
            'chaquetas' => 'CHA',
            'chaquetas y blazers' => 'CHA',
            'conjuntos deportivos' => 'CON',
            'pijamas' => 'PIJ',
            'conjuntos sastre' => 'CSA',
            'carteras' => 'CAR',
        ];

        $usados = [];
        $categorias = DB::table('categorias')->orderBy('id_categoria')->get();

        // Primera pasada: asignar los prefijos del mapa inicial
        foreach ($categorias as $cat) {
            $clave = mb_strtolower(trim(Str::ascii((string) $cat->nombre)), 'UTF-8');
            if (isset($mapaInicial[$clave]) && !in_array($mapaInicial[$clave], $usados, true)) {
                $prefijo = $mapaInicial[$clave];
                DB::table('categorias')
                    ->where('id_categoria', $cat->id_categoria)
                    ->update(['prefijo' => $prefijo]);
                $usados[] = $prefijo;
            }
        }

        // Segunda pasada: categorías restantes (generar 3 letras únicas sin tildes en mayúsculas)
        foreach ($categorias as $cat) {
            $clave = mb_strtolower(trim(Str::ascii((string) $cat->nombre)), 'UTF-8');
            if (isset($mapaInicial[$clave])) {
                continue;
            }

            $soloLetras = preg_replace('/[^A-Z]/', '', strtoupper(Str::ascii((string) $cat->nombre))) ?: 'CAT';
            $soloLetras = str_pad($soloLetras, 3, 'X');

            $candidato = substr($soloLetras, 0, 3);
            if (in_array($candidato, $usados, true)) {
                $encontrado = null;
                $len = strlen($soloLetras);

                // Probar combinaciones de letras del propio nombre
                for ($i = 0; $i < $len && !$encontrado; $i++) {
                    for ($j = $i + 1; $j < $len && !$encontrado; $j++) {
                        for ($k = $j + 1; $k < $len && !$encontrado; $k++) {
                            $try = $soloLetras[$i] . $soloLetras[$j] . $soloLetras[$k];
                            if (!in_array($try, $usados, true)) {
                                $encontrado = $try;
                            }
                        }
                    }
                }

                // Fallback usando primeras 2 letras + letra alternativa A..Z
                if (!$encontrado) {
                    $base2 = substr($soloLetras, 0, 2);
                    foreach (range('A', 'Z') as $letra) {
                        $try = $base2 . $letra;
                        if (!in_array($try, $usados, true)) {
                            $encontrado = $try;
                            break;
                        }
                    }
                }

                $candidato = $encontrado ?: substr($soloLetras, 0, 3);
            }

            DB::table('categorias')
                ->where('id_categoria', $cat->id_categoria)
                ->update(['prefijo' => $candidato]);
            $usados[] = $candidato;
        }

        Schema::table('categorias', function (Blueprint $table) {
            $table->string('prefijo', 3)->nullable(false)->change();
            $table->unique('prefijo', 'categorias_prefijo_unique');
        });
    }

    public function down(): void
    {
        Schema::table('categorias', function (Blueprint $table) {
            $table->dropUnique('categorias_prefijo_unique');
            $table->dropColumn('prefijo');
        });
    }
};
